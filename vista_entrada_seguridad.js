'use strict';
// Sección «Entrada y seguridad» de «Mi cuenta» (loop_034, DISENO_CAMBIOS_DE_FLUJO.md §3.8; D-133 (4), D-109, D-034-1):
// el correo de la cuenta, la contraseña (crear o cambiar: pide la actual y la nueva, cada una con «Mostrar contraseña») y
// las sesiones abiertas (C.8 de loop_018, movidas aquí sin cambio de textos). Al cambiar la contraseña se cierran las demás
// sesiones. Amenaza A1: la contraseña vive solo en su casilla mientras se escribe; tras «Guardar», «Cambiar» o «Cancelar»
// la casilla se vacía; se guarda solo su huella (contrasena.js, cuenta.js). Los intentos fallidos se cuentan en memoria
// (en la maqueta, recargar la página los reinicia).
// loop_038, tanda 2d (DISENO_HOSPITALES_Y_CLINICAS.md §8.2; R-3 de la revisión de loop_036): después de las sesiones, lo que el
// equipo de QUIRO cambió en la cuenta (p. ej. «Devolver el acceso»), solo de la cuenta en uso (C11) y solo si hay algo.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaEntradaSeguridad), como vista_plan.js.

(function iniciarVistaEntradaSeguridad(raiz) {
  const PISTA_NUEVA = 'Al menos 8 caracteres. Puede usar espacios y palabras; no hace falta mayúsculas ni símbolos.';
  const IDS = Object.freeze({ actual: 'seguridad-actual', nueva: 'seguridad-nueva' });
  const AVISO_CAMBIADA = 'Su contraseña cambió y se cerraron sus otras sesiones. En QUIRO real le llega a su correo el aviso «Tu contraseña cambió; si no fuiste tú, avisa».';
  const AVISO_CREADA = 'Quedó su contraseña.';

  function crear(ctx) {
    const { Q, I, CU, CT, R, $ } = ctx;
    const { crearElemento, crearIcono, crearBotonIconoTexto, mostrarErrorCampo } = I;
    const REGLAS = ctx.reglasCuenta;
    const limpiar = R.limpiarTexto;
    // formulario: null | 'crear' | 'cambiar'. intentos y bloqueado: la contraseña actual mal escrita (en memoria)
    const estado = { formulario: null, intentos: 0, bloqueado: false };
    let trabajo = Promise.resolve();

    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    const obtenerSesiones = (cuentaId) => (Object.hasOwn(ctx.registroCompleto.sesiones, cuentaId) ? ctx.registroCompleto.sesiones[cuentaId] : []);
    const cuentaPropia = () => ctx.obtenerPersona().cuentaId;
    const tieneCorreoConfirmado = (cuenta) => cuenta.correoConfirmado === true && limpiar(cuenta.correo) !== '';

    function describirCorreo(cuenta) {
      if (limpiar(cuenta.correo) === '') return 'sin correo';
      return `${cuenta.correo} · ${cuenta.correoConfirmado ? 'confirmado' : 'sin confirmar'}`;
    }

    function describirContrasena(cuenta) {
      if (!cuenta.contrasena) return 'todavía no tiene';
      if (cuenta.contrasenaCambiadaEl) return `cambiada el ${ctx.describirMomento(cuenta.contrasenaCambiadaEl)}`;
      return cuenta.contrasenaCreadaEl ? `creada el ${ctx.describirMomento(cuenta.contrasenaCreadaEl)}` : 'creada';
    }

    // ---------- Formularios (§3.8; §11.2: actual 6 · nueva 6, cada una con su «Mostrar» debajo) ----------
    const crearNueva = () => I.crearCampoContrasena({ id: 'seguridad-nueva', etiqueta: 'Contraseña nueva', autocompletar: 'new-password', pista: PISTA_NUEVA,
      maximo: REGLAS.maximoContrasena * 2, ancho: 'largo' });

    function crearAcciones(textoEnviar, idEnviar, desactivado) {
      return crearElemento('div', { clase: 'acciones-form' }, [
        crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'seguridad-cancelar', texto: 'Cancelar' }),
        crearBotonIconoTexto({ icono: 'key-round', texto: textoEnviar, clase: 'boton--principal', atributos: { type: 'submit', id: idEnviar, disabled: desactivado } }),
      ]);
    }

    function crearFormCrear(cuenta) {
      return crearElemento('form', { id: 'form-crear-contrasena', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Crear contraseña' }, [
        I.crearUsuarioOculto('seguridad-usuario', cuenta.correo),
        crearElemento('div', { clase: 'rejilla-campos' }, [crearNueva()]),
        crearAcciones('Guardar la contraseña', 'seguridad-crear-enviar', false),
      ]);
    }

    function crearFormCambiar(cuenta) {
      return crearElemento('form', { id: 'form-cambiar-contrasena', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Cambiar contraseña' }, [
        I.crearUsuarioOculto('seguridad-usuario', cuenta.correo),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearCampoContrasena({ id: 'seguridad-actual', etiqueta: 'Contraseña actual', autocompletar: 'current-password', maximo: REGLAS.maximoContrasena * 2, ancho: 'largo' }),
          crearNueva(),
        ]),
        crearAcciones('Cambiar la contraseña', 'seguridad-cambiar-enviar', estado.bloqueado),
      ]);
    }

    // Matriz cerrada de §3.8: correo confirmado × tiene contraseña
    function crearAccionesContrasena(cuenta) {
      if (!tieneCorreoConfirmado(cuenta)) {
        return crearElemento('p', { clase: 'nota', id: 'seguridad-sin-correo', texto: 'Para crear su contraseña, primero agregue y confirme su correo en «Mis datos».' });
      }
      if (!cuenta.contrasena) {
        return estado.formulario === 'crear' ? crearFormCrear(cuenta)
          : crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'key-round', texto: 'Crear contraseña', atributos: { id: 'seguridad-crear' } })]);
      }
      return estado.formulario === 'cambiar' ? crearFormCambiar(cuenta)
        : crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'key-round', texto: 'Cambiar contraseña', atributos: { id: 'seguridad-cambiar' } })]);
    }

    // ---------- Sesiones (C.8: una por tipo de equipo; aviso de equipo nuevo; sin bloqueo automático) ----------
    function crearSesiones(cuentaId) {
      const sesiones = obtenerSesiones(cuentaId);
      const nueva = sesiones.find((s) => s.equipoNuevo && !s.reconocida);
      // Informa, no vence: aviso informativo, nunca el ámbar de «Caduca pronto» (decisión 13 de loop_015).
      const aviso = nueva ? crearAvisoInfo([
        crearElemento('strong', { texto: `Se entró a su cuenta desde un equipo nuevo: ${Q.TIPOS_EQUIPO[nueva.tipo].toLowerCase()}, el ${ctx.describirMomento(nueva.desde)}.` }),
        ' Si no fue usted, cierre esa sesión.',
        crearElemento('span', { clase: 'acciones-aviso' }, [
          crearBotonIconoTexto({ icono: 'check', texto: 'Sí, fui yo', atributos: { 'data-sesion-reconocer': nueva.tipo } }),
          crearBotonIconoTexto({ icono: 'log-out', texto: 'Cerrar esa sesión', atributos: { 'data-sesion-cerrar': nueva.tipo } }),
        ]),
      ], { role: 'status' }) : null;
      const filas = sesiones.map((s) => crearElemento('li', { clase: 'material' }, [
        crearElemento('span', { clase: 'material-nombre', texto: Q.TIPOS_EQUIPO[s.tipo] }),
        crearElemento('span', { clase: 'material-dato', texto: `Abierta desde el ${ctx.describirMomento(s.desde)}` }),
        crearElemento('span', { clase: 'material-dato', texto: s.actual ? 'Este equipo' : (s.equipoNuevo && !s.reconocida ? 'Equipo nuevo' : 'Otro equipo') }),
        s.actual ? null : crearElemento('span', { clase: 'material-acciones' }, [
          crearBotonIconoTexto({ icono: 'log-out', texto: 'Cerrar', clase: 'boton--fila', textoOculto: ` ${Q.nombrarSesion(s.tipo)}`, atributos: { 'data-sesion-cerrar': s.tipo } }),
        ]),
      ]));
      return [
        crearElemento('h3', { clase: 'hoja-subseccion-titulo', id: 'cuenta-sesiones-titulo', tabindex: '-1', texto: 'Sesiones abiertas' }),
        aviso,
        filas.length ? crearElemento('ul', { clase: 'materiales' }, filas) : crearElemento('p', { clase: 'texto-bloque', texto: 'No hay sesiones abiertas.' }),
        crearElemento('p', { clase: 'nota', texto: 'Una sesión por tipo de equipo: computador, tablet o teléfono. QUIRO no bloquea la cuenta por sí solo; usted ve sus sesiones y las cierra.' }),
      ];
    }

    // ---------- loop_038, tanda 2d (DISENO_HOSPITALES_Y_CLINICAS.md §8.2; R-3 de loop_036): lo que el equipo de QUIRO cambió ----------
    // Solo las entradas de la propia cuenta firmadas por el equipo (C11), lo más nuevo arriba, sin botones; sin ninguna, nada (D-144)
    // loop_044, CR-17 (M-3 de loop_038): el papel sale de hospital.js por el ctx, no de un literal copiado
    const listarCambiosDelEquipo = (cuentaId) => (ctx.registroCompleto.auditoriaCuentas || [])
      .filter((a) => a.cuentaId === cuentaId && a.papel === ctx.HO.PAPEL_EQUIPO_QUIRO).slice().reverse();

    function crearCambiosDelEquipo(cuentaId) {
      const cambios = listarCambiosDelEquipo(cuentaId);
      if (!cambios.length) return [];
      return [
        crearElemento('h3', { clase: 'hoja-subseccion-titulo', id: 'cuenta-cambios-quiro-titulo', tabindex: '-1', texto: 'Cambios que hizo el equipo de QUIRO en su cuenta' }),
        crearElemento('ol', { clase: 'historial', 'aria-labelledby': 'cuenta-cambios-quiro-titulo' }, cambios.map((a) => crearElemento('li', { clase: 'historial-entrada' }, [
          crearElemento('p', { clase: 'historial-que', texto: a.que }),
          crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(a) }),
        ]))),
        crearElemento('p', { clase: 'nota', texto: 'Quedan aquí para que usted sepa quién cambió qué en su cuenta. Nadie los borra.' }),
      ];
    }

    // ---------- La sección (después de «Mis datos» y antes de «Mi plan») ----------
    function crearSeccion(cuentaId) {
      const cuenta = ctx.obtenerCuentas()[cuentaId];
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'cuenta-seguridad-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'cuenta-seguridad-titulo', tabindex: '-1', texto: 'Entrada y seguridad' }),
        crearDatos([['Correo de su cuenta', describirCorreo(cuenta)], ['Contraseña', describirContrasena(cuenta)]]),
        crearAccionesContrasena(cuenta),
        ...crearSesiones(cuentaId).filter(Boolean),
        // C11: de la cuenta en uso (la persona que mira), nunca de otra
        ...crearCambiosDelEquipo(cuentaPropia()),
      ]);
    }

    // ---------- Validadores sin efectos (D-126): leen las casillas, no guardan lo escrito ----------
    const contextoDe = (cuenta) => ({ cedula: limpiar(cuenta.cedula), correo: cuenta.correo, nombre: cuenta.nombre });
    const validarNueva = (texto, cuenta) => CT.validarContrasenaNueva(texto, contextoDe(cuenta), REGLAS, ctx.D.CONTRASENAS_CONOCIDAS);

    function validarCambio(actual, nueva, cuenta) {
      const errores = {};
      if (actual === '') errores.actual = 'Escriba su contraseña actual.';
      const errorNueva = validarNueva(nueva, cuenta);
      if (errorNueva) errores.nueva = errorNueva;
      else if (actual !== '' && actual.normalize('NFKC') === nueva.normalize('NFKC')) errores.nueva = 'La contraseña nueva tiene que ser distinta de la actual.';
      return errores;
    }

    const leer = (id) => ($(id) ? $(id).value : '');
    const VALIDADORES = Object.freeze({
      'form-crear-contrasena': () => {
        const error = validarNueva(leer(IDS.nueva), ctx.obtenerCuentas()[cuentaPropia()]);
        return { ids: { nueva: IDS.nueva }, errores: error ? { nueva: error } : {} };
      },
      'form-cambiar-contrasena': () => ({ ids: IDS, errores: validarCambio(leer(IDS.actual), leer(IDS.nueva), ctx.obtenerCuentas()[cuentaPropia()]) }),
    });

    function mostrarErrores(ids, errores) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) $(ids[primero]).focus();
      return Boolean(primero);
    }

    // ---------- Guardar (crear o cambiar): solo la huella; al cambiarla, se cierran las demás sesiones ----------
    async function calcularHuella(texto, idCasilla) {
      try {
        return await CT.crearHuella(texto, REGLAS, ctx.cripto);
      } catch (error) {
        if (error.message !== CT.TEXTO_SIN_CRIPTO) throw error;
        mostrarErrores({ nueva: idCasilla }, { nueva: CT.TEXTO_SIN_CRIPTO });
        return null;
      }
    }

    // loop_035 (R-6, §7.5): crear y cambiar son dos reglas con su propia guarda (cuenta.js); aquí solo se guarda lo que devuelven
    function guardar(cuentaId, r, cambiada) {
      ctx.guardarCuentas(r.registradas);
      ctx.anotarAuditoriaCuenta(r.auditoria);
      if (cambiada) ctx.cerrarOtrasSesiones(cuentaId);
      ctx.guardarRegistro();
      estado.formulario = null;
      ctx.repintarTodo();
      $('cuenta-seguridad-titulo').focus();
      ctx.mostrarAvisoBreve(cambiada ? AVISO_CAMBIADA : AVISO_CREADA);
    }

    // loop_035, tanda 2f (R-6, §7.5; B6): un formulario «Crear contraseña» viejo (otra pestaña ya la creó) no guarda: la
    // sección se repinta con «Cambiar contraseña», que pide la actual, y se dice por qué
    function avisarQueYaTiene() {
      estado.formulario = null;
      ctx.cuenta.pintar();
      $('cuenta-seguridad-titulo').focus();
      ctx.mostrarAvisoBreve(CU.TEXTOS_CONTRASENA.yaTiene);
    }

    async function crearContrasena() {
      const cuentaId = cuentaPropia();
      const texto = leer(IDS.nueva);
      I.vaciarContrasena(IDS.nueva);
      // Antes de nada se vuelve a leer la cuenta guardada (otra pestaña pudo crearla después de dibujarse este formulario)
      const cuenta = ctx.releerCuenta(cuentaId);
      if (cuenta.contrasena) {
        avisarQueYaTiene();
        return;
      }
      const error = validarNueva(texto, cuenta);
      if (mostrarErrores({ nueva: IDS.nueva }, error ? { nueva: error } : {})) return;
      const huella = await calcularHuella(texto, IDS.nueva);
      if (!huella) return;
      // La huella tarda: se lee otra vez justo antes de guardar
      if (ctx.releerCuenta(cuentaId).contrasena) {
        avisarQueYaTiene();
        return;
      }
      guardar(cuentaId, CU.crearContrasenaCuenta(ctx.registroCompleto.cuentas, ctx.obtenerCuentas(), cuentaId, huella, new Date()), false);
    }

    async function cambiarContrasena() {
      if (estado.bloqueado) return;
      const cuentaId = cuentaPropia();
      const cuenta = ctx.obtenerCuentas()[cuentaId];
      const actual = leer(IDS.actual);
      const nueva = leer(IDS.nueva);
      I.vaciarContrasena(IDS.actual);
      I.vaciarContrasena(IDS.nueva);
      if (mostrarErrores(IDS, validarCambio(actual, nueva, cuenta))) return;
      if (!(await CT.verificarContrasena(actual, cuenta.contrasena, ctx.cripto))) {
        estado.intentos += 1;
        estado.bloqueado = estado.intentos >= REGLAS.intentosContrasenaActual;
        if (estado.bloqueado) $('seguridad-cambiar-enviar').setAttribute('disabled', '');
        mostrarErrores(IDS, { actual: estado.bloqueado
          ? `Escribió mal la contraseña actual ${estado.intentos} veces. En QUIRO real se espera unos minutos; en la maqueta, recargue la página para volver a intentar.`
          : 'La contraseña actual no coincide.' });
        return;
      }
      estado.intentos = 0;
      const huella = await calcularHuella(nueva, IDS.nueva);
      if (huella) guardar(cuentaId, await CU.cambiarContrasenaCuenta(ctx.registroCompleto.cuentas, ctx.obtenerCuentas(), cuentaId, actual, huella, new Date(), ctx.cripto), true);
    }

    // ---------- Sesiones: cerrar y reconocer ----------
    function cambiarSesiones(cambiar, aviso) {
      const cuentaId = cuentaPropia();
      ctx.registroCompleto.sesiones[cuentaId] = cambiar(obtenerSesiones(cuentaId));
      ctx.guardarRegistro();
      ctx.cuenta.pintar();
      $('cuenta-sesiones-titulo').focus();
      ctx.mostrarAvisoBreve(aviso);
    }

    function abrirFormulario(cual, idFoco) {
      estado.formulario = cual;
      ctx.cuenta.pintar();
      $(idFoco).focus();
    }

    function cancelar() {
      I.vaciarContrasena(IDS.actual);
      I.vaciarContrasena(IDS.nueva);
      estado.formulario = null;
      ctx.cuenta.pintar();
      $('cuenta-seguridad-titulo').focus();
    }

    function conectarEventos() {
      $('pantalla-cuenta').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.dataset.mostrarContrasena && boton.closest('#form-crear-contrasena, #form-cambiar-contrasena')) I.alternarContrasena(boton);
        else if (boton.id === 'seguridad-crear') abrirFormulario('crear', IDS.nueva);
        else if (boton.id === 'seguridad-cambiar') abrirFormulario('cambiar', IDS.actual);
        else if (boton.id === 'seguridad-cancelar') cancelar();
        else if (boton.dataset.sesionCerrar) {
          const tipo = boton.dataset.sesionCerrar;
          cambiarSesiones((sesiones) => Q.cerrarSesion(sesiones, tipo), `Se cerró ${Q.nombrarSesion(tipo)}.`);
        } else if (boton.dataset.sesionReconocer) {
          const tipo = boton.dataset.sesionReconocer;
          cambiarSesiones((sesiones) => sesiones.map((s) => (s.tipo === tipo ? Object.assign({}, s, { reconocida: true }) : s)), 'Quedó anotado que esa entrada fue suya.');
        }
      });
      $('pantalla-cuenta').addEventListener('submit', (evento) => {
        const id = evento.target.id;
        if (id !== 'form-crear-contrasena' && id !== 'form-cambiar-contrasena') return;
        evento.preventDefault();
        trabajo = id === 'form-crear-contrasena' ? crearContrasena() : cambiarContrasena();
      });
      const atenderCorreccion = (evento) => I.atenderCorreccion(evento, VALIDADORES);
      $('pantalla-cuenta').addEventListener('input', atenderCorreccion);
      $('pantalla-cuenta').addEventListener('change', atenderCorreccion);
    }

    const reiniciar = () => { estado.formulario = null; };
    // Lo pendiente de la sección (la huella y su verificación): app.js y las pruebas lo pueden esperar.
    const esperar = () => trabajo;

    return Object.freeze({ crearSeccion, conectarEventos, reiniciar, esperar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaEntradaSeguridad = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
