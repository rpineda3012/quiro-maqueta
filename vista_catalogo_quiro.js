'use strict';
// «Planes y precios» y «Países e impuestos», dos segmentos de «Ajustes de QUIRO» del equipo de QUIRO (loop_040, tanda 2d;
// DISENO_CATALOGO_IDIOMA_REPORTES.md §7.1 a §7.3; D-143, D-145 a D-147, D-144, D-154). vista_parametros_quiro.js le cede el cuerpo
// del segmento (crearSegmento) y la repinta entera; esta vista atiende sus propios clics, envíos y correcciones en la misma
// pantalla, con sus propios atributos (data-catalogo-accion) para no chocar con los de los parámetros.
// Solo DOM y foco: qué vale lo deciden las reglas de catalogo_suscripcion.js (por ctx.validar*, sin efectos, D-126) y la escritura
// la hace app.js con la misma regla, que pide el permiso del equipo primero (S1) y lanza sin tocar nada. Cambiar algo = agregar una
// versión: nada se edita ni se borra (S2). Todo texto de una persona (nombres, rótulos, impuestos, porqués) entra con textContent
// (S12). Un panel abierto a la vez en toda la pantalla (patrón C-53). Sin idioma (D-157): en español (§19, C-13).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaCatalogoQuiro).

(function iniciarVistaCatalogoQuiro(raiz) {
  const CAMPOS = Object.freeze({
    precio: Object.freeze({ mensual: 'precio-mensual', anual: 'precio-anual', desde: 'precio-desde', porque: 'precio-porque' }),
    pais: Object.freeze({ paisId: 'pais-codigo', nombre: 'pais-nombre', moneda: 'pais-moneda', validacion: 'pais-validacion', rotulo: 'pais-rotulo', porque: 'pais-porque' }),
    impuesto: Object.freeze({ nombre: 'impuesto-nombre', tasa: 'impuesto-tasa', desde: 'impuesto-desde', porque: 'impuesto-porque' }),
    dejar: Object.freeze({ desde: 'dejar-desde', porque: 'dejar-porque' }),
  });
  const FORMULARIOS = Object.freeze({ precio: 'form-precio', pais: 'form-pais', impuesto: 'form-impuesto', dejar: 'form-dejar-impuesto' });
  const ESTADOS = Object.freeze({ rige: 'Rige', programada: 'Programada', reemplazada: 'Reemplazada', yaNoRige: 'Ya no rige' });
  const ANTERIORES = Object.freeze(['reemplazada', 'yaNoRige']);
  const COLUMNAS_PRECIOS = Object.freeze(['País', 'Al mes', 'Al año', 'Desde', 'Acciones']);
  const COLUMNAS_VERSIONES = Object.freeze(['Desde', 'País', 'Al mes', 'Al año', 'Estado', 'Quién y por qué']);
  const COLUMNAS_IMPUESTOS = Object.freeze(['Impuesto', 'Tasa', 'Desde', 'Estado', 'Acciones']);
  const ROTULO_SIN_PRECIO = 'Precio';
  const DE_FABRICA = 'de fábrica';
  const PISTA_PORQUE = 'Queda en el registro con su nombre, la fecha y la hora.';
  // El tope de cada casilla deja escribir de más (el doble), para que el error diga cuántos sobran en vez de cortar en silencio
  const MARGEN_DE_ESCRITURA = 2;
  const LETRAS_DEL_PAIS = 2;
  const TEXTOS = Object.freeze({
    gratis: (dias) => `${dias} días con todo, también el equipo, sin tarjeta. Al terminar, la lista queda en solo lectura y nada se borra. Los días se cambian en «Prueba y equipo».`,
    pro: 'Lo que paga el tratante, por país, en la moneda del país. Un precio nuevo rige desde el día que elija; lo ya cobrado no cambia.',
    hospitales: 'Sin precio publicado: se acuerda con cada hospital o clínica.',
    sinPrecio: 'Todavía no se vende aquí',
    otraMoneda: (moneda) => `Todavía no hay precio en ${moneda}`,
    programado: (fecha, mensual, anual) => `Desde el ${fecha}: ${mensual} al mes y ${anual} al año.`,
    notaPrecio: (pais, moneda) => `País: ${pais} · moneda: ${moneda}. Lo ya cobrado no cambia.`,
    pistaMensual: 'Sin impuestos. Por ejemplo 15 o 15,50.',
    pistaAnual: 'Sin impuestos.',
    pistaAnualHoy: (anual) => `Sin impuestos. Hoy: ${anual}.`,
    confirmarPrecio: (pais) => `¿Cambiar el precio de Pro en ${pais}?`,
    textoPrecio: (fecha, mensual, anual, impuestos) => `Desde el ${fecha}, quien contrate o renueve paga ${mensual} al mes o ${anual} al año, ${impuestos}. Lo ya cobrado no cambia.`,
    avisoPrecio: (pais, fecha) => `El precio de Pro en ${pais} rige desde el ${fecha}.`,
    sinImpuestos: (pais) => `${pais} no tiene impuestos en QUIRO.`,
    tasaProgramada: (fecha, tasa) => `Desde el ${fecha}: ${tasa} %.`,
    dejaProgramado: (fecha) => `Desde el ${fecha}: deja de cobrarse.`,
    noSeCobra: 'No se cobra',
    versiones: (n) => `Versiones anteriores (${n})`,
    confirmarMoneda: (pais) => `¿Cambiar la moneda de ${pais}?`,
    textoMoneda: (pais, moneda) => `Pro queda sin precio en ${pais} hasta que ponga uno en ${moneda}. Lo ya cobrado no cambia.`,
    avisoPaisNuevo: (pais) => `Se agregó ${pais}.`,
    avisoPais: (pais) => `Los datos de ${pais} cambiaron.`,
    confirmarImpuesto: (nombre, tasa, pais, fecha) => `¿Cobrar ${nombre} del ${tasa} % en ${pais} desde el ${fecha}?`,
    textoImpuesto: 'Se suma al precio de Pro desde ese día. Lo ya cobrado no cambia.',
    avisoImpuesto: (nombre, tasa, pais, fecha) => `${nombre} del ${tasa} % rige en ${pais} desde el ${fecha}.`,
    confirmarDejar: (nombre, pais, fecha) => `¿Dejar de cobrar ${nombre} en ${pais} desde el ${fecha}?`,
    textoDejar: 'Lo ya cobrado no cambia.',
    avisoDejar: (nombre, pais, fecha) => `${nombre} deja de cobrarse en ${pais} desde el ${fecha}.`,
  });

  function crear(ctx) {
    const { R, D, E, CS, I, $, HOY } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, mostrarErrorCampo } = I;
    // abierto: { tipo: 'precio', paisId } | { tipo: 'paisNuevo' } | { tipo: 'pais', paisId } | { tipo: 'impuestoNuevo', paisId }
    //   | { tipo: 'tasa', paisId, impuestoId } | { tipo: 'dejar', paisId, impuestoId } | null. escrito: lo escrito sobrevive al repintar.
    const estadoVacio = () => ({ abierto: null, escrito: {} });
    const estado = Object.assign({ versiones: [] }, estadoVacio());
    const limpiar = R.limpiarTexto;
    const hoyTexto = () => R.convertirFechaATexto(HOY);
    const fechaCorta = (texto) => E.formatearFecha(R.leerFechaTexto(texto));
    const fechaConDia = (texto) => R.formatearFechaConDia(R.leerFechaTexto(limpiar(texto)));
    const monedaDe = (codigo) => D.MONEDAS.find((m) => m.codigo === codigo);
    const describirMoneda = (codigo) => `${monedaDe(codigo).nombres.otros} (${codigo})`;
    const tope = (clave) => D.REGLAS_QUIRO[clave] * MARGEN_DE_ESCRITURA;
    const quienFirma = (version) => (version.firma ? version.firma.nombre : DE_FABRICA);
    const quienYPorque = (version) => (version.firma ? `${version.firma.nombre}: ${version.porque}` : 'De fábrica');
    const boton = (icono, texto, atributos, clase, textoOculto) => crearBotonIconoTexto({ icono, texto, clase, textoOculto, atributos });
    const botonCancelar = () => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-catalogo-accion': 'cancelar', texto: 'Cancelar' });
    const valorDe = (id, porDefecto) => (Object.hasOwn(estado.escrito, id) ? estado.escrito[id] : porDefecto);
    const esAbierto = (tipo, campos) => Boolean(estado.abierto) && estado.abierto.tipo === tipo && Object.entries(campos || {}).every(([k, v]) => estado.abierto[k] === v);
    const crearSeccion = (id, titulo, hijos, extra) => crearElemento('section', Object.assign({ clase: 'hoja-seccion', 'aria-labelledby': id }, extra), [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto: titulo }), ...hijos]);
    const crearTitulo3 = (id, texto) => crearElemento('h3', { id, texto });
    const crearTabla = (id, columnas, filas) => crearElemento('div', { clase: 'tabla-hospitales-marco' }, [crearElemento('table', { clase: 'tabla-hospitales tabla-catalogo', id }, [
      crearElemento('thead', {}, [crearElemento('tr', {}, columnas.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
      crearElemento('tbody', {}, filas),
    ])]);
    const crearFilaFormulario = (de, columnas, formulario) => crearElemento('tr', { clase: 'fila-formulario', 'data-formulario-de': de }, [
      crearElemento('td', { colspan: columnas }, [formulario])]);
    const crearAcciones = (hijos) => crearElemento('div', { clase: 'acciones-form' }, hijos);
    // enCompacto (hallado en la matriz, 200 %): tras dos casillas medias, «Desde» sola dejaba medio renglón libre en la rejilla compacta
    const crearFecha = (id, valor, ancho, enCompacto) => crearCampo({ id, etiqueta: 'Desde', tipo: 'date', valor: valorDe(id, valor), ancho, enCompacto,
      atributos: { min: hoyTexto() } });
    const crearPorque = (id, ancho) => crearCampo({ id, etiqueta: 'Por qué', valor: valorDe(id, ''), ancho, pista: PISTA_PORQUE,
      atributos: { maxlength: tope('maximoPorque') } });

    // ---------- «Planes y precios» (§7.2) ----------
    // «15 dólares, más IVA» · «…, más impuestos» · «…, sin impuestos»: lo que cobra hoy ese país
    function decirImpuestos(impuestos) {
      if (!impuestos.length) return 'sin impuestos';
      return `más ${impuestos.length === 1 ? impuestos[0].nombre : 'impuestos'}`;
    }

    function crearCeldaDesde(fila, moneda) {
      const celda = crearElemento('td', { 'data-rotulo': 'Desde' }, fila.estado === 'conPrecio' ? [
        crearElemento('span', { texto: `${fechaCorta(fila.desde)} · ${quienFirma(fila.mensual.version)}` })] : []);
      return agregarProgramado(celda, fila, moneda);
    }

    function agregarProgramado(celda, fila, moneda) {
      const p = fila.programado;
      if (p && p.mensual !== null && p.anual !== null) {
        celda.append(crearElemento('p', { clase: 'nota', texto: TEXTOS.programado(R.formatearFechaConDia(R.leerFechaTexto(p.desde)),
          CS.describirMonto(p.mensual, moneda), CS.describirMonto(p.anual, moneda)) }));
      }
      return celda;
    }

    function crearFilaPrecio(fila) {
      const { pais } = fila;
      const moneda = monedaDe(pais.moneda);
      const conPrecio = fila.estado === 'conPrecio';
      const sufijo = `, ${decirImpuestos(fila.impuestos)}`;
      const celdas = [crearElemento('th', { scope: 'row', 'data-rotulo': 'País', id: `planes-pais-${pais.paisId}`, tabindex: '-1', texto: pais.nombre })];
      if (conPrecio) {
        celdas.push(crearElemento('td', { 'data-rotulo': 'Al mes', texto: `${CS.describirMonto(fila.mensual.centavos, moneda)}${sufijo}` }),
          crearElemento('td', { 'data-rotulo': 'Al año', texto: `${CS.describirMonto(fila.anual.centavos, moneda)}${sufijo}` }), crearCeldaDesde(fila, moneda));
      } else {
        const texto = fila.estado === 'otraMoneda' ? TEXTOS.otraMoneda(moneda.nombres.otros) : TEXTOS.sinPrecio;
        celdas.push(agregarProgramado(crearElemento('td', { 'data-rotulo': ROTULO_SIN_PRECIO, colspan: 3 }, [crearElemento('span', { texto })]), fila, moneda));
      }
      celdas.push(crearElemento('td', { 'data-rotulo': 'Acciones', clase: 'hospitales-acciones' }, [conPrecio
        ? boton('pencil', 'Cambiar precio', { 'data-catalogo-accion': 'precio', 'data-pais': pais.paisId }, 'boton--fila', `: ${pais.nombre}`)
        : boton('plus', 'Poner precio', { 'data-catalogo-accion': 'precio', 'data-pais': pais.paisId }, 'boton--fila', `: ${pais.nombre}`)]));
      const filas = [crearElemento('tr', { 'data-pais': pais.paisId }, celdas)];
      if (esAbierto('precio', { paisId: pais.paisId })) filas.push(crearFilaFormulario(pais.paisId, COLUMNAS_PRECIOS.length, crearFormPrecio(fila)));
      return filas;
    }

    // Las dos versiones (al mes y al año) de un mismo cambio van en un renglón: mismo país, mismo «desde», misma firma y porqué (las dos
    // nacen juntas, nunca una sola: tienen el mismo estado)
    function agruparVersiones(versiones) {
      const grupos = [];
      versiones.forEach(({ version, estado: estadoVersion }) => {
        const clave = [version.paisId, version.desde, version.firma ? version.firma.cuando : '', version.porque].join('|');
        let grupo = grupos.find((g) => g.clave === clave);
        if (!grupo) {
          grupo = { clave, version, estado: estadoVersion, periodos: {} };
          grupos.push(grupo);
        }
        grupo.periodos[version.periodo] = version;
      });
      return grupos;
    }

    function crearFilasVersiones(planes) {
      const nombres = Object.fromEntries(planes.pro.filas.map((f) => [f.pais.paisId, f.pais.nombre]));
      const monto = (version) => (version ? CS.describirMonto(version.centavos, monedaDe(version.moneda)) : '');
      return agruparVersiones(planes.pro.versiones).map((g) => crearElemento('tr', {}, [
        crearElemento('td', { 'data-rotulo': 'Desde', texto: fechaCorta(g.version.desde) }),
        crearElemento('td', { 'data-rotulo': 'País', texto: nombres[g.version.paisId] || g.version.paisId }),
        crearElemento('td', { 'data-rotulo': 'Al mes', texto: monto(g.periodos.mensual) }),
        crearElemento('td', { 'data-rotulo': 'Al año', texto: monto(g.periodos.anual) }),
        crearElemento('td', { 'data-rotulo': 'Estado', texto: ESTADOS[g.estado] }),
        crearElemento('td', { 'data-rotulo': 'Quién y por qué', texto: quienYPorque(g.version) }),
      ]));
    }

    function crearPlanes() {
      const planes = ctx.armarPlanesYPrecios();
      return crearElemento('div', { id: 'segmento-planes', clase: 'catalogo-segmento' }, [
        crearSeccion('planes-gratis-titulo', 'Prueba gratis', [crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.gratis(planes.gratis.dias) })]),
        crearSeccion('planes-pro-titulo', 'Pro', [
          crearElemento('p', { clase: 'nota', texto: TEXTOS.pro }),
          crearTitulo3('planes-precios-titulo', 'Precios que rigen hoy'),
          crearTabla('planes-tabla-precios', COLUMNAS_PRECIOS, planes.pro.filas.flatMap(crearFilaPrecio)),
          crearTitulo3('planes-versiones-titulo', 'Versiones de precios'),
          crearTabla('planes-tabla-versiones', COLUMNAS_VERSIONES, crearFilasVersiones(planes)),
        ], { clase: 'hoja-seccion seccion-tabla' }),
        crearSeccion('planes-hospitales-titulo', 'Para hospitales y clínicas', [crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.hospitales })]),
      ]);
    }

    function crearFormPrecio(fila) {
      const { pais } = fila;
      const moneda = monedaDe(pais.moneda);
      const C = CAMPOS.precio;
      const pistaAnual = fila.estado === 'conPrecio' ? TEXTOS.pistaAnualHoy(CS.describirMonto(fila.anual.centavos, moneda)) : TEXTOS.pistaAnual;
      const monto = (id, etiqueta, pista) => crearCampo({ id, etiqueta, valor: valorDe(id, ''), ancho: 'medio', pista, atributos: { inputmode: 'decimal', maxlength: 12 } });
      return crearElemento('form', { id: FORMULARIOS.precio, clase: 'formulario-ficha formulario-fila', novalidate: true, 'aria-label': `Precio de Pro en ${pais.nombre}` }, [
        crearElemento('p', { clase: 'nota', texto: TEXTOS.notaPrecio(pais.nombre, moneda.nombres.otros) }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          monto(C.mensual, 'Precio al mes', TEXTOS.pistaMensual),
          monto(C.anual, 'Precio al año', pistaAnual),
          crearFecha(C.desde, hoyTexto(), 'medio', 'entero'),
          crearPorque(C.porque, 'completo'),
        ]),
        crearAcciones([botonCancelar(), boton('check', 'Guardar precio', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // ---------- «Países e impuestos» (§7.3; sin idioma, C-13) ----------
    function crearDatosPais(pais) {
      const validacion = CS.VALIDACIONES_DOCUMENTO[pais.documento.validacion];
      const filas = [['Moneda', describirMoneda(pais.moneda)], ['Documento de identidad', `${pais.documento.rotulo} · ${validacion.detalle}`],
        ['Rige desde', `${fechaCorta(pais.desde)} · ${quienFirma(pais)}`]];
      return crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    }

    // Un renglón por impuesto: lo que rige hoy (o, si todavía no rige, lo programado) y lo programado después como nota
    function agruparImpuestos(lista) {
      const ids = [...new Set(lista.map((x) => x.version.impuestoId))];
      return ids.map((impuestoId) => {
        const delImpuesto = lista.filter((x) => x.version.impuestoId === impuestoId);
        const principal = delImpuesto.find((x) => x.estado === 'rige') || delImpuesto[0];
        const despues = delImpuesto.filter((x) => x !== principal).sort((a, b) => (a.version.desde < b.version.desde ? -1 : 1));
        return { impuestoId, principal, despues };
      });
    }

    const decirTasa = (version) => (version.cobra ? `${CS.formatearTasa(version.tasa)} %` : TEXTOS.noSeCobra);
    const decirDespues = (version) => {
      const fecha = R.formatearFechaConDia(R.leerFechaTexto(version.desde));
      return version.cobra ? TEXTOS.tasaProgramada(fecha, CS.formatearTasa(version.tasa)) : TEXTOS.dejaProgramado(fecha);
    };

    function crearFilasImpuesto(pais, grupo) {
      const v = grupo.principal.version;
      const atributos = (accion) => ({ 'data-catalogo-accion': accion, 'data-impuesto': grupo.impuestoId, 'data-pais': pais.paisId });
      const fila = crearElemento('tr', { 'data-impuesto': grupo.impuestoId }, [
        crearElemento('th', { scope: 'row', 'data-rotulo': 'Impuesto', texto: v.nombre }),
        crearElemento('td', { 'data-rotulo': 'Tasa', texto: decirTasa(v) }),
        crearElemento('td', { 'data-rotulo': 'Desde' }, [crearElemento('span', { texto: fechaCorta(v.desde) }),
          ...grupo.despues.map((x) => crearElemento('p', { clase: 'nota', texto: decirDespues(x.version) }))]),
        crearElemento('td', { 'data-rotulo': 'Estado', texto: ESTADOS[grupo.principal.estado] }),
        crearElemento('td', { 'data-rotulo': 'Acciones', clase: 'hospitales-acciones' }, [
          // loop_044, CR-14 (Q-2 de loop_040): la fecha distingue dos impuestos con el mismo nombre
          boton('pencil', 'Cambiar la tasa', atributos('cambiar-tasa'), 'boton--fila', `: ${v.nombre} desde el ${fechaCorta(v.desde)}`),
          boton('x', 'Dejar de cobrarlo', atributos('dejar-impuesto'), 'boton--fila', `: ${v.nombre} desde el ${fechaCorta(v.desde)}`),
        ]),
      ]);
      const filas = [fila];
      if (esAbierto('tasa', { impuestoId: grupo.impuestoId })) filas.push(crearFilaFormulario(grupo.impuestoId, COLUMNAS_IMPUESTOS.length, crearFormImpuesto(pais, v)));
      if (esAbierto('dejar', { impuestoId: grupo.impuestoId })) filas.push(crearFilaFormulario(grupo.impuestoId, COLUMNAS_IMPUESTOS.length, crearFormDejar(pais, v)));
      return filas;
    }

    function crearImpuestos(entrada) {
      const { pais } = entrada;
      if (!entrada.impuestos.length) return crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.sinImpuestos(pais.nombre) });
      return crearTabla(`pais-${pais.paisId}-impuestos`, COLUMNAS_IMPUESTOS, agruparImpuestos(entrada.impuestos).flatMap((g) => crearFilasImpuesto(pais, g)));
    }

    function describirVersion(version) {
      if (Object.hasOwn(version, 'impuestoId')) {
        return version.cobra ? `${fechaCorta(version.desde)}: ${version.nombre} del ${CS.formatearTasa(version.tasa)} %` : `${fechaCorta(version.desde)}: ${version.nombre} deja de cobrarse`;
      }
      return `${fechaCorta(version.desde)}: ${version.nombre} · ${describirMoneda(version.moneda)} · ${version.documento.rotulo}`;
    }

    // «Versiones anteriores»: las que ya no rigen o se reemplazaron (las que rigen y las programadas ya se ven arriba)
    function crearVersionesAnteriores(entrada) {
      const { paisId } = entrada.pais;
      const anteriores = entrada.versiones.filter((x) => ANTERIORES.includes(x.estado));
      if (!anteriores.length) return [];
      const abierta = estado.versiones.includes(paisId);
      const idLista = `pais-${paisId}-versiones`;
      return [
        crearElemento('button', { type: 'button', clase: 'boton boton--secundario boton--fila', 'data-catalogo-accion': 'versiones', 'data-pais': paisId,
          'aria-expanded': abierta ? 'true' : 'false', 'aria-controls': idLista, texto: TEXTOS.versiones(anteriores.length) }),
        abierta ? crearElemento('ol', { clase: 'historial', id: idLista }, anteriores.map(({ version, estado: estadoVersion }) => crearElemento('li', { clase: 'historial-entrada' }, [
          crearElemento('p', { clase: 'historial-que', texto: describirVersion(version) }),
          crearElemento('p', { clase: 'historial-firma', texto: `${ESTADOS[estadoVersion]} · ${quienYPorque(version)}` }),
        ]))) : null,
      ];
    }

    function crearPais(entrada) {
      const { pais } = entrada;
      const id = `pais-${pais.paisId}-titulo`;
      const agregarAbierto = esAbierto('impuestoNuevo', { paisId: pais.paisId });
      return crearSeccion(id, pais.nombre, [
        crearDatosPais(pais),
        crearElemento('div', { clase: 'catalogo-acciones' }, [boton('pencil', 'Cambiar datos del país', { 'data-catalogo-accion': 'cambiar-pais', 'data-pais': pais.paisId },
          'boton--fila', `: ${pais.nombre}`)]),
        esAbierto('pais', { paisId: pais.paisId }) ? crearFormPais(pais) : null,
        crearTitulo3(`pais-${pais.paisId}-impuestos-titulo`, 'Impuestos'),
        crearImpuestos(entrada),
        crearElemento('div', { clase: 'catalogo-acciones' }, [boton('plus', 'Agregar un impuesto', { 'data-catalogo-accion': 'agregar-impuesto', 'data-pais': pais.paisId,
          'aria-expanded': agregarAbierto ? 'true' : 'false', 'aria-controls': agregarAbierto ? FORMULARIOS.impuesto : null }, 'boton--fila', `: ${pais.nombre}`)]),
        agregarAbierto ? crearFormImpuesto(pais, null) : null,
        ...crearVersionesAnteriores(entrada),
      ].filter(Boolean), { clase: 'hoja-seccion seccion-tabla catalogo-pais', 'data-pais': pais.paisId });
    }

    function crearPaises() {
      const abierto = esAbierto('paisNuevo');
      return crearElemento('div', { id: 'segmento-paises', clase: 'catalogo-segmento' }, [
        crearElemento('div', { clase: 'catalogo-acciones' }, [boton('plus', 'Agregar un país', { 'data-catalogo-accion': 'agregar-pais',
          'aria-expanded': abierto ? 'true' : 'false', 'aria-controls': abierto ? FORMULARIOS.pais : null })]),
        abierto ? crearElemento('div', { clase: 'panel-catalogo' }, [crearFormPais(null)]) : null,
        ...ctx.armarPaisesEImpuestos().map(crearPais),
      ].filter(Boolean));
    }

    // Agregar (pais = null): con las 2 letras; cambiar: con lo que rige (§13.2 rehecho, C-13)
    function crearFormPais(pais) {
      const C = CAMPOS.pais;
      const agregar = !pais;
      const vigente = pais || { nombre: '', moneda: '', documento: { rotulo: '', validacion: '' } };
      const monedas = D.MONEDAS.map((m) => ({ valor: m.codigo, texto: describirMoneda(m.codigo) }));
      const validaciones = Object.entries(CS.VALIDACIONES_DOCUMENTO).map(([valor, v]) => ({ valor, texto: v.nombre }));
      return crearElemento('form', { id: FORMULARIOS.pais, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': agregar ? 'Agregar un país' : `Cambiar datos de ${pais.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          agregar ? crearCampo({ id: C.paisId, etiqueta: 'Las 2 letras del país', valor: valorDe(C.paisId, ''), ancho: 'medio', pista: 'Como EC o PE.',
            atributos: { maxlength: LETRAS_DEL_PAIS * MARGEN_DE_ESCRITURA, autocapitalize: 'characters', spellcheck: 'false' } }) : null,
          // Al agregar, en compacto va a medias junto a las 2 letras (hallado en la matriz, 200 %); al cambiar va solo y a lo ancho
          crearCampo({ id: C.nombre, etiqueta: 'Nombre del país', valor: valorDe(C.nombre, vigente.nombre), ancho: agregar ? 'amplio' : 'completo',
            enCompacto: agregar ? 'mitad' : null, atributos: { maxlength: tope('maximoNombrePais') } }),
          I.crearEleccion({ id: C.moneda, leyenda: 'Moneda', valor: valorDe(C.moneda, vigente.moneda), ancho: 'completo', opciones: monedas }),
          I.crearEleccion({ id: C.validacion, leyenda: 'Cómo se revisa el documento', valor: valorDe(C.validacion, vigente.documento.validacion), ancho: 'completo',
            opciones: validaciones }),
          crearCampo({ id: C.rotulo, etiqueta: 'Nombre del documento', valor: valorDe(C.rotulo, vigente.documento.rotulo), ancho: 'largo', pista: 'Como sale en el documento: Cédula, DNI.',
            atributos: { maxlength: tope('maximoRotuloDocumento') } }),
          crearPorque(C.porque, 'largo'),
        ].filter(Boolean)),
        crearAcciones([botonCancelar(), boton('check', agregar ? 'Agregar el país' : 'Guardar los datos', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // Agregar (impuesto = null): con el nombre; cambiar la tasa: solo tasa, desde y porqué
    function crearFormImpuesto(pais, impuesto) {
      const C = CAMPOS.impuesto;
      const agregar = !impuesto;
      const ancho = agregar ? 'medio' : 'largo';
      return crearElemento('form', { id: FORMULARIOS.impuesto, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': agregar ? `Agregar un impuesto en ${pais.nombre}` : `Cambiar la tasa de ${impuesto.nombre} en ${pais.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          agregar ? crearCampo({ id: C.nombre, etiqueta: 'Nombre del impuesto', valor: valorDe(C.nombre, ''), ancho: 'medio', pista: 'Como sale en la factura: IVA.',
            atributos: { maxlength: tope('maximoNombreImpuesto') } }) : null,
          crearCampo({ id: C.tasa, etiqueta: 'Tasa, en %', valor: valorDe(C.tasa, ''), ancho, pista: 'Por ejemplo 15 o 10,5.', atributos: { inputmode: 'decimal', maxlength: 8 } }),
          crearFecha(C.desde, hoyTexto(), ancho, agregar ? 'entero' : null),
          crearPorque(C.porque, 'completo'),
        ].filter(Boolean)),
        crearAcciones([botonCancelar(), boton('check', 'Guardar impuesto', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    function crearFormDejar(pais, impuesto) {
      const C = CAMPOS.dejar;
      return crearElemento('form', { id: FORMULARIOS.dejar, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `Dejar de cobrar ${impuesto.nombre} en ${pais.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [crearFecha(C.desde, hoyTexto(), 'largo'), crearPorque(C.porque, 'largo')]),
        crearAcciones([botonCancelar(), boton('x', 'Dejar de cobrarlo', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // ---------- El segmento que pide vista_parametros_quiro.js ----------
    const SEGMENTOS = Object.freeze({ planes: crearPlanes, paises: crearPaises });
    function crearSegmento(ver) {
      if (!Object.hasOwn(SEGMENTOS, ver)) throw new Error(`Ese segmento no es del catálogo: «${ver}»`);
      return SEGMENTOS[ver]();
    }

    const pintar = () => ctx.parametrosQuiro.pintar();
    const enfocar = (id) => {
      const nodo = $(id) || $('titulo-parametros');
      nodo.focus();
      return nodo;
    };

    // ---------- Lo que se abre y se busca (lo que dice la vista se busca en lo que rige: un botón forjado no abre nada) ----------
    const buscarFila = (paisId) => ctx.armarPlanesYPrecios().pro.filas.find((f) => f.pais.paisId === paisId) || null;
    const buscarPaisEntrada = (paisId) => ctx.armarPaisesEImpuestos().find((x) => x.pais.paisId === paisId) || null;
    function buscarImpuesto(paisId, impuestoId) {
      const entrada = buscarPaisEntrada(paisId);
      const grupo = entrada ? agruparImpuestos(entrada.impuestos).find((g) => g.impuestoId === impuestoId) : null;
      return grupo ? { pais: entrada.pais, impuesto: grupo.principal.version } : null;
    }

    function abrir(nuevo, foco) {
      Object.assign(estado, estadoVacio(), { abierto: nuevo });
      pintar();
      enfocar(foco);
    }

    const ABRIR = Object.freeze({
      precio: ({ pais }) => buscarFila(pais) && abrir({ tipo: 'precio', paisId: pais }, CAMPOS.precio.mensual),
      'agregar-pais': () => abrir({ tipo: 'paisNuevo' }, CAMPOS.pais.paisId),
      'cambiar-pais': ({ pais }) => buscarPaisEntrada(pais) && abrir({ tipo: 'pais', paisId: pais }, CAMPOS.pais.nombre),
      'agregar-impuesto': ({ pais }) => buscarPaisEntrada(pais) && abrir({ tipo: 'impuestoNuevo', paisId: pais }, CAMPOS.impuesto.nombre),
      'cambiar-tasa': ({ pais, impuesto }) => buscarImpuesto(pais, impuesto) && abrir({ tipo: 'tasa', paisId: pais, impuestoId: impuesto }, CAMPOS.impuesto.tasa),
      'dejar-impuesto': ({ pais, impuesto }) => buscarImpuesto(pais, impuesto) && abrir({ tipo: 'dejar', paisId: pais, impuestoId: impuesto }, CAMPOS.dejar.desde),
    });

    const buscarBoton = (cumple) => Array.from($('parametros-cuerpo').querySelectorAll('button')).find(cumple) || null;
    const ORIGEN = Object.freeze({ precio: 'precio', paisNuevo: 'agregar-pais', pais: 'cambiar-pais', impuestoNuevo: 'agregar-impuesto', tasa: 'cambiar-tasa', dejar: 'dejar-impuesto' });

    // El foco vuelve al botón que lo abrió (si sigue en pantalla) o al título
    function cerrar() {
      const a = estado.abierto;
      Object.assign(estado, estadoVacio());
      pintar();
      const origen = a ? buscarBoton((b) => b.getAttribute('data-catalogo-accion') === ORIGEN[a.tipo]
        && (!a.paisId || b.getAttribute('data-pais') === a.paisId) && (!a.impuestoId || b.getAttribute('data-impuesto') === a.impuestoId)) : null;
      if (origen) origen.focus();
      else enfocar('titulo-parametros');
    }

    function alternarVersiones(paisId) {
      if (!buscarPaisEntrada(paisId)) return;
      estado.versiones = estado.versiones.includes(paisId) ? estado.versiones.filter((p) => p !== paisId) : [...estado.versiones, paisId];
      pintar();
      const toggle = buscarBoton((b) => b.getAttribute('data-catalogo-accion') === 'versiones' && b.getAttribute('data-pais') === paisId);
      if (toggle) toggle.focus();
    }

    // ---------- Leer y validar (D-126: sin efectos) ----------
    const leer = (id) => ($(id) ? $(id).value : '');
    const leerCampos = (campos) => Object.fromEntries(Object.entries(campos).map(([clave, id]) => [clave, leer(id)]));

    function leerPrecio() {
      return Object.assign({ paisId: estado.abierto.paisId }, leerCampos(CAMPOS.precio));
    }
    function leerPais() {
      const C = CAMPOS.pais;
      const datos = { nombre: leer(C.nombre), moneda: I.leerEleccion(C.moneda), validacion: I.leerEleccion(C.validacion), rotulo: leer(C.rotulo), porque: leer(C.porque) };
      return Object.assign({ paisId: estado.abierto.tipo === 'paisNuevo' ? leer(C.paisId) : estado.abierto.paisId }, datos);
    }
    function leerImpuesto() {
      const a = estado.abierto;
      const datos = leerCampos(CAMPOS.impuesto);
      if (a.tipo === 'impuestoNuevo') return Object.assign({ paisId: a.paisId }, datos);
      return { impuestoId: a.impuestoId, tasa: datos.tasa, desde: datos.desde, porque: datos.porque };
    }
    function leerDejar() {
      return Object.assign({ impuestoId: estado.abierto.impuestoId }, leerCampos(CAMPOS.dejar));
    }

    const validarPrecio = () => ({ ids: CAMPOS.precio, errores: ctx.validarPrecio(leerPrecio()) });
    const validarPais = () => ({ ids: CAMPOS.pais, errores: estado.abierto.tipo === 'paisNuevo' ? ctx.validarPaisNuevo(leerPais()) : ctx.validarCambioPais(leerPais()) });
    const validarImpuesto = () => ({ ids: CAMPOS.impuesto, errores: estado.abierto.tipo === 'impuestoNuevo' ? ctx.validarImpuestoNuevo(leerImpuesto()) : ctx.validarCambioTasa(leerImpuesto()) });
    const validarDejar = () => ({ ids: CAMPOS.dejar, errores: ctx.validarDejarDeCobrar(leerDejar()) });

    const VALIDADORES = Object.freeze({
      'form-precio': validarPrecio,
      'form-pais': validarPais,
      'form-impuesto': validarImpuesto,
      'form-dejar-impuesto': validarDejar,
    });

    // Todos los errores a la vista (los de campos que están en pantalla); el foco en el primero
    function mostrarErrores({ ids, errores }) {
      const enPantalla = Object.keys(ids).filter((clave) => $(ids[clave]));
      enPantalla.forEach((clave) => mostrarErrorCampo(ids[clave], errores[clave] || null));
      const primero = enPantalla.find((clave) => errores[clave]);
      if (!primero) return false;
      $(ids[primero]).focus();
      return true;
    }

    // ---------- Enviar: la escritura la hace app.js; si la regla lanza, se dice y no cambia nada ----------
    function hacer(accion, aviso, foco) {
      let dicho = aviso;
      try {
        accion();
      } catch (error) {
        dicho = error.message;
      }
      Object.assign(estado, estadoVacio());
      pintar();
      ctx.mostrarAvisoBreve(dicho);
      return enfocar(foco);
    }

    function enviarPrecio() {
      if (mostrarErrores(validarPrecio())) return;
      const datos = leerPrecio();
      const fila = buscarFila(datos.paisId);
      const moneda = monedaDe(fila.pais.moneda);
      const monto = (texto) => CS.describirMonto(CS.leerMonto(texto, moneda).centavos, moneda);
      const fecha = fechaConDia(datos.desde);
      ctx.pedirConfirmacion({
        titulo: TEXTOS.confirmarPrecio(fila.pais.nombre),
        texto: TEXTOS.textoPrecio(fecha, monto(datos.mensual), monto(datos.anual), fila.impuestos.length ? 'más impuestos' : 'sin impuestos'),
        accion: 'Guardar precio',
        alConfirmar: () => hacer(() => ctx.cambiarPrecio(datos), TEXTOS.avisoPrecio(fila.pais.nombre, fecha), `planes-pais-${datos.paisId}`),
      });
    }

    function enviarPais() {
      if (mostrarErrores(validarPais())) return;
      const datos = leerPais();
      const nombre = limpiar(datos.nombre);
      if (estado.abierto.tipo === 'paisNuevo') {
        hacer(() => ctx.agregarPais(datos), TEXTOS.avisoPaisNuevo(nombre), `pais-${limpiar(datos.paisId).toUpperCase()}-titulo`);
        return;
      }
      const guardar = () => hacer(() => ctx.cambiarDatosPais(datos), TEXTOS.avisoPais(nombre), `pais-${datos.paisId}-titulo`);
      const vigente = buscarPaisEntrada(datos.paisId).pais;
      // Cambiar la moneda no convierte los precios (fila 5 de §4.3): se confirma; lo demás se cambia otra vez si hace falta
      if (datos.moneda === vigente.moneda) {
        guardar();
        return;
      }
      ctx.pedirConfirmacion({ titulo: TEXTOS.confirmarMoneda(vigente.nombre), texto: TEXTOS.textoMoneda(vigente.nombre, monedaDe(datos.moneda).nombres.otros),
        accion: 'Cambiar la moneda', alConfirmar: guardar });
    }

    function enviarImpuesto() {
      if (mostrarErrores(validarImpuesto())) return;
      const a = estado.abierto;
      const datos = leerImpuesto();
      const pais = buscarPaisEntrada(a.paisId).pais;
      const nombre = a.tipo === 'impuestoNuevo' ? limpiar(datos.nombre) : buscarImpuesto(a.paisId, a.impuestoId).impuesto.nombre;
      const tasa = CS.formatearTasa(CS.leerTasa(datos.tasa, D.REGLAS_QUIRO).tasa);
      const fecha = fechaConDia(datos.desde);
      const escribir = a.tipo === 'impuestoNuevo' ? () => ctx.agregarImpuesto(datos) : () => ctx.cambiarTasa(datos);
      ctx.pedirConfirmacion({
        titulo: TEXTOS.confirmarImpuesto(nombre, tasa, pais.nombre, fecha), texto: TEXTOS.textoImpuesto, accion: 'Guardar impuesto',
        alConfirmar: () => hacer(escribir, TEXTOS.avisoImpuesto(nombre, tasa, pais.nombre, fecha), `pais-${pais.paisId}-titulo`),
      });
    }

    function enviarDejar() {
      if (mostrarErrores(validarDejar())) return;
      const a = estado.abierto;
      const datos = leerDejar();
      const { pais, impuesto } = buscarImpuesto(a.paisId, a.impuestoId);
      const fecha = fechaConDia(datos.desde);
      ctx.pedirConfirmacion({
        titulo: TEXTOS.confirmarDejar(impuesto.nombre, pais.nombre, fecha), texto: TEXTOS.textoDejar, accion: 'Dejar de cobrarlo',
        alConfirmar: () => hacer(() => ctx.dejarDeCobrarImpuesto(datos), TEXTOS.avisoDejar(impuesto.nombre, pais.nombre, fecha), `pais-${pais.paisId}-titulo`),
      });
    }

    const ENVIOS = Object.freeze({ 'form-precio': enviarPrecio, 'form-pais': enviarPais, 'form-impuesto': enviarImpuesto, 'form-dejar-impuesto': enviarDejar });

    // ---------- Eventos (en la pantalla de «Ajustes de QUIRO», con sus propios atributos) ----------
    const esDelCatalogo = (id) => Object.values(CAMPOS).some((campos) => Object.values(campos).includes(id));
    function recordarEscrito(evento) {
      const id = evento.target.name || evento.target.id;
      if (estado.abierto && esDelCatalogo(id)) estado.escrito[id] = evento.target.value;
    }

    function atenderClic(evento) {
      const control = evento.target.closest('button');
      if (!control || !control.dataset) return;
      const { catalogoAccion, pais, impuesto } = control.dataset;
      if (catalogoAccion === 'cancelar') cerrar();
      else if (catalogoAccion === 'versiones') alternarVersiones(pais);
      else if (catalogoAccion && Object.hasOwn(ABRIR, catalogoAccion)) ABRIR[catalogoAccion]({ pais, impuesto });
    }

    function conectarEventos() {
      const pantalla = $('pantalla-parametros');
      pantalla.addEventListener('click', atenderClic);
      // loop_040, corrección 3c (D-144; §19, C-57): «Se lee:» sigue a la fecha, como en vista_ajustes.js
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
        recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
        recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        const id = evento.target.id;
        if (!estado.abierto || !Object.hasOwn(ENVIOS, id)) return;
        evento.preventDefault();
        ENVIOS[id]();
      });
    }

    function reiniciar() {
      Object.assign(estado, estadoVacio(), { versiones: [] });
    }

    return Object.freeze({ crearSegmento, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaCatalogoQuiro = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
