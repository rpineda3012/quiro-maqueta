'use strict';
// Pantalla #reportes, «Reportes» de quien administra el hospital (loop_035, DISENO_ADMINISTRADOR_HOSPITAL.md §6.2 y §6.3;
// D-107 (4), D-108 (3) y (4), D-121 (4)): los totales de las listas confirmadas del hospital con la cifra de QUIRO y el
// detalle por paciente de una lista, de solo lectura, que se abre después de un aviso y queda registrado cada vez.
// Solo DOM y foco: qué listas y qué cifras se ven lo decide reportes.js (armarPantallaReportes, del hospital que la persona
// administra según lo guardado: B1); abrir el detalle lo escribe app.js con la regla (RP.abrirDetalle: permiso, filas y
// registro en un paso, B3). El detalle muestra solo las columnas de RP.CAMPOS_DETALLE (B2) y no tiene controles por fila.
// Cambiar de pantalla lo cierra (reiniciar): volver a verlo pide abrirlo y registrarlo otra vez.
// loop_040, tanda 2f (DISENO_CATALOGO_IDIOMA_REPORTES.md §8.6, §8.7; D-151, D-040-5; S8, S10): «Reportes de su hospital», arriba de los totales: qué
// imprime cada reporte (el nombre que eligió el equipo de QUIRO; nunca código ni el id de una pieza), «Ver un ejemplo» con datos inventados,
// «Imprimir» los totales con su pieza y «Pedir un reporte» (un pedido más al equipo). El hospital es el que administra según lo guardado: app.js lo
// toma de armarPantallaReportes y la vista nunca lo dice. Lo impreso sale en español (D-157).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaReportes).

(function iniciarVistaReportes(raiz) {
  const AVISO_REGISTRO = 'Abrir el detalle queda registrado a su nombre: quién, cuándo, qué y desde dónde. Nadie lo borra.';
  // loop_040, tanda 2f (§8.6, §8.7)
  const COLUMNAS_SUYOS = Object.freeze(['Reporte', 'Imprime', 'Acciones']);
  const CLASE_IMPRESION = 'imprimiendo-reporte';
  const BOTON_PEDIR = 'reportes-pedir';
  const FORM_PEDIR = 'form-pedir-reporte';
  const CAMPO_PEDIR = 'pedir-reporte-detalle';
  const TEXTOS_SUYOS = Object.freeze({
    nota: (hospital) => `Los reportes que imprime ${hospital}. Para uno nuevo o un cambio, pídalo al equipo de QUIRO.`,
    notaPedir: 'Cuente qué reporte necesita o qué cambiaría. El equipo de QUIRO lo prepara y se lo cuenta en «Sus pedidos a QUIRO».',
    pistaPedir: 'Por ejemplo: la hoja de materiales con el código del formulario del hospital. No escriba datos de pacientes.',
  });

  function crear(ctx) {
    const { R, RP, I, $ } = ctx;
    // loop_040, tanda 2e (RP-I1): las columnas de cifras salen de reportes.js (las mismas que imprime la pieza); «Detalle» es solo de la pantalla
    const COLUMNAS = Object.freeze([...RP.COLUMNAS_TOTALES, 'Detalle']);
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, mostrarErrorCampo } = I;
    // avisoListaId: la lista con el aviso «queda registrado» abierto; detalle: { listaId, nombre, filas } ya registrado.
    // loop_040, tanda 2f: ejemplo: { tipo, modelo } abierto; pidiendo: «Pedir un reporte» abierto, con lo escrito en detallePedido
    const estado = { avisoListaId: null, detalle: null, pantalla: null, ejemplo: null, pidiendo: false, detallePedido: '' };
    const fecha = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
    const plural = (n, una, varias) => (n === 1 ? una : varias.replace('{n}', String(n)));
    const buscarFila = (listaId) => (estado.pantalla ? estado.pantalla.filas.find((f) => f.listaId === listaId) || null : null);

    // ---------- Banda: título, «?», la nota y, en el piloto, la cuenta regresiva (solo para quien administra, D-121 (4)) ----------
    function pintarBanda(p) {
      const c = p.hospital.convenio;
      $('banda-reportes').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-reportes', tabindex: '-1' }, ['Reportes', crearBotonAyuda('reportes', 'reportes')]),
        crearElemento('p', { clase: 'nota-pagina', id: 'reportes-nota',
          texto: `Totales de las listas confirmadas de ${p.hospital.nombre}. El detalle por paciente se ve sin modificar y cada vez que se abre queda registrado.` }),
        c.tipo === 'piloto' ? crearElemento('p', { clase: 'nota-pagina', id: 'reportes-piloto',
          texto: `Piloto: termina el ${fecha(c.terminaEl)} (${plural(c.diasQuedan, 'queda 1 día', 'quedan {n} días')}).` }) : null,
      ])]));
    }

    // ---------- «Totales por lista» (§6.2) ----------
    // data-rotulo: con poco ancho cada fila pasa a tarjeta y cada celda dice su columna (estilos.css)
    const celdasCifras = (enEspera, m1) => [enEspera, m1.total, m1.operadas, m1.perdidas, RP.describirEvitables(m1), m1.porConfirmar]
      .map((v, i) => crearElemento('td', { clase: 'reportes-cifra', 'data-rotulo': COLUMNAS[i + 1], texto: String(v) }));

    function crearFila(f) {
      return crearElemento('tr', { 'data-lista': f.listaId }, [
        crearElemento('th', { scope: 'row', 'data-rotulo': COLUMNAS[0] }, [crearElemento('span', {}, [crearElemento('strong', { texto: f.servicio }), ` · ${f.titular || 'sin tratante a cargo'}`])]),
        ...celdasCifras(f.enEspera, f.m1),
        crearElemento('td', { clase: 'reportes-accion' }, [crearBotonIconoTexto({ icono: 'file-user', texto: 'Ver el detalle por paciente', clase: 'boton--fila',
          textoOculto: `: ${f.nombre}`, atributos: { 'data-ver-detalle': f.listaId, 'aria-expanded': estado.avisoListaId === f.listaId ? 'true' : 'false' } })]),
      ]);
    }

    // El aviso antes de abrir (D-107 (4)), en la fila que sigue a la de su lista
    function crearAviso(f) {
      return crearElemento('tr', { clase: 'reportes-aviso', 'data-aviso-lista': f.listaId }, [crearElemento('td', { colspan: String(COLUMNAS.length) }, [
        crearElemento('p', { clase: 'texto-bloque', id: `reportes-aviso-${f.listaId}`, texto: AVISO_REGISTRO }),
        crearElemento('div', { clase: 'acciones-bloque' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-detalle': f.listaId, texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'folder-open', texto: 'Abrir el detalle', clase: 'boton--principal', textoOculto: `: ${f.nombre}`,
            atributos: { 'data-abrir-detalle': f.listaId, 'aria-describedby': `reportes-aviso-${f.listaId}` } }),
        ]),
      ])]);
    }

    function crearTotales(p) {
      if (!p.filas.length) return crearElemento('p', { clase: 'texto-bloque', texto: 'Todavía no hay listas confirmadas.' });
      return crearElemento('div', { clase: 'tabla-reportes-marco' }, [crearElemento('table', { clase: 'tabla-reportes', id: 'reportes-totales', 'aria-labelledby': 'reportes-totales-titulo' }, [
        crearElemento('thead', {}, [crearElemento('tr', {}, COLUMNAS.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
        crearElemento('tbody', {}, p.filas.flatMap((f) => [crearFila(f), estado.avisoListaId === f.listaId ? crearAviso(f) : null].filter(Boolean))),
        crearElemento('tfoot', {}, [crearElemento('tr', {}, [crearElemento('th', { scope: 'row', texto: 'Todo el hospital' }), ...celdasCifras(p.total.enEspera, p.total.m1),
          crearElemento('td', { clase: 'reportes-accion' })])]),
      ])]);
    }

    // ---------- «Detalle por paciente de <lista>» (§6.2): solo lectura, solo los campos de la lista blanca (B2) ----------
    function crearDetalle(d) {
      const campos = RP.CAMPOS_DETALLE;
      const tabla = d.filas.length
        ? crearElemento('div', { clase: 'tabla-reportes-marco' }, [crearElemento('table', { clase: 'tabla-reportes tabla-reportes--detalle', 'aria-labelledby': 'reporte-detalle-titulo' }, [
          crearElemento('thead', {}, [crearElemento('tr', {}, campos.map((c) => crearElemento('th', { scope: 'col', texto: c.rotulo })))]),
          crearElemento('tbody', {}, d.filas.map((fila) => crearElemento('tr', {}, campos.map((c, i) => crearElemento(i === 0 ? 'th' : 'td', i === 0
            ? { scope: 'row', 'data-rotulo': c.rotulo, texto: fila[c.clave] } : { 'data-rotulo': c.rotulo, texto: fila[c.clave] }))))),
        ])])
        : crearElemento('p', { clase: 'texto-bloque', texto: 'Esta lista no tiene pacientes.' });
      return crearElemento('section', { clase: 'hoja-seccion seccion-tabla', id: 'reporte-detalle', 'aria-labelledby': 'reporte-detalle-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'reporte-detalle-titulo', tabindex: '-1', texto: `Detalle por paciente de ${d.nombre}` }),
        crearElemento('p', { clase: 'nota', texto: 'Solo lectura. Su apertura quedó en el registro de accesos de «Administración».' }),
        tabla,
        crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'x', texto: 'Cerrar el detalle', atributos: { 'data-cerrar-detalle': d.listaId } })]),
      ]);
    }

    // ---------- loop_040, tanda 2f (§8.6): «Reportes de su hospital» ----------
    function crearAccionesSuyas(f) {
      const oculto = `: ${f.nombre}`;
      return crearElemento('td', { clase: 'reportes-accion' }, [crearElemento('div', { clase: 'reportes-suyos-acciones' }, [
        crearBotonIconoTexto({ icono: 'file-user', texto: 'Ver un ejemplo', clase: 'boton--fila', textoOculto: oculto,
          atributos: { 'data-reporte-ejemplo': f.tipo, 'aria-expanded': estado.ejemplo && estado.ejemplo.tipo === f.tipo ? 'true' : 'false' } }),
        // «Imprimir hoja» de la hoja de materiales usa el mismo ícono (iconos.js no tiene impresora)
        f.imprime ? crearBotonIconoTexto({ icono: 'clipboard-list', texto: 'Imprimir', clase: 'boton--fila', textoOculto: oculto, atributos: { id: 'reportes-imprimir' } }) : null,
      ])]);
    }

    function crearFormPedir() {
      return crearElemento('form', { id: FORM_PEDIR, clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Pedir un reporte al equipo de QUIRO' }, [
        crearElemento('p', { clase: 'nota', texto: TEXTOS_SUYOS.notaPedir }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPO_PEDIR, etiqueta: 'Qué necesita', valor: estado.detallePedido, ancho: 'completo', pista: TEXTOS_SUYOS.pistaPedir }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-pedir-reporte': 'cancelar', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'send', texto: 'Pedir', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearSuyos() {
      const s = ctx.armarReportesSuyos();
      const ejemplo = estado.ejemplo ? s.filas.find((f) => f.tipo === estado.ejemplo.tipo) : null;
      return crearElemento('section', { clase: 'hoja-seccion seccion-tabla', 'aria-labelledby': 'reportes-suyos-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'reportes-suyos-titulo', tabindex: '-1', texto: 'Reportes de su hospital' }),
        crearElemento('p', { clase: 'nota', id: 'reportes-suyos-nota', texto: TEXTOS_SUYOS.nota(s.hospital.nombre) }),
        crearElemento('div', { clase: 'tabla-reportes-marco' }, [crearElemento('table', { clase: 'tabla-reportes', id: 'reportes-suyos', 'aria-labelledby': 'reportes-suyos-titulo' }, [
          crearElemento('thead', {}, [crearElemento('tr', {}, COLUMNAS_SUYOS.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
          crearElemento('tbody', {}, s.filas.map((f) => crearElemento('tr', { 'data-reporte': f.tipo }, [
            crearElemento('th', { scope: 'row', 'data-rotulo': COLUMNAS_SUYOS[0], texto: f.nombre }),
            crearElemento('td', { 'data-rotulo': COLUMNAS_SUYOS[1], texto: f.pieza.nombre }),
            crearAccionesSuyas(f),
          ]))),
        ])]),
        ejemplo ? ctx.dibujoReportes.crearPanelEjemplo({ tipo: ejemplo.tipo, nombre: ejemplo.nombre, hospital: s.hospital.nombre, modelo: estado.ejemplo.modelo,
          cerrar: { 'data-reporte-cerrar': ejemplo.tipo } }) : null,
        crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'send', texto: 'Pedir un reporte',
          atributos: { id: BOTON_PEDIR, 'aria-expanded': estado.pidiendo ? 'true' : 'false' } })]),
        estado.pidiendo ? crearFormPedir() : null,
      ].filter(Boolean));
    }

    // ---------- Pintar ----------
    function pintar() {
      const p = ctx.armarPantallaReportes();
      estado.pantalla = p;
      if (estado.avisoListaId && !buscarFila(estado.avisoListaId)) estado.avisoListaId = null;
      if (estado.detalle && !buscarFila(estado.detalle.listaId)) estado.detalle = null;
      pintarBanda(p);
      $('reportes-cuerpo').replaceChildren(...[
        crearSuyos(),
        // seccion-tabla: la tabla usa el ancho disponible, no el de lectura (como «Tablas de referencia»)
        crearElemento('section', { clase: 'hoja-seccion seccion-tabla', 'aria-labelledby': 'reportes-totales-titulo' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'reportes-totales-titulo', tabindex: '-1', texto: 'Totales por lista' }),
          crearTotales(p),
        ]),
        estado.detalle ? crearDetalle(estado.detalle) : null,
      ].filter(Boolean));
    }

    const enfocar = (selector) => {
      const destino = typeof selector === 'string' ? $(selector) : selector;
      if (destino) destino.focus();
    };
    const botonDe = (atributo, listaId) => $('pantalla-reportes').querySelector(`[${atributo}="${listaId}"]`);

    function pedirAbrir(listaId) {
      if (!buscarFila(listaId)) return;
      estado.avisoListaId = listaId;
      pintar();
      enfocar(botonDe('data-abrir-detalle', listaId));
    }

    function cancelar(listaId) {
      estado.avisoListaId = null;
      pintar();
      enfocar(botonDe('data-ver-detalle', listaId));
    }

    // Abrir lo hace app.js con la regla (permiso, filas y registro); si la regla lo rechaza, se dice y no se muestra nada
    function abrir(listaId) {
      const f = buscarFila(listaId);
      if (!f) return;
      estado.avisoListaId = null;
      try {
        estado.detalle = { listaId, nombre: f.nombre, filas: ctx.abrirDetalleReporte(listaId) };
      } catch (error) {
        estado.detalle = null;
        ctx.mostrarAvisoBreve(error.message);
      }
      pintar();
      enfocar(estado.detalle ? 'reporte-detalle-titulo' : botonDe('data-ver-detalle', listaId));
    }

    function cerrar(listaId) {
      estado.detalle = null;
      pintar();
      enfocar(botonDe('data-ver-detalle', listaId));
    }

    // ---------- loop_040, tanda 2f (§8.6): «Ver un ejemplo» e «Imprimir» ----------
    function alternarEjemplo(tipo) {
      if (estado.ejemplo && estado.ejemplo.tipo === tipo) {
        cerrarEjemplo(tipo);
        return;
      }
      try {
        estado.ejemplo = { tipo, modelo: ctx.armarEjemploSuyo(tipo) };
      } catch (error) {
        estado.ejemplo = null;
        ctx.mostrarAvisoBreve(error.message);
      }
      pintar();
      enfocar(estado.ejemplo ? `ejemplo-${tipo}-titulo` : botonDe('data-reporte-ejemplo', tipo));
    }

    function cerrarEjemplo(tipo) {
      estado.ejemplo = null;
      pintar();
      enfocar(botonDe('data-reporte-ejemplo', tipo));
    }

    // Los totales de su hospital con su pieza, dibujados aparte (#reporte-impresion); app.js pide imprimir y quita la clase al terminar
    function imprimirTotales() {
      let modelo = null;
      try {
        modelo = ctx.armarTotalesImpresos();
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
        return;
      }
      $('reporte-impresion').replaceChildren(...ctx.dibujoReportes.crearTotalesImpresos(modelo));
      ctx.imprimirConClase(CLASE_IMPRESION);
    }

    // ---------- loop_040, tanda 2f (§8.7; D-154): «Pedir un reporte» ----------
    const enfocarPedir = () => enfocar(BOTON_PEDIR);

    // Otra pulsación del botón, o «Cancelar», lo cierra (el foco vuelve al botón)
    function alternarPedir() {
      const abrirlo = !estado.pidiendo;
      Object.assign(estado, { pidiendo: abrirlo, detallePedido: abrirlo ? estado.detallePedido : '' });
      pintar();
      enfocar(abrirlo ? CAMPO_PEDIR : BOTON_PEDIR);
    }

    // Los errores los da soporte_quiro.js por app.js, con el lugar que administra según lo guardado (D-126: sin efectos)
    const leerPedido = () => ({ detalle: $(CAMPO_PEDIR) ? $(CAMPO_PEDIR).value : '' });
    const validarPedido = () => ({ ids: { detalle: CAMPO_PEDIR }, errores: ctx.validarPedidoReporte(leerPedido()) });
    const VALIDADORES = Object.freeze({ 'form-pedir-reporte': validarPedido });

    // «¿funcionó?»: app.js dice el acuse (con el número y la hora); el formulario se cierra y el foco vuelve al botón
    function enviarPedido() {
      const v = validarPedido();
      mostrarErrorCampo(CAMPO_PEDIR, v.errores.detalle || null);
      if (v.errores.detalle) {
        enfocar(CAMPO_PEDIR);
        return;
      }
      try {
        ctx.pedirReporte(leerPedido());
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      Object.assign(estado, { pidiendo: false, detallePedido: '' });
      pintar();
      enfocarPedir();
    }

    function conectarEventos() {
      const pantalla = $('pantalla-reportes');
      pantalla.addEventListener('click', (evento) => {
        const b = evento.target.closest('button');
        if (!b) return;
        const d = (nombre) => b.getAttribute(nombre);
        if (d('data-ver-detalle')) pedirAbrir(d('data-ver-detalle'));
        else if (d('data-abrir-detalle')) abrir(d('data-abrir-detalle'));
        else if (d('data-cancelar-detalle')) cancelar(d('data-cancelar-detalle'));
        else if (d('data-cerrar-detalle')) cerrar(d('data-cerrar-detalle'));
        else if (d('data-reporte-ejemplo')) alternarEjemplo(d('data-reporte-ejemplo'));
        else if (d('data-reporte-cerrar')) cerrarEjemplo(d('data-reporte-cerrar'));
        else if (d('id') === 'reportes-imprimir') imprimirTotales();
        else if (d('id') === BOTON_PEDIR || d('data-pedir-reporte') === 'cancelar') alternarPedir();
      });
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.id === CAMPO_PEDIR) estado.detallePedido = evento.target.value;
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === FORM_PEDIR && estado.pidiendo) enviarPedido();
      });
    }

    // Al salir de la pantalla (app.js): el detalle y el aviso se cierran; nada de pacientes queda dibujado ni en memoria. loop_040: ni el ejemplo ni el pedido
    function reiniciar() {
      Object.assign(estado, { avisoListaId: null, detalle: null, pantalla: null, ejemplo: null, pidiendo: false, detallePedido: '' });
    }

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaReportes = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
