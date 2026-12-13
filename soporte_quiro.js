'use strict';
// Los pedidos al equipo de QUIRO, de loop_039 (DISENO_SOPORTE_QUIRO.md §3.1, §5 y §6; D-142 (1) a (4), D-139, P1, P4, P6, P8):
// los tipos de pedido (una fila de datos por tipo), la suscripción activa con la excepción de LOPDP (devolver el acceso y los
// datos personales), el número de pedido, la bandeja única del equipo (dos fuentes: pedidosHospital y pedidosQuiro, cada pedido
// en un solo lugar), crear, anotar, atender y resolver (el estado se deriva y solo avanza), «Sus pedidos a QUIRO», el aviso por
// correo y los validadores de la versión 12 del guardado.
// Amenazas: S1 (la bandeja, el contacto y el aviso piden BQ primero), S2 (el contacto solo mientras el pedido espera; el aviso
// sin cédula, sin «qué pide» y sin el nombre de quien pide), S3 (ninguna función suelta, reabre ni reasigna; los tiempos no
// retroceden), S4 y S5 (la suscripción y su exigencia salen de lo calculado y de la fila del tipo, nunca de lo que llega), S6
// (solo los pedidos propios), S7 (el lugar de «Corregir datos» pasa por reconocerActor), S8 y S9 (caracteres que no se ven,
// topes), S10 (validadores de la 12), S11 (la hora prometida se guarda al crear y no se recalcula), S13 (uno pendiente por
// tipo, cuenta y lugar).
// estado = { catalogos: { HOSPITALES (los vigentes), CUENTAS }, cuentas, hospitales, pedidosHospital, pedidosQuiro, tiposPedido,
//   horarioAtencion, suscripcionDeQuienPide, reglas (maximoMotivo y las del convenio), ajustes (digitosCedula), tiposLugar }.
// Funciones puras (sin DOM ni reloj): el momento, ahora, los tipos, el horario y la suscripción entran por parámetro; devuelven copias.
// Navegador: globalThis.QuiroSoporteQuiro; Node: module.exports.

(function iniciarModuloSoporteQuiro(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const CO = enNode ? require('./cobertura.js') : raiz.QuiroCobertura;
  const RL = enNode ? require('./reloj_atencion.js') : raiz.QuiroRelojAtencion;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const LQ = enNode ? require('./lugares_quiro.js') : raiz.QuiroLugaresQuiro;
  if (!R || !AF || !Q || !CO || !RL || !HO || !LQ) {
    throw new Error('soporte_quiro.js necesita reglas.js, ayudantes_forma.js, equipo.js, cobertura.js, reloj_atencion.js, hospital.js y lugares_quiro.js cargados antes');
  }

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => Boolean(mapa) && typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const esTextoConLetras = (v) => typeof v === 'string' && !estaVacio(v);
  const esNumeroDePedido = (v) => Number.isInteger(v) && v > 0;
  const aMomentoTexto = (momento) => R.convertirMomentoATexto(momento);
  const leerInstante = (texto) => R.leerMomentoTexto(texto).getTime(); // solo sobre un momento ya validado (esMomentoGuardado)
  // Q39-1 (paso 4b, C-43; S10, S11): AF.esMomento deja pasar una hora imposible («25:61»), que la lectura corre al día siguiente.
  // Un momento guardado en la 12 exige hora 00 a 23, minuto y segundo 00 a 59; lo lee igual que R.leerMomentoTexto.
  const HORA_DEL_MOMENTO = /T(\d{2}):(\d{2})(?::(\d{2}))?/;
  function esMomentoGuardado(v) {
    if (!AF.esMomento(v)) return false;
    const [, horas, minutos, segundos = '00'] = HORA_DEL_MOMENTO.exec(v);
    return Number(horas) <= 23 && Number(minutos) <= 59 && Number(segundos) <= 59;
  }
  const tieneNoSeVen = (v) => AF.CARACTERES_QUE_NO_SE_VEN.test(String(v === undefined || v === null ? '' : v));
  const bajarPrimeraLetra = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);

  // ---------- §6.1: un pedido vive en un solo lugar (el prefijo del id dice la fuente) ----------
  const FUENTE_LUGAR = 'pedidosHospital';
  const FUENTE_QUIRO = 'pedidosQuiro';
  const FUENTES = crearMapa({ 'ph-': FUENTE_LUGAR, 'pq-': FUENTE_QUIRO });
  const PREFIJO_QUIRO = 'pq-';
  const ES_ID_QUIRO = /^pq-[1-9]\d*$/;
  // §6.3: el estado visible se deriva (resuelto si hay resueltoPor; en curso si hay atiende; nuevo si no)
  const ESTADOS = crearMapa({ nuevo: 'nuevo', enCurso: 'enCurso', resuelto: 'resuelto' });
  const GUARDADOS = crearMapa({ pendiente: 'pendiente', resuelto: 'resuelto' });
  const RESULTADOS_LUGAR = crearMapa({ agregado: 'agregado', noAgregado: 'noAgregado' }); // los estados resueltos de equipo_quiro.js
  const COMO_RESUELTO = crearMapa({ agregado: 'agregado', noAgregado: 'noAgregado', respuesta: 'respuesta' });
  // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §6.6; P8): 'portada', el pedido de quien no tiene cuenta («Hablemos»)
  const ORIGENES = crearMapa({ pantalla: 'pantalla', correo: 'correo', portada: 'portada' });
  const PANTALLAS = new Set(['hospitales', 'soporte', null]);
  const TIPO_POR_CORREO = 'devolverAcceso';
  const CLAVES_TIPO = Object.freeze(['id', 'nombre', 'plazoHoras', 'exigeSuscripcion', 'pantalla', 'fuente', 'accion', 'origen', 'pideLugar', 'pideDetalle']);
  const CLAVES_PEDIDO_QUIRO = Object.freeze(['id', 'numero', 'tipo', 'cuentaId', 'hospitalId', 'detalle', 'origen', 'contacto', 'anotadoPor', 'cuando', 'venceEl',
    'atiende', 'estado', 'resueltoPor', 'respuesta']);
  const CLAVES_FIRMA = Object.freeze(['papel', 'nombre', 'cuando']);
  const CLAVES_CONTACTO = Object.freeze(['correo']);
  // loop_041, tanda 2b (§6.6): quien escribe desde la portada deja su nombre, su correo y el lugar escrito (se borran al resolver, S2)
  const CLAVES_CONTACTO_PORTADA = Object.freeze(['nombre', 'correo', 'lugar']);
  const TIPO_PORTADA = 'hablemos';
  const QUIEN_SIN_CUENTA = 'Persona sin cuenta';

  const TEXTOS = Object.freeze({
    sinSuscripcion: 'Sus listas están en solo lectura: por ahora no puede pedir esto al equipo de QUIRO. Podrá hacerlo cuando una de sus listas tenga plan o '
      + 'la cubra su hospital o clínica. Lo que tenga que ver con sus datos personales sí puede pedirlo ahora, en «Mi cuenta».', // S-1
    sinDatoSuscripcion: 'Falta saber si quien pide tiene una lista activa',
    tipoNoExiste: 'Ese tipo de pedido no existe.',
    tipoNoDePantalla: 'Ese tipo de pedido no se pide desde aquí.',
    noExiste: (id) => `El pedido ${id} no existe`,
    yaLoAtiende: (nombre) => `Ese pedido ya lo atiende ${nombre}.`,
    yaResuelto: 'Ese pedido ya se resolvió.',
    seResuelveEnHospitales: 'Ese pedido se resuelve en «Hospitales y clínicas»: agregarlo o no agregarlo.',
    tiempoAtras: 'Un pedido no se atiende ni se resuelve antes de que llegue.',
    // C-42 (paso 3c; D-144): quien pide o anota no atiende ni resuelve; lee qué pasó y qué hacer
    relojAtrasadoAlPedir: 'La fecha y la hora de su computador o teléfono quedaron antes del último pedido. Revíselas y vuelva a intentarlo.',
    // loop_040, tanda 2f (§8.7): el vacío de «Pedir un reporte», una entrada más del mapa
    detalleVacio: crearMapa({ corregirDatos: 'Escriba qué está mal.', datosPersonales: 'Escriba qué necesita.', reporte: 'Escriba qué reporte necesita.' }),
    detalleVacioOtro: 'Escriba qué necesita.',
    repetido: (numero) => `Ya tiene un pedido igual por atender: N.º ${numero}.`,
    cedulaVacia: 'Escriba la cédula de quien escribió.',
    sinCuenta: 'Esa cédula no tiene cuenta en QUIRO: sin cuenta no hay acceso que devolver.',
    repetidoAcceso: (numero) => `Esa cuenta ya tiene un pedido para devolver el acceso por atender: N.º ${numero}.`,
    correoVacio: 'Escriba el correo desde el que escribió.',
    respuestaVacia: 'Escriba la respuesta: la lee quien lo pidió.',
    propios: 'Solo se ven los pedidos propios.',
    sinCorreoSoporte: 'Falta el correo de soporte',
    sinPedido: 'Falta el pedido',
    sinMomento: 'Falta el momento',
    firmaSinNombre: 'El equipo de QUIRO firma con su nombre',
    // loop_041, tanda 2b (§6.6): los vacíos de «Hablemos», en las palabras de quien escribe (D-144)
    hablemosVacio: Object.freeze({ nombre: 'Escriba su nombre.', correo: 'Escriba su correo.', lugar: 'Escriba el nombre del hospital o la clínica.',
      detalle: 'Escriba qué necesitan.' }),
    resultado: Object.freeze({ agregado: 'Se agregó al catálogo.', noAgregado: (motivo) => `No se agregó: ${motivo}`, respuesta: (r) => `Respuesta: ${r}` }),
  });

  function exigirMomento(momento) {
    if (!(momento instanceof Date) || Number.isNaN(momento.getTime())) throw new Error(TEXTOS.sinMomento);
    return momento;
  }

  // S1: el permiso del equipo, primero (regla 0a de hospital.js), y la firma con nombre (como equipo_quiro.js)
  function exigirEquipo(actor) {
    HO.exigirPermiso(actor, {}, 'BQ');
    if (estaVacio(actor.nombre)) throw new Error(TEXTOS.firmaSinNombre);
    return actor;
  }

  const crearFirma = (actor, momento) => ({ papel: actor.papel, nombre: actor.nombre, cuando: aMomentoTexto(momento) });
  const esFirmaDelEquipo = (f) => tieneLasClaves(f, CLAVES_FIRMA) && f.papel === HO.PAPEL_EQUIPO_QUIRO && esTextoConLetras(f.nombre) && esMomentoGuardado(f.cuando);

  // ---------- §3.1: los tipos de pedido (una fila por tipo) ----------
  // Quien escribe por correo no puede entrar: no hay de dónde calcular su suscripción, así que un tipo por correo no la exige.
  // loop_041, tanda 2b (§6.6): el de la portada no tiene cuenta: sin acción (no hay permiso que mirar), sin suscripción y sin un lugar de QUIRO
  // (el lugar lo escribe quien pide). La acción nula vale SOLO con ese origen.
  function esTipoValido(t, acciones) {
    if (!tieneLasClaves(t, CLAVES_TIPO) || typeof t.id !== 'string' || !/^[a-z][a-zA-Z]*$/.test(t.id) || !esTextoConLetras(t.nombre)) return false;
    if (!esNumeroDePedido(t.plazoHoras) || ![t.exigeSuscripcion, t.pideLugar, t.pideDetalle].every((v) => typeof v === 'boolean')) return false;
    if (!PANTALLAS.has(t.pantalla) || !Object.values(FUENTES).includes(t.fuente) || !esClave(ORIGENES, t.origen)) return false;
    if (t.origen === ORIGENES.portada) return t.accion === null && !t.exigeSuscripcion && !t.pideLugar && t.fuente === FUENTE_QUIRO;
    if (!esClave(acciones, t.accion)) return false;
    return !(t.origen === ORIGENES.correo && t.exigeSuscripcion);
  }

  // lugarNuevo es el único de pedidosHospital (por historia, L3): la fuente de lugar tiene exactamente un tipo
  function esTiposPedidoValidos(tipos, acciones) {
    if (!Array.isArray(tipos) || tipos.length === 0 || !esObjetoPlano(acciones)) return false;
    if (!tipos.every((t) => esTipoValido(t, acciones)) || new Set(tipos.map((t) => t.id)).size !== tipos.length) return false;
    return tipos.filter((t) => t.fuente === FUENTE_LUGAR).length === 1;
  }

  function buscarTipo(tipos, encontrar) {
    const tipo = Array.isArray(tipos) ? tipos.find((t) => esObjetoPlano(t) && encontrar(t)) : undefined;
    if (!tipo || !esTipoValido(tipo, HO.ACCIONES)) throw new Error(TEXTOS.tipoNoExiste);
    return tipo;
  }
  const buscarTipoPorId = (tipos, tipoId) => buscarTipo(tipos, (t) => typeof tipoId === 'string' && t.id === tipoId);
  const buscarTipoDeLugar = (tipos) => buscarTipo(tipos, (t) => t.fuente === FUENTE_LUGAR);

  // Solo los de pedidosQuiro que nacen en una pantalla (lugarNuevo es de EQ.pedirHospital; devolverAcceso lo anota el equipo)
  function buscarTipoDePantalla(tipos, tipoId) {
    const tipo = buscarTipoPorId(tipos, tipoId);
    if (tipo.fuente !== FUENTE_QUIRO || tipo.origen !== ORIGENES.pantalla) throw new Error(TEXTOS.tipoNoDePantalla);
    return tipo;
  }

  // ---------- §5: suscripción activa (matriz cerrada; gana la primera fila) ----------
  const C = CO.TIPOS_COBERTURA;
  const COBERTURAS = new Set(Object.values(C));
  const ADMINISTRA = new Set([HO.CONVENIOS.contrato, HO.CONVENIOS.piloto]);
  const COMO = crearMapa({ contrato: 'contrato', piloto: 'piloto', lugar: 'lugar', plan: 'plan', prueba: 'prueba', porEmpezar: 'porEmpezar' });
  const FILAS_LISTAS = Object.freeze([
    [[C.hospital, C.porConfirmar], COMO.lugar], // 3
    [[C.plan, C.gracia], COMO.plan], // 4
    [[C.prueba], COMO.prueba], // 5
    [[C.espera], COMO.porEmpezar], // 6
  ]);
  const activa = (como) => Object.freeze({ activa: true, como });
  const NO_ACTIVA = Object.freeze({ activa: false, como: null });

  // entrada = { administra: 'contrato' | 'piloto' | null, coberturas: [tipo de cobertura de cada lista suya] } → { activa, como }
  function decidirSuscripcion(entrada) {
    const e = entrada;
    const bienFormada = esObjetoPlano(e) && (e.administra === null || ADMINISTRA.has(e.administra)) && Array.isArray(e.coberturas)
      && e.coberturas.every((c) => typeof c === 'string' && COBERTURAS.has(c));
    if (!bienFormada) throw new Error(TEXTOS.sinDatoSuscripcion);
    if (e.administra !== null) return activa(e.administra); // 1 y 2
    const fila = FILAS_LISTAS.find(([tipos]) => e.coberturas.some((c) => tipos.includes(c)));
    if (fila) return activa(fila[1]); // 3 a 6
    if (e.coberturas.length === 0) return activa(COMO.porEmpezar); // 7 (P1)
    return NO_ACTIVA; // 8
  }

  // Falla cerrado: una suscripción ausente o mal formada lanza, exija o no el tipo
  function exigirSuscripcionBienFormada(s) {
    const bienFormada = esObjetoPlano(s) && typeof s.activa === 'boolean' && (s.activa ? esClave(COMO, s.como) : s.como === null);
    if (!bienFormada) throw new Error(TEXTOS.sinDatoSuscripcion);
    return s;
  }

  // → null o S-1. exigeSuscripcion sale de la fila del tipo (S5): devolver el acceso y los datos personales, siempre (LOPDP)
  function revisarPuedePedir(tipo, suscripcion) {
    if (!esTipoValido(tipo, HO.ACCIONES)) throw new Error(TEXTOS.tipoNoExiste);
    exigirSuscripcionBienFormada(suscripcion);
    return !tipo.exigeSuscripcion || suscripcion.activa ? null : TEXTOS.sinSuscripcion;
  }

  function exigirPuedePedir(tipo, suscripcion) {
    const texto = revisarPuedePedir(tipo, suscripcion);
    if (texto) throw new Error(texto);
    return true;
  }

  // ---------- §6.1: el número de pedido (único entre las dos fuentes; lo que lee la persona) ----------
  const leerNumeros = (lista) => (Array.isArray(lista) ? lista : []).map((p) => (esObjetoPlano(p) && esNumeroDePedido(p.numero) ? p.numero : 0));
  function crearSiguienteNumero(pedidosHospital, pedidosQuiro) {
    return Math.max(0, ...leerNumeros(pedidosHospital), ...leerNumeros(pedidosQuiro)) + 1;
  }

  function crearSiguienteId(pedidos) {
    const mayor = pedidos.reduce((n, p) => Math.max(n, String(p.id).startsWith(PREFIJO_QUIRO) ? Number(String(p.id).slice(PREFIJO_QUIRO.length)) || 0 : 0), 0);
    return `${PREFIJO_QUIRO}${mayor + 1}`;
  }

  // ---------- §6.1: los adaptadores (cada forma guardada → un pedido común, que no se guarda) ----------
  function leerPedidoLugar(p, tipo) {
    const resueltoPor = p.resueltoPor || null;
    return {
      id: p.id, numero: p.numero, tipo, fuente: FUENTE_LUGAR, cuentaId: p.cuentaId, origen: tipo.origen, anotadoPor: null,
      lugarPedido: { nombre: p.nombre, ciudad: p.ciudad, tipo: p.tipo }, hospitalId: p.hospitalId, detalle: null, cuando: p.cuando, venceEl: p.venceEl,
      atiende: p.atiende || null, resueltoPor, resueltoEl: resueltoPor ? p.resueltoEl : null,
      como: resueltoPor ? (p.estado === RESULTADOS_LUGAR.agregado ? COMO_RESUELTO.agregado : COMO_RESUELTO.noAgregado) : null,
      textoResuelto: resueltoPor && p.estado === RESULTADOS_LUGAR.noAgregado ? p.motivo : null, contactoGuardado: null,
    };
  }

  function leerPedidoQuiro(p, tipos) {
    const resueltoPor = p.resueltoPor || null;
    return {
      id: p.id, numero: p.numero, tipo: buscarTipoPorId(tipos, p.tipo), fuente: FUENTE_QUIRO, cuentaId: p.cuentaId, origen: p.origen, anotadoPor: p.anotadoPor || null,
      lugarPedido: null, hospitalId: p.hospitalId, detalle: p.detalle, cuando: p.cuando, venceEl: p.venceEl, atiende: p.atiende || null, resueltoPor,
      resueltoEl: resueltoPor ? resueltoPor.cuando : null, como: resueltoPor ? COMO_RESUELTO.respuesta : null, textoResuelto: resueltoPor ? p.respuesta : null,
      contactoGuardado: p.contacto || null,
    };
  }

  const ADAPTADORES = Object.freeze({
    [FUENTE_LUGAR]: (p, estado) => leerPedidoLugar(p, buscarTipoDeLugar(estado.tiposPedido)),
    [FUENTE_QUIRO]: (p, estado) => leerPedidoQuiro(p, estado.tiposPedido),
  });

  const leerFuente = (estado, fuente) => (Array.isArray(estado[fuente]) ? estado[fuente] : []);
  const leerTodos = (estado) => Object.values(FUENTES).flatMap((fuente) => leerFuente(estado, fuente).map((p) => ADAPTADORES[fuente](p, estado)));

  function buscarPedido(estado, pedidoId) {
    const prefijo = typeof pedidoId === 'string' ? Object.keys(FUENTES).find((f) => pedidoId.startsWith(f)) : undefined;
    const fuente = prefijo ? FUENTES[prefijo] : null;
    const pedido = fuente ? leerFuente(estado, fuente).find((p) => esObjetoPlano(p) && p.id === pedidoId) : undefined;
    if (!pedido) throw new Error(TEXTOS.noExiste(pedidoId));
    return { fuente, pedido, comun: ADAPTADORES[fuente](pedido, estado) };
  }

  const decidirEstado = (x) => {
    if (x.resueltoPor) return ESTADOS.resuelto;
    return x.atiende ? ESTADOS.enCurso : ESTADOS.nuevo;
  };

  function leerVencimiento(x) {
    if (!esMomentoGuardado(x.venceEl)) throw new Error(`El pedido ${x.id} no tiene hora límite`);
    return leerInstante(x.venceEl);
  }
  const estaAtrasado = (x, ahora) => !x.resueltoPor && ahora.getTime() > leerVencimiento(x);

  // S3: lo que se escribe no queda antes de lo que ya pasó (la 12 descarta un guardado cuyos tiempos retroceden). El texto, según quien
  // escribe: el de C-11 al atender o resolver; el del reloj atrasado al pedir o anotar (C-42)
  function exigirNoAntes(momento, momentos, texto = TEXTOS.tiempoAtras) {
    const ahora = leerInstante(aMomentoTexto(momento));
    if (momentos.filter(esMomentoGuardado).some((m) => ahora < leerInstante(m))) throw new Error(texto);
  }
  // K-1 (paso 3b, C-40): la llegada de pedidosQuiro no retrocede en la lista (§10.3): lo nuevo no llega antes que el último
  function leerUltimaLlegada(pedidos) {
    const ultimo = pedidos.at(-1);
    return esObjetoPlano(ultimo) ? ultimo.cuando : null;
  }

  // ---------- Lectura de cuentas y lugares ----------
  const unirCuentas = (estado) => Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
  function buscarCuenta(cuentas, cuentaId) {
    if (!esClave(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    return cuentas[cuentaId];
  }
  function nombrarLugarVigente(estado, hospitalId) {
    const vigentes = estado.catalogos.HOSPITALES;
    if (!esClave(vigentes, hospitalId)) throw new Error(`El hospital ${hospitalId} no existe`);
    return vigentes[hospitalId].nombre;
  }

  // ---------- §6.6: la bandeja (BQ) ----------
  // Contacto (C4 de loop_038, D-139): mientras espera, en vivo de la cuenta; si llegó por correo, el correo desde el que escribió
  // loop_041, tanda 2b (§6.6): el de la portada no tiene cuenta: el correo que dejó (sin celular)
  function describirContacto(x, cuentas) {
    if (x.resueltoPor) return null;
    if (x.origen === ORIGENES.portada) return { celular: '', correo: limpiar((x.contactoGuardado || {}).correo) };
    const cuenta = buscarCuenta(cuentas, x.cuentaId);
    const celular = estaVacio(cuenta.telefono) ? '' : R.formatearCelular(cuenta.telefono);
    if (x.origen === ORIGENES.correo) return { celular, correo: limpiar((x.contactoGuardado || {}).correo) };
    return { celular, correo: estaVacio(cuenta.correo) ? '' : limpiar(cuenta.correo) };
  }

  // La tabla estado × acción de §6.6
  function decidirAcciones(x, estadoVisible) {
    const abierto = estadoVisible !== ESTADOS.resuelto;
    return {
      atender: estadoVisible === ESTADOS.nuevo,
      ir: abierto && x.tipo.pantalla !== null,
      marcarResuelto: abierto && x.fuente === FUENTE_QUIRO,
      verAviso: abierto && x.origen !== ORIGENES.correo,
    };
  }

  function describirLugarBandeja(x, estado) {
    if (x.lugarPedido) return LQ.describirDatosLugar(x.lugarPedido, estado.tiposLugar);
    if (x.origen === ORIGENES.portada) return x.contactoGuardado ? x.contactoGuardado.lugar : null; // el lugar escrito; resuelto, ya no se guarda
    return x.tipo.pideLugar ? nombrarLugarVigente(estado, x.hospitalId) : null;
  }

  function describirResultado(x) {
    if (x.como === COMO_RESUELTO.agregado) return TEXTOS.resultado.agregado;
    if (x.como === COMO_RESUELTO.noAgregado) return TEXTOS.resultado.noAgregado(x.textoResuelto);
    return TEXTOS.resultado.respuesta(x.textoResuelto);
  }

  const copiarFirma = (f) => (f ? { nombre: f.nombre, cuando: f.cuando } : null);

  // loop_041, tanda 2b (§6.6): quien escribió desde la portada se nombra con el nombre que dejó; resuelto, ese nombre ya no se guarda (S2)
  function describirQuienPide(x, cuentas) {
    if (x.origen !== ORIGENES.portada) return { cuentaId: x.cuentaId, nombre: buscarCuenta(cuentas, x.cuentaId).nombre };
    return { cuentaId: null, nombre: x.contactoGuardado ? x.contactoGuardado.nombre : QUIEN_SIN_CUENTA };
  }

  function armarElementoBandeja(x, estado, cuentas, ahora) {
    const estadoVisible = decidirEstado(x);
    const resuelto = estadoVisible === ESTADOS.resuelto;
    return {
      id: x.id, numero: x.numero, tipo: { id: x.tipo.id, nombre: x.tipo.nombre, pantalla: x.tipo.pantalla }, fuente: x.fuente,
      quienPide: describirQuienPide(x, cuentas), origen: x.origen, anotadoPor: copiarFirma(x.anotadoPor),
      lugar: describirLugarBandeja(x, estado), hospitalId: x.hospitalId, detalle: x.detalle, cuando: x.cuando, venceEl: x.venceEl, estado: estadoVisible,
      atiende: copiarFirma(x.atiende), resuelto: resuelto ? { cuando: x.resueltoEl, nombre: x.resueltoPor.nombre, resultado: describirResultado(x) } : null,
      atrasado: estaAtrasado(x, ahora), espera: resuelto ? null : RL.describirEspera(x.cuando, ahora), contacto: describirContacto(x, cuentas),
      sePuede: decidirAcciones(x, estadoVisible),
    };
  }

  // Por atender: el que vence antes arriba (a igual hora, por número); resueltos: lo más nuevo arriba
  const ordenarPorAtender = (a, b) => leerInstante(a.venceEl) - leerInstante(b.venceEl) || a.numero - b.numero;
  const ordenarResueltos = (a, b) => leerInstante(b.resuelto.cuando) - leerInstante(a.resuelto.cuando) || b.numero - a.numero;

  // → { porAtender, resueltos }
  function armarBandeja(estado, actor, ahora) {
    HO.exigirPermiso(actor, {}, 'BQ');
    exigirMomento(ahora);
    const cuentas = unirCuentas(estado);
    const elementos = leerTodos(estado).map((x) => armarElementoBandeja(x, estado, cuentas, ahora));
    return {
      porAtender: elementos.filter((e) => e.estado !== ESTADOS.resuelto).sort(ordenarPorAtender),
      resueltos: elementos.filter((e) => e.estado === ESTADOS.resuelto).sort(ordenarResueltos),
    };
  }

  // ---------- §6.4 (a): crear un pedido desde una pantalla ----------
  // → null o el texto del primer problema (vacío, no se ven, largo)
  function revisarTexto(valor, textoVacio, maximo) {
    if (estaVacio(valor)) return textoVacio;
    if (tieneNoSeVen(valor)) return AF.TEXTO_NO_SE_VEN;
    const largo = AF.contarLetras(valor);
    return largo > maximo ? AF.describirSobran(maximo, largo) : null;
  }

  const buscarPendienteIgual = (estado, tipoId, cuentaId, hospitalId) => leerFuente(estado, FUENTE_QUIRO)
    .find((p) => esObjetoPlano(p) && p.estado === GUARDADOS.pendiente && p.tipo === tipoId && p.cuentaId === cuentaId && p.hospitalId === hospitalId) || null;

  // → { detalle? } (gana la primera): vacío, caracteres que no se ven, más del tope, repetido (S13)
  function validarPedido(estado, tipoId, datos, actor) {
    const tipo = buscarTipoDePantalla(estado.tiposPedido, tipoId);
    const d = datos || {};
    const campo = tipo.pideDetalle ? 'detalle' : 'pedido';
    if (tipo.pideDetalle) {
      const vacio = esClave(TEXTOS.detalleVacio, tipo.id) ? TEXTOS.detalleVacio[tipo.id] : TEXTOS.detalleVacioOtro;
      const error = revisarTexto(d.detalle, vacio, AF.exigirNumero(estado.reglas, 'maximoMotivo'));
      if (error) return { detalle: error };
    }
    const igual = buscarPendienteIgual(estado, tipo.id, (actor || {}).cuentaId, tipo.pideLugar ? d.hospitalId : null);
    return igual ? { [campo]: TEXTOS.repetido(igual.numero) } : {};
  }

  // → { pedidosQuiro, pedido }. Permiso (B1: el lugar sale de lo guardado), suscripción, forma; la hora prometida se guarda (S11).
  function crearPedido(estado, tipoId, datos, actor, momento) {
    const tipo = buscarTipoDePantalla(estado.tiposPedido, tipoId);
    exigirMomento(momento);
    const d = datos || {};
    const hoy = new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
    const quien = HO.reconocerActor(estado.hospitales, actor);
    HO.exigirPermiso(quien, tipo.pideLugar ? HO.describirObjetivo(estado, d.hospitalId, hoy) : {}, tipo.accion);
    exigirPuedePedir(tipo, estado.suscripcionDeQuienPide);
    buscarCuenta(unirCuentas(estado), quien.cuentaId);
    AF.lanzarPrimerError(validarPedido(estado, tipoId, d, quien));
    const pedidos = leerFuente(estado, FUENTE_QUIRO);
    exigirNoAntes(momento, [leerUltimaLlegada(pedidos)], TEXTOS.relojAtrasadoAlPedir);
    const pedido = {
      id: crearSiguienteId(pedidos), numero: crearSiguienteNumero(estado.pedidosHospital, pedidos), tipo: tipo.id, cuentaId: quien.cuentaId,
      hospitalId: tipo.pideLugar ? d.hospitalId : null, detalle: tipo.pideDetalle ? limpiar(d.detalle) : null, origen: tipo.origen, contacto: null, anotadoPor: null,
      cuando: aMomentoTexto(momento), venceEl: aMomentoTexto(RL.calcularVencimiento(momento, tipo.plazoHoras, estado.horarioAtencion)), atiende: null,
      estado: GUARDADOS.pendiente, resueltoPor: null, respuesta: null,
    };
    return { pedidosQuiro: [...pedidos, pedido], pedido };
  }

  // ---------- loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §6.6; P8; T3, T11): «Hablemos», de quien no tiene cuenta ----------
  // → { nombre?, correo?, lugar?, detalle? } (el orden de la pantalla). El correo, además, uno pendiente por correo (S13).
  function validarHablemos(estado, datos) {
    const d = datos || {};
    const reglas = estado.reglas;
    const errores = {};
    const poner = (campo, error) => { if (error) errores[campo] = error; };
    poner('nombre', revisarTexto(d.nombre, TEXTOS.hablemosVacio.nombre, AF.exigirNumero(reglas, 'maximoNombreContacto')));
    if (estaVacio(d.correo)) poner('correo', TEXTOS.hablemosVacio.correo);
    else if (tieneNoSeVen(d.correo)) poner('correo', AF.TEXTO_NO_SE_VEN);
    else if (R.validarCorreo(d.correo)) poner('correo', R.validarCorreo(d.correo));
    else {
      const correo = R.normalizarCorreo(d.correo);
      const igual = leerFuente(estado, FUENTE_QUIRO).find((p) => esObjetoPlano(p) && p.estado === GUARDADOS.pendiente && p.origen === ORIGENES.portada
        && esObjetoPlano(p.contacto) && p.contacto.correo === correo);
      if (igual) poner('correo', TEXTOS.repetido(igual.numero));
    }
    poner('lugar', revisarTexto(d.lugar, TEXTOS.hablemosVacio.lugar, AF.exigirNumero(reglas, 'maximoNombreHospital')));
    poner('detalle', revisarTexto(d.detalle, TEXTOS.hablemosVacio.detalle, AF.exigirNumero(reglas, 'maximoMotivo')));
    return errores;
  }

  // → { pedidosQuiro, pedido }. Sin cuenta ni permiso que mirar (no hay quien entre); la hora prometida se guarda al crear (S11).
  function crearPedidoHablemos(estado, datos, momento) {
    const tipo = buscarTipoPorId(estado.tiposPedido, TIPO_PORTADA);
    if (tipo.origen !== ORIGENES.portada) throw new Error(TEXTOS.tipoNoExiste);
    exigirMomento(momento);
    const d = datos || {};
    AF.lanzarPrimerError(validarHablemos(estado, d));
    const pedidos = leerFuente(estado, FUENTE_QUIRO);
    exigirNoAntes(momento, [leerUltimaLlegada(pedidos)], TEXTOS.relojAtrasadoAlPedir);
    const pedido = {
      id: crearSiguienteId(pedidos), numero: crearSiguienteNumero(estado.pedidosHospital, pedidos), tipo: tipo.id, cuentaId: null, hospitalId: null,
      detalle: limpiar(d.detalle), origen: tipo.origen, contacto: { nombre: limpiar(d.nombre), correo: R.normalizarCorreo(d.correo), lugar: limpiar(d.lugar) },
      anotadoPor: null, cuando: aMomentoTexto(momento), venceEl: aMomentoTexto(RL.calcularVencimiento(momento, tipo.plazoHoras, estado.horarioAtencion)),
      atiende: null, estado: GUARDADOS.pendiente, resueltoPor: null, respuesta: null,
    };
    return { pedidosQuiro: [...pedidos, pedido], pedido };
  }

  // ---------- §6.4 (b): anotar un pedido que llegó por correo (devolver el acceso; P4: la hora corre desde que se anota) ----------
  // → { cedula?, correo? }. Una cédula con cuenta no pasa por el dígito verificador (como al pasar el papel, hospital.js): la
  // forma se mira solo sin cuenta. El correo también rechaza los caracteres que no se ven (como el de soporte, C-4).
  function validarAnotacion(estado, datos) {
    const d = datos || {};
    const errores = {};
    const cedula = limpiar(d.cedula);
    if (cedula === '') errores.cedula = TEXTOS.cedulaVacia;
    else {
      const cuenta = Q.buscarCuentaPorCedula(unirCuentas(estado), cedula);
      const igual = cuenta ? buscarPendienteIgual(estado, TIPO_POR_CORREO, cuenta.cuentaId, null) : null;
      if (!cuenta) errores.cedula = R.validarCedulaPersona(cedula, estado.ajustes) || TEXTOS.sinCuenta;
      else if (igual) errores.cedula = TEXTOS.repetidoAcceso(igual.numero);
    }
    if (estaVacio(d.correo)) errores.correo = TEXTOS.correoVacio;
    else if (tieneNoSeVen(d.correo)) errores.correo = AF.TEXTO_NO_SE_VEN;
    else if (R.validarCorreo(d.correo)) errores.correo = R.validarCorreo(d.correo);
    return errores;
  }

  // → { pedidosQuiro, pedido }. El tipo por correo no exige suscripción (esTipoValido): quien escribe no puede entrar.
  function anotarPedidoPorCorreo(estado, datos, actor, momento) {
    const quien = exigirEquipo(actor);
    exigirMomento(momento);
    const tipo = buscarTipoPorId(estado.tiposPedido, TIPO_POR_CORREO);
    const d = datos || {};
    AF.lanzarPrimerError(validarAnotacion(estado, d));
    const cuenta = Q.buscarCuentaPorCedula(unirCuentas(estado), limpiar(d.cedula));
    const pedidos = leerFuente(estado, FUENTE_QUIRO);
    exigirNoAntes(momento, [leerUltimaLlegada(pedidos)], TEXTOS.relojAtrasadoAlPedir);
    const firma = crearFirma(quien, momento);
    const pedido = {
      id: crearSiguienteId(pedidos), numero: crearSiguienteNumero(estado.pedidosHospital, pedidos), tipo: tipo.id, cuentaId: cuenta.cuentaId, hospitalId: null,
      detalle: null, origen: tipo.origen, contacto: { correo: R.normalizarCorreo(d.correo) }, anotadoPor: firma, cuando: firma.cuando,
      venceEl: aMomentoTexto(RL.calcularVencimiento(momento, tipo.plazoHoras, estado.horarioAtencion)), atiende: null, estado: GUARDADOS.pendiente,
      resueltoPor: null, respuesta: null,
    };
    return { pedidosQuiro: [...pedidos, pedido], pedido };
  }

  // ---------- §6.5: atender y resolver (el estado solo avanza, §6.3) ----------
  const reemplazar = (lista, pedidoId, cambios) => lista.map((p) => (esObjetoPlano(p) && p.id === pedidoId ? Object.assign({}, p, cambios) : p));

  // → { pedidosHospital } o { pedidosQuiro } (solo la fuente del pedido)
  function atenderPedido(estado, pedidoId, actor, momento) {
    const quien = exigirEquipo(actor);
    exigirMomento(momento);
    const { fuente, comun } = buscarPedido(estado, pedidoId);
    if (comun.resueltoPor) throw new Error(TEXTOS.yaResuelto);
    if (comun.atiende) throw new Error(TEXTOS.yaLoAtiende(comun.atiende.nombre));
    exigirNoAntes(momento, [comun.cuando]);
    return { [fuente]: reemplazar(leerFuente(estado, fuente), pedidoId, { atiende: crearFirma(quien, momento) }) };
  }

  // → { pedido? } (no se puede: va al aviso) o { respuesta? }
  function validarResolucion(estado, pedidoId, datos) {
    const { comun } = buscarPedido(estado, pedidoId);
    if (comun.resueltoPor) return { pedido: TEXTOS.yaResuelto };
    if (comun.fuente !== FUENTE_QUIRO) return { pedido: TEXTOS.seResuelveEnHospitales };
    const error = revisarTexto((datos || {}).respuesta, TEXTOS.respuestaVacia, AF.exigirNumero(estado.reglas, 'maximoMotivo'));
    return error ? { respuesta: error } : {};
  }

  // → { pedidosQuiro }. Resolver es también atender (si nadie lo atendía); el contacto deja de guardarse (S2).
  function resolverPedido(estado, pedidoId, datos, actor, momento) {
    const quien = exigirEquipo(actor);
    exigirMomento(momento);
    const { fuente, comun } = buscarPedido(estado, pedidoId);
    AF.lanzarPrimerError(validarResolucion(estado, pedidoId, datos));
    exigirNoAntes(momento, [comun.cuando, comun.atiende ? comun.atiende.cuando : null]);
    const firma = crearFirma(quien, momento);
    return { [fuente]: reemplazar(leerFuente(estado, fuente), pedidoId, { atiende: comun.atiende || firma, estado: GUARDADOS.resuelto, resueltoPor: firma,
      respuesta: limpiar(datos.respuesta), contacto: null }) };
  }

  // ---------- §6.6 y §8.1: lo que ve quien pidió (S6) ----------
  function describirLugarParaQuienPide(x, estado) {
    if (x.lugarPedido) return `${x.lugarPedido.nombre} (${x.lugarPedido.ciudad})`;
    return x.tipo.pideLugar ? nombrarLugarVigente(estado, x.hospitalId) : null;
  }

  // Sin contacto, sin quién lo anotó ni quién lo atiende (P8)
  function armarElementoPropio(x, estado, ahora) {
    return {
      id: x.id, numero: x.numero, tipo: { id: x.tipo.id, nombre: x.tipo.nombre }, fuente: x.fuente, lugar: describirLugarParaQuienPide(x, estado),
      lugarPedido: x.lugarPedido ? Object.assign({}, x.lugarPedido) : null, detalle: x.detalle, cuando: x.cuando, venceEl: x.venceEl, estado: decidirEstado(x),
      atrasado: estaAtrasado(x, ahora), resuelto: x.resueltoPor ? { cuando: x.resueltoEl, como: x.como, texto: x.textoResuelto } : null,
    };
  }

  // → los pedidos de esa cuenta (las dos fuentes), lo más nuevo primero
  function listarPedidosDe(estado, cuentaId, actor, ahora) {
    const a = actor || {};
    if (typeof a.cuentaId !== 'string' || a.cuentaId === '' || a.cuentaId !== cuentaId) throw new Error(TEXTOS.propios);
    exigirMomento(ahora);
    return leerTodos(estado).filter((x) => x.cuentaId === cuentaId)
      .sort((x, y) => leerInstante(y.cuando) - leerInstante(x.cuando) || y.numero - x.numero)
      .map((x) => armarElementoPropio(x, estado, ahora));
  }

  // §8.1, matriz cerrada (gana la primera). Lo usan «Mi cuenta» y «Agregar lista»: un solo lugar para esas palabras (D-154).
  function describirParaQuienPide(elemento, ahora) {
    if (!esObjetoPlano(elemento)) throw new Error(TEXTOS.sinPedido);
    exigirMomento(ahora);
    const decir = RL.describirVencimiento;
    const r = elemento.resuelto;
    if (r && r.como === COMO_RESUELTO.agregado) return `Resuelto el ${decir(r.cuando)}: se agregó. Ya puede elegirlo en «Agregar lista».`; // 1
    if (r && r.como === COMO_RESUELTO.noAgregado) return `Resuelto el ${decir(r.cuando)}: no se agregó. Motivo: ${r.texto}`; // 2
    if (r) return `Resuelto el ${decir(r.cuando)}. Respuesta: ${r.texto}`; // 3
    const vence = decir(elemento.venceEl);
    if (ahora.getTime() > leerVencimiento(elemento)) return `Se pasó la hora que le dimos (${vence}). Disculpe la demora: le respondemos lo antes posible.`; // 4
    if (elemento.estado === ESTADOS.enCurso) return `El equipo de QUIRO ya lo está viendo. Le respondemos a más tardar el ${vence}.`; // 5
    return `Recibido el ${decir(elemento.cuando)}. Le respondemos a más tardar el ${vence}.`; // 6
  }

  // ---------- §7.4: el aviso por correo (BQ; S2, S9, P6: número, tipo, lugar, contacto y hora límite; nada más) ----------
  const esCorreoValido = (v) => typeof v === 'string' && !estaVacio(v) && !tieneNoSeVen(v) && R.validarCorreo(v) === null;

  // → { para, asunto, lineas } o null si el pedido no lleva aviso (resuelto, o llegó por correo: el correo es el pedido mismo)
  function armarAvisoCorreo(estado, pedidoId, actor, ahora, correoSoporte) {
    HO.exigirPermiso(actor, {}, 'BQ');
    if (!esCorreoValido(correoSoporte)) throw new Error(TEXTOS.sinCorreoSoporte);
    exigirMomento(ahora);
    const { comun } = buscarPedido(estado, pedidoId);
    const e = armarElementoBandeja(comun, estado, unirCuentas(estado), ahora);
    if (!e.sePuede.verAviso) return null;
    const tipo = bajarPrimeraLetra(e.tipo.nombre);
    const c = e.contacto;
    return {
      para: limpiar(correoSoporte),
      asunto: `QUIRO: pedido N.º ${e.numero}, ${tipo}`,
      lineas: [
        `Llegó el pedido N.º ${e.numero}: ${tipo}.`,
        ...(e.lugar ? [`Lugar: ${e.lugar}.`] : []),
        `Contacto que dio: celular ${c.celular || 'no tiene'}, correo ${c.correo || 'no tiene'}.`,
        `Hay que responder a más tardar el ${RL.describirVencimiento(e.venceEl)}.`,
        'Ábralo en QUIRO, en «Pedidos».',
      ],
    };
  }

  // ---------- §10.3: validadores de la versión 12 (S2, S3, S10) ----------
  const estaResueltoLugar = (p) => p.estado !== GUARDADOS.pendiente || (p.resueltoPor !== null && p.resueltoPor !== undefined);

  // Cada pedido de lugar: número, hora límite posterior al pedido, «atiende» del equipo no antes del pedido; todo resuelto con
  // «atiende», no posterior a la resolución. La forma de la 11 la valida equipo_quiro.js sobre una copia sin estas claves.
  function esAtencionLugarValida(p) {
    if (!esObjetoPlano(p) || !esNumeroDePedido(p.numero) || !esMomentoGuardado(p.cuando) || !esMomentoGuardado(p.venceEl)) return false;
    if (leerInstante(p.venceEl) <= leerInstante(p.cuando)) return false;
    if (p.atiende !== null && !(esFirmaDelEquipo(p.atiende) && leerInstante(p.atiende.cuando) >= leerInstante(p.cuando))) return false;
    if (!estaResueltoLugar(p)) return true;
    return p.atiende !== null && esMomentoGuardado(p.resueltoEl) && leerInstante(p.atiende.cuando) <= leerInstante(p.resueltoEl);
  }

  function esAtencionHospitalValida(pedidosHospital) {
    return Array.isArray(pedidosHospital) && pedidosHospital.every(esAtencionLugarValida);
  }

  const esContactoValido = (c) => tieneLasClaves(c, CLAVES_CONTACTO) && esCorreoValido(c.correo) && c.correo === R.normalizarCorreo(c.correo);
  const esTextoGuardadoValido = (v, maximo) => typeof v === 'string' && revisarTexto(v, '', maximo) === null;
  // loop_041, tanda 2b (§6.6): el contacto de la portada, exacto (tres claves, textos limpios dentro de sus topes, el correo normalizado)
  const esContactoPortadaValido = (k, reglas) => tieneLasClaves(k, CLAVES_CONTACTO_PORTADA) && esCorreoValido(k.correo) && k.correo === R.normalizarCorreo(k.correo)
    && esTextoGuardadoValido(k.nombre, reglas.maximoNombreContacto) && k.nombre === limpiar(k.nombre)
    && esTextoGuardadoValido(k.lugar, reglas.maximoNombreHospital) && k.lugar === limpiar(k.lugar);

  // contexto = { tiposPedido, cuentas (la unión), lugares (los vigentes), reglas }
  function esPedidoQuiroValido(p, c, maximo) {
    if (!tieneLasClaves(p, CLAVES_PEDIDO_QUIRO) || R.tieneClavePeligrosa(p)) return false;
    const tipo = c.tiposPedido.find((t) => esObjetoPlano(t) && t.id === p.tipo);
    if (!tipo || !esTipoValido(tipo, HO.ACCIONES) || tipo.fuente !== FUENTE_QUIRO) return false;
    const deLaPortada = tipo.origen === ORIGENES.portada;
    const cuentaValida = deLaPortada ? p.cuentaId === null : esClave(c.cuentas, p.cuentaId);
    if (typeof p.id !== 'string' || !ES_ID_QUIRO.test(p.id) || !esNumeroDePedido(p.numero) || !cuentaValida) return false;
    if (deLaPortada && p.estado === GUARDADOS.pendiente && !esContactoPortadaValido(p.contacto, c.reglas)) return false;
    if (tipo.pideLugar ? !esClave(c.lugares, p.hospitalId) : p.hospitalId !== null) return false;
    if (tipo.pideDetalle ? !esTextoGuardadoValido(p.detalle, maximo) : p.detalle !== null) return false;
    if (p.origen !== tipo.origen || !esMomentoGuardado(p.cuando) || !esMomentoGuardado(p.venceEl) || leerInstante(p.venceEl) <= leerInstante(p.cuando)) return false;
    const porCorreo = p.origen === ORIGENES.correo;
    if (porCorreo ? !(esFirmaDelEquipo(p.anotadoPor) && p.anotadoPor.cuando === p.cuando) : p.anotadoPor !== null) return false;
    if (p.atiende !== null && !(esFirmaDelEquipo(p.atiende) && leerInstante(p.atiende.cuando) >= leerInstante(p.cuando))) return false;
    if (p.estado === GUARDADOS.pendiente) {
      const contactoValido = porCorreo ? esContactoValido(p.contacto) : deLaPortada || p.contacto === null; // el de la portada ya se miró arriba
      return p.resueltoPor === null && p.respuesta === null && contactoValido;
    }
    if (p.estado !== GUARDADOS.resuelto || !esFirmaDelEquipo(p.resueltoPor) || p.atiende === null || p.contacto !== null) return false;
    return leerInstante(p.atiende.cuando) <= leerInstante(p.resueltoPor.cuando) && esTextoGuardadoValido(p.respuesta, maximo);
  }

  function esPedidosQuiroValidos(pedidosQuiro, contexto) {
    const c = contexto || {};
    if (!Array.isArray(pedidosQuiro) || !Array.isArray(c.tiposPedido) || !esObjetoPlano(c.cuentas) || !esObjetoPlano(c.lugares)) return false;
    if (!c.reglas || typeof c.reglas.maximoMotivo !== 'number') return false;
    if (!pedidosQuiro.every((p) => esPedidoQuiroValido(p, c, c.reglas.maximoMotivo))) return false;
    if (new Set(pedidosQuiro.map((p) => p.id)).size !== pedidosQuiro.length) return false;
    return pedidosQuiro.every((p, i) => i === 0 || leerInstante(pedidosQuiro[i - 1].cuando) <= leerInstante(p.cuando));
  }

  // Los números no se repiten entre las dos fuentes (ni dentro de una)
  function esNumeracionValida(pedidosHospital, pedidosQuiro) {
    if (!Array.isArray(pedidosHospital) || !Array.isArray(pedidosQuiro)) return false;
    const numeros = [...pedidosHospital, ...pedidosQuiro].map((p) => (esObjetoPlano(p) ? p.numero : undefined));
    return numeros.every(esNumeroDePedido) && new Set(numeros).size === numeros.length;
  }

  const api = Object.freeze({
    FUENTES,
    ESTADOS,
    TEXTOS,
    esTiposPedidoValidos,
    decidirSuscripcion,
    revisarPuedePedir,
    exigirPuedePedir,
    crearSiguienteNumero,
    armarBandeja,
    validarPedido,
    crearPedido,
    validarHablemos,
    crearPedidoHablemos,
    validarAnotacion,
    anotarPedidoPorCorreo,
    atenderPedido,
    validarResolucion,
    resolverPedido,
    listarPedidosDe,
    describirParaQuienPide,
    armarAvisoCorreo,
    esAtencionHospitalValida,
    esPedidosQuiroValidos,
    esNumeracionValida,
  });

  raiz.QuiroSoporteQuiro = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
