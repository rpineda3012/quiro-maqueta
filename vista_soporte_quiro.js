'use strict';
// Pantalla #soporte, «Cuentas y pruebas» del equipo de QUIRO (loop_036, DISENO_EQUIPO_QUIRO.md §7; D-96, D-108 (2), D-133 (5)):
// buscar una cuenta por su cédula, ver su tarjeta (nombre, correo enmascarado, prueba gratis y hospitales con contrato o piloto;
// y, desde loop_044 (CR-1), su plan y sus facturas sin datos de la tarjeta ni de la factura; nada más, C11), extender su prueba una sola vez con motivo y devolverle el acceso cambiando su correo después de confirmar su
// identidad con quien administra su hospital (o con quien firmó el contrato). Ningún campo de contraseña: QUIRO nunca fija la
// contraseña de otra persona (C4). Lo hecho por el equipo solo se lee (C6).
// Solo DOM y foco: qué se puede hacer y los textos de error los da equipo_quiro.js (por ctx); la escritura la hace app.js con la
// regla, que revalida y lanza sin tocar nada. Un formulario abierto a la vez, dentro de la tarjeta.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaSoporteQuiro).

(function iniciarVistaSoporteQuiro(raiz) {
  const CAMPOS = Object.freeze({ cedula: 'soporte-cedula', dias: 'extender-dias', motivo: 'extender-motivo', quien: 'devolver-quien', firmante: 'devolver-firmante',
    como: 'devolver-como', correo: 'devolver-correo' });
  const FORMULARIOS = Object.freeze({ buscar: 'form-buscar-cuenta', extender: 'form-extender-prueba', devolver: 'form-devolver-acceso' });
  const TITULOS = Object.freeze({ buscar: 'soporte-buscar-titulo', cuenta: 'soporte-cuenta-titulo', hecho: 'soporte-hecho-titulo', plan: 'soporte-plan-titulo' });
  const TIPOS_REGISTRO = Object.freeze(['prueba', 'cuenta']);
  const TIPO_FIRMANTE = 'firmante';

  function crear(ctx) {
    const { R, I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, mostrarErrorCampo } = I;
    const limpiar = (texto) => R.limpiarTexto(texto || '');
    const estadoVacio = () => ({ abierto: null, dias: '', motivo: '', quien: '', firmante: '', como: '', correo: '' });
    // cuentaId: la cuenta buscada (su tarjeta se ve); abierto: 'extender' | 'devolver' | null. Lo escrito sobrevive al repintar.
    const estado = Object.assign({ cuentaId: null, cedula: '' }, estadoVacio());
    const fecha = (texto) => ctx.describirFecha(String(texto).slice(0, 10));
    const contarDias = (n) => (n === 1 ? '1 día' : `${n} días`);
    const boton = (icono, texto, atributos, clase, textoOculto) => crearBotonIconoTexto({ icono, texto, clase, textoOculto, atributos });
    const botonCancelar = () => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-accion': 'cancelar', texto: 'Cancelar' });
    const crearSeccion = (id, texto, hijos, atributos) => crearElemento('section', Object.assign({ clase: 'hoja-seccion', 'aria-labelledby': id }, atributos || {}), [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto }), ...hijos]);
    const conCampoSolo = (campo) => {
      campo.setAttribute('class', `${campo.getAttribute('class')} campo-solo`);
      return campo;
    };

    // ---------- Buscar (§7.1) ----------
    function crearBuscar() {
      const campo = conCampoSolo(crearCampo({ id: CAMPOS.cedula, etiqueta: 'Cédula', valor: estado.cedula, ancho: 'corto',
        atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula } }));
      return crearElemento('form', { id: FORMULARIOS.buscar, clase: 'formulario-ficha', novalidate: true, role: 'search', 'aria-label': 'Buscar una cuenta por su cédula' }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [campo]),
        crearElemento('div', { clase: 'acciones-form' }, [boton('search', 'Buscar', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // ---------- La tarjeta de la cuenta (§7.1; C11: solo lo que da EQ.describirCuenta) ----------
    function describirPrueba(p) {
      let texto = 'Sin usar';
      if (p.estado === 'noAplica') texto = 'No aplica: no es titular de ninguna lista';
      else if (p.estado === 'vigente') texto = `Vigente: ${p.diasQuedan === 1 ? 'queda 1 día' : `quedan ${p.diasQuedan} días`} (vence el ${fecha(p.venceEl)})`;
      else if (p.estado === 'termino') texto = `Terminó el ${fecha(p.terminoEl)}`;
      return p.extension ? `${texto}; extendida ${contarDias(p.extension.dias)} el ${fecha(p.extension.el)}` : texto;
    }

    const describirCorreo = (t) => (t.correoConfirmado ? t.correo : `${t.correo} (sin confirmar)`);

    // Los datos con la forma de siempre (dl.datos, como «Mi cuenta» y «Mi plan»)
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos', id: 'soporte-cuenta-datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));

    // Un botón que no se puede usar queda aria-disabled con su razón al lado (patrón VM4 de loop_035): cada acción en su renglón
    function crearAccion(accion, icono, texto, razon, nombre) {
      const razonId = `soporte-razon-${accion}`;
      return crearElemento('div', { clase: 'acciones-bloque' }, [
        boton(icono, texto, { 'data-accion': accion, 'aria-disabled': razon ? 'true' : null, 'aria-describedby': razon ? razonId : null }, 'boton--fila', `: ${nombre}`),
        razon ? crearElemento('p', { clase: 'nota', id: razonId, texto: razon }) : null,
      ]);
    }

    // ---------- loop_044, CR-1 (DISENO_REVISION_NAVEGACION.md §4.1; B-1, T44-2): «Plan y facturas», solo lectura ----------
    // Lo mismo que la persona ve en «Mi plan y facturas»: el nombre y la fecha salen de plan_cuenta.js y la tabla es la de vista_mi_plan.js. app.js da solo
    // { plan, precio, facturas }: ni la tarjeta (ni sus 4 últimos) ni los datos de la factura llegan aquí.
    function crearPlanYFacturas() {
      const { plan, precio, facturas } = ctx.describirPlanYFacturasQuiro(estado.cuentaId);
      const noPaga = plan.estado === ctx.PC.ESTADOS.noPaga; // el estado sale de plan_cuenta.js, no de un literal copiado
      const filaPlan = ['Plan', ctx.PC.nombrarPlan(plan)];
      const fechaPlan = ctx.PC.elegirFechaPlan(plan);
      const filas = noPaga ? [filaPlan] : [filaPlan, ['Precio', precio], fechaPlan ? [fechaPlan.rotulo, fecha(fechaPlan.fecha)] : null].filter(Boolean);
      let tabla = null;
      if (!noPaga) {
        tabla = facturas.length ? ctx.miPlan.crearTablaFacturas(facturas, 'soporte-facturas')
          : crearElemento('p', { clase: 'texto-bloque', id: 'soporte-sin-facturas', texto: ctx.miPlan.TEXTOS.sinFacturas });
      }
      return crearElemento('section', { 'aria-labelledby': TITULOS.plan }, [
        crearElemento('h3', { clase: 'hoja-subseccion-titulo', id: TITULOS.plan, texto: 'Plan y facturas' }),
        crearElemento('dl', { clase: 'datos', id: 'soporte-plan-datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })])),
        tabla,
      ]);
    }

    function crearTarjeta() {
      const t = ctx.describirCuentaQuiro(estado.cuentaId);
      const extension = ctx.validarExtensionQuiro(estado.cuentaId).boton || null;
      const devolucion = ctx.validarDevolucionQuiro(estado.cuentaId).boton || null;
      let formulario = null;
      if (estado.abierto === 'extender') formulario = crearFormExtender(t);
      if (estado.abierto === 'devolver') formulario = crearFormDevolver(t);
      return crearSeccion(TITULOS.cuenta, `Cuenta de ${t.nombre}`, [
        crearDatos([
          ['Nombre', t.nombre],
          ['Correo', describirCorreo(t)],
          ['Prueba gratis', describirPrueba(t.prueba)],
          ['Hospitales con contrato o piloto', t.hospitales.length ? t.hospitales.join(', ') : 'Ninguno'],
        ]),
        crearPlanYFacturas(),
        crearElemento('div', { clase: 'tarjeta-cuenta-acciones' }, [
          crearAccion('extender', 'calendar-clock', 'Extender la prueba', extension, t.nombre),
          crearAccion('devolver', 'mail-plus', 'Devolver el acceso', devolucion, t.nombre),
        ]),
        formulario,
      ], { 'aria-label': `Cuenta de ${t.nombre}`, 'data-cuenta': estado.cuentaId, clase: 'hoja-seccion tarjeta-cuenta' });
    }

    // ---------- Extender la prueba (§7.2; P15: de 1 a lo que dura su prueba, la que rige para ese titular) ----------
    function crearFormExtender(t) {
      const maximo = ctx.obtenerDiasPruebaQuiro(estado.cuentaId);
      const dias = conCampoSolo(crearCampo({ id: CAMPOS.dias, etiqueta: 'Días que se suman', valor: estado.dias, ancho: 'minimo',
        pista: `Hasta ${maximo} días: lo que dura su prueba.`, atributos: { inputmode: 'numeric', maxlength: 3 } }));
      return crearElemento('form', { id: FORMULARIOS.extender, clase: 'formulario-ficha formulario-fila', novalidate: true, 'aria-label': `Extender la prueba de ${t.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          dias,
          crearCampo({ id: CAMPOS.motivo, etiqueta: 'Motivo', valor: estado.motivo, ancho: 'completo', pista: 'Queda en el registro: quién, cuándo y por qué.' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), boton('check', 'Extender', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // ---------- Devolver el acceso (§7.3; C4, C5) ----------
    const NOTA_DEVOLVER = 'Antes de cambiar el correo, confirme que es la persona: llame a quien administra su hospital (o a quien firmó el contrato, si ella administra el hospital). QUIRO nunca fija la contraseña de otra persona: con el correo nuevo, ella la restablece con «Olvidé mi contraseña».';
    const buscarOpcion = (id) => ctx.listarConfirmadoresQuiro(estado.cuentaId).find((o) => o.id === id) || null;
    const pideFirmante = (id) => {
      const opcion = buscarOpcion(id);
      return Boolean(opcion) && opcion.tipo === TIPO_FIRMANTE;
    };

    function crearFormDevolver(t) {
      const opciones = ctx.listarConfirmadoresQuiro(estado.cuentaId).map((o) => ({ valor: o.id, texto: o.texto }));
      return crearElemento('form', { id: FORMULARIOS.devolver, clase: 'formulario-ficha formulario-fila', novalidate: true, 'aria-label': `Devolver el acceso a ${t.nombre}` }, [
        crearElemento('p', { clase: 'nota', texto: NOTA_DEVOLVER }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearEleccion({ id: CAMPOS.quien, leyenda: 'Quién confirmó su identidad', valor: estado.quien, ancho: 'completo', opciones, vacio: 'Elija quién confirmó' }),
          pideFirmante(estado.quien) ? crearCampo({ id: CAMPOS.firmante, etiqueta: 'Nombre de quien firmó el contrato', valor: estado.firmante, ancho: 'completo' }) : null,
          crearCampo({ id: CAMPOS.como, etiqueta: 'Cómo lo confirmó', valor: estado.como, ancho: 'completo', pista: 'Por ejemplo: llamada al teléfono del hospital.' }),
          crearCampo({ id: CAMPOS.correo, etiqueta: 'Correo nuevo', valor: estado.correo, ancho: 'completo', tipo: 'email', atributos: { autocomplete: 'off', spellcheck: 'false' } }),
        ].filter(Boolean)),
        crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), boton('mail-plus', 'Cambiar el correo', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // ---------- Lo hecho por el equipo de QUIRO (§7.1; C6): solo se lee, lo más nuevo primero ----------
    function crearHecho() {
      const entradas = (ctx.registroCompleto.registroQuiro || []).filter((e) => TIPOS_REGISTRO.includes(e.tipo)).slice().reverse();
      if (!entradas.length) return crearElemento('p', { clase: 'texto-bloque', texto: 'Todavía no hay movimientos del equipo de QUIRO.' });
      return crearElemento('ol', { clase: 'historial', id: 'soporte-hecho' }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
      ])));
    }

    // ---------- Pintar ----------
    function pintar() {
      $('banda-soporte').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-soporte', tabindex: '-1' }, ['Suscripciones', crearBotonAyuda('soporteQuiro', 'suscripciones')]), // loop_040, tanda 2d (§7.4)
        crearElemento('p', { clase: 'nota-pagina', texto: 'Busque una cuenta por su cédula para extender su prueba o devolverle el acceso. Aquí no se ven listas ni pacientes, y nunca se fija la contraseña de otra persona.' }),
      ])]));
      $('soporte-cuerpo').replaceChildren(...[
        crearSeccion(TITULOS.buscar, 'Buscar una cuenta', [crearBuscar()]),
        estado.cuentaId ? crearTarjeta() : null,
        crearSeccion(TITULOS.hecho, 'Lo hecho por el equipo de QUIRO', [crearHecho()]),
      ].filter(Boolean));
    }

    const enfocar = (id) => {
      const nodo = $(id);
      if (nodo) nodo.focus();
      return nodo;
    };

    // ---------- Abrir y cerrar (uno a la vez) ----------
    const botonDe = (accion) => Array.from($('soporte-cuerpo').querySelectorAll('button')).find((b) => b.getAttribute('data-accion') === accion) || null;

    // Desactivado: no hace nada (su razón ya se lee junto al botón). Forjado: dice la razón de la regla y no abre nada.
    function abrir(accion, control) {
      if (!estado.cuentaId || control.getAttribute('aria-disabled') === 'true') return;
      const v = accion === 'extender' ? ctx.validarExtensionQuiro(estado.cuentaId) : ctx.validarDevolucionQuiro(estado.cuentaId);
      if (v.boton) {
        ctx.mostrarAvisoBreve(v.boton);
        return;
      }
      Object.assign(estado, estadoVacio(), { abierto: accion });
      pintar();
      if (accion === 'extender') enfocar(CAMPOS.dias);
      else {
        const primera = $(CAMPOS.quien) ? $(CAMPOS.quien).querySelector('input, select') : null;
        if (primera) primera.focus();
        else enfocar(CAMPOS.como);
      }
    }

    function cerrar() {
      const accion = estado.abierto;
      Object.assign(estado, estadoVacio());
      pintar();
      const origen = accion ? botonDe(accion) : null;
      if (origen) origen.focus();
      else enfocar(TITULOS.cuenta);
    }

    // ---------- Lo que se lee de la pantalla ----------
    const leido = (id) => ($(id) ? $(id).value : '');
    const leerExtension = () => ({ dias: leido(CAMPOS.dias), motivo: leido(CAMPOS.motivo) });
    function leerDevolucion() {
      const quien = I.leerEleccion(CAMPOS.quien);
      const datos = { quien, como: leido(CAMPOS.como), correo: leido(CAMPOS.correo) };
      return pideFirmante(quien) ? Object.assign({ firmante: leido(CAMPOS.firmante) }, datos) : datos;
    }

    // ---------- Errores (D-126) ----------
    function validarBuscar() {
      const r = ctx.buscarCuentaQuiro(leido(CAMPOS.cedula));
      return { ids: { cedula: CAMPOS.cedula }, errores: r.error ? { cedula: r.error } : {}, cuentaId: r.cuentaId };
    }

    function validarExtender() {
      return { ids: { dias: CAMPOS.dias, motivo: CAMPOS.motivo }, errores: ctx.validarExtensionQuiro(estado.cuentaId, leerExtension()) };
    }

    function validarDevolver() {
      return { ids: { quien: CAMPOS.quien, firmante: CAMPOS.firmante, como: CAMPOS.como, correo: CAMPOS.correo },
        errores: ctx.validarDevolucionQuiro(estado.cuentaId, leerDevolucion()) };
    }

    const VALIDADORES = Object.freeze({
      'form-buscar-cuenta': validarBuscar,
      'form-extender-prueba': validarExtender,
      'form-devolver-acceso': validarDevolver,
    });

    // Muestra los errores de los campos que están en pantalla; el del botón (la regla cambió mientras tanto) va al aviso
    function mostrarErrores(v) {
      const enPantalla = Object.keys(v.ids).filter((clave) => $(v.ids[clave]));
      enPantalla.forEach((clave) => mostrarErrorCampo(v.ids[clave], v.errores[clave] || null));
      const suelto = Object.keys(v.errores).find((clave) => !enPantalla.includes(clave));
      if (suelto) {
        ctx.mostrarAvisoBreve(v.errores[suelto]);
        return true;
      }
      const primero = enPantalla.find((clave) => v.errores[clave]);
      if (!primero) return false;
      const control = $(v.ids[primero]);
      const foco = control.querySelector && control.querySelector('input, select') ? control.querySelector('input, select') : control;
      foco.focus();
      return true;
    }

    // ---------- Enviar ----------
    function hacer(accion) {
      try {
        accion();
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      Object.assign(estado, estadoVacio());
      pintar();
      return enfocar(TITULOS.cuenta);
    }

    function enviarBuscar() {
      const v = validarBuscar();
      estado.cedula = leido(CAMPOS.cedula);
      if (mostrarErrores(v)) {
        if (estado.cuentaId) {
          Object.assign(estado, estadoVacio(), { cuentaId: null });
          pintar();
          mostrarErrores(validarBuscar());
        }
        return;
      }
      Object.assign(estado, estadoVacio(), { cuentaId: v.cuentaId });
      pintar();
      enfocar(TITULOS.cuenta);
    }

    function enviarExtender() {
      const v = validarExtender();
      if (mostrarErrores(v)) return;
      const cuentaId = estado.cuentaId;
      const datos = leerExtension();
      const dias = Number(limpiar(datos.dias));
      const nombre = ctx.describirCuentaQuiro(cuentaId).nombre;
      ctx.pedirConfirmacion({
        titulo: `¿Extender la prueba de ${nombre}?`,
        texto: `${dias === 1 ? 'Se suma' : 'Se suman'} ${contarDias(dias)}: ahora vence el ${fecha(ctx.calcularVencimientoExtendido(cuentaId, dias))}. No se puede extender otra vez.`,
        accion: 'Extender',
        alConfirmar: () => hacer(() => ctx.extenderPruebaQuiro(cuentaId, datos)),
      });
    }

    function enviarDevolver() {
      const v = validarDevolver();
      if (mostrarErrores(v)) return;
      const cuentaId = estado.cuentaId;
      const datos = leerDevolucion();
      const opcion = buscarOpcion(datos.quien);
      const nombreHospital = opcion.texto.replace(/^Quien firmó el contrato de /, '');
      const confirmo = opcion.tipo === TIPO_FIRMANTE ? `${limpiar(datos.firmante).replace(/\s+/gu, ' ')}, quien firmó el contrato de ${nombreHospital}` : opcion.texto;
      ctx.pedirConfirmacion({
        titulo: `¿Cambiar el correo de ${ctx.describirCuentaQuiro(cuentaId).nombre}?`,
        texto: 'El correo nuevo queda sin confirmar: le llega un código para confirmarlo y, con él, restablece su contraseña. Queda registrado quién lo cambió, con quién se confirmó su identidad y cómo.',
        detalle: [`Correo nuevo: ${R.normalizarCorreo(datos.correo)}`, `Confirmó: ${confirmo}`, `Cómo: ${limpiar(datos.como)}`],
        accion: 'Cambiar el correo',
        alConfirmar: () => hacer(() => ctx.devolverAccesoQuiro(cuentaId, datos)),
      });
    }

    const ENVIOS = Object.freeze({ 'form-buscar-cuenta': enviarBuscar, 'form-extender-prueba': enviarExtender, 'form-devolver-acceso': enviarDevolver });

    // ---------- Escribir y elegir ----------
    const RECORDAR = Object.freeze({ [CAMPOS.cedula]: 'cedula', [CAMPOS.dias]: 'dias', [CAMPOS.motivo]: 'motivo', [CAMPOS.firmante]: 'firmante',
      [CAMPOS.como]: 'como', [CAMPOS.correo]: 'correo' });

    function recordarEscrito(evento) {
      const clave = RECORDAR[evento.target.id];
      if (clave) estado[clave] = evento.target.value;
    }

    // Elegir a quien firmó el contrato hace aparecer su nombre (y elegir otra opción lo quita): solo entonces se redibuja
    function cambiarQuien(evento) {
      const antes = pideFirmante(estado.quien);
      estado.quien = I.leerEleccion(CAMPOS.quien);
      if (pideFirmante(estado.quien) === antes) return false;
      pintar();
      const elegido = $(CAMPOS.quien) ? $(CAMPOS.quien).querySelector('input:checked') || $(CAMPOS.quien).querySelector('select') : null;
      if (elegido) elegido.focus();
      return Boolean(evento);
    }

    function atenderClic(evento) {
      const control = evento.target.closest('button');
      if (!control || !control.dataset) return;
      const { accion } = control.dataset;
      if (accion === 'extender' || accion === 'devolver') abrir(accion, control);
      else if (accion === 'cancelar') cerrar();
    }

    const esDeQuien = (control) => control.id === CAMPOS.quien || control.name === CAMPOS.quien;

    function conectarEventos() {
      const pantalla = $('pantalla-soporte');
      pantalla.addEventListener('click', atenderClic);
      pantalla.addEventListener('input', (evento) => {
        recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        if (estado.abierto === 'devolver' && esDeQuien(evento.target) && cambiarQuien(evento)) return;
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        const id = evento.target.id;
        if (Object.hasOwn(ENVIOS, id) && (id === FORMULARIOS.buscar || estado.abierto)) ENVIOS[id]();
      });
    }

    function reiniciar() {
      Object.assign(estado, estadoVacio(), { cuentaId: null, cedula: '' });
    }

    // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §9.2): «Ir a resolverlo» de un «Devolver el acceso» abre la tarjeta de esa cuenta,
    // sin formulario abierto (el equipo elige qué hacer) y con la casilla de la cédula vacía; el foco va al título de la tarjeta
    function abrirCuenta(cuentaId) {
      Object.assign(estado, estadoVacio(), { cuentaId, cedula: '' });
      pintar();
      return enfocar(TITULOS.cuenta);
    }

    return Object.freeze({ pintar, conectarEventos, reiniciar, abrirCuenta, validadores: VALIDADORES });
  }

  raiz.QuiroVistaSoporteQuiro = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
