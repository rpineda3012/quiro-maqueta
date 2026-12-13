'use strict';
// Entrar a QUIRO de loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §6.1 y matriz M2; D-147, D-153; amenazas T1, T4, T5, T6 y T13): la
// forma de lo escrito al entrar, entrar con correo y contraseña (el mismo mensaje exista o no el correo, contra una huella ficticia
// con el mismo trabajo), los intentos de ESTE navegador (no de una cuenta: no delatan qué correo existe), Google o Microsoft de
// ejemplo (un correo = una cuenta), olvidé mi contraseña (mismo mensaje; el código solo si hay cuenta) y la sesión de este equipo.
// Funciones puras (sin DOM ni reloj): cuentas, momento, azar y reglas entran por parámetro. reglas = REGLAS_PLAN más REGLAS_CUENTA
// (intentosEntrar, minutosEsperaEntrar, iteracionesHuella, bytesSal, bytesHuella, cifrasCodigo, minutosVigenciaCodigo, intentosCodigo).
// Navegador: globalThis.QuiroAcceso; Node: module.exports.

(function iniciarModuloAcceso(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const CU = enNode ? require('./cuenta.js') : raiz.QuiroCuenta;
  const CT = enNode ? require('./contrasena.js') : raiz.QuiroContrasena;
  if (!R || !Q || !CU || !CT) throw new Error('acceso.js necesita reglas.js, equipo.js, cuenta.js y contrasena.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  // Un servicio nuevo = una fila (Open/Closed). Mapa sin prototipo: «__proto__» o «toString» no son servicios.
  const SERVICIOS_MAPA = crearMapa({ google: 'Google', microsoft: 'Microsoft' });
  const SERVICIOS = Object.freeze(Object.assign({}, SERVICIOS_MAPA));
  const MILISEGUNDOS_MINUTO = 60000;
  const TIPO_ESTE_EQUIPO = 'computador';

  // Los textos de M2, en un solo lugar (D-144: llanos, ninguno con dos lecturas)
  const MENSAJES = Object.freeze({
    correoVacio: 'Escriba su correo.',
    contrasenaVacia: 'Escriba su contraseña.',
    noCoinciden: 'El correo o la contraseña no coinciden. Revise los dos o use «Olvidé mi contraseña».',
    espera: (minutos) => `Hizo muchos intentos. Espere ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} o use «Olvidé mi contraseña».`,
    recuperar: 'Si ese correo tiene una cuenta en QUIRO, le llegó un código. Revise también la carpeta de correo no deseado.',
    codigoVacio: 'Escriba el código que le llegó al correo.',
    codigoRecuperar: 'El código no coincide o venció. Revise el último que le llegó o pida otro.',
    yaTieneCuenta: 'Este correo ya tiene una cuenta en QUIRO. Entre con su contraseña o cree una nueva.',
  });

  const estaVacio = (v) => R.limpiarTexto(v) === '';

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  // ---------- La forma de lo escrito al entrar (M2, columna «forma inválida») ----------
  // Al entrar no se revisa el largo de la contraseña: una contraseña de antes sigue valiendo.
  function validarFormaEntrada(entrada) {
    const e = entrada || {};
    const errores = {};
    const correo = estaVacio(e.correo) ? MENSAJES.correoVacio : R.validarCorreo(e.correo);
    if (correo) errores.correo = correo;
    if (typeof e.contrasena !== 'string' || e.contrasena === '') errores.contrasena = MENSAJES.contrasenaVacia;
    return errores;
  }

  // ---------- T1: entrar con correo y contraseña ----------
  // La huella ficticia tiene la forma y las iteraciones de una real: verificar contra ella cuesta lo mismo (mismo tiempo).
  const ceros = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  function crearHuellaFicticia(reglas) {
    return Object.freeze({ algoritmo: CT.ALGORITMO, iteraciones: exigirNumero(reglas, 'iteracionesHuella'),
      sal: ceros(exigirNumero(reglas, 'bytesSal')), huella: ceros(exigirNumero(reglas, 'bytesHuella')) });
  }

  // → { cuentaId | null, huella }: la de la cuenta si tiene contraseña; si no (o si no hay cuenta), la ficticia
  function prepararEntrada(cuentas, correo, reglas) {
    const cuenta = Q.buscarCuentaPorCorreo(cuentas, correo);
    const conClave = cuenta && Q.esHuellaGuardadaValida(cuenta.contrasena);
    return { cuentaId: cuenta ? cuenta.cuentaId : null, huella: conClave ? cuenta.contrasena : crearHuellaFicticia(reglas) };
  }

  // Los intentos de este navegador dentro de la ventana de espera (los más viejos ya no cuentan)
  function listarRecientes(intentos, momento, reglas) {
    const ventana = exigirNumero(reglas, 'minutosEsperaEntrar') * MILISEGUNDOS_MINUTO;
    return (Array.isArray(intentos) ? intentos : []).map(R.leerMomentoTexto).filter((m) => m && momento.getTime() - m.getTime() < ventana);
  }

  // → null si puede probar; si no, el texto con los minutos que faltan para que salga de la ventana el más viejo de los recientes
  function revisarEspera(intentos, momento, reglas) {
    const tope = exigirNumero(reglas, 'intentosEntrar');
    const ventana = exigirNumero(reglas, 'minutosEsperaEntrar') * MILISEGUNDOS_MINUTO;
    const recientes = listarRecientes(intentos, momento, reglas);
    if (recientes.length < tope) return null;
    const masViejo = Math.min(...recientes.map((m) => m.getTime()));
    return MENSAJES.espera(Math.max(1, Math.ceil((masViejo + ventana - momento.getTime()) / MILISEGUNDOS_MINUTO)));
  }

  // entrada = { preparada, coincide, intentos, momento, reglas }. La espera se mira ANTES que la cuenta (T5).
  // → { entra: true, cuentaId, intentos: [] } | { entra: false, error, intentos }
  function decidirEntrada(entrada) {
    const { preparada, coincide, intentos, momento, reglas } = entrada || {};
    if (!(momento instanceof Date)) throw new Error('Decidir la entrada necesita el momento');
    const lista = Array.isArray(intentos) ? intentos : [];
    const espera = revisarEspera(lista, momento, reglas);
    if (espera) return { entra: false, error: espera, intentos: lista };
    const cuentaId = preparada && typeof preparada.cuentaId === 'string' ? preparada.cuentaId : null;
    if (coincide === true && cuentaId) return { entra: true, cuentaId, intentos: [] };
    const vigentes = listarRecientes(lista, momento, reglas).map(R.convertirMomentoATexto);
    return { entra: false, error: MENSAJES.noCoinciden, intentos: [...vigentes, R.convertirMomentoATexto(momento)] };
  }

  // ---------- D-153: Google o Microsoft de ejemplo ----------
  function exigirServicio(servicio) {
    if (typeof servicio !== 'string' || !Object.hasOwn(SERVICIOS_MAPA, servicio)) throw new Error(`El servicio «${servicio}» no existe`);
    return servicio;
  }

  function exigirCorreo(correo) {
    if (estaVacio(correo)) throw new Error('Falta el correo.');
    const error = R.validarCorreo(correo);
    if (error) throw new Error(error);
    return R.normalizarCorreo(correo);
  }

  // → { accion: 'entrar', cuentaId } (un correo = una cuenta, también sin contraseña) | { accion: 'completar', correo, servicio }
  function decidirEntradaConServicio(cuentas, servicio, correo) {
    exigirServicio(servicio);
    const normal = exigirCorreo(correo);
    const cuenta = Q.buscarCuentaPorCorreo(cuentas, normal);
    return cuenta ? { accion: 'entrar', cuentaId: cuenta.cuentaId } : { accion: 'completar', correo: normal, servicio };
  }

  // ---------- T1 y T6: olvidé mi contraseña ----------
  // → { mensaje (siempre el mismo), codigo | null }: el código solo si el correo tiene cuenta (va al buzón, nunca a la pantalla)
  function solicitarRecuperacion(cuentas, correo, azar, momento, reglas) {
    const normal = exigirCorreo(correo);
    const cuenta = Q.buscarCuentaPorCorreo(cuentas, normal);
    const codigo = cuenta ? CU.emitirCodigo({ proposito: CU.PROPOSITOS.recuperar, destino: normal }, azar, momento, reglas) : null;
    return { mensaje: MENSAJES.recuperar, codigo };
  }

  // Todo fallo dice lo mismo (sin cuenta, vencido, agotado, de otro propósito, ya usado): solo el vacío tiene su texto. Los intentos
  // siguen contando (A3). → { error, codigo }
  function validarCodigoRecuperacion(escrito, codigo, correo, momento, reglas) {
    if (estaVacio(escrito)) return { error: MENSAJES.codigoVacio, codigo };
    if (!codigo || codigo.proposito !== CU.PROPOSITOS.recuperar) return { error: MENSAJES.codigoRecuperar, codigo };
    const r = CU.validarCodigo(escrito, codigo, correo, momento, reglas);
    return { error: r.error ? MENSAJES.codigoRecuperar : null, codigo: r.codigo };
  }

  // ---------- T1: el correo que lleva un código (va al buzón de ejemplo; en QUIRO real, al correo) ----------
  const CORREOS_CODIGO = crearMapa({
    alta: { asunto: 'Su código para confirmar el correo en QUIRO', siNoLoPidio: 'Si usted no pidió crear una cuenta, no haga nada.' },
    recuperar: { asunto: 'Su código para cambiar la contraseña de QUIRO', siNoLoPidio: 'Si usted no pidió cambiar su contraseña, no haga nada: su contraseña sigue igual.' },
  });

  // → { para, asunto, texto }
  function armarCorreoCodigo(codigo, reglas) {
    if (!codigo || typeof codigo.proposito !== 'string' || !Object.hasOwn(CORREOS_CODIGO, codigo.proposito)) throw new Error('Ese código no se envía por correo desde aquí');
    const c = CORREOS_CODIGO[codigo.proposito];
    const minutos = exigirNumero(reglas, 'minutosVigenciaCodigo');
    return { para: codigo.destino, asunto: c.asunto, texto: `Su código es ${codigo.enviado}. Vence en ${minutos} minutos. ${c.siNoLoPidio}` };
  }

  // ---------- A4: tras confirmar el correo al crear la cuenta (solo lo ve quien recibió el código) ----------
  const decidirTrasConfirmarCorreo = (cuentas, correo) => (Q.buscarCuentaPorCorreo(cuentas, correo) ? 'yaTieneCuenta' : 'nueva');

  // ---------- T13: la sesión de este equipo ----------
  // Abrir: la de este equipo pasa a ser la actual; las demás siguen, no actuales. Cerrar: sale solo la de este equipo.
  function abrirSesionEnEsteEquipo(sesiones, momento) {
    const otras = (Array.isArray(sesiones) ? sesiones : []).filter((s) => !s.actual).map((s) => Object.assign({}, s, { actual: false }));
    return [...otras, { tipo: TIPO_ESTE_EQUIPO, desde: R.convertirMomentoATexto(momento), actual: true, equipoNuevo: false, reconocida: true }];
  }

  const cerrarSesionDeEsteEquipo = (sesiones) => (Array.isArray(sesiones) ? sesiones : []).filter((s) => !s.actual);

  const api = Object.freeze({
    SERVICIOS,
    MENSAJES,
    validarFormaEntrada,
    crearHuellaFicticia,
    prepararEntrada,
    revisarEspera,
    decidirEntrada,
    decidirEntradaConServicio,
    solicitarRecuperacion,
    validarCodigoRecuperacion,
    armarCorreoCodigo,
    decidirTrasConfirmarCorreo,
    abrirSesionEnEsteEquipo,
    cerrarSesionDeEsteEquipo,
  });

  raiz.QuiroAcceso = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
