'use strict';
// Pantalla #pedidos, «Pedidos» del equipo de QUIRO (loop_039, DISENO_SOPORTE_QUIRO.md §7; D-142 (1) a (4), D-139, D-144, D-154): la
// bandeja única de lo que piden al equipo (las dos fuentes: pedidos de lugar y pedidos al equipo), lo que vence antes arriba, con
// quién lo pidió, cuánto lleva esperando, su contacto mientras espera, su estado (nuevo, en curso, resuelto) y su hora límite.
// Desde cada tarjeta: «Atender», «Ir a resolverlo» (a la pantalla del tipo), «Marcar resuelto» (con respuesta y confirmación) y
// «Ver el aviso por correo»; arriba, «Anotar un pedido que llegó por correo» (devolver el acceso).
// Solo DOM y foco: la bandeja, qué se puede hacer y los textos de error los da soporte_quiro.js (por ctx); la escritura la hace
// app.js con la regla, que revalida y lanza sin tocar nada. Un panel abierto a la vez en toda la pantalla (patrón C-53). Todo texto
// con textContent (S8): ni el detalle, ni la respuesta, ni un correo se leen como HTML.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaPedidosQuiro).

(function iniciarVistaPedidosQuiro(raiz) {
  const TITULOS = Object.freeze({ porAtender: 'pedidos-por-atender-titulo', resueltos: 'pedidos-resueltos-titulo' });
  const CAMPOS = Object.freeze({ cedula: 'anotar-cedula', correo: 'anotar-correo', respuesta: 'resolver-respuesta' });
  const FORMULARIOS = Object.freeze({ anotar: 'form-anotar-pedido', resolver: 'form-resolver-pedido' });
  const BOTON_ANOTAR = 'pedidos-anotar';
  const FUENTE_LUGAR = 'pedidosHospital';
  const ORIGEN_CORREO = 'correo';
  const ORIGEN_PORTADA = 'portada'; // loop_041, tanda 2b (§6.6): «Hablemos», sin cuenta
  const ESTADO_EN_CURSO = 'enCurso';
  // Los paneles de una tarjeta y la acción del botón que abre cada uno (el foco vuelve ahí al cerrar)
  const ACCION_DEL_PANEL = Object.freeze({ resolver: 'marcarResuelto', aviso: 'verAviso' });
  const TEXTOS = Object.freeze({
    nota: 'Lo que piden al equipo de QUIRO quienes usan QUIRO, en un solo lugar. Lo que vence antes va arriba; cada pedido dice dónde se resuelve.',
    sinPorAtender: 'No hay pedidos por atender.',
    sinResueltos: 'Todavía no hay pedidos resueltos.',
    seResuelveEnHospitales: 'Se resuelve en «Hospitales y clínicas»: agregarlo o no agregarlo.',
    notaAnotar: (correo) => `Para quien no puede entrar y escribió a ${correo}. Queda como «Devolver el acceso», con su hora de respuesta desde ahora.`,
    pistaCedula: 'Si no la dio, pídasela al responderle.',
    pistaCorreo: 'Ahí le responde el equipo de QUIRO.',
    // El nombre de la sección de «Mi cuenta» llega de app.js (ctx.TITULO_SUS_PEDIDOS): una sola fuente, la vista de esa sección (C-31)
    pistaRespuesta: (seccion) => `La lee en «${seccion}». No escriba datos de pacientes.`,
    notaAviso: 'En la maqueta no se envía ningún correo: así se ve el aviso que llega a soporte.',
    confirmarTitulo: (numero) => `¿Marcar resuelto el pedido N.º ${numero}?`,
    confirmarTexto: 'Quien lo pidió verá su respuesta. Un pedido resuelto no vuelve a «Por atender».',
  });

  function crear(ctx) {
    const { R, RL, I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, mostrarErrorCampo, crearIconoEstado } = I;
    // Falla cerrado: sin el nombre de la sección, ninguna pista debe decir «undefined»
    const seccionSusPedidos = ctx.TITULO_SUS_PEDIDOS;
    if (typeof seccionSusPedidos !== 'string' || !seccionSusPedidos.trim()) throw new Error('Falta el nombre de la sección «Sus pedidos» de «Mi cuenta».');
    // abierto: { tipo: 'anotar' } | { tipo: 'resolver' | 'aviso', pedidoId } | null. escrito: lo escrito en el panel abierto, por id
    // de campo (sobrevive al repintar mientras siga abierto).
    const estado = { abierto: null, escrito: {} };
    const decirMomento = (texto) => RL.describirVencimiento(texto);
    const escrito = (id) => (Object.hasOwn(estado.escrito, id) ? estado.escrito[id] : '');
    const estaAbierto = (tipo, pedidoId) => Boolean(estado.abierto) && estado.abierto.tipo === tipo && (pedidoId === undefined || estado.abierto.pedidoId === pedidoId);
    const botonCancelar = () => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-accion': 'cancelar', texto: 'Cancelar' });
    // Toda acción de la tarjeta lleva el número del pedido en su nombre, como texto oculto (P7 de loop_036)
    const botonFila = (icono, texto, accion, x, extra) => crearBotonIconoTexto({ icono, texto, clase: 'boton--fila', textoOculto: `: N.º ${x.numero}`,
      atributos: Object.assign({ 'data-accion': accion, 'data-pedido': x.id }, extra || {}) });

    // ---------- La tarjeta de un pedido (§7.3) ----------
    // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §6.6): el de «Hablemos» no tiene cuenta: dice desde dónde escribió y que no tiene cuenta
    function describirQuien(x) {
      const cuando = `el ${decirMomento(x.cuando)}`;
      if (x.resuelto) return `Lo pidió ${x.quienPide.nombre} ${cuando}`;
      if (x.origen === ORIGEN_CORREO) return `Escribió por correo ${x.quienPide.nombre} ${cuando} · lo anotó ${x.anotadoPor.nombre} · espera desde hace ${x.espera}`;
      if (x.origen === ORIGEN_PORTADA) return `Escribió desde «Hablemos», sin cuenta, ${x.quienPide.nombre} ${cuando} · espera desde hace ${x.espera}`;
      return `Lo pidió ${x.quienPide.nombre} ${cuando} · espera desde hace ${x.espera}`;
    }

    // D-139: solo mientras espera (la regla da null al resolverse); si llegó por correo, el correo desde el que escribió; desde «Hablemos», solo el correo
    function crearContacto(x) {
      if (!x.contacto) return null;
      const rotulo = x.origen === ORIGEN_CORREO ? 'Correo desde el que escribió' : 'Correo';
      const texto = x.origen === ORIGEN_PORTADA ? `${rotulo}: ${x.contacto.correo}` : `Celular: ${x.contacto.celular || 'no tiene'} · ${rotulo}: ${x.contacto.correo || 'no tiene'}`;
      return crearElemento('p', { clase: 'nota', id: `pedido-${x.numero}-contacto`, texto });
    }

    function describirEstado(x) {
      if (x.resuelto) return `Resuelto el ${decirMomento(x.resuelto.cuando)} por ${x.resuelto.nombre}. ${x.resuelto.resultado}`;
      if (x.estado === ESTADO_EN_CURSO) return `En curso: lo atiende ${x.atiende.nombre} desde el ${decirMomento(x.atiende.cuando)}`;
      return 'Nuevo';
    }

    // MASTER «Regla de estados»: pasada la hora, ícono, palabra y color (nunca solo color)
    function crearHoraLimite(x) {
      if (x.resuelto) return null;
      const vence = decirMomento(x.venceEl);
      if (!x.atrasado) return crearElemento('p', { clase: 'nota', texto: `Responder a más tardar el ${vence}` });
      return crearElemento('p', { clase: 'nota pedido-atrasado' }, [crearIconoEstado('falta'),
        crearElemento('span', { texto: `Se pasó la hora: había que responder a más tardar el ${vence}` })]);
    }

    // Según sePuede (§6.6), en orden fijo; el que no aplica no se dibuja
    function crearBotones(x) {
      const s = x.sePuede;
      const botones = [
        s.atender ? botonFila('clipboard-pen', 'Atender', 'atender', x) : null,
        s.ir ? botonFila('arrow-left-right', 'Ir a resolverlo', 'ir', x) : null,
        s.marcarResuelto ? botonFila('check', 'Marcar resuelto', 'marcarResuelto', x, { 'aria-expanded': estaAbierto('resolver', x.id) ? 'true' : 'false' }) : null,
        s.verAviso ? botonFila('mail-plus', 'Ver el aviso por correo', 'verAviso', x,
          { 'aria-expanded': estaAbierto('aviso', x.id) ? 'true' : 'false', 'aria-controls': `aviso-correo-${x.numero}` }) : null,
      ].filter(Boolean);
      return botones.length ? crearElemento('div', { clase: 'acciones-bloque' }, botones) : null;
    }

    function crearTarjeta(x) {
      let panel = null;
      if (estaAbierto('resolver', x.id) && x.sePuede.marcarResuelto) panel = crearFormResolver(x);
      if (estaAbierto('aviso', x.id) && x.sePuede.verAviso) panel = crearAviso(x);
      return crearElemento('li', { clase: 'pedido-soporte', 'data-pedido': x.id }, [
        crearElemento('div', { clase: 'pedido-soporte-texto' }, [
          crearElemento('strong', { id: `pedido-${x.numero}-titulo`, tabindex: '-1', texto: `N.º ${x.numero} · ${x.tipo.nombre}` }),
          crearElemento('p', { clase: 'nota', texto: describirQuien(x) }),
          x.lugar ? crearElemento('p', { clase: 'nota', texto: `Lugar: ${x.lugar}` }) : null,
          x.detalle ? crearElemento('p', { clase: 'nota', texto: `Qué pide: ${x.detalle}` }) : null,
          crearContacto(x),
          crearElemento('p', { clase: 'pedido-estado', texto: describirEstado(x) }),
          crearHoraLimite(x),
          x.fuente === FUENTE_LUGAR && !x.resuelto ? crearElemento('p', { clase: 'nota', texto: TEXTOS.seResuelveEnHospitales }) : null,
        ]),
        crearBotones(x),
        panel,
      ]);
    }

    // ---------- «Marcar resuelto» (§7.4) ----------
    function crearFormResolver(x) {
      return crearElemento('form', { id: FORMULARIOS.resolver, clase: 'formulario-ficha formulario-fila', novalidate: true, 'aria-label': `Marcar resuelto el pedido N.º ${x.numero}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.respuesta, etiqueta: 'Respuesta para quien lo pidió', valor: escrito(CAMPOS.respuesta), ancho: 'completo', pista: TEXTOS.pistaRespuesta(seccionSusPedidos) }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar(), crearBotonIconoTexto({ icono: 'check', texto: 'Marcar resuelto', clase: 'boton--principal', atributos: { type: 'submit' } })]),
      ]);
    }

    // ---------- «Ver el aviso por correo» (§7.4; S2, S9: las líneas las arma soporte_quiro.js) ----------
    function crearAviso(x) {
      const aviso = ctx.armarAvisoCorreoQuiro(x.id);
      if (!aviso) return null;
      const fila = (dt, dd) => [crearElemento('dt', { texto: dt }), dd];
      return crearElemento('div', { clase: 'aviso-correo', id: `aviso-correo-${x.numero}`, role: 'group', 'aria-label': `Aviso por correo del pedido N.º ${x.numero}` }, [
        crearElemento('p', { clase: 'nota', texto: TEXTOS.notaAviso }),
        crearElemento('dl', { clase: 'datos' }, [
          ...fila('Para', crearElemento('dd', { texto: aviso.para })),
          ...fila('Asunto', crearElemento('dd', { texto: aviso.asunto })),
          ...fila('Texto', crearElemento('dd', {}, aviso.lineas.map((linea) => crearElemento('p', { texto: linea })))),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearBotonIconoTexto({ icono: 'x', texto: 'Cerrar', clase: 'boton--secundario', atributos: { 'data-accion': 'cerrarAviso' } })]),
      ]);
    }

    // ---------- «Anotar un pedido que llegó por correo» (§7.5) ----------
    function crearFormAnotar() {
      return crearElemento('form', { id: FORMULARIOS.anotar, clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Anotar un pedido que llegó por correo' }, [
        crearElemento('p', { clase: 'nota', texto: TEXTOS.notaAnotar(ctx.describirSoporte().correo) }),
        // §13.2 con C-34 (tanda 2g): cédula largo · correo largo (= 12): a 4 columnas el error del repetido pasaba de 3 renglones al 200 %;
        // en compacto, los dos a lo ancho (lo de largo; C-26 queda sin objeto)
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.cedula, etiqueta: 'Cédula de quien escribió', valor: escrito(CAMPOS.cedula), ancho: 'largo',
            pista: TEXTOS.pistaCedula, atributos: { inputmode: 'numeric' } }),
          crearCampo({ id: CAMPOS.correo, etiqueta: 'Correo desde el que escribió', valor: escrito(CAMPOS.correo), ancho: 'largo', tipo: 'email', pista: TEXTOS.pistaCorreo,
            atributos: { spellcheck: 'false' } }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar(), crearBotonIconoTexto({ icono: 'plus', texto: 'Anotar', clase: 'boton--principal', atributos: { type: 'submit' } })]),
      ]);
    }

    // ---------- Pintar ----------
    const crearSeccion = (id, texto, hijos) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto }), ...hijos]);

    function crearLista(id, pedidos, vacia) {
      if (!pedidos.length) return crearElemento('p', { clase: 'texto-bloque', texto: vacia });
      return crearElemento('ul', { clase: 'pedidos-soporte', id }, pedidos.map(crearTarjeta));
    }

    function pintar() {
      const bandeja = ctx.armarBandejaQuiro();
      $('banda-pedidos').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-pedidos', tabindex: '-1' }, ['Pedidos', crearBotonAyuda('pedidosQuiro', 'pedidos')]),
        crearElemento('p', { clase: 'nota-pagina', texto: TEXTOS.nota }),
      ])]));
      const anotar = estaAbierto('anotar');
      $('pedidos-cuerpo').replaceChildren(...[
        crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'plus', texto: 'Anotar un pedido que llegó por correo', clase: 'boton--secundario',
          atributos: { id: BOTON_ANOTAR, 'data-accion': 'anotar', 'aria-expanded': anotar ? 'true' : 'false' } })]),
        anotar ? crearFormAnotar() : null,
        crearSeccion(TITULOS.porAtender, `Por atender (${bandeja.porAtender.length})`, [crearLista('pedidos-por-atender', bandeja.porAtender, TEXTOS.sinPorAtender)]),
        crearSeccion(TITULOS.resueltos, `Resueltos (${bandeja.resueltos.length})`, [crearLista('pedidos-resueltos', bandeja.resueltos, TEXTOS.sinResueltos)]),
      ].filter(Boolean));
    }

    const enfocarId = (id) => {
      const nodo = $(id) || $('titulo-pedidos');
      nodo.focus();
      return nodo;
    };
    const buscarBoton = (pedidoId, accion) => Array.from($('pedidos-cuerpo').querySelectorAll('button'))
      .find((b) => b.getAttribute('data-pedido') === pedidoId && b.getAttribute('data-accion') === accion) || null;
    const buscarElemento = (pedidoId) => {
      const bandeja = ctx.armarBandejaQuiro();
      return [...bandeja.porAtender, ...bandeja.resueltos].find((x) => x.id === pedidoId) || null;
    };

    // ---------- Abrir y cerrar (uno a la vez en toda la pantalla) ----------
    function cerrarTodo() {
      Object.assign(estado, { abierto: null, escrito: {} });
      pintar();
    }

    // El foco vuelve al botón que abrió el panel (si sigue en pantalla) o al título
    function cerrar() {
      const a = estado.abierto;
      cerrarTodo();
      if (!a) return enfocarId('titulo-pedidos');
      const origen = a.tipo === 'anotar' ? $(BOTON_ANOTAR) : buscarBoton(a.pedidoId, ACCION_DEL_PANEL[a.tipo]);
      if (!origen) return enfocarId('titulo-pedidos');
      origen.focus();
      return origen;
    }

    function abrirAnotar() {
      if (estaAbierto('anotar')) return cerrar();
      Object.assign(estado, { abierto: { tipo: 'anotar' }, escrito: {} });
      pintar();
      return enfocarId(CAMPOS.cedula);
    }

    // Un botón forjado (o que ya no aplica) dice el texto de la regla y no abre nada (§6.3)
    function abrirResolver(pedidoId) {
      const x = buscarElemento(pedidoId);
      if (!x) return;
      const v = ctx.validarResolucionQuiro(pedidoId, {});
      if (v.pedido) {
        ctx.mostrarAvisoBreve(v.pedido);
        return;
      }
      if (estaAbierto('resolver', pedidoId)) {
        cerrar();
        return;
      }
      Object.assign(estado, { abierto: { tipo: 'resolver', pedidoId }, escrito: {} });
      pintar();
      enfocarId(CAMPOS.respuesta);
    }

    // Otra pulsación lo cierra; un pedido sin aviso (llegó por correo, resuelto) no abre nada
    function alternarAviso(pedidoId) {
      const x = buscarElemento(pedidoId);
      if (!x || !x.sePuede.verAviso) return;
      if (estaAbierto('aviso', pedidoId)) {
        cerrar();
        return;
      }
      Object.assign(estado, { abierto: { tipo: 'aviso', pedidoId }, escrito: {} });
      pintar();
    }

    // ---------- Escribir (app.js lanza sin tocar nada si la regla no deja) ----------
    function hacer(accion, enfocar) {
      let resultado = null;
      let fallo = false;
      try {
        resultado = accion();
      } catch (error) {
        fallo = true;
        ctx.mostrarAvisoBreve(error.message);
      }
      cerrarTodo();
      return fallo ? enfocarId('titulo-pedidos') : enfocar(resultado);
    }

    // §7.4: sin confirmación (no borra nada y lo deja escrito, D-154); el foco va al título de la tarjeta, que sigue en «Por atender»
    function atender(pedidoId) {
      const x = buscarElemento(pedidoId);
      hacer(() => ctx.atenderPedidoQuiro(pedidoId), () => enfocarId(x ? `pedido-${x.numero}-titulo` : 'titulo-pedidos'));
    }

    function irAResolver(pedidoId) {
      try {
        ctx.irAResolverPedido(pedidoId);
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
    }

    // ---------- Lo escrito y los errores (D-126) ----------
    const leerValor = (id) => ($(id) ? $(id).value : '');
    const leerAnotacion = () => ({ cedula: leerValor(CAMPOS.cedula), correo: leerValor(CAMPOS.correo) });
    const validarAnotar = () => ({ ids: { cedula: CAMPOS.cedula, correo: CAMPOS.correo }, errores: ctx.validarAnotacionQuiro(leerAnotacion()) });
    const validarResolver = () => ({ ids: { respuesta: CAMPOS.respuesta },
      errores: ctx.validarResolucionQuiro(estado.abierto.pedidoId, { respuesta: leerValor(CAMPOS.respuesta) }) });

    const VALIDADORES = Object.freeze({
      'form-anotar-pedido': validarAnotar,
      'form-resolver-pedido': validarResolver,
    });

    // Muestra los errores de campo; el que no es de un campo (el pedido ya no se puede resolver) va al aviso. → true si hubo alguno
    function mostrarErrores(v) {
      Object.entries(v.ids).forEach(([clave, id]) => mostrarErrorCampo(id, v.errores[clave] || null));
      const suelto = Object.keys(v.errores).find((clave) => !Object.hasOwn(v.ids, clave));
      if (suelto) {
        ctx.mostrarAvisoBreve(v.errores[suelto]);
        return true;
      }
      const primero = Object.keys(v.ids).find((clave) => v.errores[clave]);
      if (!primero) return false;
      $(v.ids[primero]).focus();
      return true;
    }

    // §7.5: sin confirmación; el foco va al título de la tarjeta nueva (D-154 «¿funcionó?»)
    function enviarAnotar() {
      if (mostrarErrores(validarAnotar())) return;
      const datos = leerAnotacion();
      hacer(() => ctx.anotarPedidoQuiro(datos), (numero) => enfocarId(`pedido-${numero}-titulo`));
    }

    // §7.4 (P9): se confirma lo que no se deshace; el foco va a «Resueltos (N)»
    function enviarResolver() {
      if (mostrarErrores(validarResolver())) return;
      const { pedidoId } = estado.abierto;
      const x = buscarElemento(pedidoId);
      const datos = { respuesta: leerValor(CAMPOS.respuesta) };
      ctx.pedirConfirmacion({
        titulo: TEXTOS.confirmarTitulo(x.numero),
        texto: TEXTOS.confirmarTexto,
        detalle: [`Respuesta: ${R.limpiarTexto(datos.respuesta)}`],
        accion: 'Marcar resuelto',
        alConfirmar: () => hacer(() => ctx.resolverPedidoQuiro(pedidoId, datos), () => enfocarId(TITULOS.resueltos)),
      });
    }

    const ENVIOS = Object.freeze({ 'form-anotar-pedido': enviarAnotar, 'form-resolver-pedido': enviarResolver });

    const IDS_RECORDADOS = new Set(Object.values(CAMPOS));
    function recordarEscrito(evento) {
      const control = evento.target;
      const id = control && typeof control.getAttribute === 'function' ? control.getAttribute('id') : null;
      if (IDS_RECORDADOS.has(id)) estado.escrito[id] = control.value;
    }

    function atenderClic(evento) {
      const control = evento.target.closest('button');
      if (!control || !control.dataset) return;
      const { accion, pedido } = control.dataset;
      if (accion === 'anotar') abrirAnotar();
      else if (accion === 'atender') atender(pedido);
      else if (accion === 'ir') irAResolver(pedido);
      else if (accion === 'marcarResuelto') abrirResolver(pedido);
      else if (accion === 'verAviso') alternarAviso(pedido);
      else if (accion === 'cancelar' || accion === 'cerrarAviso') cerrar();
    }

    function conectarEventos() {
      const pantalla = $('pantalla-pedidos');
      pantalla.addEventListener('click', atenderClic);
      pantalla.addEventListener('input', (evento) => {
        recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        const id = evento.target.id;
        if (estado.abierto && Object.hasOwn(ENVIOS, id)) ENVIOS[id]();
      });
    }

    function reiniciar() {
      Object.assign(estado, { abierto: null, escrito: {} });
    }

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaPedidosQuiro = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
