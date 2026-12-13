'use strict';
// El hospital y quien lo administra, de loop_035 (DISENO_ADMINISTRADOR_HOSPITAL.md §2.2, §2.5, «Matriz cerrada», §7.2 y
// §7.3; D-106, D-107 (6), D-108 (1) y (4), D-121): el convenio de cada hospital (contrato, piloto o ninguno), quién lo
// administra, la regla de permisos por papel, hospital y acción (ASVS 4.0.3 V4.1 y V4.2: falla cerrado), pasar el papel
// y los movimientos del hospital, que solo se agregan.
// Amenazas: B1 (otro hospital: el hospital que administra un actor sale de lo guardado, nunca de lo que dice el actor),
// B3 (los movimientos solo se agregan), B4 (nunca queda un hospital con convenio sin administrador), B7 (un papel
// inventado no tiene permisos), B8 (de una cuenta ajena solo sale su nombre).
// loop_036 (DISENO_EQUIPO_QUIRO.md §2.4, §3.3 y «Matriz cerrada»; D-107 (1), D-108 (3), D-111 (4), D-121, D-137): el papel
// del equipo de QUIRO y sus diez acciones (reglas 0a a 0c, antes de las de loop_035), los hospitales vigentes (catálogo +
// convenios + hospitales nuevos: una sola puerta), la renovación del contrato y la cuenta del primer administrador.
// Amenazas: C1 (el equipo de QUIRO no ve listas ni pacientes), C2 (no cambia lo del hospital), C3 (nadie más hace lo suyo).
// loop_038 (DISENO_HOSPITALES_Y_CLINICAS.md §5.2, §7 y «Matriz cerrada»; D-138, D-140, D-141): las capas de los vigentes
// (datos corregidos y extensiones del convenio, por id: todo sigue unido), el fin del piloto con sus extensiones, la
// renovación del contrato con ancla (nunca acorta), el historial del lugar en «Administración» y las acciones EC y CD.
// Amenazas: C1 (EC y CD son del equipo de QUIRO, regla 0a; tampoco las hace el administrador del lugar), C2 (el historial lo
// ve solo quien administra ese lugar, con RA), C5 y C6 (las fechas extendidas salen de aquí, una sola fuente).
// loop_039 (DISENO_SOPORTE_QUIRO.md, «Matriz cerrada»; D-142): BQ (ver y atender los pedidos al equipo de QUIRO, regla 0a), PC
// (pedir algo sobre su lugar: solo quien lo administra, amenaza S7) y PD (sus datos personales, regla 0b′; M5 para el equipo).
// Funciones puras (sin DOM ni reloj): hoy, el momento, los ajustes y las reglas (REGLAS_HOSPITAL) entran por parámetro.
// Navegador: globalThis.QuiroHospital; Node: module.exports.

(function iniciarModuloHospital(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  if (!E || !R || !Q) throw new Error('hospital.js necesita estado.js, reglas.js y equipo.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const aTexto = (fecha) => R.convertirFechaATexto(fecha);
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  // ---------- §2.2: el convenio del hospital (gana la primera fila) ----------
  const CONVENIOS = crearMapa({ contrato: 'contrato', piloto: 'piloto', sin: 'sin' });
  const SIN_CONVENIO = Object.freeze({ tipo: CONVENIOS.sin, terminaEl: null, diasQuedan: null });

  // El inicio del piloto: una fecha («inicio») o, en el catálogo inventado, hace cuántos días empezó («inicioHaceDias»).
  function leerInicioPiloto(piloto, hoy) {
    const p = piloto || {};
    if (typeof p.inicio === 'string' && R.leerFechaTexto(p.inicio)) return R.leerFechaTexto(p.inicio);
    if (Number.isInteger(p.inicioHaceDias) && p.inicioHaceDias >= 0) return E.sumarDias(hoy, -p.inicioHaceDias);
    throw new Error('El piloto del hospital no tiene fecha de inicio');
  }

  // loop_038 §5.2: la última extensión de un convenio sobre 'piloto' o 'contrato' (el vigente las trae en orden), o null
  const EXTENSION_SOBRE = crearMapa({ piloto: 'piloto', contrato: 'contrato' });
  function buscarUltimaExtension(hospital, sobre) {
    const extensiones = hospital && Array.isArray(hospital.extensiones) ? hospital.extensiones : [];
    return extensiones.filter((e) => e && e.sobre === sobre).at(-1) || null;
  }

  // loop_038 §5.2 (L4): el fin del piloto (primer día sin piloto) → Date. La última extensión de piloto, o inicio + diasPiloto.
  function calcularFinPiloto(hospital, hoy, reglas) {
    const h = hospital || {};
    const ultima = buscarUltimaExtension(h, EXTENSION_SOBRE.piloto);
    if (ultima) return R.leerFechaTexto(ultima.despues);
    return E.sumarDias(leerInicioPiloto(h.piloto, hoy), exigirNumero(reglas, 'diasPiloto'));
  }

  // → { tipo, terminaEl (primer día sin piloto), diasQuedan }. Lo que pasa al terminar el piloto es de loop_036.
  function describirConvenio(hospital, hoy, reglas) {
    if (!(hoy instanceof Date)) throw new Error('El convenio necesita la fecha de hoy');
    const h = hospital || {};
    if (h.convenio === CONVENIOS.contrato) return Object.freeze({ tipo: CONVENIOS.contrato, terminaEl: null, diasQuedan: null }); // 1
    if (h.convenio !== CONVENIOS.piloto) return SIN_CONVENIO; // 4
    const fin = calcularFinPiloto(h, hoy, reglas);
    const diasQuedan = E.calcularDiasEntre(hoy, fin);
    if (diasQuedan <= 0) return SIN_CONVENIO; // 3
    return Object.freeze({ tipo: CONVENIOS.piloto, terminaEl: aTexto(fin), diasQuedan }); // 2
  }

  const tieneConvenio = (tipo) => tipo === CONVENIOS.contrato || tipo === CONVENIOS.piloto;

  // ---------- loop_036 §2.4: los hospitales vigentes (una sola puerta) ----------
  // catalogo: D.HOSPITALES; convenios: { [id]: { tipo, piloto, contrato } } (lo abre el equipo de QUIRO); nuevos: { 'hq-<n>':
  // { nombre, ciudad } } (validados por el equipo). → mapa congelado con la forma del catálogo. Lo que no existe no entra.
  const ES_ID_NUEVO = /^hq-[1-9]\d*$/;
  const congelarSiHay = (v) => (v && typeof v === 'object' ? Object.freeze(Object.assign({}, v)) : null);

  function aplicarConvenio(base, convenio) {
    if (!convenio) return Object.freeze(Object.assign({}, base));
    const tipo = convenio.tipo;
    return Object.freeze(Object.assign({}, base, {
      convenio: tipo,
      piloto: congelarSiHay(convenio.piloto || base.piloto || null),
      contrato: congelarSiHay(convenio.contrato || base.contrato || null),
      adoptoQuiro: tipo !== null && tipo !== undefined,
    }));
  }

  // loop_038 §5.2 y §6.3: las capas, por id (lo que no es un vigente no entra). datosLugares[id] = { nombre, ciudad, tipo }
  // (los tres vigentes tras corregir); extensionesConvenio[id] = [extensiones en orden] → extensiones, solo si hay alguna.
  function aplicarCapas(base, id, capas) {
    const datos = capas.datosLugares && Object.hasOwn(capas.datosLugares, id) ? capas.datosLugares[id] : null;
    const lista = capas.extensionesConvenio && Object.hasOwn(capas.extensionesConvenio, id) ? capas.extensionesConvenio[id] : null;
    const extensiones = Array.isArray(lista) && lista.length > 0 ? { extensiones: Object.freeze(lista.map((e) => Object.freeze(Object.assign({}, e)))) } : {};
    const corregidos = datos ? { nombre: datos.nombre, ciudad: datos.ciudad, tipo: datos.tipo } : {};
    return Object.freeze(Object.assign({}, base, corregidos, extensiones));
  }

  const leerNuevo = (nuevo) => Object.assign({ nombre: nuevo.nombre, ciudad: nuevo.ciudad }, nuevo.tipo === undefined ? {} : { tipo: nuevo.tipo },
    { convenio: null, administraId: null, adoptoQuiro: false });

  // capas = { datosLugares, extensionesConvenio } (opcional; sin capas, el vigente de hoy: HO16)
  function armarHospitalesVigentes(catalogo, convenios, nuevos, capas) {
    const c = convenios || {};
    const n = nuevos || {};
    const k = capas || {};
    const delConvenio = (id) => (Object.hasOwn(c, id) ? c[id] : null);
    const armar = (id, base) => [id, aplicarCapas(aplicarConvenio(base, delConvenio(id)), id, k)];
    const delCatalogo = Object.keys(catalogo).map((id) => armar(id, catalogo[id]));
    const agregados = Object.keys(n).filter((id) => ES_ID_NUEVO.test(id) && !Object.hasOwn(catalogo, id)).map((id) => armar(id, leerNuevo(n[id])));
    return Object.freeze(Object.fromEntries([...delCatalogo, ...agregados]));
  }

  const tuvoPiloto = (hospital) => Boolean(hospital && hospital.piloto);

  // El inicio del contrato: una fecha («desde») o, en el catálogo inventado, hace cuántos días se firmó («desdeHaceDias»).
  function leerInicioContrato(contrato, hoy) {
    const c = contrato || {};
    if (typeof c.desde === 'string' && R.leerFechaTexto(c.desde)) return R.leerFechaTexto(c.desde);
    if (Number.isInteger(c.desdeHaceDias) && c.desdeHaceDias >= 0) return E.sumarDias(hoy, -c.desdeHaceDias);
    throw new Error('El contrato del hospital no tiene fecha de firma');
  }

  // P5: se renueva cada mesesContrato meses desde la firma. → { renuevaEl (el primer aniversario posterior a hoy), diasQuedan }
  // o null si el convenio no es contrato. Cada aniversario sale de la firma (sumarMeses desde ella): no se corre fin de mes.
  // loop_038 §5.2 (P4): con una extensión de contrato, el ancla es su fecha extendida (la última) y cuenta ella misma (k = 0):
  // el período siguiente se cuenta desde ahí. La extensión parte de la renuevaEl vigente y la deja más tarde: nunca acorta.
  function describirRenovacionContrato(hospital, hoy, reglas) {
    if (!(hoy instanceof Date)) throw new Error('La renovación necesita la fecha de hoy');
    const h = hospital || {};
    if (h.convenio !== CONVENIOS.contrato) return null;
    const meses = exigirNumero(reglas, 'mesesContrato');
    const extendida = buscarUltimaExtension(h, EXTENSION_SOBRE.contrato);
    const ancla = extendida ? R.leerFechaTexto(extendida.despues) : leerInicioContrato(h.contrato, hoy);
    let veces = extendida ? 0 : 1;
    while (E.sumarMeses(ancla, veces * meses) <= hoy) veces += 1;
    const renueva = E.sumarMeses(ancla, veces * meses);
    return { renuevaEl: aTexto(renueva), diasQuedan: E.calcularDiasEntre(hoy, renueva) };
  }

  // ---------- §2.5: quién administra cada hospital (el catálogo o lo guardado: los dos tienen administraId) ----------
  function obtenerAdministrador(hospitales, hospitalId) {
    if (!hospitales || !esClave(hospitales, hospitalId)) return null;
    const id = hospitales[hospitalId] ? hospitales[hospitalId].administraId : null;
    return typeof id === 'string' && id !== '' ? id : null;
  }

  // P5: una persona administra un solo hospital → el id de ese hospital, o null.
  function buscarHospitalAdministrado(hospitales, cuentaId) {
    if (!hospitales || typeof cuentaId !== 'string') return null;
    return Object.keys(hospitales).find((h) => Object.hasOwn(hospitales, h) && obtenerAdministrador(hospitales, h) === cuentaId) || null;
  }

  // B1: el hospital que administra un actor sale de lo guardado, nunca de lo que el actor dice de sí mismo.
  function reconocerActor(hospitales, actor) {
    const a = Object.assign({}, actor || {});
    if (a.papel === PAPEL_ADMINISTRADOR) a.administraHospitalId = buscarHospitalAdministrado(hospitales, a.cuentaId);
    return a;
  }

  // ---------- «Matriz cerrada»: permisos por papel × hospital × acción ----------
  const PAPEL_ADMINISTRADOR = 'administrador';
  const PAPEL_EQUIPO_QUIRO = 'equipoQuiro';
  // Un papel nuevo = una entrada aquí y su columna en la tabla de permisos_hospital.test.js (PM-G2 lo vigila).
  const PAPELES_PERMISO = crearMapa({ tratante: 'tratante', postgradista: 'postgradista', administrador: PAPEL_ADMINISTRADOR, equipoQuiro: PAPEL_EQUIPO_QUIRO });
  // Una acción nueva = una entrada aquí y su fila en la tabla de permisos_hospital.test.js (PM-G1 lo vigila).
  const ACCIONES = crearMapa({
    PA: 'anotar y cambiar pacientes', VL: 'trabajar en la lista de espera', CH: 'mantener el catálogo del hospital',
    TL: 'editar las tablas propias de la lista', AJL: 'cambiar desde la lista un ajuste con nivel hospital', PR: 'resolver lo propuesto',
    IN: 'aprobar o no un ingreso; dar de alta a un tratante', PI: 'pedir ingreso al hospital', CL: 'confirmar o no una lista',
    BP: 'dar de baja a un postgradista', BT: 'dar de baja a un tratante, nombrar otro, revertir su baja', AC: 'aceptar el cargo de una lista sin tratante',
    RT: 'ver reportes del hospital', RD: 'abrir el detalle por paciente', RA: 'ver el registro de accesos y los movimientos',
    RB: 'borrar o editar el registro de accesos', PP: 'pasar el papel de administrador', VC: '«Ver como → Administrador» de un hospital o clínica',
    // loop_036: las del equipo de QUIRO (regla 0a) y pedir un hospital nuevo (regla 0b); loop_038 (§3.4): sus descripciones
    HQ: 'ver hospitales y clínicas', AP: 'abrir un piloto', FC: 'pasar a contrato (con primer administrador si hace falta)',
    VN: 'agregar un hospital o clínica (lo pida o no un médico)', PH: 'pedir un hospital o clínica que no está',
    AQ: 'cambiar precio, prueba, tope, tratante en lista ajena y el correo de soporte',
    FR: 'cambiar textos y días de la franja', EP: 'extender una prueba', DA: 'devolver el acceso (cambiar el correo)',
    CQ: 'buscar cuentas y ver lo hecho por el equipo de QUIRO',
    // loop_038 («Matriz cerrada»; D-140, D-141): del equipo de QUIRO (regla 0a); el estado del lugar lo decide la regla de §5.1
    EC: 'extender el fin del piloto o la renovación del contrato', CD: 'corregir el nombre, la ciudad o el tipo de un lugar',
    // loop_039 (DISENO_SOPORTE_QUIRO.md, «Matriz cerrada»; D-142): BQ del equipo de QUIRO (regla 0a); PC solo de quien administra
    // el lugar (SOLO_ADMINISTRADOR); PD de cada persona con su cuenta, sin mirar el lugar (regla 0b′)
    BQ: 'ver y atender los pedidos al equipo de QUIRO', PC: 'pedir al equipo de QUIRO algo sobre su lugar', PD: 'pedir algo sobre sus datos personales',
    // loop_040 (DISENO_CATALOGO_IDIOMA_REPORTES.md, «Matriz cerrada»; D-143, D-151): las dos del equipo de QUIRO (regla 0a)
    CS: 'cambiar planes y precios, países e impuestos', RQ: 'elegir el reporte que imprime un hospital',
  });
  const DE_QUIRO = new Set(['HQ', 'AP', 'FC', 'VN', 'AQ', 'FR', 'EP', 'DA', 'CQ', 'EC', 'CD', 'BQ', 'CS', 'RQ']);
  const PIDE_HOSPITAL_NUEVO = 'PH';
  const PIDEN_HOSPITAL_NUEVO = new Set(['tratante', 'postgradista']);
  const PIDE_SOBRE_SUS_DATOS = 'PD';
  const PIDEN_SOBRE_SUS_DATOS = new Set(['tratante', 'postgradista', PAPEL_ADMINISTRADOR]);
  // Regla 0c: lo que el equipo de QUIRO no hace (C1: pacientes y listas; C2: lo del hospital). RB y VC, como para todos.
  const SIN_PACIENTES_PARA_EQUIPO = new Set(['PA', 'VL', 'TL', 'PR', 'RD']);
  const SOLO_ADMINISTRADOR = new Set(['IN', 'CL', 'BT', 'RT', 'RD', 'RA', 'PP', 'PC']);
  const PIDEN_CONVENIO = new Set([...SOLO_ADMINISTRADOR, 'PI', 'AC']);

  const MOTIVOS = Object.freeze({
    papel: 'Ese papel no existe en QUIRO: no tiene permisos.',
    accion: 'Esa acción no existe.',
    sinHospital: 'Falta el hospital de la acción.',
    soloAdministrador: 'Eso lo hace solo quien administra QUIRO por el hospital.',
    otroHospital: 'Usted administra otro hospital: este no.',
    registro: 'Los movimientos y el registro de accesos no se borran ni se editan.',
    chHospital: 'Lo del hospital lo cambia quien administra QUIRO por el hospital.',
    chTitular: 'Lo del hospital lo cambia el tratante titular desde su lista.',
    tlTitular: 'Las tablas de la lista las cambia su tratante titular.',
    ajlTitular: 'Lo cambia el tratante titular de la lista.',
    prTitular: 'Lo propuesto lo resuelve el tratante titular de la lista.',
    prNoEsDelHospital: 'Esta lista todavía no es del hospital: lo propuesto lo resuelve su tratante titular.',
    noEsDelHospital: 'Esta lista todavía no es del hospital: la paga su tratante titular.',
    piPostgradista: 'A los postgradistas los suma cada tratante a su lista: no piden ingreso al hospital.',
    bpTitular: 'Al equipo de la lista lo administra su tratante titular.',
    acNombrado: 'Solo quien fue nombrado acepta el cargo de esta lista.',
    soloEquipoQuiro: 'Eso lo hace solo el equipo de QUIRO.', // M1
    pideUnMedico: 'Un hospital o clínica que no está lo pide un médico desde «Agregar lista».', // M2 (loop_038 §3.4)
    equipoSinPacientes: 'El equipo de QUIRO no ve listas ni pacientes.', // M3
    equipoNoDelHospital: 'Eso es del hospital: lo hace quien lo administra, no el equipo de QUIRO.', // M4
    pideCadaPersona: 'Lo pide cada persona con su cuenta, desde «Mi cuenta».', // M5 (loop_039)
  });
  const SIN_ADMINISTRADOR = (n) => `${n} no tiene contrato ni piloto con QUIRO: no tiene administrador.`;
  const TEXTOS_HOSPITAL = Object.freeze({
    tlConfirmada: (n) => `Las tablas las mantiene ${n}: usted las usa igual. Si falta un material, escríbalo en la hoja: queda propuesto a quien administra el hospital.`,
    ajlConfirmada: (n) => `Lo fija ${n}: lo cambia quien administra QUIRO por el hospital.`,
    prConfirmada: (n) => `Lo propuesto en esta lista lo resuelve quien administra ${n}.`,
    piMiembro: (n) => `Usted ya es parte de ${n}.`,
    piPendiente: (n) => `Ya pidió el ingreso a ${n}: espera que lo apruebe quien administra el hospital.`,
  });
  // Regla de lectura (4): lo que el administrador no hace aunque sea de su hospital (loop_038 §3.4: PA y VL valen para cualquier lugar)
  const NO_PARA_ADMINISTRADOR = crearMapa({
    PA: 'El administrador ve los pacientes solo en Reportes, sin modificar.',
    VL: 'Como administrador no trabaja en las listas: los pacientes se ven en «Reportes», sin modificar.',
    TL: 'Las tablas de cada lista no se muestran al administrador: el catálogo es del hospital.',
    AJL: 'Desde una lista no: usted fija los ajustes en el nivel del hospital.',
    PI: 'Quien administra el hospital no pide ingreso: ya está a cargo de él.',
    AC: MOTIVOS.acNombrado,
  });

  const SI = Object.freeze({ permitido: true, motivo: null });
  const no = (motivo) => Object.freeze({ permitido: false, motivo });
  const esTitularTratante = (a) => a.papel === 'tratante' && a.esTitular === true;

  // Regla de lectura (6): la tabla, para un tratante o postgradista, o para el administrador de ESTE hospital con convenio.
  // c = { a: actor, n: nombre del hospital, convenio: boolean, confirmada: lista confirmada en un hospital con convenio }
  const TABLA = Object.freeze({
    PA: () => SI,
    VL: () => SI,
    CH: ({ a, convenio }) => {
      if (a.papel === PAPEL_ADMINISTRADOR) return SI;
      if (convenio) return no(MOTIVOS.chHospital);
      return esTitularTratante(a) ? SI : no(MOTIVOS.chTitular);
    },
    TL: ({ a, n, confirmada }) => {
      if (confirmada) return no(TEXTOS_HOSPITAL.tlConfirmada(n));
      return esTitularTratante(a) ? SI : no(MOTIVOS.tlTitular);
    },
    AJL: ({ a, n, confirmada }) => {
      if (confirmada) return no(TEXTOS_HOSPITAL.ajlConfirmada(n));
      return esTitularTratante(a) || (a.papel === 'postgradista' && a.esResponsable === true) ? SI : no(MOTIVOS.ajlTitular);
    },
    PR: ({ a, n, confirmada }) => {
      if (a.papel === PAPEL_ADMINISTRADOR) return confirmada ? SI : no(MOTIVOS.prNoEsDelHospital);
      if (confirmada) return no(TEXTOS_HOSPITAL.prConfirmada(n));
      return esTitularTratante(a) ? SI : no(MOTIVOS.prTitular);
    },
    IN: () => SI,
    PI: ({ a, n }) => {
      if (a.papel !== 'tratante') return no(MOTIVOS.piPostgradista);
      if (a.esMiembroHospital === true) return no(TEXTOS_HOSPITAL.piMiembro(n));
      return a.tienePedidoPendiente === true ? no(TEXTOS_HOSPITAL.piPendiente(n)) : SI;
    },
    CL: () => SI,
    BP: ({ a, confirmada }) => {
      if (a.papel === PAPEL_ADMINISTRADOR) return confirmada ? SI : no(MOTIVOS.noEsDelHospital);
      return esTitularTratante(a) || (a.papel === 'postgradista' && a.esResponsable === true) ? SI : no(MOTIVOS.bpTitular);
    },
    BT: ({ confirmada }) => (confirmada ? SI : no(MOTIVOS.noEsDelHospital)),
    AC: ({ a }) => (a.papel === 'tratante' && a.esNombrado === true ? SI : no(MOTIVOS.acNombrado)),
    RT: () => SI,
    RD: () => SI,
    RA: () => SI,
    PP: () => SI,
    PC: () => SI,
  });

  // actor = { papel, administraHospitalId, esTitular, esResponsable, esNombrado, esMiembroHospital, tienePedidoPendiente }
  // objetivo = { hospitalId, nombreHospital, convenio (tipo de describirConvenio), listaConfirmada } → { permitido, motivo }
  function decidirPermiso(actor, objetivo, accion) {
    const a = actor || {};
    const o = objetivo || {};
    if (!esClave(ACCIONES, accion)) return no(MOTIVOS.accion);
    if (!esClave(PAPELES_PERMISO, a.papel)) return no(MOTIVOS.papel);
    const esEquipoQuiro = a.papel === PAPEL_EQUIPO_QUIRO;
    if (DE_QUIRO.has(accion)) return esEquipoQuiro ? SI : no(MOTIVOS.soloEquipoQuiro); // 0a: sin mirar el hospital
    if (accion === PIDE_HOSPITAL_NUEVO) return PIDEN_HOSPITAL_NUEVO.has(a.papel) ? SI : no(MOTIVOS.pideUnMedico); // 0b
    if (accion === PIDE_SOBRE_SUS_DATOS) return PIDEN_SOBRE_SUS_DATOS.has(a.papel) ? SI : no(MOTIVOS.pideCadaPersona); // 0b′: sin mirar el lugar
    if (typeof o.hospitalId !== 'string' || o.hospitalId === '') return no(MOTIVOS.sinHospital);
    const convenio = tieneConvenio(o.convenio);
    const esAdministrador = a.papel === PAPEL_ADMINISTRADOR;
    if (accion === 'VC') return convenio ? SI : no(SIN_ADMINISTRADOR(o.nombreHospital)); // la opción depende solo del hospital
    if (esEquipoQuiro) { // 0c: antes de las reglas 1 a 6 (un hospital forjado no le da nada, C2)
      if (accion === 'RB') return no(MOTIVOS.registro);
      return no(SIN_PACIENTES_PARA_EQUIPO.has(accion) ? MOTIVOS.equipoSinPacientes : MOTIVOS.equipoNoDelHospital);
    }
    if (!convenio && (esAdministrador || PIDEN_CONVENIO.has(accion))) return no(SIN_ADMINISTRADOR(o.nombreHospital)); // 1
    if (!esAdministrador && SOLO_ADMINISTRADOR.has(accion)) return no(MOTIVOS.soloAdministrador); // 2
    if (esAdministrador && a.administraHospitalId !== o.hospitalId) return no(MOTIVOS.otroHospital); // 3
    if (esAdministrador && esClave(NO_PARA_ADMINISTRADOR, accion)) return no(NO_PARA_ADMINISTRADOR[accion]); // 4
    if (accion === 'RB') return no(MOTIVOS.registro); // 5
    return TABLA[accion]({ a, n: o.nombreHospital, convenio, confirmada: convenio && o.listaConfirmada === true }); // 6
  }

  // Toda escritura de hospital.js, medicos_hospital.js, catalogo_hospital.js y reportes.js la llama primero (defensa en la regla).
  function exigirPermiso(actor, objetivo, accion) {
    const r = decidirPermiso(actor, objetivo, accion);
    if (!r.permitido) throw new Error(r.motivo);
    return true;
  }

  // El objetivo de una acción sobre un hospital, con su convenio de hoy. estado = { catalogos: { HOSPITALES }, reglas }.
  function describirObjetivo(estado, hospitalId, hoy, extra) {
    const catalogo = estado.catalogos.HOSPITALES;
    if (!esClave(catalogo, hospitalId)) throw new Error(`El hospital ${hospitalId} no existe`);
    return Object.assign({ hospitalId, nombreHospital: catalogo[hospitalId].nombre, convenio: describirConvenio(catalogo[hospitalId], hoy, estado.reglas).tipo }, extra || {});
  }

  // ---------- §7.3: los movimientos del hospital (D-108 (4)): solo se agregan ----------
  const esMomento = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Boolean(R.leerMomentoTexto(v));
  const esTextoConLetras = (v) => typeof v === 'string' && !estaVacio(v);
  const esMovimientoValido = (e) => Boolean(e) && typeof e === 'object' && !Array.isArray(e) && esTextoConLetras(e.que) && esTextoConLetras(e.papel)
    && esTextoConLetras(e.nombre) && esMomento(e.cuando) && (e.cuentaId === undefined || esTextoConLetras(e.cuentaId));

  // → { que, papel, nombre, cuentaId, cuando }: la firma de quien hizo el movimiento
  function crearMovimiento(que, actor, momento) {
    const a = actor || {};
    return { que, papel: a.papel, nombre: a.nombre, cuentaId: a.cuentaId, cuando: R.convertirMomentoATexto(momento) };
  }

  function agregarMovimiento(hospitales, hospitalId, entrada) {
    if (!hospitales || !esClave(hospitales, hospitalId)) throw new Error(`El hospital ${hospitalId} no tiene administración en QUIRO`);
    if (!esMovimientoValido(entrada)) throw new Error('Un movimiento del hospital necesita qué pasó, la firma y el momento');
    const anteriores = hospitales[hospitalId].movimientos || [];
    const ultimo = anteriores.at(-1);
    if (ultimo && entrada.cuando < ultimo.cuando) throw new Error('Un movimiento no puede quedar antes del último.');
    return Object.assign({}, hospitales, { [hospitalId]: Object.assign({}, hospitales[hospitalId], { movimientos: [...anteriores, Object.assign({}, entrada)] }) });
  }

  // ---------- §7.2: pasar el papel (D-108 (1)) ----------
  const TEXTOS_PAPEL = Object.freeze({
    vacia: 'Escriba la cédula de quien recibe el papel.',
    sinCuenta: 'Esa cédula no tiene cuenta en QUIRO: pídale que cree la suya en «Crear mi cuenta» y vuelva a intentarlo.',
    yaAdministra: (n) => `Ya es usted quien administra ${n}.`,
    otroHospital: 'Esa persona ya administra otro hospital: cada administrador tiene un solo hospital.',
    sinCorreo: 'Esa cuenta todavía no confirmó su correo: el aviso del papel le llega ahí. Pídale que lo confirme en «Mi cuenta».',
  });

  // loop_036 §3.3 (D-107 (1)): los textos del primer administrador que nombra el equipo de QUIRO (B8: sin decir qué hospital)
  const TEXTOS_PRIMER_ADMINISTRADOR = Object.freeze({
    vacia: 'Escriba la cédula de quien administra el hospital.',
    sinCuenta: TEXTOS_PAPEL.sinCuenta,
    otroHospital: TEXTOS_PAPEL.otroHospital,
    sinCorreo: 'Esa cuenta todavía no confirmó su correo: la invitación le llega ahí. Pídale que lo confirme en «Mi cuenta».',
  });

  // Una cédula con cuenta no pasa por el dígito verificador (como al invitar, loop_031 Q1/Q2): la forma se mira solo sin cuenta.
  // → { error, cuenta: { cuentaId, nombre } | null } (B8: nunca el celular ni el correo de otra cuenta)
  function buscarCuentaDeCedula(cuentas, cedula, ajustes, textos) {
    if (estaVacio(cedula)) return { error: textos.vacia, cuenta: null };
    const existente = Q.buscarCuentaPorCedula(cuentas, limpiar(cedula));
    if (existente) return { error: null, cuenta: { cuentaId: existente.cuentaId, nombre: existente.nombre }, correoConfirmado: existente.correoConfirmado === true };
    return { error: R.validarCedulaPersona(limpiar(cedula), ajustes) || textos.sinCuenta, cuenta: null };
  }

  // La regla común de quien recibe la administración de un hospital (L9 de loop_036). revisarPropia: la fila que solo tiene
  // «Pasar el papel» («Ya es usted quien administra…»), o ninguna. Gana la primera fila.
  function revisarCuentaParaAdministrar(estado, cedula, ajustes, textos, revisarPropia) {
    const cuentas = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    const fallar = (error) => ({ error, cuenta: null });
    const encontrada = buscarCuentaDeCedula(cuentas, cedula, ajustes, textos);
    if (encontrada.error) return fallar(encontrada.error); // vacía, forma, sin cuenta
    const { cuentaId } = encontrada.cuenta;
    const propia = revisarPropia(cuentaId);
    if (propia) return fallar(propia);
    if (buscarHospitalAdministrado(estado.hospitales, cuentaId) !== null) return fallar(textos.otroHospital);
    if (!encontrada.correoConfirmado) return fallar(textos.sinCorreo);
    return { error: null, cuenta: encontrada.cuenta };
  }

  // estado = { catalogos: { HOSPITALES, CUENTAS }, cuentas (registradas), hospitales (lo guardado) }. Gana la primera fila.
  function validarPasoDePapel(estado, hospitalId, cedula, actorId, ajustes) {
    const nombreHospital = estado.catalogos.HOSPITALES[hospitalId].nombre;
    const esQuienAdministra = (cuentaId) => cuentaId === obtenerAdministrador(estado.hospitales, hospitalId) || cuentaId === actorId;
    return revisarCuentaParaAdministrar(estado, cedula, ajustes, TEXTOS_PAPEL, (cuentaId) => (esQuienAdministra(cuentaId) ? TEXTOS_PAPEL.yaAdministra(nombreHospital) : null)); // 1 a 7
  }

  // loop_036 §3.3: el primer administrador de un hospital que empieza su convenio (filas 1 a 6). textos: los de §3.3 si no se dan.
  function validarCuentaParaAdministrar(estado, hospitalId, cedula, ajustes, textos) {
    if (!esClave(estado.catalogos.HOSPITALES, hospitalId)) throw new Error(`El hospital ${hospitalId} no existe`);
    return revisarCuentaParaAdministrar(estado, cedula, ajustes, textos || TEXTOS_PRIMER_ADMINISTRADOR, () => null);
  }

  // → { hospitales, movimiento }. Cambia administraId y administraDesde en un solo paso (nunca queda vacío, B4).
  function pasarPapel(estado, hospitalId, cedula, actor, momento) {
    if (!(momento instanceof Date)) throw new Error('Pasar el papel necesita el momento');
    const hoy = new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
    const quien = reconocerActor(estado.hospitales, actor);
    exigirPermiso(quien, describirObjetivo(estado, hospitalId, hoy), 'PP');
    if (!esClave(estado.hospitales, hospitalId)) throw new Error(`El hospital ${hospitalId} no tiene administración en QUIRO`);
    if (!estado.ajustes) throw new Error('Pasar el papel necesita los ajustes (la forma de la cédula)');
    const v = validarPasoDePapel(estado, hospitalId, cedula, quien.cuentaId, estado.ajustes);
    if (v.error) throw new Error(v.error);
    const nombreHospital = estado.catalogos.HOSPITALES[hospitalId].nombre;
    const movimiento = crearMovimiento(`${quien.nombre} pasó el papel de administrador de ${nombreHospital} a ${v.cuenta.nombre}`, quien, momento);
    const cambiado = Object.assign({}, estado.hospitales, {
      [hospitalId]: Object.assign({}, estado.hospitales[hospitalId], { administraId: v.cuenta.cuentaId, administraDesde: aTexto(hoy) }),
    });
    return { hospitales: agregarMovimiento(cambiado, hospitalId, movimiento), movimiento };
  }

  // ---------- §7.1 (loop_035, tanda 2f; C-68): lo que dibuja «Administración del hospital» ----------
  // estado = { catalogos: { HOSPITALES, CUENTAS }, cuentas, hospitales, reglas }. Exige RA del actor sobre ESE hospital según lo
  // guardado (B1). → { hospital: { id, nombre, convenio: { tipo, inicio, terminaEl, diasQuedan } }, administra: { nombre, desde },
  // movimientos (los más nuevos primero; copia: lo guardado no cambia de orden, B3) }. De quien administra, solo su nombre (B8).
  // loop_038 §7 (L3, P11): suma historial (estado.historialLugares[hospitalId], lo más nuevo primero, copia) y los movimientos
  // firmados por el equipo de QUIRO salen de «Movimientos» (están en el historial). El piloto, con su fin extendido.
  const leerHistorialGuardado = (historialLugares, hospitalId) => (historialLugares && Object.hasOwn(historialLugares, hospitalId)
    && Array.isArray(historialLugares[hospitalId]) ? historialLugares[hospitalId] : []);
  const copiarMasNuevoPrimero = (lista) => lista.map((m) => Object.assign({}, m)).reverse();

  function armarPantallaAdministracion(estado, hospitalId, actor, hoy) {
    if (!(hoy instanceof Date)) throw new Error('La pantalla necesita la fecha de hoy');
    const quien = reconocerActor(estado.hospitales, actor);
    const objetivo = describirObjetivo(estado, hospitalId, hoy);
    exigirPermiso(quien, objetivo, 'RA');
    if (!esClave(estado.hospitales, hospitalId)) throw new Error(`El hospital ${hospitalId} no tiene administración en QUIRO`);
    const guardado = estado.hospitales[hospitalId];
    const catalogo = estado.catalogos.HOSPITALES[hospitalId];
    const convenio = describirConvenio(catalogo, hoy, estado.reglas);
    const inicio = convenio.tipo === CONVENIOS.piloto ? aTexto(leerInicioPiloto(catalogo.piloto, hoy)) : null;
    const cuentas = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    return {
      hospital: { id: hospitalId, nombre: objetivo.nombreHospital, convenio: { tipo: convenio.tipo, inicio, terminaEl: convenio.terminaEl, diasQuedan: convenio.diasQuedan } },
      administra: { nombre: cuentas[guardado.administraId].nombre, desde: guardado.administraDesde },
      movimientos: copiarMasNuevoPrimero((guardado.movimientos || []).filter((m) => m.papel !== PAPEL_EQUIPO_QUIRO)),
      historial: copiarMasNuevoPrimero(leerHistorialGuardado(estado.historialLugares, hospitalId)),
    };
  }

  // ---------- §8.3 (lo usa la versión 9 del guardado): la administración guardada ----------
  const COMO_TRATANTE = crearMapa({ catalogo: 'catalogo', ingreso: 'ingreso', alta: 'alta' });
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const esFecha = (v) => typeof v === 'string' && Boolean(R.leerFechaTexto(v));
  const esCuentaConCorreo = (cuentas, id) => esClave(cuentas, id) && esTextoConLetras(cuentas[id].correo);

  function sonMovimientosValidos(movimientos) {
    return Array.isArray(movimientos) && movimientos.every(esMovimientoValido)
      && movimientos.every((m, i) => i === 0 || movimientos[i - 1].cuando <= m.cuando);
  }

  function esHospitalAdministradoValido(h, cuentas) {
    if (!esObjetoPlano(h) || !esCuentaConCorreo(cuentas, h.administraId) || !esFecha(h.administraDesde)) return false;
    if (!Array.isArray(h.tratantes) || !h.tratantes.every((t) => esObjetoPlano(t) && esClave(cuentas, t.cuentaId) && esFecha(t.desde) && esClave(COMO_TRATANTE, t.como))) return false;
    if (new Set(h.tratantes.map((t) => t.cuentaId)).size !== h.tratantes.length) return false;
    return sonMovimientosValidos(h.movimientos);
  }

  // hospitales: exactamente los del catálogo con convenio; cada uno bien formado; ninguna cuenta administra dos (P5, B1).
  function esAdministracionValida(hospitales, catalogoHospitales, cuentas) {
    if (!esObjetoPlano(hospitales)) return false;
    const conConvenio = Object.keys(catalogoHospitales).filter((h) => catalogoHospitales[h].convenio !== null && catalogoHospitales[h].convenio !== undefined);
    const guardados = Object.keys(hospitales);
    if (guardados.length !== conConvenio.length || !conConvenio.every((h) => Object.hasOwn(hospitales, h))) return false;
    if (!guardados.every((h) => esHospitalAdministradoValido(hospitales[h], cuentas))) return false;
    return new Set(guardados.map((h) => hospitales[h].administraId)).size === guardados.length;
  }

  const api = Object.freeze({
    CONVENIOS,
    PAPEL_ADMINISTRADOR,
    PAPEL_EQUIPO_QUIRO,
    PAPELES_PERMISO,
    ACCIONES,
    MOTIVOS,
    COMO_TRATANTE,
    describirConvenio,
    calcularFinPiloto,
    leerInicioPiloto,
    tieneConvenio,
    armarHospitalesVigentes,
    tuvoPiloto,
    describirRenovacionContrato,
    validarCuentaParaAdministrar,
    obtenerAdministrador,
    buscarHospitalAdministrado,
    reconocerActor,
    decidirPermiso,
    exigirPermiso,
    describirObjetivo,
    crearMovimiento,
    agregarMovimiento,
    validarPasoDePapel,
    pasarPapel,
    armarPantallaAdministracion,
    esAdministracionValida,
  });

  raiz.QuiroHospital = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
