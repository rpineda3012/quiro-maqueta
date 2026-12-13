'use strict';
// Pantalla #hospitales, «Hospitales y clínicas» del equipo de QUIRO (loop_036, DISENO_EQUIPO_QUIRO.md §3.1 a §3.3 y §4.3;
// D-107 (1), D-120 (3), D-121 (2), (4) y (5)): lo que piden los médicos (agregar al catálogo o no agregar, con motivo), la
// tabla de lugares con su convenio y quién los administra, «Abrir piloto» y «Pasar a contrato» con el primer administrador, y
// lo hecho por el equipo de QUIRO (solo se lee: ningún botón borra, edita ni ordena una entrada, C6).
// loop_038, tanda 2f (DISENO_HOSPITALES_Y_CLINICAS.md §4 a §6; D-138 a D-141): el tipo de cada lugar (columna «Tipo»), «Agregar
// hospital o clínica» sin pedido (sin confirmación, P10), el celular y el correo de quien pidió mientras el pedido espera (D-139,
// P1: se leen en vivo, nunca se guardan), «Extender» el piloto o la renovación (8, 15, 45 o 60 días, motivo y confirmación;
// un piloto terminado no se extiende, P3), «Corregir datos» (motivo y confirmación) y el historial del lugar (sin botones, C3).
// Solo DOM y foco: qué se puede hacer lo deciden equipo_quiro.js y lugares_quiro.js (por los validadores de ctx) y la escritura
// la hace app.js con la regla, que revalida y lanza sin tocar nada. De quien administra solo se muestra su nombre (C11). Un
// panel abierto a la vez, dentro de su fila (patrón C-53 de loop_035). Todo texto con textContent (C8).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaHospitalesQuiro).

(function iniciarVistaHospitalesQuiro(raiz) {
  const TITULOS = Object.freeze({ propuestos: 'hospitales-propuestos-titulo', hospitales: 'hospitales-tabla-titulo', hecho: 'hospitales-hecho-titulo' });
  const CAMPOS = Object.freeze({
    cedula: 'convenio-cedula', nombre: 'validar-hospital-nombre', ciudad: 'validar-hospital-ciudad', tipo: 'validar-hospital-tipo', motivo: 'no-agregar-motivo',
    lugarNombre: 'lugar-nombre', lugarCiudad: 'lugar-ciudad', lugarTipo: 'lugar-tipo',
    dias: 'extender-convenio-dias', extenderMotivo: 'extender-convenio-motivo',
    corregirNombre: 'corregir-lugar-nombre', corregirCiudad: 'corregir-lugar-ciudad', corregirTipo: 'corregir-lugar-tipo', corregirMotivo: 'corregir-lugar-motivo',
  });
  const FORMULARIOS = Object.freeze({ convenio: 'form-convenio', validar: 'form-validar-hospital', noAgregar: 'form-no-agregar', agregarLugar: 'form-agregar-lugar',
    extender: 'form-extender-convenio', corregir: 'form-corregir-lugar' });
  const PANEL_HISTORIAL = 'historial-lugar';
  const BOTON_AGREGAR = 'lugar-agregar';
  const TIPO_REGISTRO = 'hospital';
  const SIN_ADMINISTRADOR = '—';
  // loop_044, CR-15 (M-2 de loop_038): cómo dicen el lugar los textos del convenio según su tipo (D.TIPOS_LUGAR): con artículo
  // («la clínica»), el pronombre que lo retoma («la administra») y en general («Una clínica»). Un tipo nuevo = una fila; sin fila,
  // «el lugar», que vale para cualquiera.
  const DICHO_POR_TIPO = Object.freeze({
    hospital: Object.freeze({ el: 'el hospital', lo: 'lo', uno: 'Un hospital' }),
    clinica: Object.freeze({ el: 'la clínica', lo: 'la', uno: 'Una clínica' }),
    centroQuirurgico: Object.freeze({ el: 'el centro quirúrgico', lo: 'lo', uno: 'Un centro quirúrgico' }),
    otro: Object.freeze({ el: 'el lugar', lo: 'lo', uno: 'Un lugar' }),
  });
  const ponerMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
  const COLUMNAS = Object.freeze(['Hospital o clínica', 'Tipo', 'Convenio', 'Administra', 'Acciones']);
  // Los paneles que viven en la fila de un lugar y el botón que abre cada uno (el foco vuelve ahí al cerrar)
  const PANELES_DE_FILA = Object.freeze(['convenio', 'extender', 'corregir', 'historial']);
  const TEXTOS = Object.freeze({
    nota: 'Los hospitales y clínicas que usan o pueden usar QUIRO, con su convenio. El equipo de QUIRO los agrega, abre pilotos y contratos, extiende fechas y corrige sus datos; no ve listas ni pacientes.',
    sinPedidos: 'No hay pedidos de médicos por revisar.',
    pistaNombre: 'Escríbalo como en su letrero: por ejemplo, «Clínica del Valle».',
    pistaExtender: 'Queda en el historial del lugar: quién, cuándo y por qué.',
    pistaCorregir: 'Queda en el historial del lugar.',
    sinHistorial: 'Todavía no hay movimientos de este lugar con QUIRO.',
    corregir: 'El lugar sigue siendo el mismo: sus listas, su convenio y quien lo administra no cambian. Desde ahora se ve el nombre nuevo en todas partes; lo ya registrado conserva el de entonces.',
  });
  // §5.3: lo que cambia entre extender un piloto y extender la renovación de un contrato
  const EXTENDER = Object.freeze({
    piloto: Object.freeze({ boton: 'Extender el piloto', nota: (antes) => `Hoy el piloto termina el ${antes}.`, titulo: (n) => `¿Extender el piloto de ${n}?`,
      ahora: (despues, antes, dias) => `Ahora termina el ${despues} en lugar del ${antes} (${dias} días más). Después no se puede acortar.` }),
    contrato: Object.freeze({ boton: 'Extender la renovación', nota: (antes) => `Hoy el contrato se renueva el ${antes}.`, titulo: (n) => `¿Extender la renovación de ${n}?`,
      ahora: (despues, antes, dias) => `Ahora se renueva el ${despues} en lugar del ${antes} (${dias} días más). Después no se puede acortar.` }),
  });

  function crear(ctx) {
    const { R, E, HO, D, I, $, HOY } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, mostrarErrorCampo } = I;
    // abierto: { tipo: 'convenio', hospitalId, accion: 'piloto' | 'contrato' } | { tipo: 'extender' | 'corregir' | 'historial', hospitalId }
    //   | { tipo: 'validar' | 'noAgregar', pedidoId } | { tipo: 'agregarLugar' } | null.
    // escrito: lo escrito o elegido en el panel abierto, por id de campo (sobrevive al repintar mientras siga abierto).
    const estado = { abierto: null, escrito: {} };
    const fecha = (texto) => R.formatearFechaConDia(R.leerFechaTexto(String(texto).slice(0, 10)));
    const fechaDe = (dia) => R.formatearFechaConDia(dia);
    const plural = (n, una, varias) => (n === 1 ? una : varias.replace('{n}', String(n)));
    const juntarEspacios = (v) => R.limpiarTexto(v).replace(/\s+/gu, ' ');
    const lugarDe = (hospitalId) => ctx.obtenerHospitales()[hospitalId];
    const nombreHospital = (hospitalId) => lugarDe(hospitalId).nombre;
    const nombrarTipo = (tipoId) => ctx.LQ.nombrarTipo(tipoId, D.TIPOS_LUGAR);
    const decirLugar = (hospitalId) => (Object.hasOwn(DICHO_POR_TIPO, lugarDe(hospitalId).tipo) ? DICHO_POR_TIPO[lugarDe(hospitalId).tipo] : DICHO_POR_TIPO.otro);
    const escrito = (id) => (Object.hasOwn(estado.escrito, id) ? estado.escrito[id] : '');
    const crearSeccion = (id, texto, hijos, clase) => crearElemento('section', { clase: clase || 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto }), ...hijos]);
    const boton = (icono, texto, atributos, textoOculto, clase) => crearBotonIconoTexto({ icono, texto, clase: clase || 'boton--fila', textoOculto, atributos });
    const botonCancelar = () => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-accion': 'cancelar', texto: 'Cancelar' });
    // loop_044, CR-13 (R-3 de loop_040): «Cancelar» a la izquierda de la acción principal, como en el resto de la app
    const crearAcciones = (principal) => crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), principal]);
    // §4.2: los cuatro tipos como botones (D.TIPOS_LUGAR, en su orden), sin opción elegida si no hay valor
    const crearCampoTipo = (id) => I.crearEleccion({ id, leyenda: 'Tipo', opciones: D.TIPOS_LUGAR.map((t) => ({ valor: t.id, texto: t.nombre })), valor: escrito(id),
      ancho: 'completo' });

    // ---------- «Convenio» (§3.1 de loop_036 y §4.1; gana la primera fila; las fechas salen de hospital.js, L4) ----------
    function leerInicioContrato(contrato) {
      if (typeof contrato.desde === 'string') return R.leerFechaTexto(contrato.desde);
      return E.sumarDias(HOY, -contrato.desdeHaceDias);
    }

    function describirConvenio(hospitalId) {
      const h = lugarDe(hospitalId);
      const convenio = ctx.obtenerConvenio(hospitalId);
      if (convenio.tipo === HO.CONVENIOS.contrato) {
        const renovacion = HO.describirRenovacionContrato(h, HOY, ctx.reglasHospital);
        return `Contrato desde el ${fechaDe(leerInicioContrato(h.contrato))} · se renueva el ${fecha(renovacion.renuevaEl)}`;
      }
      if (convenio.tipo === HO.CONVENIOS.piloto) {
        const inicio = HO.leerInicioPiloto(h.piloto, HOY);
        return `Piloto: del ${fechaDe(inicio)} al ${fecha(convenio.terminaEl)} (${plural(convenio.diasQuedan, 'queda 1 día', 'quedan {n} días')})`;
      }
      if (HO.tuvoPiloto(h)) return `Piloto terminado el ${fechaDe(HO.calcularFinPiloto(h, HOY, ctx.reglasHospital))}: sin contrato`;
      return 'Sin contrato';
    }

    function nombrarAdministrador(hospitalId) {
      const cuentaId = HO.obtenerAdministrador(ctx.registroCompleto.hospitales || {}, hospitalId);
      return cuentaId ? ctx.nombreDeCuenta(cuentaId) : SIN_ADMINISTRADOR;
    }

    // §3.2 de loop_036 y §5.1: el botón que no aplica no se dibuja (la regla lo niega igual con su texto si llega forjado)
    const sePuede = (hospitalId, accion) => !ctx.validarConvenioQuiro(hospitalId, accion, '').errores.convenio;
    const sePuedeExtender = (hospitalId) => !ctx.validarExtensionConvenioQuiro(hospitalId).boton;
    // §5.2: sobre qué se extiende (piloto o contrato) y la fecha de hoy, de la regla (los primeros días de la lista solo sirven para leerla)
    const leerExtensionVigente = (hospitalId) => ctx.calcularExtensionQuiro(hospitalId, D.REGLAS_QUIRO.diasExtensionConvenio[0]);

    // ---------- El formulario del convenio (§3.3 de loop_036) ----------
    function crearNotaCuenta(hospitalId, accion, cedula) {
      if (R.limpiarTexto(cedula) === '') return null;
      const v = ctx.validarConvenioQuiro(hospitalId, accion, cedula);
      return v.errores.cedula || !v.cuenta ? null : crearElemento('p', { clase: 'nota nota--info', id: 'convenio-cuenta', texto: `Ya tiene cuenta: ${v.cuenta.nombre}.` });
    }

    function crearCampoCedula(hospitalId, accion) {
      const campo = crearCampo({ id: CAMPOS.cedula, etiqueta: `Cédula de quien administra ${decirLugar(hospitalId).el}`, valor: escrito(CAMPOS.cedula), ancho: 'corto',
        atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula } });
      // E1 (§11.2): la casilla corta; rótulo, zona y error a lo ancho del renglón (estilos.css, campo-solo)
      campo.setAttribute('class', `${campo.getAttribute('class')} campo-solo`);
      campo.append(crearElemento('div', { id: 'convenio-zona', 'aria-live': 'polite' }, [crearNotaCuenta(hospitalId, accion, escrito(CAMPOS.cedula))].filter(Boolean)));
      return crearElemento('div', { clase: 'rejilla-campos' }, [campo]);
    }

    function crearFormConvenio(hospitalId, accion) {
      const nombre = nombreHospital(hospitalId);
      const v = ctx.validarConvenioQuiro(hospitalId, accion, '');
      const fin = E.sumarDias(HOY, ctx.reglasHospital.diasPiloto);
      const lugar = decirLugar(hospitalId);
      let nota;
      if (accion === 'piloto') {
        nota = `El piloto dura ${ctx.reglasHospital.diasPiloto} días: empieza hoy, ${fechaDe(HOY)}, y termina el ${fechaDe(fin)}. ${ponerMayuscula(lugar.el)} funciona como con contrato y los médicos no gastan su prueba.`;
      } else if (v.pideAdministrador) {
        nota = `Desde hoy, ${fechaDe(HOY)}, ${lugar.el} paga sus listas; el contrato se renueva cada ${ctx.reglasHospital.mesesContrato} meses.`;
      } else {
        nota = `Solo cambia la marca de piloto a contrato: nada cambia para los médicos. Administra ${nombrarAdministrador(hospitalId)}.`;
      }
      const principal = accion === 'piloto'
        ? boton('calendar-plus', 'Abrir el piloto', { type: 'submit' }, null, 'boton--principal')
        : boton('clipboard-check', 'Pasar a contrato', { type: 'submit' }, null, 'boton--principal');
      return crearElemento('form', { id: FORMULARIOS.convenio, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `${accion === 'piloto' ? 'Abrir el piloto de' : 'Pasar a contrato'} ${nombre}` }, [
        crearElemento('p', { clase: 'nota', texto: nota }),
        v.pideAdministrador ? crearCampoCedula(hospitalId, accion) : null,
        crearAcciones(principal),
      ]);
    }

    // ---------- Extender el piloto o la renovación (§5.3; D-140) ----------
    function crearFormExtender(hospitalId) {
      const x = leerExtensionVigente(hospitalId);
      const textos = EXTENDER[x.sobre];
      return crearElemento('form', { id: FORMULARIOS.extender, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `${textos.boton} de ${nombreHospital(hospitalId)}` }, [
        crearElemento('p', { clase: 'nota', texto: textos.nota(fecha(x.antes)) }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearEleccion({ id: CAMPOS.dias, leyenda: 'Días que se suman', valor: escrito(CAMPOS.dias), ancho: 'completo',
            opciones: D.REGLAS_QUIRO.diasExtensionConvenio.map((n) => ({ valor: String(n), texto: `${n} días` })) }),
          crearCampo({ id: CAMPOS.extenderMotivo, etiqueta: 'Motivo', valor: escrito(CAMPOS.extenderMotivo), ancho: 'completo', pista: TEXTOS.pistaExtender }),
        ]),
        crearAcciones(boton('calendar-clock', 'Extender', { type: 'submit' }, null, 'boton--principal')),
      ]);
    }

    // ---------- Corregir datos (§6.2; D-141) ----------
    function crearFormCorregir(hospitalId) {
      return crearElemento('form', { id: FORMULARIOS.corregir, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `Corregir los datos de ${nombreHospital(hospitalId)}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.corregirNombre, etiqueta: 'Nombre', valor: escrito(CAMPOS.corregirNombre), ancho: 'largo', pista: TEXTOS.pistaNombre }),
          crearCampo({ id: CAMPOS.corregirCiudad, etiqueta: 'Ciudad', valor: escrito(CAMPOS.corregirCiudad), ancho: 'largo' }),
          crearCampoTipo(CAMPOS.corregirTipo),
          crearCampo({ id: CAMPOS.corregirMotivo, etiqueta: 'Motivo', valor: escrito(CAMPOS.corregirMotivo), ancho: 'completo', pista: TEXTOS.pistaCorregir }),
        ]),
        crearAcciones(boton('pencil', 'Corregir', { type: 'submit' }, null, 'boton--principal')),
      ]);
    }

    // ---------- El historial del lugar (§6.1; C3): solo se lee, lo más nuevo primero ----------
    function crearLineaHistorial(e) {
      const cambio = e.antes !== null || e.despues !== null ? `Antes: ${e.antes === null ? '—' : e.antes} · Después: ${e.despues === null ? '—' : e.despues}` : null;
      return crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        cambio ? crearElemento('p', { clase: 'historial-detalle', texto: cambio }) : null,
        e.motivo ? crearElemento('p', { clase: 'historial-detalle', texto: `Motivo: ${e.motivo}` }) : null,
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
      ]);
    }

    function crearPanelHistorial(hospitalId) {
      const entradas = ctx.armarHistorialLugarQuiro(hospitalId);
      return crearElemento('section', { id: PANEL_HISTORIAL, clase: 'panel-fila', 'aria-labelledby': 'historial-lugar-titulo' }, [
        crearElemento('h3', { clase: 'panel-fila-titulo', id: 'historial-lugar-titulo', tabindex: '-1', texto: `Historial de ${nombreHospital(hospitalId)}` }),
        entradas.length
          ? crearElemento('ol', { clase: 'historial', id: 'historial-lugar-lineas' }, entradas.map(crearLineaHistorial))
          : crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.sinHistorial }),
        crearElemento('div', { clase: 'acciones-form' }, [boton('x', 'Cerrar', { 'data-accion': 'cancelar' }, null, 'boton--secundario')]),
      ]);
    }

    const PANELES = Object.freeze({ convenio: (a) => crearFormConvenio(a.hospitalId, a.accion), extender: (a) => crearFormExtender(a.hospitalId),
      corregir: (a) => crearFormCorregir(a.hospitalId), historial: (a) => crearPanelHistorial(a.hospitalId) });

    // ---------- La tabla (§4.1; bajo 900 px de contenedor, tarjetas con data-rotulo) ----------
    function crearBotonesFila(hospitalId) {
      const n = `: ${nombreHospital(hospitalId)}`;
      const dato = (accion) => ({ 'data-accion': accion, 'data-hospital': hospitalId });
      const extender = sePuedeExtender(hospitalId) ? EXTENDER[leerExtensionVigente(hospitalId).sobre].boton : null;
      return [
        sePuede(hospitalId, 'piloto') ? boton('calendar-plus', 'Abrir piloto', dato('piloto'), n) : null,
        sePuede(hospitalId, 'contrato') ? boton('clipboard-check', 'Pasar a contrato', dato('contrato'), n) : null,
        extender ? boton('calendar-clock', extender, dato('extender'), n) : null,
        boton('pencil', 'Corregir datos', dato('corregir'), n),
        boton('clock', 'Historial', dato('historial'), n),
      ].filter(Boolean);
    }

    function crearFila(hospitalId) {
      const h = lugarDe(hospitalId);
      return crearElemento('tr', { 'data-hospital': hospitalId }, [
        // tabindex -1: tras agregar o corregir, el foco va aquí y dice dónde quedó (D-154)
        crearElemento('th', { scope: 'row', tabindex: '-1', 'data-rotulo': COLUMNAS[0], texto: `${h.nombre} · ${h.ciudad}` }),
        crearElemento('td', { 'data-rotulo': COLUMNAS[1], texto: nombrarTipo(h.tipo) }),
        crearElemento('td', { 'data-rotulo': COLUMNAS[2], texto: describirConvenio(hospitalId) }),
        crearElemento('td', { 'data-rotulo': COLUMNAS[3], texto: nombrarAdministrador(hospitalId) }),
        crearElemento('td', { 'data-rotulo': COLUMNAS[4], clase: 'hospitales-acciones' }, crearBotonesFila(hospitalId)),
      ]);
    }

    function crearTabla() {
      const filas = [];
      const a = estado.abierto;
      Object.keys(ctx.obtenerHospitales()).forEach((hospitalId) => {
        filas.push(crearFila(hospitalId));
        if (a && PANELES_DE_FILA.includes(a.tipo) && a.hospitalId === hospitalId) {
          filas.push(crearElemento('tr', { clase: 'fila-formulario', 'data-formulario-de': hospitalId }, [
            crearElemento('td', { colspan: COLUMNAS.length }, [PANELES[a.tipo](a)])]));
        }
      });
      return crearElemento('div', { clase: 'tabla-hospitales-marco' }, [crearElemento('table', { clase: 'tabla-hospitales', id: 'hospitales-tabla' }, [
        crearElemento('thead', {}, [crearElemento('tr', {}, COLUMNAS.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
        crearElemento('tbody', {}, filas),
      ])]);
    }

    // ---------- Agregar hospital o clínica sin pedido (§4.2; D-138, P10: sin confirmación) ----------
    function crearFormAgregarLugar() {
      return crearElemento('form', { id: FORMULARIOS.agregarLugar, clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Agregar hospital o clínica' }, [
        // §12.2: nombre 6 · ciudad 6 (la ciudad sube de medio a largo y cierra su renglón) / tipo 12
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.lugarNombre, etiqueta: 'Nombre', valor: escrito(CAMPOS.lugarNombre), ancho: 'largo', pista: TEXTOS.pistaNombre }),
          crearCampo({ id: CAMPOS.lugarCiudad, etiqueta: 'Ciudad', valor: escrito(CAMPOS.lugarCiudad), ancho: 'largo' }),
          crearCampoTipo(CAMPOS.lugarTipo),
        ]),
        crearAcciones(boton('plus', 'Agregar', { type: 'submit' }, null, 'boton--principal')),
      ]);
    }

    function crearSeccionLugares() {
      const abierto = estado.abierto && estado.abierto.tipo === 'agregarLugar';
      return [
        crearElemento('div', { clase: 'acciones-bloque' }, [boton('plus', 'Agregar hospital o clínica', { id: BOTON_AGREGAR, 'data-accion': 'agregarLugar',
          'aria-expanded': abierto ? 'true' : 'false' })]),
        abierto ? crearFormAgregarLugar() : null,
        crearTabla(),
      ].filter(Boolean);
    }

    // ---------- Lo que piden los médicos (§4.3; D-139, C4) ----------
    function crearFormValidar(pedido) {
      return crearElemento('form', { id: FORMULARIOS.validar, clase: 'formulario-ficha', novalidate: true, 'aria-label': `Agregar al catálogo ${pedido.nombre}` }, [
        // §12.2: nombre 6 · ciudad 6 / tipo 12
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.nombre, etiqueta: 'Nombre', valor: escrito(CAMPOS.nombre), ancho: 'largo' }),
          crearCampo({ id: CAMPOS.ciudad, etiqueta: 'Ciudad', valor: escrito(CAMPOS.ciudad), ancho: 'largo' }),
          crearCampoTipo(CAMPOS.tipo),
        ]),
        crearAcciones(boton('plus', 'Agregar al catálogo', { type: 'submit' }, null, 'boton--principal')),
      ]);
    }

    function crearFormNoAgregar(pedido) {
      return crearElemento('form', { id: FORMULARIOS.noAgregar, clase: 'formulario-ficha', novalidate: true, 'aria-label': `No agregar ${pedido.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.motivo, etiqueta: 'Motivo', valor: escrito(CAMPOS.motivo), ancho: 'completo', pista: 'Lo lee quien lo pidió.' }),
        ]),
        crearAcciones(boton('x', 'No agregar', { type: 'submit' }, null, 'boton--principal')),
      ]);
    }

    // D-139: solo mientras el pedido espera (la regla da null si ya se resolvió); nunca la cédula, las listas ni pacientes
    function crearContacto(pedido) {
      const contacto = ctx.describirContactoPedidoQuiro(pedido.id);
      if (!contacto) return null;
      return crearElemento('p', { clase: 'nota', id: `pedido-${pedido.id}-contacto`,
        texto: `Celular: ${contacto.celular || 'no tiene'} · Correo: ${contacto.correo || 'no tiene'}` });
    }

    // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §9.2, §7.3): la hora límite que quedó prometida (y si ya pasó, con ícono y palabra:
    // MASTER «Regla de estados»); la bandeja la da soporte_quiro.js, la misma regla que «Pedidos»
    function crearHoraLimite(enBandeja) {
      if (!enBandeja) return null;
      const vence = ctx.RL.describirVencimiento(enBandeja.venceEl);
      if (!enBandeja.atrasado) return crearElemento('p', { clase: 'nota', texto: `Responder a más tardar el ${vence}` });
      return crearElemento('p', { clase: 'nota pedido-atrasado' }, [I.crearIconoEstado('falta'),
        crearElemento('span', { texto: `Se pasó la hora: había que responder a más tardar el ${vence}` })]);
    }

    function crearPedido(pedido, enBandeja) {
      const a = estado.abierto;
      const abierto = a && a.pedidoId === pedido.id ? a.tipo : null;
      let formulario = null;
      if (abierto === 'validar') formulario = crearFormValidar(pedido);
      if (abierto === 'noAgregar') formulario = crearFormNoAgregar(pedido);
      return crearElemento('li', { clase: 'material hospitales-pedido', 'data-pedido': pedido.id }, [
        crearElemento('div', { clase: 'material-texto' }, [
          // tabindex -1: «Ir a resolverlo» de «Pedidos» deja el foco aquí (§9.2)
          crearElemento('strong', { tabindex: '-1', texto: `N.º ${pedido.numero} · ${pedido.nombre} · ${pedido.ciudad} · ${nombrarTipo(pedido.tipo)}` }),
          crearElemento('p', { clase: 'nota', texto: `Lo pidió ${ctx.nombreDeCuenta(pedido.cuentaId)} el ${fecha(pedido.cuando)}.` }),
          crearHoraLimite(enBandeja),
          crearContacto(pedido),
        ]),
        crearElemento('div', { clase: 'acciones-bloque' }, [
          boton('plus', 'Agregar al catálogo', { 'data-accion': 'agregar', 'data-pedido': pedido.id }, `: ${pedido.nombre}`),
          boton('x', 'No agregar', { 'data-accion': 'noAgregar', 'data-pedido': pedido.id }, `: ${pedido.nombre}`),
        ]),
        formulario,
      ]);
    }

    function crearPropuestos() {
      const pendientes = (ctx.registroCompleto.pedidosHospital || []).filter((p) => p.estado === 'pendiente');
      if (!pendientes.length) return crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.sinPedidos });
      const porAtender = ctx.armarBandejaQuiro().porAtender;
      return crearElemento('ul', { clase: 'materiales', id: 'hospitales-propuestos' },
        pendientes.map((p) => crearPedido(p, porAtender.find((x) => x.id === p.id) || null)));
    }

    // ---------- Lo hecho por el equipo de QUIRO (§3.1 de loop_036; C6): solo se lee, lo más nuevo primero ----------
    function crearHecho() {
      const entradas = (ctx.registroCompleto.registroQuiro || []).filter((e) => e.tipo === TIPO_REGISTRO).slice().reverse();
      if (!entradas.length) return crearElemento('p', { clase: 'texto-bloque', texto: 'Todavía no hay movimientos del equipo de QUIRO.' });
      return crearElemento('ol', { clase: 'historial', id: 'hospitales-hecho' }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
      ])));
    }

    // ---------- Pintar ----------
    function pintar() {
      $('banda-hospitales').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-hospitales', tabindex: '-1' }, ['Hospitales y clínicas', crearBotonAyuda('hospitalesQuiro', 'hospitales y clínicas')]),
        crearElemento('p', { clase: 'nota-pagina', texto: TEXTOS.nota }),
      ])]));
      $('hospitales-cuerpo').replaceChildren(
        crearSeccion(TITULOS.propuestos, 'Lo que piden los médicos', [crearPropuestos()]),
        crearSeccion(TITULOS.hospitales, 'Hospitales y clínicas', crearSeccionLugares(), 'hoja-seccion seccion-tabla'),
        crearSeccion(TITULOS.hecho, 'Lo hecho por el equipo de QUIRO', [crearHecho()]),
      );
    }

    const enfocarTitulo = () => { $('titulo-hospitales').focus(); return $('titulo-hospitales'); };
    const buscarEnCuerpo = (selector) => $('hospitales-cuerpo').querySelector(selector);

    // El foco va a la fila del lugar (su th dice dónde quedó) o, si ya no está, al título
    function enfocarFila(hospitalId) {
      const fila = existeLugar(hospitalId) ? buscarEnCuerpo(`tr[data-hospital="${hospitalId}"]`) : null;
      if (!fila) return enfocarTitulo();
      fila.children[0].focus();
      return fila.children[0];
    }

    // Va al botón de una fila o de un pedido (si sigue en pantalla) o, si no, al título
    function enfocarBoton(selector) {
      const origen = selector === null ? $(BOTON_AGREGAR) : buscarEnCuerpo(`button${selector}`);
      if (!origen) return enfocarTitulo();
      origen.focus();
      return origen;
    }

    // ---------- Abrir y cerrar (uno a la vez) ----------
    function prellenar(nuevo) {
      if (nuevo.tipo === 'validar') {
        const pedido = ctx.registroCompleto.pedidosHospital.find((p) => p.id === nuevo.pedidoId);
        return { [CAMPOS.nombre]: pedido.nombre, [CAMPOS.ciudad]: pedido.ciudad, [CAMPOS.tipo]: pedido.tipo || '' };
      }
      if (nuevo.tipo === 'corregir') {
        const lugar = lugarDe(nuevo.hospitalId);
        return { [CAMPOS.corregirNombre]: lugar.nombre, [CAMPOS.corregirCiudad]: lugar.ciudad, [CAMPOS.corregirTipo]: lugar.tipo };
      }
      return {};
    }

    function abrir(nuevo, foco) {
      Object.assign(estado, { abierto: nuevo, escrito: prellenar(nuevo) });
      pintar();
      const control = $(foco);
      if (control) control.focus();
    }

    function cerrarTodo() {
      Object.assign(estado, { abierto: null, escrito: {} });
      pintar();
    }

    // El botón que abrió cada panel (la acción distingue los botones de la fila o del pedido; null = «Agregar hospital o clínica»)
    const ACCION_DEL_PEDIDO = Object.freeze({ validar: 'agregar', noAgregar: 'noAgregar' });
    function describirOrigen(a) {
      if (a.tipo === 'agregarLugar') return null;
      if (a.tipo === 'convenio') return `[data-hospital="${a.hospitalId}"][data-accion="${a.accion}"]`;
      if (PANELES_DE_FILA.includes(a.tipo)) return `[data-hospital="${a.hospitalId}"][data-accion="${a.tipo}"]`;
      return `[data-pedido="${a.pedidoId}"][data-accion="${ACCION_DEL_PEDIDO[a.tipo]}"]`;
    }

    function cerrar() {
      const a = estado.abierto;
      cerrarTodo();
      if (a) enfocarBoton(describirOrigen(a));
      else enfocarTitulo();
    }

    const existeLugar = (hospitalId) => typeof hospitalId === 'string' && Object.hasOwn(ctx.obtenerHospitales(), hospitalId);

    // §3.2 de loop_036: un botón forjado (o uno que ya no aplica) dice el texto de la regla y no abre nada
    function abrirConvenio(hospitalId, accion) {
      if (!existeLugar(hospitalId) || !['piloto', 'contrato'].includes(accion)) return;
      const v = ctx.validarConvenioQuiro(hospitalId, accion, '');
      if (v.errores.convenio) {
        ctx.mostrarAvisoBreve(v.errores.convenio);
        return;
      }
      abrir({ tipo: 'convenio', hospitalId, accion }, v.pideAdministrador ? CAMPOS.cedula : FORMULARIOS.convenio);
    }

    // §5.1: lo mismo para «Extender» (filas 3 y 4: piloto terminado o sin convenio)
    function abrirExtender(hospitalId) {
      if (!existeLugar(hospitalId)) return;
      const v = ctx.validarExtensionConvenioQuiro(hospitalId);
      if (v.boton) {
        ctx.mostrarAvisoBreve(v.boton);
        return;
      }
      abrir({ tipo: 'extender', hospitalId }, CAMPOS.dias);
    }

    const FOCO_DE_PANEL = Object.freeze({ corregir: CAMPOS.corregirNombre, historial: 'historial-lugar-titulo' });
    function abrirPanelFila(hospitalId, tipo) {
      if (!existeLugar(hospitalId)) return;
      abrir({ tipo, hospitalId }, FOCO_DE_PANEL[tipo]);
    }

    function abrirPedido(pedidoId, tipo) {
      const pedido = (ctx.registroCompleto.pedidosHospital || []).find((p) => p.id === pedidoId && p.estado === 'pendiente');
      if (!pedido) return;
      abrir({ tipo, pedidoId }, tipo === 'validar' ? CAMPOS.nombre : CAMPOS.motivo);
    }

    // ---------- Lo escrito y los errores (D-126) ----------
    const leerValor = (id) => ($(id) ? $(id).value : '');
    const leerLugarEscrito = (ids) => ({ nombre: leerValor(ids.nombre), ciudad: leerValor(ids.ciudad), tipo: I.leerEleccion(ids.tipo) });

    function validarConvenio() {
      const a = estado.abierto;
      const v = ctx.validarConvenioQuiro(a.hospitalId, a.accion, leerValor(CAMPOS.cedula));
      return { ids: v.pideAdministrador ? { cedula: CAMPOS.cedula } : {}, errores: v.errores, cuenta: v.cuenta, pideAdministrador: v.pideAdministrador };
    }

    const IDS_ALTA = Object.freeze({ nombre: CAMPOS.nombre, ciudad: CAMPOS.ciudad, tipo: CAMPOS.tipo });
    const validarAlta = () => ({ ids: IDS_ALTA, errores: ctx.validarAltaHospitalQuiro(estado.abierto.pedidoId, leerLugarEscrito(IDS_ALTA)) });
    const validarNoAgregar = () => ({ ids: { motivo: CAMPOS.motivo }, errores: ctx.validarRechazoHospitalQuiro(estado.abierto.pedidoId, leerValor(CAMPOS.motivo)) });

    const IDS_LUGAR = Object.freeze({ nombre: CAMPOS.lugarNombre, ciudad: CAMPOS.lugarCiudad, tipo: CAMPOS.lugarTipo });
    const validarLugar = () => ({ ids: IDS_LUGAR, errores: ctx.validarLugarNuevoQuiro(leerLugarEscrito(IDS_LUGAR)) });

    const IDS_EXTENDER = Object.freeze({ dias: CAMPOS.dias, motivo: CAMPOS.extenderMotivo });
    const leerExtension = () => ({ dias: I.leerEleccion(CAMPOS.dias), motivo: leerValor(CAMPOS.extenderMotivo) });
    const validarExtender = () => ({ ids: IDS_EXTENDER, errores: ctx.validarExtensionConvenioQuiro(estado.abierto.hospitalId, leerExtension()) });

    const IDS_CORREGIR = Object.freeze({ nombre: CAMPOS.corregirNombre, ciudad: CAMPOS.corregirCiudad, tipo: CAMPOS.corregirTipo, motivo: CAMPOS.corregirMotivo });
    const leerCorreccion = () => Object.assign(leerLugarEscrito(IDS_CORREGIR), { motivo: leerValor(CAMPOS.corregirMotivo) });
    const validarCorregir = () => ({ ids: IDS_CORREGIR, errores: ctx.validarCorreccionLugarQuiro(estado.abierto.hospitalId, leerCorreccion()) });

    const VALIDADORES = Object.freeze({
      'form-convenio': validarConvenio,
      'form-validar-hospital': validarAlta,
      'form-no-agregar': validarNoAgregar,
      'form-agregar-lugar': validarLugar,
      'form-extender-convenio': validarExtender,
      'form-corregir-lugar': validarCorregir,
    });

    // Muestra los errores de campo; el que no es de un campo (convenio, pedido, botón, sin cambios) va al aviso. → true si hubo alguno
    function mostrarErrores(v) {
      Object.entries(v.ids).forEach(([clave, id]) => mostrarErrorCampo(id, v.errores[clave] || null));
      const suelto = v.errores.convenio || v.errores.pedido || v.errores.boton || v.errores.sinCambios;
      if (suelto) {
        ctx.mostrarAvisoBreve(suelto);
        return true;
      }
      const primero = Object.keys(v.ids).find((clave) => v.errores[clave]);
      if (!primero) return false;
      // En un grupo de botones (tipo, días), el foco va a su primer botón, como en «Agregar lista»
      const control = $(v.ids[primero]);
      const esGrupo = String(control.tagName).toLowerCase() === 'fieldset';
      (esGrupo ? control.querySelector('input') : control).focus();
      return true;
    }

    // ---------- Enviar ----------
    // Hace la escritura (app.js revalida y lanza sin tocar nada), cierra el panel y lleva el foco a donde diga «enfocar»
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
      return !fallo && enfocar ? enfocar(resultado) : enfocarTitulo();
    }

    function enviarConvenio() {
      const v = validarConvenio();
      if (mostrarErrores(v)) {
        if ($('convenio-zona')) $('convenio-zona').replaceChildren();
        return;
      }
      const { hospitalId, accion } = estado.abierto;
      const cedula = $(CAMPOS.cedula) ? $(CAMPOS.cedula).value : null;
      const nombre = nombreHospital(hospitalId);
      const fin = E.sumarDias(HOY, ctx.reglasHospital.diasPiloto);
      const lugar = decirLugar(hospitalId);
      if (accion === 'piloto') {
        ctx.pedirConfirmacion({
          titulo: `¿Abrir el piloto de ${nombre}?`,
          texto: `Del ${fechaDe(HOY)} al ${fechaDe(fin)}. ${v.cuenta.nombre} administra ${lugar.el} desde hoy; en QUIRO real le llega la invitación a su correo. ${lugar.uno} tiene un solo piloto.`,
          accion: 'Abrir el piloto',
          alConfirmar: () => hacer(() => ctx.abrirPilotoQuiro(hospitalId, cedula)),
        });
        return;
      }
      ctx.pedirConfirmacion({
        titulo: `¿Pasar ${nombre} a contrato?`,
        texto: v.pideAdministrador
          ? `Desde hoy ${lugar.el} paga sus listas y ${v.cuenta.nombre} ${lugar.lo} administra; en QUIRO real le llega la invitación a su correo. Las listas que ya hay en ${lugar.el} quedan por confirmar.`
          : 'Solo cambia la marca de piloto a contrato: nada cambia para los médicos.',
        accion: 'Pasar a contrato',
        alConfirmar: () => hacer(() => ctx.pasarAContratoQuiro(hospitalId, cedula)),
      });
    }

    // §4.3: sin confirmación (se ve lo que se agrega; «No agregar» pide motivo)
    function enviarAlta() {
      if (mostrarErrores(validarAlta())) return;
      const pedidoId = estado.abierto.pedidoId;
      const datos = leerLugarEscrito(IDS_ALTA);
      hacer(() => ctx.agregarHospitalQuiro(pedidoId, datos));
    }

    function enviarNoAgregar() {
      if (mostrarErrores(validarNoAgregar())) return;
      const pedidoId = estado.abierto.pedidoId;
      const motivo = leerValor(CAMPOS.motivo);
      hacer(() => ctx.rechazarHospitalQuiro(pedidoId, motivo));
    }

    // §4.2 (P10): sin confirmación; el foco va a la fila nueva (app.js devuelve su id)
    function enviarLugar() {
      if (mostrarErrores(validarLugar())) return;
      const datos = leerLugarEscrito(IDS_LUGAR);
      hacer(() => ctx.agregarLugarQuiro(datos), enfocarFila);
    }

    // §5.3 (D-140): la confirmación dice antes, después y motivo; extender no se deshace
    function enviarExtender() {
      if (mostrarErrores(validarExtender())) return;
      const { hospitalId } = estado.abierto;
      const datos = leerExtension();
      const dias = Number(datos.dias);
      const x = ctx.calcularExtensionQuiro(hospitalId, dias);
      const textos = EXTENDER[x.sobre];
      ctx.pedirConfirmacion({
        titulo: textos.titulo(nombreHospital(hospitalId)),
        texto: textos.ahora(fecha(x.despues), fecha(x.antes), dias),
        detalle: [`Motivo: ${R.limpiarTexto(datos.motivo)}`],
        accion: 'Extender',
        alConfirmar: () => hacer(() => ctx.extenderConvenioQuiro(hospitalId, datos), () => enfocarBoton(`[data-hospital="${hospitalId}"][data-accion="extender"]`)),
      });
    }

    // §6.3 (D-141): la confirmación dice solo lo que cambia, con el motivo
    function describirCambios(lugar, datos) {
      const nuevo = { nombre: juntarEspacios(datos.nombre), ciudad: juntarEspacios(datos.ciudad), tipo: datos.tipo };
      const lineas = [['Nombre', (l) => l.nombre], ['Ciudad', (l) => l.ciudad], ['Tipo', (l) => nombrarTipo(l.tipo)]]
        .filter(([, leer]) => leer(lugar) !== leer(nuevo)).map(([rotulo, leer]) => `${rotulo}: ${leer(lugar)} → ${leer(nuevo)}`);
      return [...lineas, `Motivo: ${R.limpiarTexto(datos.motivo)}`];
    }

    function enviarCorregir() {
      if (mostrarErrores(validarCorregir())) return;
      const { hospitalId } = estado.abierto;
      const datos = leerCorreccion();
      const lugar = lugarDe(hospitalId);
      ctx.pedirConfirmacion({
        titulo: `¿Corregir los datos de ${lugar.nombre}?`,
        texto: TEXTOS.corregir,
        detalle: describirCambios(lugar, datos),
        accion: 'Corregir',
        alConfirmar: () => hacer(() => ctx.corregirLugarQuiro(hospitalId, datos), () => enfocarFila(hospitalId)),
      });
    }

    const ENVIOS = Object.freeze({ 'form-convenio': enviarConvenio, 'form-validar-hospital': enviarAlta, 'form-no-agregar': enviarNoAgregar,
      'form-agregar-lugar': enviarLugar, 'form-extender-convenio': enviarExtender, 'form-corregir-lugar': enviarCorregir });

    // Al escribir la cédula: la zona cambia sin redibujar (el foco no se mueve)
    function revisarCedula() {
      const a = estado.abierto;
      $('convenio-zona').replaceChildren(...[crearNotaCuenta(a.hospitalId, a.accion, escrito(CAMPOS.cedula))].filter(Boolean));
    }

    const IDS_RECORDADOS = new Set(Object.values(CAMPOS));
    // Lo escrito (por id) y lo elegido (por el nombre del grupo de botones) sobreviven al repintar
    function recordarEscrito(evento) {
      const control = evento.target;
      if (!control || typeof control.getAttribute !== 'function') return;
      const esBoton = control.getAttribute('type') === 'radio';
      const id = esBoton ? control.getAttribute('name') : control.getAttribute('id');
      if (!IDS_RECORDADOS.has(id)) return;
      estado.escrito[id] = esBoton ? control.getAttribute('value') : control.value;
      if (id === CAMPOS.cedula) revisarCedula();
    }

    function atenderClic(evento) {
      const control = evento.target.closest('button');
      if (!control || !control.dataset) return;
      const { accion, hospital, pedido } = control.dataset;
      if (accion === 'piloto' || accion === 'contrato') abrirConvenio(hospital, accion);
      else if (accion === 'extender') abrirExtender(hospital);
      else if (accion === 'corregir' || accion === 'historial') abrirPanelFila(hospital, accion);
      else if (accion === 'agregarLugar') abrir({ tipo: 'agregarLugar' }, CAMPOS.lugarNombre);
      else if (accion === 'agregar') abrirPedido(pedido, 'validar');
      else if (accion === 'noAgregar') abrirPedido(pedido, 'noAgregar');
      else if (accion === 'cancelar') cerrar();
    }

    function conectarEventos() {
      const pantalla = $('pantalla-hospitales');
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

    // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §9.2): adonde lleva «Ir a resolverlo» de «Pedidos» (la pantalla ya está pintada).
    // Un pedido de lugar: su título en «Lo que piden los médicos»; «Corregir datos de un lugar»: la fila del lugar. Si ya no está, el título.
    function enfocarPedido(pedidoId) {
      const li = $('hospitales-cuerpo').querySelector(`li[data-pedido="${pedidoId}"]`);
      const titulo = li ? li.querySelector('strong') : null;
      if (!titulo) return enfocarTitulo();
      titulo.focus();
      return titulo;
    }

    const enfocarLugar = (hospitalId) => enfocarFila(hospitalId);

    return Object.freeze({ pintar, conectarEventos, reiniciar, enfocarPedido, enfocarLugar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaHospitalesQuiro = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
