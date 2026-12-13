'use strict';
// Cuenta de la persona de loop_034 (DISENO_CAMBIOS_DE_FLUJO.md §2.3, §3.1, §3.2, §4.3, §4.4, §4.6 y §4.7; D-127, D-133,
// D-134): el correo y su código, los datos y el alta de la cuenta (solo la persona: ninguna lista, D-127), los cambios
// de «Mis datos» con los códigos que pide cada uno, la auditoría de la cuenta y el correo enmascarado.
// Amenazas: A1 (la contraseña nunca entra aquí: solo su huella), A3 (código con azar seguro, atado a propósito, destino y
// valores; uso único; vence; intentos), A4 (los repetidos se miran solo con el correo confirmado), A5 (la escritura
// revalida y lanza si falta un código).
// Funciones puras (sin DOM ni reloj): momento, azar, ajustes y reglas entran por parámetro. reglas = REGLAS_PLAN más
// REGLAS_CUENTA (cifrasCodigo, maximoLetrasRegistro, minutosVigenciaCodigo, intentosCodigo).
// Navegador: globalThis.QuiroCuenta; Node: module.exports.

(function iniciarModuloCuenta(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  // loop_035 (R-6, §7.5): cambiar la contraseña verifica la actual dentro de la regla
  const CT = enNode ? require('./contrasena.js') : raiz.QuiroContrasena;
  if (!R || !Q || !CT) throw new Error('cuenta.js necesita reglas.js, equipo.js y contrasena.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §6.2): «recuperar», el código de «Olvidé mi contraseña»
  const PROPOSITOS = crearMapa({ alta: 'alta', aceptar: 'aceptar', cambioDatos: 'cambioDatos', correoNuevo: 'correoNuevo', recuperar: 'recuperar' });
  // loop_041 (§6.2; LOPDP, responsabilidad proactiva): la aceptación de los términos queda en la auditoría del alta, sin campo nuevo
  const TEXTO_ALTA_AUDITORIA = 'Creó su cuenta y aceptó los términos y la política de privacidad (versión de ejemplo).';
  const PAPEL_CUENTA = 'cuenta';
  const TIPO_EQUIPO_ALTA = 'computador';
  const MILISEGUNDOS_MINUTO = 60000;
  const DOS_A_LA_32 = 2 ** 32;
  const LETRAS_VISIBLES_CORREO = 2;
  const SIN_CONFIRMAR_PARA_CAMBIAR = 'Primero confirme su correo; después podrá cambiar este dato.';

  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const { validarCorreo, normalizarCorreo, normalizarRegistro } = R;

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  function lanzarPrimerError(errores) {
    const mensajes = Object.values(errores);
    if (mensajes.length) throw new Error(mensajes[0]);
  }

  // El celular se compara en E.164; si alguno no la tiene (un celular viejo), se compara lo limpio (§4.6): una sola regla, la de equipo.js.
  const { esMismoCelular } = Q;
  const guardarCelular = (texto) => R.normalizarCelular(texto) || R.limpiarCelular(texto);

  // ---------- §3.2: el código al correo ----------
  // A3: el azar sale de crypto.getRandomValues (nunca de Math.random). → función que da un número en [0, 1).
  function crearAzarSeguro(cripto) {
    if (!cripto || typeof cripto.getRandomValues !== 'function') throw new Error('El azar seguro necesita crypto.getRandomValues');
    return () => cripto.getRandomValues(new Uint32Array(1))[0] / DOS_A_LA_32;
  }

  // solicitud = { proposito, destino, para? }: para = los valores pedidos (crearParaCambio) a los que queda atado.
  function emitirCodigo(solicitud, azar, momento, reglas) {
    const s = solicitud || {};
    if (typeof s.proposito !== 'string' || !Object.hasOwn(PROPOSITOS, s.proposito)) throw new Error(`El propósito del código «${s.proposito}» no existe`);
    if (typeof azar !== 'function') throw new Error('Emitir el código necesita el generador de azar');
    if (!(momento instanceof Date)) throw new Error('Emitir el código necesita el momento');
    const cifras = exigirNumero(reglas, 'cifrasCodigo');
    const tope = 10 ** cifras;
    const enviado = String(Math.min(tope - 1, Math.floor(azar() * tope))).padStart(cifras, '0');
    const codigo = { proposito: s.proposito, destino: normalizarCorreo(s.destino), enviado, emitidoEl: R.convertirMomentoATexto(momento), intentos: 0 };
    if (s.para) codigo.para = Object.assign({}, s.para);
    return codigo;
  }

  // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.6): donde el código llega al correo (el buzón de ejemplo) y no se muestra en pantalla
  const TEXTOS_CODIGO = Object.freeze({
    pantalla: { vacio: 'Escriba el código que se muestra en pantalla.', noCoincide: 'El código no coincide. Revise el que se muestra en pantalla o pida otro.' },
    correo: { vacio: 'Escriba el código que le llegó al correo.', noCoincide: 'El código no coincide. Revise el último que le llegó o pida otro.' },
  });

  // → { error, codigo } (el código con los intentos sumados o confirmado; nunca muta el recibido). Gana la primera fila.
  // opciones = { alCorreo }: los textos del código que llega al correo en vez del que se muestra en pantalla.
  function validarCodigo(escrito, codigo, destinoActual, momento, reglas, opciones) {
    if (!codigo || typeof codigo.enviado !== 'string') throw new Error('Validar el código necesita el código emitido');
    const vigencia = exigirNumero(reglas, 'minutosVigenciaCodigo');
    const intentos = exigirNumero(reglas, 'intentosCodigo');
    const textos = opciones && opciones.alCorreo === true ? TEXTOS_CODIGO.correo : TEXTOS_CODIGO.pantalla;
    const responder = (error, extra) => ({ error, codigo: Object.assign({}, codigo, extra || {}) });
    const limpio = limpiar(escrito);
    if (limpio === '') return responder(textos.vacio);
    if (normalizarCorreo(destinoActual) !== codigo.destino) return responder('Cambió el correo: pida otro código.');
    if (codigo.confirmadoPara) return responder('Ese código ya se usó: pida otro.');
    const emitido = R.leerMomentoTexto(codigo.emitidoEl);
    if (!emitido || momento.getTime() - emitido.getTime() > vigencia * MILISEGUNDOS_MINUTO) return responder('El código venció: pida otro.');
    if (codigo.intentos >= intentos) return responder('Escribió mal el código demasiadas veces: pida otro.');
    if (limpio !== codigo.enviado) return responder(textos.noCoincide, { intentos: codigo.intentos + 1 });
    return responder(null, { confirmadoPara: codigo.destino });
  }

  const estaConfirmadoPara = (codigo, correo) => Boolean(codigo) && typeof codigo.confirmadoPara === 'string' && codigo.confirmadoPara === normalizarCorreo(correo);

  // A7: lo que ve otra persona, y el aviso del código. 'postgradista@ejemplo.invalid' → 'po…@ejemplo.invalid'.
  function enmascararCorreo(correo) {
    const normal = normalizarCorreo(correo);
    const arroba = normal.indexOf('@');
    if (arroba < 0) return '';
    return `${[...normal.slice(0, arroba)].slice(0, LETRAS_VISIBLES_CORREO).join('')}…${normal.slice(arroba)}`;
  }

  // ---------- §2.3: los datos de «Crear mi cuenta» (forma, luego correo confirmado, luego repetidos: A4) ----------
  const validarRegistro = (texto, reglas) => R.validarRegistroProfesional(texto, exigirNumero(reglas, 'maximoLetrasRegistro'));

  function validarCelular(texto) {
    if (estaVacio(R.limpiarCelular(texto))) return 'Escriba su celular: es el dato de contacto de su cuenta.';
    return R.validarCelularCuenta(texto);
  }

  const TEXTOS_REPETIDO = Object.freeze({
    cedula: 'Ya hay una cuenta de QUIRO con esa cédula: cada persona tiene una sola. Si es suya, entre con ella en «Iniciar sesión».',
    correo: 'Ese correo ya es de otra cuenta de QUIRO. Si es suyo, entre con esa cuenta; si no, escriba otro.',
    registro: 'Ese registro profesional ya está en otra cuenta de QUIRO. Si es suyo, escriba al equipo de QUIRO para revisarlo.',
  });

  // La forma de los datos del alta (las dos vías: correo y contraseña, o servicio de ejemplo)
  function validarFormaDatosCuenta(d, ajustes, reglas) {
    const errores = {};
    const poner = (campo, error) => { if (error) errores[campo] = error; };
    poner('cedula', R.validarCedulaPersona(d.cedula, ajustes));
    poner('nombre', estaVacio(d.nombre) ? 'Escriba los nombres y apellidos.' : null);
    poner('celular', validarCelular(d.celular));
    poner('correo', estaVacio(d.correo) ? 'Escriba su correo: ahí le llegan los códigos de QUIRO.' : validarCorreo(d.correo));
    poner('registro', validarRegistro(d.registro, reglas));
    poner('declaro', d.declaro === true ? null : 'Marque que el registro profesional es suyo.');
    return errores;
  }

  // Los repetidos: solo con el correo confirmado (A4), por código o por el servicio
  function sumarRepetidos(errores, d, cuentas) {
    if (!errores.cedula && Q.buscarCuentaPorCedula(cuentas, d.cedula)) errores.cedula = TEXTOS_REPETIDO.cedula;
    if (Q.buscarCuentaPorCorreo(cuentas, d.correo)) errores.correo = TEXTOS_REPETIDO.correo;
    if (!errores.registro && Q.buscarCuentaPorRegistro(cuentas, d.registro)) errores.registro = TEXTOS_REPETIDO.registro;
    return errores;
  }

  // datos = { cedula, nombre, celular, correo, registro, declaro }; codigo: el del correo (propósito alta).
  function validarDatosCuenta(datos, cuentas, codigo, ajustes, reglas) {
    const d = datos || {};
    const errores = validarFormaDatosCuenta(d, ajustes, reglas);
    if (errores.correo) return errores;
    // R-1 (A3 «atado a propósito»): un código confirmado para otro flujo no crea la cuenta.
    if (codigo && codigo.proposito !== PROPOSITOS.alta) {
      errores.correo = 'Confirme su correo con el código antes de seguir.';
      return errores;
    }
    if (!estaConfirmadoPara(codigo, d.correo)) {
      const cambio = codigo && typeof codigo.confirmadoPara === 'string';
      errores.correo = cambio ? 'Cambió el correo: confírmelo de nuevo.' : 'Confirme su correo con el código antes de seguir.';
      return errores;
    }
    return sumarRepetidos(errores, d, cuentas);
  }

  // loop_041, tanda 2a (§6.2; D-153): las mismas reglas sin el código: el servicio de ejemplo ya confirmó el correo
  function validarDatosCuentaConServicio(datos, cuentas, ajustes, reglas) {
    const d = datos || {};
    const errores = validarFormaDatosCuenta(d, ajustes, reglas);
    return errores.correo ? errores : sumarRepetidos(errores, d, cuentas);
  }

  const crearEntradaAuditoria = (cuentaId, que, nombre, momentoTexto) => ({ cuentaId, que, papel: PAPEL_CUENTA, nombre, cuando: momentoTexto });

  // Arma la cuenta nueva (las dos vías) y su sesión en este equipo; extra: lo propio de la vía (la huella, o nada)
  function armarAlta(registradas, cuentas, d, extra, momento) {
    const momentoTexto = R.convertirMomentoATexto(momento);
    const nueva = Q.registrarCuentaNueva(registradas, cuentas, { cedula: d.cedula, nombre: d.nombre, telefono: d.celular, correo: d.correo });
    const cuenta = Object.assign({}, nueva.registradas[nueva.cuentaId], {
      correoConfirmado: true, registroProfesional: limpiar(d.registro), registroDeclarado: true,
    }, typeof extra === 'function' ? extra(momentoTexto) : {});
    return {
      registradas: Object.assign({}, nueva.registradas, { [nueva.cuentaId]: cuenta }),
      cuentaId: nueva.cuentaId,
      sesiones: [{ tipo: TIPO_EQUIPO_ALTA, desde: momentoTexto, actual: true, equipoNuevo: false, reconocida: true }],
      auditoria: crearEntradaAuditoria(nueva.cuentaId, TEXTO_ALTA_AUDITORIA, cuenta.nombre, momentoTexto),
    };
  }

  // §2.3 «Al crear»: solo la cuenta (D-127). → { registradas, cuentaId, sesiones, auditoria }; quien llama pone la cuenta
  // en uso, la sesión y la entrada de auditoría en el registro. Revalida todo: nunca a medias.
  function registrarCuenta(registradas, cuentas, datos, codigo, huella, momento, ajustes, reglas) {
    lanzarPrimerError(validarDatosCuenta(datos, cuentas, codigo, ajustes, reglas));
    if (!Q.esHuellaGuardadaValida(huella)) throw new Error('La cuenta necesita la huella de su contraseña (nunca el texto)');
    return armarAlta(registradas, cuentas, datos, (momentoTexto) => ({ contrasena: Object.assign({}, huella), contrasenaCreadaEl: momentoTexto }), momento);
  }

  // loop_041 (§6.2): sin contraseña (podrá crearla en «Entrada y seguridad» o con «Olvidé mi contraseña»); el servicio no se guarda
  // (se entra por el correo, YAGNI): solo se exige que la vista diga cuál fue. Misma salida que registrarCuenta.
  function registrarCuentaConServicio(registradas, cuentas, datos, servicio, momento, ajustes, reglas) {
    if (typeof servicio !== 'string' || estaVacio(servicio)) throw new Error('Falta el servicio con el que entró (Google o Microsoft)');
    lanzarPrimerError(validarDatosCuentaConServicio(datos, cuentas, ajustes, reglas));
    return armarAlta(registradas, cuentas, datos, null, momento);
  }

  // ---------- §4.3: «Mis datos» (matriz cerrada: qué cambió × correo confirmado) ----------
  // Los valores a los que queda atado un código pedido en «Mis datos» (si la persona cambia uno, pide otro código).
  const crearParaCambio = (d) => ({ celular: guardarCelular(d.telefono), correo: normalizarCorreo(d.correo), registro: normalizarRegistro(d.registro) });
  const esMismoPara = (a, b) => Boolean(a) && Boolean(b) && a.celular === b.celular && a.correo === b.correo && a.registro === b.registro;

  function describirQueCambia(antes, d) {
    return {
      nombre: limpiar(antes.nombre) !== limpiar(d.nombre),
      celular: !esMismoCelular(antes.telefono, d.telefono),
      correo: normalizarCorreo(antes.correo) !== normalizarCorreo(d.correo),
      registro: normalizarRegistro(antes.registroProfesional) !== normalizarRegistro(d.registro),
    };
  }

  // antes: la cuenta (unión); despues = { nombre, telefono, correo, registro }. → { fila, cambia, codigos, errores }.
  function decidirCodigosCambio(antes, despues) {
    const cambia = describirQueCambia(antes, despues || {});
    const confirmado = antes.correoConfirmado === true && !estaVacio(antes.correo);
    const decidir = (fila, codigos, errores) => ({ fila, cambia, codigos, errores: errores || {} });
    const sensible = cambia.celular || cambia.registro;
    if (!cambia.nombre && !cambia.correo && !sensible) return decidir(1, []);
    if (!cambia.correo && !sensible) return decidir(2, []);
    if (confirmado && !cambia.correo) return decidir(3, [PROPOSITOS.cambioDatos]);
    if (confirmado) return decidir(4, [PROPOSITOS.cambioDatos, PROPOSITOS.correoNuevo]);
    if (!sensible) return decidir(5, [PROPOSITOS.correoNuevo]);
    const errores = {};
    if (cambia.celular) errores.telefono = SIN_CONFIRMAR_PARA_CAMBIAR;
    if (cambia.registro) errores.registro = SIN_CONFIRMAR_PARA_CAMBIAR;
    return decidir(6, [], errores);
  }

  // repetidos: false → solo la forma (lo que se ve antes de pedir un código, A4); true → también correo y registro de otra
  function validarDatosCambio(cuentas, cuentaId, antes, d, cambia, reglas, repetidos = true) {
    const errores = {};
    const poner = (campo, error) => { if (error && !errores[campo]) errores[campo] = error; };
    poner('nombre', estaVacio(d.nombre) ? 'Escriba los nombres y apellidos.' : null);
    if (cambia.celular) poner('telefono', validarCelular(d.telefono));
    if (cambia.correo) poner('correo', estaVacio(d.correo) ? 'Escriba su correo: ahí le llegan los códigos de QUIRO.' : validarCorreo(d.correo));
    if (cambia.registro) {
      poner('registro', validarRegistro(d.registro, reglas));
      poner('declaro', d.declaro === true ? null : 'Marque que el registro profesional es suyo.');
    }
    if (!repetidos) return errores;
    const ajena = (c) => c && c.cuentaId !== cuentaId;
    if (cambia.correo && ajena(Q.buscarCuentaPorCorreo(cuentas, d.correo))) poner('correo', TEXTOS_REPETIDO.correo);
    if (cambia.registro && ajena(Q.buscarCuentaPorRegistro(cuentas, d.registro))) poner('registro', TEXTOS_REPETIDO.registro);
    return errores;
  }

  // Lo que muestra «Mis datos» sin lanzar (la escritura, aplicarCambiosCuenta, revalida y lanza: A5): la forma y la fila 6
  // de §4.3; con { repetidos: true }, además el correo y el registro de otra cuenta (solo tras el código al correo actual).
  function validarCambiosCuenta(cuentas, cuentaId, datos, reglas, opciones) {
    if (typeof cuentaId !== 'string' || !Object.hasOwn(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    const d = datos || {};
    const decision = decidirCodigosCambio(cuentas[cuentaId], d);
    const errores = validarDatosCambio(cuentas, cuentaId, cuentas[cuentaId], d, decision.cambia, reglas, Boolean(opciones && opciones.repetidos));
    return Object.assign({}, decision.errores, errores);
  }

  // A5: cada código que la matriz pide tiene que estar confirmado, para su destino y para estos mismos datos.
  function exigirCodigo(codigo, proposito, destino, para) {
    if (!codigo || codigo.proposito !== proposito || !estaConfirmadoPara(codigo, destino)) throw new Error(`Falta confirmar el código (${proposito}) al correo`);
    if (!esMismoPara(codigo.para, para)) throw new Error('Cambió sus datos: pida otro código.');
  }

  // datos = { nombre, telefono, correo, registro, declaro }; codigos = { cambioDatos?, correoNuevo? }.
  // → { registradas, auditoria: [entradas], avisoAlCorreoAnterior: correo | null }. Lanza si falta lo que la matriz pide.
  function aplicarCambiosCuenta(registradas, cuentas, cuentaId, datos, codigos, momento, reglas) {
    if (typeof cuentaId !== 'string' || !Object.hasOwn(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    const antes = cuentas[cuentaId];
    const d = datos || {};
    const decision = decidirCodigosCambio(antes, d);
    lanzarPrimerError(decision.errores);
    const { cambia } = decision;
    lanzarPrimerError(validarDatosCambio(cuentas, cuentaId, antes, d, cambia, reglas));
    const para = crearParaCambio(d);
    const c = codigos || {};
    if (decision.codigos.includes(PROPOSITOS.cambioDatos)) exigirCodigo(c.cambioDatos, PROPOSITOS.cambioDatos, antes.correo, para);
    if (decision.codigos.includes(PROPOSITOS.correoNuevo)) exigirCodigo(c.correoNuevo, PROPOSITOS.correoNuevo, d.correo, para);
    const momentoTexto = R.convertirMomentoATexto(momento);
    const cuenta = Object.assign({}, registradas && Object.hasOwn(registradas, cuentaId) ? registradas[cuentaId] : antes);
    delete cuenta.cuentaId;
    const nombre = limpiar(d.nombre);
    const auditoria = [];
    const anotar = (que) => auditoria.push(crearEntradaAuditoria(cuentaId, que, nombre, momentoTexto));
    if (cambia.nombre) {
      anotar(`Cambió su nombre: «${limpiar(antes.nombre)}» → «${nombre}».`);
      const anteriores = [...new Set(Q.listarNombresDeCuenta(antes).slice(1).concat(antes.nombre))].filter((n) => n !== nombre);
      Object.assign(cuenta, { nombre, nombresAnteriores: anteriores });
    }
    if (cambia.celular) {
      anotar(`Cambió su celular: «${R.formatearCelular(guardarCelular(antes.telefono))}» → «${R.formatearCelular(guardarCelular(d.telefono))}».`);
      cuenta.telefono = guardarCelular(d.telefono);
      if (typeof cuenta.telefonoConfirmado === 'boolean') cuenta.telefonoConfirmado = false;
    }
    let avisoAlCorreoAnterior = null;
    if (cambia.correo) {
      const anterior = normalizarCorreo(antes.correo);
      if (decision.fila === 4) {
        avisoAlCorreoAnterior = anterior;
        anotar(`Cambió su correo: «${anterior}» → «${normalizarCorreo(d.correo)}». Se avisó al correo anterior.`);
      } else {
        if (anterior !== '') anotar(`Cambió su correo: «${anterior}» → «${normalizarCorreo(d.correo)}».`);
        anotar('Confirmó su correo.');
      }
      Object.assign(cuenta, { correo: normalizarCorreo(d.correo), correoConfirmado: true });
    }
    if (cambia.registro) {
      const anterior = limpiar(antes.registroProfesional);
      anotar(`Cambió su registro profesional: «${anterior === '' ? 'sin anotar' : anterior}» → «${limpiar(d.registro)}».`);
      Object.assign(cuenta, { registroProfesional: limpiar(d.registro), registroDeclarado: true });
    }
    if (auditoria.length === 0) return { registradas: Object.assign({}, registradas), auditoria, avisoAlCorreoAnterior };
    return { registradas: Object.assign({}, registradas, { [cuentaId]: cuenta }), auditoria, avisoAlCorreoAnterior };
  }

  // ---------- §3.8: «Entrada y seguridad» guarda la huella nueva (nunca el texto: A1) ----------
  // → { registradas, auditoria: [entrada], tipo: 'creada' | 'cambiada' }. Cerrar las demás sesiones al cambiarla lo hace
  // quien llama (las sesiones no son datos de la cuenta registrada).
  // loop_035 (R-6, DISENO_ADMINISTRADOR_HOSPITAL.md §7.5; amenaza B6): ya no se exporta; la llaman crearContrasenaCuenta y
  // cambiarContrasenaCuenta, cada una con su guarda (decidir «creada» o «cambiada» mirando la cuenta dejaba que un
  // formulario «Crear contraseña» viejo reemplazara la contraseña sin pedir la actual).
  function guardarContrasena(registradas, cuentas, cuentaId, huella, momento) {
    if (typeof cuentaId !== 'string' || !Object.hasOwn(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    if (!Q.esHuellaGuardadaValida(huella)) throw new Error('La contraseña se guarda solo como huella (nunca el texto)');
    const momentoTexto = R.convertirMomentoATexto(momento);
    const antes = cuentas[cuentaId];
    const tipo = antes.contrasena ? 'cambiada' : 'creada';
    const cuenta = Object.assign({}, registradas && Object.hasOwn(registradas, cuentaId) ? registradas[cuentaId] : antes, { contrasena: Object.assign({}, huella) });
    delete cuenta.cuentaId;
    if (tipo === 'creada') cuenta.contrasenaCreadaEl = momentoTexto;
    else cuenta.contrasenaCambiadaEl = momentoTexto;
    const que = tipo === 'creada' ? 'Creó su contraseña.' : 'Cambió su contraseña.';
    return { registradas: Object.assign({}, registradas, { [cuentaId]: cuenta }), auditoria: [crearEntradaAuditoria(cuentaId, que, antes.nombre, momentoTexto)] };
  }

  const TEXTOS_CONTRASENA = Object.freeze({
    yaTiene: 'Su cuenta ya tiene contraseña: para cambiarla, use «Cambiar contraseña», que pide la actual.',
    noTiene: 'Su cuenta todavía no tiene contraseña: créela primero.',
    actualMal: 'La contraseña actual no coincide.',
  });

  function exigirCuenta(cuentas, cuentaId) {
    if (typeof cuentaId !== 'string' || !Object.hasOwn(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    return cuentas[cuentaId];
  }

  // Crear: solo si la cuenta todavía no tiene contraseña. → { registradas, auditoria }
  function crearContrasenaCuenta(registradas, cuentas, cuentaId, huella, momento) {
    if (exigirCuenta(cuentas, cuentaId).contrasena) throw new Error(TEXTOS_CONTRASENA.yaTiene);
    return guardarContrasena(registradas, cuentas, cuentaId, huella, momento);
  }

  // Cambiar: siempre con la actual, verificada aquí (no solo en la vista). El texto de la actual no sale en nada (A1).
  // cripto: el de la plataforma (crypto.subtle), por parámetro. → Promise<{ registradas, auditoria }>
  async function cambiarContrasenaCuenta(registradas, cuentas, cuentaId, textoActual, huellaNueva, momento, cripto) {
    const cuenta = exigirCuenta(cuentas, cuentaId);
    if (!cuenta.contrasena) throw new Error(TEXTOS_CONTRASENA.noTiene);
    if (!Q.esHuellaGuardadaValida(huellaNueva)) throw new Error('La contraseña se guarda solo como huella (nunca el texto)');
    if (typeof textoActual !== 'string' || !(await CT.verificarContrasena(textoActual, cuenta.contrasena, cripto))) throw new Error(TEXTOS_CONTRASENA.actualMal);
    return guardarContrasena(registradas, cuentas, cuentaId, huellaNueva, momento);
  }

  // ---------- loop_041, tanda 2a (§6.2; T6): «Olvidé mi contraseña» ----------
  // codigo: el de propósito «recuperar», ya confirmado para ese correo (acceso.validarCodigoRecuperacion: uso único, vence, intentos).
  // → { registradas, cuentaId, sesiones: [] (todas fuera: no entra solo), auditoria: [entrada] }. Lanza sin cambiar nada si falta algo.
  const TEXTOS_RECUPERAR = Object.freeze({ cambiada: 'Cambió su contraseña con «Olvidé mi contraseña».', creada: 'Creó su contraseña con «Olvidé mi contraseña».' });

  function restablecerContrasena(registradas, cuentas, correo, codigo, huella, momento) {
    if (!codigo || codigo.proposito !== PROPOSITOS.recuperar || !estaConfirmadoPara(codigo, correo)) throw new Error('Falta confirmar el código para recuperar la contraseña');
    const encontrada = Q.buscarCuentaPorCorreo(cuentas, correo);
    if (!encontrada) throw new Error('Ese correo no tiene una cuenta en QUIRO');
    const r = guardarContrasena(registradas, cuentas, encontrada.cuentaId, huella, momento);
    const tipo = cuentas[encontrada.cuentaId].contrasena ? 'cambiada' : 'creada';
    const auditoria = r.auditoria.map((e) => Object.assign({}, e, { que: TEXTOS_RECUPERAR[tipo] }));
    return { registradas: r.registradas, cuentaId: encontrada.cuentaId, sesiones: [], auditoria };
  }

  const api = Object.freeze({
    PROPOSITOS,
    validarCorreo,
    normalizarCorreo,
    normalizarRegistro,
    crearAzarSeguro,
    emitirCodigo,
    validarCodigo,
    enmascararCorreo,
    validarDatosCuenta,
    registrarCuenta,
    // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §6.2)
    TEXTO_ALTA_AUDITORIA,
    validarDatosCuentaConServicio,
    registrarCuentaConServicio,
    restablecerContrasena,
    crearParaCambio,
    esMismoPara,
    decidirCodigosCambio,
    validarCambiosCuenta,
    aplicarCambiosCuenta,
    crearContrasenaCuenta,
    cambiarContrasenaCuenta,
    // loop_035, tanda 2f (R-6, §7.5): la vista dice el mismo texto de la regla cuando un formulario viejo llega tarde
    TEXTOS_CONTRASENA,
  });

  raiz.QuiroCuenta = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
