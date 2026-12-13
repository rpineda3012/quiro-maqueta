'use strict';
// «Reportes», un segmento de «Ajustes de QUIRO» del equipo de QUIRO (loop_040, tanda 2f; DISENO_CATALOGO_IDIOMA_REPORTES.md §8.6; D-151, D-152,
// D-144, D-154): qué reporte imprime cada hospital o clínica con contrato o piloto, «Cambiar», «Volver al de fábrica», «Ver un ejemplo» con datos
// inventados y el historial de cada lugar. vista_parametros_quiro.js le cede el cuerpo del segmento (crearSegmento) y la repinta entera; esta vista
// atiende sus propios clics, envíos y correcciones en la misma pantalla, con sus propios atributos (data-reportes-accion).
// Solo DOM y foco: qué imprime cada lugar y qué vale lo deciden las reglas de registro_reportes.js por app.js (ctx.validarAsignacionReporte, sin efectos,
// D-126) y la escritura la hace app.js con la misma regla, que pide el permiso del equipo primero (S1) y lanza sin tocar nada. Cambiar = agregar una
// asignación: nada se edita ni se borra. A la vista no llega código: el nombre de cada reporte y su versión en palabras llanas (D-152); el id de una
// pieza solo va en el valor de la elección, nunca a la vista. Un panel abierto a la vez (patrón C-53). Sin idioma (D-157): en español.
// También da el dibujo de un reporte (crearDibujo), el mismo para el ejemplo del equipo, el del administrador y los totales impresos.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaReportesQuiro).

(function iniciarVistaReportesQuiro(raiz) {
  const CAMPOS = Object.freeze({
    hospital: 'hospital-reportes',
    reporte: Object.freeze({ piezaId: 'reporte-pieza', porque: 'reporte-porque' }),
    fabrica: Object.freeze({ porque: 'reporte-fabrica-porque' }),
  });
  const FORMULARIOS = Object.freeze({ reporte: 'form-reporte', fabrica: 'form-reporte-fabrica' });
  const COLUMNAS = Object.freeze(['Reporte', 'Imprime', 'Desde', 'Acciones']);
  const PISTA_PORQUE = 'Queda en el registro con su nombre, la fecha y la hora.';
  // El tope de cada casilla deja escribir de más (el doble), para que el error diga cuántos sobran en vez de cortar en silencio
  const MARGEN_DE_ESCRITURA = 2;
  const TEXTOS = Object.freeze({
    nota: 'Qué reporte imprime cada hospital o clínica con contrato o piloto. Si no se cambia, imprime el de QUIRO. Los reportes los escribe y prueba el '
      + 'equipo de QUIRO en el programa: aquí solo se elige cuál imprime cada uno.',
    sinLugares: 'Ningún hospital ni clínica tiene contrato o piloto: todos imprimen el reporte de QUIRO.',
    titulo: (hospital) => `Reportes de ${hospital}`,
    historial: (hospital) => `Historial de ${hospital}`,
    sinHistorial: 'Todavía no se cambió ningún reporte de este hospital.',
    imprime: (pieza) => `${pieza.nombre} · versión ${pieza.version.numero}`,
    deFabrica: 'de fábrica',
    porque: (texto) => `Por qué: ${texto}`,
    confirmarCambio: (tipo, hospital) => `¿Cambiar «${tipo}» de ${hospital}?`,
    textoCambio: (hospital, pieza) => `Desde ahora ${hospital} imprime «${pieza}». Queda en el historial, con su porqué.`,
    avisoCambio: (hospital, pieza) => `${hospital} imprime «${pieza}» desde ahora.`,
    confirmarFabrica: (pieza, hospital) => `¿Volver a «${pieza}» en ${hospital}?`,
    textoFabrica: 'Queda en el historial, con su porqué.',
    avisoFabrica: (hospital, pieza) => `${hospital} volvió a imprimir «${pieza}».`,
  });
  // El dibujo de un reporte: ejemplo en pantalla y totales impresos
  const TEXTOS_DIBUJO = Object.freeze({
    ejemplo: (tipo) => `Ejemplo: ${tipo}`,
    notaEjemplo: (hospital) => `Con datos inventados: así sale impreso en ${hospital}.`,
  });

  // ---------- El dibujo de un reporte (§8.6): el modelo que devuelve la pieza, dibujado con textContent ----------
  // En pantalla (el ejemplo) la tabla es la de «Reportes» (con poco ancho, cada fila pasa a tarjeta y cada celda dice su columna); impreso, la de la hoja.
  function crearDibujo(I) {
    const { crearElemento, crearBotonIconoTexto } = I;
    const celda = (texto, rotulo, clase) => crearElemento('td', { clase, 'data-rotulo': rotulo, texto: String(texto) });
    const crearTablaEnPantalla = (columnas, cuerpo, pie) => crearElemento('div', { clase: 'tabla-reportes-marco' }, [crearElemento('table', { clase: 'tabla-reportes' }, [
      crearElemento('thead', {}, [crearElemento('tr', {}, columnas.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
      crearElemento('tbody', {}, cuerpo),
      pie ? crearElemento('tfoot', {}, [pie]) : null,
    ])]);
    const crearDatos = (encabezado, cirugia) => crearElemento('dl', { clase: 'datos' }, encabezado.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }),
      dt === 'Cirugía' && cirugia ? crearElemento('dd', {}, [I.crearCirugiaConLado(cirugia)]) : crearElemento('dd', { texto: dd })]));
    const crearFilaTexto = (fila, columnas) => crearElemento('tr', {}, fila.map((texto, i) => (i === 0
      ? crearElemento('th', { scope: 'row', 'data-rotulo': columnas[0], texto }) : celda(texto, columnas[i]))));

    function crearHoja(m) {
      const casillas = m.casillas || [];
      const fijas = m.columnas.slice(0, m.columnas.length - casillas.length);
      return [
        crearElemento('div', { clase: 'impresion-cabecera' }, [
          crearElemento('p', { clase: 'ejemplo-reporte-titulo', texto: m.titulo }),
          m.codigo ? crearElemento('p', { clase: 'impresion-codigo', texto: m.codigo }) : null,
        ]),
        crearDatos(m.encabezado, m.cirugia),
        crearElemento('p', { clase: 'texto-bloque' }, [m.alergia.hay ? I.crearLineaAlergia(m.alergia.texto) : m.alergia.texto]),
        crearTablaEnPantalla(m.columnas, m.renglones.map((r) => crearElemento('tr', {}, [
          crearElemento('th', { scope: 'row', 'data-rotulo': fijas[0], texto: String(r.numero) }), celda(r.material, fijas[1]), celda(r.cantidad, fijas[2]),
          celda(r.quienPone, fijas[3]), celda(r.nota, fijas[4]), ...casillas.map((c) => celda('', c, 'impresion-casilla')),
        ]))),
        crearElemento('p', { clase: 'ejemplo-reporte-aprobacion', texto: m.aprobacion }),
        crearElemento('ul', { clase: 'ejemplo-reporte-recuadros' }, m.recuadros.map((titulo) => crearElemento('li', {}, [
          crearElemento('strong', { texto: titulo }), ` · ${m.lineasRecuadro.join(' · ')}`]))),
        crearElemento('p', { clase: 'nota', texto: m.pie }),
      ];
    }

    function crearTotales(m) {
      return [
        crearElemento('p', { clase: 'ejemplo-reporte-titulo', texto: m.titulo }),
        crearDatos(m.encabezado, null),
        crearTablaEnPantalla(m.columnas, m.renglones.map((fila) => crearFilaTexto(fila, m.columnas)), crearFilaTexto(m.total, m.columnas)),
        crearElemento('p', { clase: 'nota', texto: m.pie }),
      ];
    }

    const DIBUJOS = Object.freeze({ hojaMateriales: crearHoja, totalesHospital: crearTotales });

    // El panel «Ver un ejemplo»: título (recibe el foco), la nota, el reporte en su recuadro y «Cerrar» (el atributo de «Cerrar» lo pone cada vista)
    function crearPanelEjemplo({ tipo, nombre, hospital, modelo, cerrar }) {
      if (!Object.hasOwn(DIBUJOS, tipo)) throw new Error(`Ese reporte no se sabe dibujar: «${tipo}»`);
      const idTitulo = `ejemplo-${tipo}-titulo`;
      return crearElemento('section', { clase: 'ejemplo-reporte', id: `ejemplo-${tipo}`, 'aria-labelledby': idTitulo }, [
        crearElemento('h3', { id: idTitulo, tabindex: '-1', texto: TEXTOS_DIBUJO.ejemplo(nombre) }),
        crearElemento('p', { clase: 'nota', texto: TEXTOS_DIBUJO.notaEjemplo(hospital) }),
        crearElemento('div', { clase: 'ejemplo-reporte-papel' }, DIBUJOS[tipo](modelo)),
        crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'x', texto: 'Cerrar', atributos: cerrar })]),
      ]);
    }

    // Los totales para imprimir (#reporte-impresion): las piezas de la hoja impresa (estilos.css, @media print)
    function crearTotalesImpresos(m) {
      const fila = (valores, etiqueta) => crearElemento('tr', {}, valores.map((texto, i) => crearElemento(i === 0 ? 'th' : 'td', i === 0
        ? { scope: 'row', texto } : { clase: etiqueta, texto })));
      return [
        crearElemento('h1', { clase: 'impresion-titulo', texto: m.titulo }),
        crearElemento('dl', { clase: 'impresion-encabezado' }, m.encabezado.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })])),
        crearElemento('table', { clase: 'impresion-tabla' }, [
          crearElemento('thead', {}, [crearElemento('tr', {}, m.columnas.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
          crearElemento('tbody', {}, m.renglones.map((r) => fila(r, 'impresion-cifra'))),
          crearElemento('tfoot', {}, [fila(m.total, 'impresion-cifra')]),
        ]),
        crearElemento('p', { clase: 'impresion-pie', texto: m.pie }),
      ];
    }

    return Object.freeze({ crearPanelEjemplo, crearTotalesImpresos });
  }

  function crear(ctx) {
    const { R, E, I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, mostrarErrorCampo } = I;
    const dibujo = crearDibujo(I);
    // hospitalId: el lugar elegido (el primero al entrar). abierto: { tipo: 'cambiar' | 'fabrica' | 'ejemplo', reporte, modelo? } | null.
    // escrito: lo escrito sobrevive al repintar.
    const estadoVacio = () => ({ abierto: null, escrito: {} });
    const estado = Object.assign({ hospitalId: null }, estadoVacio());
    const tope = (clave) => ctx.D.REGLAS_QUIRO[clave] * MARGEN_DE_ESCRITURA;
    const valorDe = (id, porDefecto) => (Object.hasOwn(estado.escrito, id) ? estado.escrito[id] : porDefecto);
    const esAbierto = (tipo, reporte) => Boolean(estado.abierto) && estado.abierto.tipo === tipo && estado.abierto.reporte === reporte;
    const describirVersion = (v) => `Versión ${v.numero} · probada el ${E.formatearFecha(R.leerFechaTexto(v.probadaEl))} · aprobada por ${v.aprobadaPor}`;
    const describirDesde = (cuando) => (cuando ? R.formatearFechaConDia(R.leerMomentoTexto(cuando)) : TEXTOS.deFabrica);
    const boton = (icono, texto, atributos, clase, textoOculto) => crearBotonIconoTexto({ icono, texto, clase, textoOculto, atributos });
    const botonCancelar = () => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-reportes-accion': 'cancelar', texto: 'Cancelar' });
    const crearPorque = (id) => crearCampo({ id, etiqueta: 'Por qué', valor: valorDe(id, ''), ancho: 'completo', pista: PISTA_PORQUE,
      atributos: { maxlength: tope('maximoPorque') } });

    // ---------- Lo que se lee (lo que dice la vista se busca en lo que rige: un botón forjado no abre nada) ----------
    function elegirHospital() {
      const hospitales = ctx.listarHospitalesConReportes();
      if (!hospitales.some((h) => h.id === estado.hospitalId)) estado.hospitalId = hospitales.length ? hospitales[0].id : null;
      return hospitales;
    }
    const leerReportes = () => (estado.hospitalId ? ctx.armarReportesDe(estado.hospitalId) : null);
    function buscarFila(tipo) {
      const r = leerReportes();
      return r ? r.filas.find((f) => f.tipo === tipo) || null : null;
    }
    const buscarDeFabrica = (fila) => fila.piezas.find((p) => p.deFabrica);

    // ---------- La tabla (§8.6): una fila por tipo de reporte, con su formulario debajo si está abierto ----------
    function crearAcciones(fila) {
      const oculto = `: ${fila.nombre}`;
      const atributos = (accion, extra) => Object.assign({ 'data-reportes-accion': accion, 'data-tipo': fila.tipo }, extra || {});
      return crearElemento('td', { 'data-rotulo': COLUMNAS[3], clase: 'hospitales-acciones' }, [
        boton('pencil', 'Cambiar', atributos('cambiar'), 'boton--fila', oculto),
        boton('file-user', 'Ver un ejemplo', atributos('ejemplo', { 'aria-expanded': esAbierto('ejemplo', fila.tipo) ? 'true' : 'false' }), 'boton--fila', oculto),
        fila.pieza.deFabrica ? null : boton('rotate-ccw', 'Volver al de fábrica', atributos('fabrica'), 'boton--fila', oculto),
      ]);
    }

    function crearFilas(r) {
      return r.filas.flatMap((fila) => {
        const filas = [crearElemento('tr', { 'data-reporte': fila.tipo }, [
          crearElemento('th', { scope: 'row', 'data-rotulo': COLUMNAS[0], id: `reportes-tipo-${fila.tipo}`, tabindex: '-1', texto: fila.nombre }),
          crearElemento('td', { 'data-rotulo': COLUMNAS[1], texto: TEXTOS.imprime(fila.pieza) }),
          crearElemento('td', { 'data-rotulo': COLUMNAS[2], texto: describirDesde(fila.desde) }),
          crearAcciones(fila),
        ])];
        const formulario = esAbierto('cambiar', fila.tipo) ? crearFormReporte(r, fila) : (esAbierto('fabrica', fila.tipo) ? crearFormFabrica(r, fila) : null);
        if (formulario) {
          filas.push(crearElemento('tr', { clase: 'fila-formulario', 'data-formulario-de': fila.tipo }, [crearElemento('td', { colspan: COLUMNAS.length }, [formulario])]));
        }
        return filas;
      });
    }

    function crearFormReporte(r, fila) {
      const C = CAMPOS.reporte;
      return crearElemento('form', { id: FORMULARIOS.reporte, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `Qué imprime ${r.hospital.nombre}: ${fila.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearEleccion({ id: C.piezaId, leyenda: 'Reporte que imprime', ancho: 'completo', valor: valorDe(C.piezaId, fila.pieza.id),
            opciones: fila.piezas.map((p) => ({ valor: p.id, texto: p.nombre, origen: describirVersion(p.version) })) }),
          crearPorque(C.porque),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), boton('check', 'Guardar', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    function crearFormFabrica(r, fila) {
      return crearElemento('form', { id: FORMULARIOS.fabrica, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `Volver al de fábrica en ${r.hospital.nombre}: ${fila.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [crearPorque(CAMPOS.fabrica.porque)]),
        crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), boton('rotate-ccw', 'Volver al de fábrica', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    function crearEjemplo(r) {
      if (!estado.abierto || estado.abierto.tipo !== 'ejemplo') return null;
      const fila = r.filas.find((f) => f.tipo === estado.abierto.reporte);
      return dibujo.crearPanelEjemplo({ tipo: fila.tipo, nombre: fila.nombre, hospital: r.hospital.nombre, modelo: estado.abierto.modelo,
        cerrar: { 'data-reportes-accion': 'cerrar-ejemplo', 'data-tipo': fila.tipo } });
    }

    // Una entrada por asignación, lo más nuevo arriba: qué pasó, por qué y quién y cuándo (solo se lee)
    function crearHistorial(r) {
      if (!r.historial.length) return crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.sinHistorial });
      return crearElemento('ol', { clase: 'historial', id: 'reportes-historial' }, r.historial.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        crearElemento('p', { clase: 'historial-detalle', texto: TEXTOS.porque(e.porque) }),
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e.firma) }),
      ])));
    }

    // ---------- El segmento que pide vista_parametros_quiro.js ----------
    function crearSegmento() {
      const hospitales = elegirHospital();
      const eleccion = hospitales.length
        ? crearElemento('div', { clase: 'rejilla-campos' }, [I.crearEleccion({ id: CAMPOS.hospital, leyenda: 'Hospital o clínica', ancho: 'completo', valor: estado.hospitalId,
          opciones: hospitales.map((h) => ({ valor: h.id, texto: h.nombre })) })])
        : crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.sinLugares });
      const r = leerReportes();
      return crearElemento('div', { id: 'segmento-reportes', clase: 'catalogo-segmento' }, [
        crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'reportes-quiro-titulo' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'reportes-quiro-titulo', tabindex: '-1', texto: 'Qué reporte imprime cada lugar' }),
          crearElemento('p', { clase: 'nota', texto: TEXTOS.nota }),
          eleccion,
        ]),
        r ? crearElemento('section', { clase: 'hoja-seccion seccion-tabla', 'aria-labelledby': 'reportes-tabla-titulo' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'reportes-tabla-titulo', tabindex: '-1', texto: TEXTOS.titulo(r.hospital.nombre) }),
          crearElemento('div', { clase: 'tabla-hospitales-marco' }, [crearElemento('table', { clase: 'tabla-hospitales tabla-catalogo', id: 'reportes-quiro-tabla',
            'aria-labelledby': 'reportes-tabla-titulo' }, [
            crearElemento('thead', {}, [crearElemento('tr', {}, COLUMNAS.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
            crearElemento('tbody', {}, crearFilas(r)),
          ])]),
          crearEjemplo(r),
          crearElemento('h3', { id: 'reportes-historial-titulo', texto: TEXTOS.historial(r.hospital.nombre) }),
          crearHistorial(r),
        ].filter(Boolean)) : null,
      ].filter(Boolean));
    }

    const pintar = () => ctx.parametrosQuiro.pintar();
    const enfocar = (id) => {
      const nodo = (typeof id === 'string' ? $(id) : id) || $('titulo-parametros');
      nodo.focus();
      return nodo;
    };
    const buscarBoton = (accion, tipo) => Array.from($('parametros-cuerpo').querySelectorAll('button'))
      .find((b) => b.getAttribute('data-reportes-accion') === accion && b.getAttribute('data-tipo') === tipo) || null;

    // ---------- Abrir y cerrar (uno a la vez) ----------
    function abrir(nuevo, foco) {
      Object.assign(estado, estadoVacio(), { abierto: nuevo });
      pintar();
      return enfocar(foco());
    }

    const elegida = (id) => {
      const grupo = $(id);
      return grupo ? grupo.querySelector('input:checked') || grupo.querySelector('input') || grupo : null;
    };

    const ABRIR = Object.freeze({
      cambiar: (fila) => abrir({ tipo: 'cambiar', reporte: fila.tipo }, () => elegida(CAMPOS.reporte.piezaId)),
      fabrica: (fila) => !fila.pieza.deFabrica && abrir({ tipo: 'fabrica', reporte: fila.tipo }, () => CAMPOS.fabrica.porque),
      ejemplo: (fila) => {
        if (esAbierto('ejemplo', fila.tipo)) {
          cerrar();
          return;
        }
        const modelo = ctx.armarEjemploReporte(estado.hospitalId, fila.tipo);
        abrir({ tipo: 'ejemplo', reporte: fila.tipo, modelo }, () => `ejemplo-${fila.tipo}-titulo`);
      },
    });
    const ORIGEN = Object.freeze({ cambiar: 'cambiar', fabrica: 'fabrica', ejemplo: 'ejemplo' });

    // El foco vuelve al botón que lo abrió (si sigue en pantalla) o al título
    function cerrar() {
      const a = estado.abierto;
      Object.assign(estado, estadoVacio());
      pintar();
      enfocar((a && buscarBoton(ORIGEN[a.tipo], a.reporte)) || 'titulo-parametros');
    }

    function cambiarHospital(hospitalId) {
      Object.assign(estado, estadoVacio(), { hospitalId });
      pintar();
      enfocar(elegida(CAMPOS.hospital));
    }

    // ---------- Leer y validar (D-126: sin efectos) ----------
    const leer = (id) => ($(id) ? $(id).value : '');
    function leerReporte() {
      return { hospitalId: estado.hospitalId, tipo: estado.abierto.reporte, piezaId: I.leerEleccion(CAMPOS.reporte.piezaId), porque: leer(CAMPOS.reporte.porque) };
    }
    function leerFabrica() {
      const fila = buscarFila(estado.abierto.reporte);
      return { hospitalId: estado.hospitalId, tipo: fila.tipo, piezaId: buscarDeFabrica(fila).id, porque: leer(CAMPOS.fabrica.porque) };
    }
    // Un lugar que perdió el convenio en otra pestaña dice su error en la elección (no tiene campo propio)
    function validarReporte() {
      const errores = ctx.validarAsignacionReporte(leerReporte());
      return { ids: CAMPOS.reporte, errores: { piezaId: errores.hospitalId || errores.piezaId, porque: errores.porque } };
    }
    function validarFabrica() {
      const errores = ctx.validarAsignacionReporte(leerFabrica());
      return { ids: CAMPOS.fabrica, errores: { porque: errores.hospitalId || errores.piezaId || errores.porque } };
    }

    const VALIDADORES = Object.freeze({ 'form-reporte': validarReporte, 'form-reporte-fabrica': validarFabrica });

    // Todos los errores a la vista; el foco en el primero
    function mostrarErrores({ ids, errores }) {
      const claves = Object.keys(ids).filter((clave) => $(ids[clave]));
      claves.forEach((clave) => mostrarErrorCampo(ids[clave], errores[clave] || null));
      const primero = claves.find((clave) => errores[clave]);
      if (!primero) return false;
      enfocar(primero === 'piezaId' ? elegida(ids.piezaId) : ids[primero]);
      return true;
    }

    // ---------- Enviar: la escritura la hace app.js; si la regla lanza, se dice y no cambia nada ----------
    function hacer(datos, aviso) {
      let dicho = aviso;
      try {
        ctx.asignarReporte(datos);
      } catch (error) {
        dicho = error.message;
      }
      Object.assign(estado, estadoVacio());
      pintar();
      ctx.mostrarAvisoBreve(dicho);
      return enfocar(`reportes-tipo-${datos.tipo}`);
    }

    function enviarReporte() {
      if (mostrarErrores(validarReporte())) return;
      const datos = leerReporte();
      const r = leerReportes();
      const fila = r.filas.find((f) => f.tipo === datos.tipo);
      const pieza = fila.piezas.find((p) => p.id === datos.piezaId).nombre;
      ctx.pedirConfirmacion({
        titulo: TEXTOS.confirmarCambio(fila.nombre, r.hospital.nombre), texto: TEXTOS.textoCambio(r.hospital.nombre, pieza), accion: 'Guardar',
        alConfirmar: () => hacer(datos, TEXTOS.avisoCambio(r.hospital.nombre, pieza)),
      });
    }

    function enviarFabrica() {
      if (mostrarErrores(validarFabrica())) return;
      const datos = leerFabrica();
      const r = leerReportes();
      const pieza = buscarDeFabrica(r.filas.find((f) => f.tipo === datos.tipo)).nombre;
      ctx.pedirConfirmacion({
        titulo: TEXTOS.confirmarFabrica(pieza, r.hospital.nombre), texto: TEXTOS.textoFabrica, accion: 'Volver al de fábrica',
        alConfirmar: () => hacer(datos, TEXTOS.avisoFabrica(r.hospital.nombre, pieza)),
      });
    }

    const ENVIOS = Object.freeze({ 'form-reporte': enviarReporte, 'form-reporte-fabrica': enviarFabrica });

    // ---------- Eventos (en la pantalla de «Ajustes de QUIRO», con sus propios atributos) ----------
    const esDeReportes = (id) => [CAMPOS.reporte.piezaId, CAMPOS.reporte.porque, CAMPOS.fabrica.porque].includes(id);
    function recordarEscrito(evento) {
      const id = evento.target.name || evento.target.id;
      if (estado.abierto && esDeReportes(id)) estado.escrito[id] = evento.target.value;
    }

    function atenderClic(evento) {
      const control = evento.target.closest('button');
      if (!control || !control.dataset) return;
      const { reportesAccion, tipo } = control.dataset;
      if (reportesAccion === 'cancelar' || reportesAccion === 'cerrar-ejemplo') {
        cerrar();
        return;
      }
      if (!reportesAccion || !Object.hasOwn(ABRIR, reportesAccion)) return;
      const fila = buscarFila(tipo);
      if (fila) ABRIR[reportesAccion](fila);
    }

    function atenderCambio(evento) {
      const id = evento.target.name || evento.target.id;
      if (id === CAMPOS.hospital) {
        const valor = I.leerEleccion(CAMPOS.hospital);
        if (valor && valor !== estado.hospitalId) cambiarHospital(valor);
        return;
      }
      recordarEscrito(evento);
      I.atenderCorreccion(evento, VALIDADORES);
    }

    function conectarEventos() {
      const pantalla = $('pantalla-parametros');
      pantalla.addEventListener('click', atenderClic);
      pantalla.addEventListener('input', (evento) => {
        recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', atenderCambio);
      pantalla.addEventListener('submit', (evento) => {
        const id = evento.target.id;
        if (!estado.abierto || !Object.hasOwn(ENVIOS, id)) return;
        evento.preventDefault();
        ENVIOS[id]();
      });
    }

    // «Reiniciar maqueta», cambiar de papel o de segmento: nada abierto y otra vez el primer lugar (S18)
    function reiniciar() {
      Object.assign(estado, estadoVacio(), { hospitalId: null });
    }

    return Object.freeze({ crearSegmento, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaReportesQuiro = Object.freeze({ crear, crearDibujo });
})(typeof globalThis !== 'undefined' ? globalThis : this);
