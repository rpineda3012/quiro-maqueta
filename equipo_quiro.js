'use strict';
// Lo que hace el equipo de QUIRO sobre hospitales y cuentas, de loop_036 (DISENO_EQUIPO_QUIRO.md §3.2 a §3.5, §4.1, §4.2,
// §7.1 a §7.3 y §8.3; D-96, D-107 (1), D-108 (2) a (4), D-120 (3), D-121 (2) y (5), D-133 (5), D-137): abrir un piloto (una
// vez por hospital) y pasar a contrato, con el primer administrador en el mismo paso; validar o no un hospital nuevo que
// pidió un médico; extender una prueba una sola vez; devolver el acceso cambiando el correo (nunca la contraseña), y lo
// hecho por el equipo, que solo se agrega. También los validadores de lo guardado (convenios, pedidos, registro del equipo).
// Amenazas: C3 (toda escritura pide el permiso a hospital.js primero), C4 (ninguna función recibe ni fija una contraseña),
// C5 (quién confirma la identidad sale de lo guardado), C6 (el registro solo se agrega), C7 (un piloto y una extensión, una
// vez), C10 (validadores de lo guardado), C11 (de una cuenta, solo nombre, correo enmascarado, prueba y hospitales), C12.
// estado = { catalogos: { HOSPITALES (los vigentes, HO.armarHospitalesVigentes), CUENTAS, LISTAS (del catálogo, con su marca),
//   ESPECIALIDADES }, cuentas (registradas), hospitales, convenios, hospitalesNuevos, pedidosHospital, confirmacionesCatalogo,
//   listasCreadas, listas, cargoListas, ingresos, pruebas, planes, extensionesPrueba, registroQuiro, auditoriaCuentas,
//   tablasHospital, plantillasHospital, historialPlantillasHospital, reglas (con diasPrueba: la prueba que rige), ajustes,
//   paisPredeterminado (loop_040: el país de los lugares nuevos) }.
// loop_038 (DISENO_HOSPITALES_Y_CLINICAS.md §4.2 a §4.4, §5.3, §6.1 a §6.3; D-138 a D-141): el tipo de lugar en el pedido y al
// agregarlo, agregar un hospital o clínica sin pedido, el contacto de quien pidió (leído en vivo, solo pendiente), extender el
// fin del piloto o la renovación, corregir los datos de un lugar, y lo del equipo con un convenio va al historial del lugar.
// Las reglas de los datos, de las fechas extendidas y del historial son de lugares_quiro.js (estado.tiposLugar, estado.historialLugares).
// Funciones puras (sin DOM ni reloj): hoy, el momento, la semilla y las reglas entran por parámetro; devuelven copias.
// Navegador: globalThis.QuiroEquipoQuiro; Node: module.exports.

(function iniciarModuloEquipoQuiro(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const T = enNode ? require('./tablas_referencia.js') : raiz.QuiroTablas;
  const CU = enNode ? require('./cuenta.js') : raiz.QuiroCuenta;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const AL = enNode ? require('./alta.js') : raiz.QuiroAlta;
  const MH = enNode ? require('./medicos_hospital.js') : raiz.QuiroMedicosHospital;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  const LQ = enNode ? require('./lugares_quiro.js') : raiz.QuiroLugaresQuiro;
  // loop_039, tanda 2d (DISENO_SOPORTE_QUIRO.md §6.4 (c), §11.1): el pedido de lugar pide la suscripción y el número a soporte_quiro.js y
  // la hora prometida a reloj_atencion.js (soporte_quiro.js no conoce este módulo: sin ciclos)
  const RL = enNode ? require('./reloj_atencion.js') : raiz.QuiroRelojAtencion;
  const SQ = enNode ? require('./soporte_quiro.js') : raiz.QuiroSoporteQuiro;
  if (!E || !R || !Q || !T || !CU || !HO || !AL || !MH || !AF || !LQ || !RL || !SQ) {
    throw new Error('equipo_quiro.js necesita estado.js, reglas.js, ayudantes_forma.js, equipo.js, tablas_referencia.js, cuenta.js, hospital.js, alta.js, medicos_hospital.js, lugares_quiro.js, reloj_atencion.js y soporte_quiro.js cargados antes');
  }

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => Boolean(mapa) && typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const juntarEspacios = (v) => limpiar(v).replace(/\s+/gu, ' ');
  const aTexto = (fecha) => R.convertirFechaATexto(fecha);
  const aMomentoTexto = (momento) => R.convertirMomentoATexto(momento);
  const fechaLegible = (fecha) => E.formatearFecha(fecha instanceof Date ? fecha : R.leerFechaTexto(fecha));
  const esFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Boolean(R.leerFechaTexto(v));
  const contarDias = (n) => (n === 1 ? '1 día' : `${n} días`);

  function leerHoyDe(momento) {
    if (!(momento instanceof Date)) throw new Error('Falta el momento');
    return new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
  }

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date)) throw new Error('Falta la fecha de hoy');
    return hoy;
  }

  // ---------- La firma y el registro del equipo de QUIRO (§3.4; C6): solo se agrega ----------
  const TIPOS_ENTRADA = crearMapa({ hospital: 'hospital', prueba: 'prueba', cuenta: 'cuenta' });
  const CLAVES_ENTRADA = Object.freeze(['tipo', 'que', 'papel', 'nombre', 'cuando']);
  const esTextoConLetras = (v) => typeof v === 'string' && !estaVacio(v);
  const esEntradaValida = (e) => tieneLasClaves(e, CLAVES_ENTRADA) && esClave(TIPOS_ENTRADA, e.tipo) && esTextoConLetras(e.que)
    && e.papel === HO.PAPEL_EQUIPO_QUIRO && esTextoConLetras(e.nombre) && AF.esMomento(e.cuando);

  const crearFirma = (actor, momento) => ({ papel: actor.papel, nombre: actor.nombre, cuando: aMomentoTexto(momento) });
  const crearEntrada = (tipo, que, actor, momento) => Object.assign({ tipo, que }, crearFirma(actor, momento));

  function agregarEntrada(registroQuiro, entrada) {
    if (!esEntradaValida(entrada)) throw new Error('Una entrada del equipo de QUIRO necesita qué pasó, la firma y el momento');
    const anteriores = Array.isArray(registroQuiro) ? registroQuiro : [];
    const ultima = anteriores.at(-1);
    if (ultima && entrada.cuando < ultima.cuando) throw new Error('Una entrada no puede quedar antes de la última.');
    return [...anteriores, Object.assign({}, entrada)];
  }

  // C3: el permiso, primero (las acciones de QUIRO no miran el hospital, regla 0a de hospital.js)
  function exigirEquipo(actor, accion) {
    HO.exigirPermiso(actor, {}, accion);
    if (estaVacio((actor || {}).nombre)) throw new Error('El equipo de QUIRO firma con su nombre');
    return actor;
  }

  // ---------- Lectura del estado ----------
  const unirCuentas = (estado) => Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
  function buscarCuenta(estado, cuentaId) {
    const cuentas = unirCuentas(estado);
    if (!esClave(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    return cuentas[cuentaId];
  }
  function buscarHospital(estado, hospitalId) {
    if (!esClave(estado.catalogos.HOSPITALES, hospitalId)) throw new Error(`El hospital ${hospitalId} no existe`);
    return estado.catalogos.HOSPITALES[hospitalId];
  }
  const tipoConvenio = (estado, hospitalId, hoy) => HO.describirConvenio(buscarHospital(estado, hospitalId), hoy, estado.reglas).tipo;
  const listarDefiniciones = (estado) => [...estado.catalogos.LISTAS, ...(estado.listasCreadas || [])]
    .map((d) => MH.aplicarCargo(d, estado.cargoListas));
  const titularDe = (estado, d) => AL.obtenerTratanteVigente(d, esClave(estado.cargoListas, d.id) ? estado.cargoListas[d.id] : undefined);
  const esTitularDeAlguna = (estado, cuentaId) => listarDefiniciones(estado).some((d) => titularDe(estado, d) === cuentaId);

  // ---------- §3.2 y §3.3: el convenio que abre el equipo de QUIRO ----------
  const TIPOS_CONVENIO = crearMapa({ piloto: HO.CONVENIOS.piloto, contrato: HO.CONVENIOS.contrato });
  const TEXTOS_CONVENIO = Object.freeze({
    yaTieneContrato: (n) => `${n} ya tiene contrato.`,
    yaTuvoPiloto: (n) => `${n} ya tuvo su piloto: un hospital tiene uno solo.`,
  });

  // → { errores: { convenio?, cedula? }, cuenta: { cuentaId, nombre } | null, pideAdministrador }. Matriz §3.2: con contrato,
  // nada; con piloto (vigente o terminado), no abre otro y pasa a contrato con el administrador que ya tiene; sin convenio y
  // sin piloto, las dos piden el primer administrador (§3.3).
  function validarConvenio(estado, hospitalId, tipo, cedula, ajustes, hoy) {
    exigirHoy(hoy);
    if (!esClave(TIPOS_CONVENIO, tipo)) throw new Error(`El convenio «${tipo}» no existe`);
    const hospital = buscarHospital(estado, hospitalId);
    const fallar = (convenio) => ({ errores: { convenio }, cuenta: null, pideAdministrador: false });
    if (tipoConvenio(estado, hospitalId, hoy) === HO.CONVENIOS.contrato) return fallar(TEXTOS_CONVENIO.yaTieneContrato(hospital.nombre));
    const tuvoPiloto = HO.tuvoPiloto(hospital);
    if (tipo === TIPOS_CONVENIO.piloto && tuvoPiloto) return fallar(TEXTOS_CONVENIO.yaTuvoPiloto(hospital.nombre));
    if (tuvoPiloto) return { errores: {}, cuenta: null, pideAdministrador: false };
    const v = HO.validarCuentaParaAdministrar(estado, hospitalId, cedula, ajustes);
    return { errores: v.error ? { cedula: v.error } : {}, cuenta: v.cuenta, pideAdministrador: true };
  }

  // §3.5: al empezar un convenio, toda lista aceptada del hospital que no tiene marca queda por confirmar (D-120 (3)); las
  // del catálogo, en confirmacionesCatalogo, salvo en un hospital cuyo convenio viene del catálogo (nunca tienen entrada).
  function marcarListas(estado, hospitalId, hoyTexto) {
    const porConfirmar = () => ({ estado: MH.ESTADOS_CONFIRMACION.porConfirmar, desde: hoyTexto, por: null, avisoCerradoEl: null });
    const marcadas = [];
    const listasCreadas = (estado.listasCreadas || []).map((l) => {
      if (l.hospitalId !== hospitalId || !l.titularAceptoEl || (l.confirmacion !== null && l.confirmacion !== undefined)) return l;
      marcadas.push(l);
      return Object.assign({}, l, { confirmacion: porConfirmar() });
    });
    const vigente = buscarHospital(estado, hospitalId);
    const convenioDelCatalogo = vigente.convenio !== null && vigente.convenio !== undefined && !esClave(estado.convenios, hospitalId);
    const confirmacionesCatalogo = Object.assign({}, estado.confirmacionesCatalogo);
    if (!convenioDelCatalogo) {
      estado.catalogos.LISTAS.filter((l) => l.hospitalId === hospitalId && !esClave(estado.confirmacionesCatalogo, l.id)).forEach((l) => {
        marcadas.push(l);
        confirmacionesCatalogo[l.id] = porConfirmar();
      });
    }
    return { listasCreadas, confirmacionesCatalogo, marcadas };
  }

  // Escribe el convenio, el administrador (si hace falta, en el mismo paso: B4), la línea del historial del lugar, la marca de
  // las listas y los pedidos de ingreso automáticos (uno por titular, C-7 de loop_035). loop_038 (§6.1, L3): lo del equipo va al
  // historial del lugar y ya no a «Movimientos del hospital», que queda para lo del administrador. linea = { tipo, antes, despues }.
  function empezarConvenio(estado, hospitalId, convenio, cuenta, actor, momento, que, linea) {
    const hoyTexto = aTexto(leerHoyDe(momento));
    const convenios = Object.assign({}, estado.convenios, { [hospitalId]: convenio });
    const vigentes = HO.armarHospitalesVigentes(estado.catalogos.HOSPITALES, { [hospitalId]: convenio }, {});
    const hospitales = Object.assign({}, estado.hospitales);
    if (cuenta) hospitales[hospitalId] = { administraId: cuenta.cuentaId, administraDesde: hoyTexto, tratantes: [], movimientos: [] };
    if (!esClave(hospitales, hospitalId)) throw new Error(`El hospital ${hospitalId} no tiene administración en QUIRO`);
    const entrada = crearEntrada(TIPOS_ENTRADA.hospital, que, actor, momento);
    const historialLugares = LQ.agregarAlHistorial(estado.historialLugares, hospitalId, LQ.crearEntradaHistorial(linea.tipo, { que, antes: linea.antes, despues: linea.despues }, actor, momento));
    const { listasCreadas, confirmacionesCatalogo, marcadas } = marcarListas(estado, hospitalId, hoyTexto);
    let despues = Object.assign({}, estado, { catalogos: Object.assign({}, estado.catalogos, { HOSPITALES: vigentes }), hospitales, ingresos: estado.ingresos || [] });
    const titulares = [...new Set(marcadas.map((d) => titularDe(estado, MH.aplicarCargo(d, estado.cargoListas))).filter((id) => typeof id === 'string'))];
    titulares.forEach((cuentaId) => {
      despues = Object.assign({}, despues, { ingresos: MH.pedirIngresoAutomatico(despues, hospitalId, cuentaId, momento).ingresos });
    });
    return { convenios, hospitales, listasCreadas, confirmacionesCatalogo, ingresos: despues.ingresos, historialLugares, registroQuiro: agregarEntrada(estado.registroQuiro, entrada), entrada };
  }

  function revalidarConvenio(estado, hospitalId, tipo, cedula, hoy) {
    const v = validarConvenio(estado, hospitalId, tipo, cedula, estado.ajustes, hoy);
    AF.lanzarPrimerError(v.errores);
    return v;
  }

  // D-121 (2), P4: empieza hoy y dura diasPiloto; una vez por hospital (C7).
  function abrirPiloto(estado, hospitalId, cedula, actor, momento) {
    const quien = exigirEquipo(actor, 'AP');
    const hoy = leerHoyDe(momento);
    const v = revalidarConvenio(estado, hospitalId, TIPOS_CONVENIO.piloto, cedula, hoy);
    const fin = E.sumarDias(hoy, AF.exigirNumero(estado.reglas, 'diasPiloto'));
    const nombre = buscarHospital(estado, hospitalId).nombre;
    const que = `El equipo de QUIRO abrió el piloto de ${nombre} (del ${fechaLegible(hoy)} al ${fechaLegible(fin)}) y nombró a ${v.cuenta.nombre} para administrarlo`;
    const linea = { tipo: LQ.TIPOS_HISTORIAL.piloto, antes: LQ.TEXTOS_HISTORIAL.sinContrato, despues: LQ.TEXTOS_HISTORIAL.piloto(fechaLegible(hoy), fechaLegible(fin)) };
    return empezarConvenio(estado, hospitalId, { tipo: TIPOS_CONVENIO.piloto, piloto: { inicio: aTexto(hoy) }, contrato: null }, v.cuenta, quien, momento, que, linea);
  }

  // D-107 (1), D-121 (5), P5: desde hoy; desde el piloto solo cambia la marca (el piloto guardado sigue en el convenio).
  function pasarAContrato(estado, hospitalId, cedula, actor, momento) {
    const quien = exigirEquipo(actor, 'FC');
    const hoy = leerHoyDe(momento);
    const v = revalidarConvenio(estado, hospitalId, TIPOS_CONVENIO.contrato, cedula, hoy);
    const nombre = buscarHospital(estado, hospitalId).nombre;
    const que = `El equipo de QUIRO pasó ${nombre} a contrato desde el ${fechaLegible(hoy)}${v.cuenta ? ` y nombró a ${v.cuenta.nombre} para administrarlo` : ''}`;
    const pilotoGuardado = esClave(estado.convenios, hospitalId) ? estado.convenios[hospitalId].piloto || null : null;
    const linea = { tipo: LQ.TIPOS_HISTORIAL.contrato, antes: LQ.describirConvenioActual(buscarHospital(estado, hospitalId), hoy, estado.reglas),
      despues: LQ.TEXTOS_HISTORIAL.contrato(fechaLegible(hoy)) };
    return empezarConvenio(estado, hospitalId, { tipo: TIPOS_CONVENIO.contrato, piloto: pilotoGuardado, contrato: { desde: aTexto(hoy) } }, v.cuenta, quien, momento, que, linea);
  }

  // ---------- §4.1 y §4.2: hospitales nuevos (D-120 (3); C12) ----------
  const ESTADOS_PEDIDO = crearMapa({ pendiente: 'pendiente', agregado: 'agregado', noAgregado: 'noAgregado' });
  const PREFIJO_PEDIDO = 'ph-';
  const PREFIJO_HOSPITAL = 'hq-';
  // La forma de la versión 10 (sin tipo): la valida esPedidosValidos. loop_038 (§4.4): el pedido nuevo lleva además su tipo; la
  // versión 11 (tanda 2e) valida la 10 sobre una copia sin él (§9.3).
  const CLAVES_PEDIDO = Object.freeze(['id', 'nombre', 'ciudad', 'cuentaId', 'cuando', 'estado', 'resueltoPor', 'resueltoEl', 'motivo', 'hospitalId']);
  // loop_038 (§3.4; D-138): «hospital o clínica». La forma (nombre, ciudad, tipo) y «Ya hay un … con ese nombre» son de lugares_quiro.js.
  const TEXTOS_HOSPITAL_NUEVO = Object.freeze({
    yaEsta: 'Ese hospital o clínica ya está en la lista: búsquelo y elíjalo arriba.',
    yaPedido: 'Ese hospital o clínica ya está pedido: espera la revisión del equipo de QUIRO.',
    yaExiste: (n) => `Ya hay un hospital o clínica con ese nombre en esa ciudad: ${n}.`,
    yaLoPidieron: (n, c) => `Un médico ya pidió ${n} (${c}): agréguelo desde «Lo que piden los médicos».`,
    resuelto: 'Ese pedido ya se resolvió.',
    motivoVacio: 'Escriba el motivo: lo lee quien lo pidió.',
  });
  // C-16: sin tildes, sin mayúsculas y con los espacios juntos
  const normalizar = (v) => R.normalizarTexto(v).replace(/\s+/gu, ' ');
  const esMismoHospital = (a, b) => normalizar(a.nombre) === normalizar(b.nombre) && normalizar(a.ciudad) === normalizar(b.ciudad);
  const buscarPedidoPendienteIgual = (estado, datos) => (estado.pedidosHospital || []).find((p) => p.estado === ESTADOS_PEDIDO.pendiente && esMismoHospital(p, datos)) || null;
  const tieneErrores = (errores) => Object.keys(errores).length > 0;
  // Lo que se guarda de un lugar: nombre y ciudad con los espacios juntos, y su tipo
  const leerLugar = (datos) => ({ nombre: juntarEspacios(datos.nombre), ciudad: juntarEspacios(datos.ciudad), tipo: datos.tipo });

  // → { nombre?, ciudad?, tipo? }: la forma (lugares_quiro.js); sin errores de forma, los repetidos (vigente o pedido pendiente)
  function validarPedidoHospital(estado, datos) {
    const errores = LQ.revisarDatosLugar(estado, datos);
    if (tieneErrores(errores)) return errores;
    if (LQ.buscarLugarIgual(estado, datos)) return { nombre: TEXTOS_HOSPITAL_NUEVO.yaEsta };
    if (buscarPedidoPendienteIgual(estado, datos)) return { nombre: TEXTOS_HOSPITAL_NUEVO.yaPedido };
    return {};
  }

  function crearSiguienteId(ids, prefijo) {
    const mayor = ids.reduce((n, id) => Math.max(n, String(id).startsWith(prefijo) ? Number(String(id).slice(prefijo.length)) || 0 : 0), 0);
    return `${prefijo}${mayor + 1}`;
  }

  // loop_039, tanda 2d (§3.1, L3): el tipo del pedido de lugar es la única fila de TIPOS_PEDIDO cuya fuente es pedidosHospital; si falta o
  // está mal formada, SQ lanza «Ese tipo de pedido no existe.» (falla cerrado: la exigencia de suscripción sale de la fila, S5)
  const FUENTE_LUGAR = 'pedidosHospital';
  const buscarTipoDeLugar = (estado) => (Array.isArray(estado.tiposPedido) ? estado.tiposPedido.find((t) => t && t.fuente === FUENTE_LUGAR) : undefined);

  // → { pedidosHospital, pedido }. Lo pide un médico (tratante o postgradista) desde «Agregar lista» (regla 0b). loop_038 (C4,
  // P1): el pedido lleva su tipo y nunca el contacto de quien pide (se lee en vivo de su cuenta: describirContactoPedido).
  // loop_039, tanda 2d (§6.4 (c); S4, S11): después del permiso, la suscripción de quien pide (la calcula app.js de lo guardado); nace con el
  // número siguiente entre las dos fuentes, sin quién lo atienda y con la hora prometida (plazo del tipo, horario del estado), que no cambia.
  function pedirHospital(estado, datos, actor, momento) {
    HO.exigirPermiso(actor, {}, 'PH');
    const tipoLugar = buscarTipoDeLugar(estado);
    SQ.exigirPuedePedir(tipoLugar, estado.suscripcionDeQuienPide);
    buscarCuenta(estado, (actor || {}).cuentaId);
    AF.lanzarPrimerError(validarPedidoHospital(estado, datos));
    const pedidos = estado.pedidosHospital || [];
    const lugar = leerLugar(datos);
    const venceEl = aMomentoTexto(RL.calcularVencimiento(momento, tipoLugar.plazoHoras, estado.horarioAtencion));
    const pedido = { id: crearSiguienteId(pedidos.map((p) => p.id), PREFIJO_PEDIDO), nombre: lugar.nombre, ciudad: lugar.ciudad, tipo: lugar.tipo,
      cuentaId: actor.cuentaId, cuando: aMomentoTexto(momento), estado: ESTADOS_PEDIDO.pendiente, resueltoPor: null, resueltoEl: null, motivo: null, hospitalId: null,
      numero: SQ.crearSiguienteNumero(pedidos, estado.pedidosQuiro), atiende: null, venceEl };
    return { pedidosHospital: [...pedidos, pedido], pedido };
  }

  // §6.3: resolver es también atender; si alguien ya lo atendía, su firma se conserva (el estado solo avanza)
  const firmarAtencion = (pedido, firma) => ({ atiende: pedido.atiende || firma });

  // K-1 (paso 3b, C-40; S3, S10): como atender y resolver en soporte_quiro.js (C-11), agregar o no agregar no queda antes de que el pedido
  // llegue ni antes de quien lo atiende: la 12 descarta un guardado cuyos tiempos retroceden (§10.3) y se perdería al abrirlo
  function exigirNoAntesDelPedido(pedido, momento) {
    const leer = (texto) => R.leerMomentoTexto(texto).getTime();
    const ahora = leer(aMomentoTexto(momento));
    const anteriores = [pedido.cuando, pedido.atiende ? pedido.atiende.cuando : null].filter(AF.esMomento);
    if (anteriores.some((m) => ahora < leer(m))) throw new Error(SQ.TEXTOS.tiempoAtras);
  }

  function buscarPedido(estado, pedidoId) {
    const pedido = (estado.pedidosHospital || []).find((p) => p.id === pedidoId);
    if (!pedido) throw new Error(`El pedido de hospital ${pedidoId} no existe`);
    return pedido;
  }

  // → { pedido?, nombre?, ciudad?, tipo? }: el equipo puede corregir nombre, ciudad y tipo antes de agregarlo
  function validarAltaHospital(estado, pedidoId, datos) {
    if (buscarPedido(estado, pedidoId).estado !== ESTADOS_PEDIDO.pendiente) return { pedido: TEXTOS_HOSPITAL_NUEVO.resuelto };
    const errores = LQ.revisarDatosLugar(estado, datos);
    if (tieneErrores(errores)) return errores;
    const igual = LQ.buscarLugarIgual(estado, datos);
    return igual ? { nombre: TEXTOS_HOSPITAL_NUEVO.yaExiste(igual.nombre) } : {};
  }

  const resolverPedido = (pedidos, pedidoId, cambios) => pedidos.map((p) => (p.id === pedidoId ? Object.assign({}, p, cambios) : p));
  const nombrarQuienPidio = (estado, pedido) => buscarCuenta(estado, pedido.cuentaId).nombre;

  // loop_040, tanda 2c (DISENO_CATALOGO_IDIOMA_REPORTES.md §10.2; D-147): el país es un dato del lugar; el de un lugar nuevo es el predeterminado
  // del catálogo, que da quien llama (estado.paisPredeterminado). Sin él no se agrega: nunca un lugar sin país.
  const PAIS_ID = /^[A-Z]{2}$/;
  function exigirPaisDeLugaresNuevos(estado) {
    const paisId = estado.paisPredeterminado;
    if (typeof paisId !== 'string' || !PAIS_ID.test(paisId)) throw new Error('Falta el país de los lugares nuevos.');
    return paisId;
  }

  // El lugar nuevo, por los dos caminos (con o sin pedido): id hq-<n> siguiente (nunca se reusa), «Sin contrato», tablas iniciales,
  // sin plantillas (como la migración 7 → 8), la línea «agregar» del historial y la entrada del equipo.
  function crearLugarNuevo(estado, datos, quien, momento, semilla, que) {
    const paisId = exigirPaisDeLugaresNuevos(estado);
    const nuevos = estado.hospitalesNuevos || {};
    const hospitalId = crearSiguienteId(Object.keys(nuevos), PREFIJO_HOSPITAL);
    const lugar = Object.assign(leerLugar(datos), { paisId });
    const entrada = crearEntrada(TIPOS_ENTRADA.hospital, que(lugar), quien, momento);
    const linea = LQ.crearEntradaHistorial(LQ.TIPOS_HISTORIAL.agregar, { que: entrada.que, despues: LQ.describirDatosLugar(lugar, estado.tiposLugar) }, quien, momento);
    return {
      hospitalesNuevos: Object.assign({}, nuevos, { [hospitalId]: lugar }),
      tablasHospital: Object.assign({}, estado.tablasHospital, { [hospitalId]: T.crearTablasIniciales(semilla, hospitalId) }),
      plantillasHospital: Object.assign({}, estado.plantillasHospital, { [hospitalId]: [] }),
      historialPlantillasHospital: Object.assign({}, estado.historialPlantillasHospital, { [hospitalId]: [] }),
      historialLugares: LQ.agregarAlHistorial(estado.historialLugares, hospitalId, linea),
      registroQuiro: agregarEntrada(estado.registroQuiro, entrada),
      entrada,
      hospitalId,
    };
  }

  // → { hospitalesNuevos, tablasHospital, plantillasHospital, historialPlantillasHospital, historialLugares, pedidosHospital, registroQuiro,
  // entrada, hospitalId }
  function agregarHospital(estado, pedidoId, datos, actor, momento, semilla) {
    const quien = exigirEquipo(actor, 'VN');
    const pedido = buscarPedido(estado, pedidoId);
    AF.lanzarPrimerError(validarAltaHospital(estado, pedidoId, datos));
    exigirNoAntesDelPedido(pedido, momento);
    const r = crearLugarNuevo(estado, datos, quien, momento, semilla, (l) => `Agregó ${l.nombre} (${l.ciudad}) al catálogo, pedido por ${nombrarQuienPidio(estado, pedido)}`);
    const firma = crearFirma(quien, momento);
    return Object.assign(r, { pedidosHospital: resolverPedido(estado.pedidosHospital, pedidoId, Object.assign({ estado: ESTADOS_PEDIDO.agregado, resueltoPor: firma,
      resueltoEl: firma.cuando, hospitalId: r.hospitalId }, firmarAtencion(pedido, firma))) });
  }

  // ---------- loop_038 §4.2 (D-138, P10): agregar un hospital o clínica sin pedido de un médico ----------
  // → { nombre?, ciudad?, tipo? }: la forma; sin errores de forma, igual a un vigente o a un pedido pendiente (gana la primera)
  function validarLugarNuevo(estado, datos) {
    const errores = LQ.revisarDatosLugar(estado, datos);
    if (tieneErrores(errores)) return errores;
    const igual = LQ.buscarLugarIgual(estado, datos);
    if (igual) return { nombre: TEXTOS_HOSPITAL_NUEVO.yaExiste(igual.nombre) };
    const pedido = buscarPedidoPendienteIgual(estado, datos);
    return pedido ? { nombre: TEXTOS_HOSPITAL_NUEVO.yaLoPidieron(pedido.nombre, pedido.ciudad) } : {};
  }

  // → { hospitalesNuevos, tablasHospital, plantillasHospital, historialPlantillasHospital, historialLugares, registroQuiro, entrada, hospitalId }
  function agregarLugar(estado, datos, actor, momento, semilla) {
    const quien = exigirEquipo(actor, 'VN');
    AF.lanzarPrimerError(validarLugarNuevo(estado, datos));
    return crearLugarNuevo(estado, datos, quien, momento, semilla,
      (l) => `Agregó ${l.nombre} (${l.ciudad}), ${LQ.nombrarTipo(l.tipo, estado.tiposLugar).toLowerCase()}, sin pedido de un médico`);
  }

  // ---------- loop_038 §4.3 (D-139, P1; C4): el contacto de quien pidió, leído en vivo y solo mientras el pedido espera ----------
  // → { celular, correo } (exactamente esas dos claves; '' si la cuenta no lo tiene) o null si el pedido ya se resolvió. El permiso
  // va primero (no dice si el pedido existe a quien no es del equipo).
  function describirContactoPedido(estado, pedidoId, actor) {
    HO.exigirPermiso(actor, {}, 'VN');
    const pedido = buscarPedido(estado, pedidoId);
    if (pedido.estado !== ESTADOS_PEDIDO.pendiente) return null;
    const cuenta = buscarCuenta(estado, pedido.cuentaId);
    return { celular: estaVacio(cuenta.telefono) ? '' : R.formatearCelular(cuenta.telefono), correo: estaVacio(cuenta.correo) ? '' : limpiar(cuenta.correo) };
  }

  // ---------- loop_038 §5.3 (D-140): extender el fin del piloto o la renovación del contrato ----------
  // → { extensionesConvenio, historialLugares, registroQuiro, entrada }. La regla del estado (§5.1) y las fechas son de lugares_quiro.js.
  function extenderConvenio(estado, hospitalId, datos, actor, momento) {
    const quien = exigirEquipo(actor, 'EC');
    const hoy = leerHoyDe(momento);
    const d = datos || {};
    AF.lanzarPrimerError(LQ.validarExtensionConvenio(estado, hospitalId, d, hoy));
    const lugar = buscarHospital(estado, hospitalId);
    const dias = Number(limpiar(d.dias));
    const motivo = limpiar(d.motivo);
    const x = LQ.calcularExtension(lugar, dias, hoy, estado.reglas);
    const firma = crearFirma(quien, momento);
    const t = LQ.TEXTOS_HISTORIAL;
    const linea = LQ.crearEntradaHistorial(LQ.TIPOS_HISTORIAL.extension, { que: t.extension(x.sobre, dias), antes: t.fecha(x.sobre, fechaLegible(x.antes)),
      despues: t.fecha(x.sobre, fechaLegible(x.despues)), motivo }, quien, momento);
    const historialLugares = LQ.agregarAlHistorial(estado.historialLugares, hospitalId, linea);
    const anteriores = esClave(estado.extensionesConvenio, hospitalId) ? estado.extensionesConvenio[hospitalId] : [];
    const entrada = crearEntrada(TIPOS_ENTRADA.hospital, `${linea.que} de ${lugar.nombre}: ${motivo}`, quien, momento);
    return {
      extensionesConvenio: Object.assign({}, estado.extensionesConvenio, { [hospitalId]: [...anteriores, Object.assign({ sobre: x.sobre, dias, antes: x.antes, despues: x.despues, motivo }, firma)] }),
      historialLugares,
      registroQuiro: agregarEntrada(estado.registroQuiro, entrada),
      entrada,
    };
  }

  // ---------- loop_038 §6.2 y §6.3 (D-141): corregir el nombre, la ciudad o el tipo (todo sigue unido por el id) ----------
  // → { datosLugares, historialLugares, registroQuiro, entrada }. datosLugares[h] = los tres valores vigentes tras corregir.
  function corregirLugar(estado, hospitalId, datos, actor, momento) {
    const quien = exigirEquipo(actor, 'CD');
    const d = datos || {};
    AF.lanzarPrimerError(LQ.validarCorreccionLugar(estado, hospitalId, d));
    const viejo = buscarHospital(estado, hospitalId);
    const nuevo = leerLugar(d);
    const motivo = limpiar(d.motivo);
    const cambio = LQ.describirCorreccion(viejo, nuevo, estado.tiposLugar);
    const linea = LQ.crearEntradaHistorial(LQ.TIPOS_HISTORIAL.correccion, { que: LQ.TEXTOS_HISTORIAL.correccion, antes: cambio.antes, despues: cambio.despues, motivo }, quien, momento);
    const historialLugares = LQ.agregarAlHistorial(estado.historialLugares, hospitalId, linea);
    const tipo = LQ.nombrarTipo(nuevo.tipo, estado.tiposLugar).toLowerCase();
    const entrada = crearEntrada(TIPOS_ENTRADA.hospital, `Corrigió los datos de ${viejo.nombre}: ahora ${nuevo.nombre} (${nuevo.ciudad}), ${tipo}: ${motivo}`, quien, momento);
    return {
      datosLugares: Object.assign({}, estado.datosLugares, { [hospitalId]: nuevo }),
      historialLugares,
      registroQuiro: agregarEntrada(estado.registroQuiro, entrada),
      entrada,
    };
  }

  // → { pedido?, motivo? }
  function validarRechazoHospital(estado, pedidoId, motivo) {
    if (buscarPedido(estado, pedidoId).estado !== ESTADOS_PEDIDO.pendiente) return { pedido: TEXTOS_HOSPITAL_NUEVO.resuelto };
    if (estaVacio(motivo)) return { motivo: TEXTOS_HOSPITAL_NUEVO.motivoVacio };
    const maximo = AF.exigirNumero(estado.reglas, 'maximoMotivo');
    return AF.contarLetras(motivo) > maximo ? { motivo: AF.describirSobran(maximo, AF.contarLetras(motivo)) } : {};
  }

  // → { pedidosHospital, registroQuiro, entrada }. Quien lo pidió ve el motivo en «Sus pedidos».
  function rechazarHospital(estado, pedidoId, motivo, actor, momento) {
    const quien = exigirEquipo(actor, 'VN');
    const pedido = buscarPedido(estado, pedidoId);
    AF.lanzarPrimerError(validarRechazoHospital(estado, pedidoId, motivo));
    exigirNoAntesDelPedido(pedido, momento);
    const firma = crearFirma(quien, momento);
    const texto = limpiar(motivo);
    const entrada = crearEntrada(TIPOS_ENTRADA.hospital, `No agregó ${pedido.nombre} (${pedido.ciudad}), pedido por ${nombrarQuienPidio(estado, pedido)}: ${texto}`, quien, momento);
    return {
      pedidosHospital: resolverPedido(estado.pedidosHospital, pedidoId, Object.assign({ estado: ESTADOS_PEDIDO.noAgregado, resueltoPor: firma, resueltoEl: firma.cuando,
        motivo: texto }, firmarAtencion(pedido, firma))),
      registroQuiro: agregarEntrada(estado.registroQuiro, entrada),
      entrada,
    };
  }

  // ---------- §7.1: la tarjeta de una cuenta (C11: solo esto) ----------
  const ESTADOS_PRUEBA = crearMapa({ noAplica: 'noAplica', sinUsar: 'sinUsar', vigente: 'vigente', termino: 'termino' });
  const buscarExtension = (estado, cuentaId) => (esClave(estado.extensionesPrueba, cuentaId) ? estado.extensionesPrueba[cuentaId] : null);

  // → { estado, inicio, venceEl, diasQuedan, terminoEl, extension: { dias, el } | null }. Dura la prueba que rige (reglas) + la extensión.
  function describirPrueba(estado, cuentaId, hoy) {
    const vacia = { inicio: null, venceEl: null, diasQuedan: null, terminoEl: null, extension: null };
    if (!esTitularDeAlguna(estado, cuentaId)) return Object.assign({ estado: ESTADOS_PRUEBA.noAplica }, vacia);
    const prueba = esClave(estado.pruebas, cuentaId) ? estado.pruebas[cuentaId] : null;
    if (!prueba) return Object.assign({ estado: ESTADOS_PRUEBA.sinUsar }, vacia);
    const ext = buscarExtension(estado, cuentaId);
    const dias = AF.exigirNumero(estado.reglas, 'diasPrueba') + (ext ? ext.dias : 0);
    const fin = E.sumarDias(R.leerFechaTexto(prueba.inicio), dias);
    const extension = ext ? { dias: ext.dias, el: ext.cuando.slice(0, 10) } : null;
    const diasQuedan = E.calcularDiasEntre(hoy, fin);
    if (diasQuedan > 0) return { estado: ESTADOS_PRUEBA.vigente, inicio: prueba.inicio, venceEl: aTexto(fin), diasQuedan, terminoEl: null, extension };
    return { estado: ESTADOS_PRUEBA.termino, inicio: prueba.inicio, venceEl: null, diasQuedan: null, terminoEl: aTexto(fin), extension };
  }

  const esMiembroActivoEn = (estado, cuentaId, hospitalId, hoy) => listarDefiniciones(estado).some((d) => d.hospitalId === hospitalId && esClave(estado.listas, d.id)
    && (estado.listas[d.id].equipo || []).some((m) => m.cuentaId === cuentaId && Q.estaActivo(m, hoy)));
  const esTratanteDelHospital = (estado, cuentaId, hospitalId) => esClave(estado.hospitales, hospitalId)
    && (estado.hospitales[hospitalId].tratantes || []).some((t) => t.cuentaId === cuentaId);
  const administra = (estado, cuentaId, hospitalId) => HO.obtenerAdministrador(estado.hospitales, hospitalId) === cuentaId;
  const hospitalesConConvenio = (estado, hoy) => Object.keys(estado.catalogos.HOSPITALES).filter((h) => HO.tieneConvenio(tipoConvenio(estado, h, hoy)));

  function describirCuenta(estado, cuentaId, hoy) {
    exigirHoy(hoy);
    const cuenta = buscarCuenta(estado, cuentaId);
    const hospitales = hospitalesConConvenio(estado, hoy).filter((h) => administra(estado, cuentaId, h) || esTratanteDelHospital(estado, cuentaId, h)
      || esMiembroActivoEn(estado, cuentaId, h, hoy)).map((h) => estado.catalogos.HOSPITALES[h].nombre);
    return { cuentaId, nombre: cuenta.nombre, correo: CU.enmascararCorreo(cuenta.correo || ''), correoConfirmado: cuenta.correoConfirmado === true,
      prueba: describirPrueba(estado, cuentaId, hoy), hospitales };
  }

  // ---------- §7.2: extender la prueba (D-96; una vez, con motivo) ----------
  const TEXTOS_EXTENSION = Object.freeze({
    noTitular: 'La prueba es del tratante titular: esta cuenta no tiene listas a su nombre.',
    sinPrueba: 'Su prueba todavía no empezó: empieza con su primera lista sin hospital que la cubra.',
    yaExtendida: (fecha, dias) => `Su prueba ya se extendió el ${fecha} (${contarDias(dias)}): se extiende una sola vez.`,
    conPlan: 'Tiene plan: la prueba ya no se usa.',
    diasVacio: 'Escriba un número.',
    diasNoEntero: 'Escriba un número entero, sin decimales.',
    diasFuera: (n) => `Escriba de 1 a ${n} días.`,
    motivoVacio: 'Escriba el motivo: queda en el registro.',
  });

  // Un número escrito: '' → vacío; con letras → vacío («Escriba un número.»); con coma o punto decimal → no entero.
  function leerEntero(valor) {
    const texto = limpiar(valor);
    if (texto === '' || !/^-?\d+(?:[.,]\d+)?$/.test(texto)) return { error: TEXTOS_EXTENSION.diasVacio };
    if (!/^-?\d+$/.test(texto)) return { error: TEXTOS_EXTENSION.diasNoEntero };
    return { valor: Number(texto) };
  }

  function revisarBotonExtension(estado, cuentaId) {
    buscarCuenta(estado, cuentaId);
    if (!esTitularDeAlguna(estado, cuentaId)) return TEXTOS_EXTENSION.noTitular;
    if (!esClave(estado.pruebas, cuentaId)) return TEXTOS_EXTENSION.sinPrueba;
    const ext = buscarExtension(estado, cuentaId);
    if (ext) return TEXTOS_EXTENSION.yaExtendida(fechaLegible(ext.cuando.slice(0, 10)), ext.dias);
    return esClave(estado.planes, cuentaId) ? TEXTOS_EXTENSION.conPlan : null;
  }

  // datos = { dias, motivo } o undefined (solo el botón). → { boton? } o { dias?, motivo? }
  function validarExtension(estado, cuentaId, datos, hoy) {
    exigirHoy(hoy);
    const boton = revisarBotonExtension(estado, cuentaId);
    if (boton) return { boton };
    if (datos === undefined) return {};
    const errores = {};
    const maximo = AF.exigirNumero(estado.reglas, 'diasPrueba');
    const dias = leerEntero(datos.dias);
    if (dias.error) errores.dias = dias.error;
    else if (dias.valor < 1 || dias.valor > maximo) errores.dias = TEXTOS_EXTENSION.diasFuera(maximo);
    const maximoMotivo = AF.exigirNumero(estado.reglas, 'maximoPorque');
    if (estaVacio(datos.motivo)) errores.motivo = TEXTOS_EXTENSION.motivoVacio;
    else if (AF.contarLetras(datos.motivo) > maximoMotivo) errores.motivo = AF.describirSobran(maximoMotivo, AF.contarLetras(datos.motivo));
    return errores;
  }

  // → { extensionesPrueba, registroQuiro, entrada }. Una prueba vencida que vuelve a tener días vuelve a cubrir sus listas.
  function extenderPrueba(estado, cuentaId, datos, actor, momento) {
    const quien = exigirEquipo(actor, 'EP');
    AF.lanzarPrimerError(validarExtension(estado, cuentaId, datos || {}, leerHoyDe(momento)));
    const dias = leerEntero(datos.dias).valor;
    const porque = limpiar(datos.motivo);
    const firma = crearFirma(quien, momento);
    const entrada = crearEntrada(TIPOS_ENTRADA.prueba, `Extendió ${contarDias(dias)} la prueba de ${buscarCuenta(estado, cuentaId).nombre}: ${porque}`, quien, momento);
    return {
      extensionesPrueba: Object.assign({}, estado.extensionesPrueba, { [cuentaId]: Object.assign({ dias, porque }, firma) }),
      registroQuiro: agregarEntrada(estado.registroQuiro, entrada),
      entrada,
    };
  }

  // ---------- §7.3: devolver el acceso (D-108 (2), D-133 (5); C4, C5) ----------
  const TIPOS_CONFIRMADOR = crearMapa({ administrador: 'administrador', firmante: 'firmante' });
  const TEXTOS_DEVOLVER = Object.freeze({
    sinConfirmadores: (n) => `${n} no está en un hospital con contrato o piloto: QUIRO no tiene con quién confirmar su identidad.`,
    quien: 'Elija quién confirmó su identidad.',
    firmante: 'Escriba el nombre de quien firmó el contrato.',
    comoVacio: 'Escriba cómo se confirmó: queda en el registro.',
    correoVacio: 'Escriba el correo nuevo.',
    mismoCorreo: 'Es el mismo correo que ya tiene.',
    otraCuenta: 'Ese correo ya es de otra cuenta de QUIRO.',
  });

  // C5: las opciones salen de lo guardado. Por cada hospital con convenio vigente donde la persona es tratante o miembro activo
  // de una lista: quien lo administra hoy; si ella lo administra: quien firmó el contrato. → [{ id, tipo, hospitalId, texto }]
  function listarConfirmadores(estado, cuentaId, hoy) {
    exigirHoy(hoy);
    buscarCuenta(estado, cuentaId);
    const cuentas = unirCuentas(estado);
    return hospitalesConConvenio(estado, hoy).flatMap((h) => {
      const nombre = estado.catalogos.HOSPITALES[h].nombre;
      if (administra(estado, cuentaId, h)) return [{ id: `${TIPOS_CONFIRMADOR.firmante}-${h}`, tipo: TIPOS_CONFIRMADOR.firmante, hospitalId: h, texto: `Quien firmó el contrato de ${nombre}` }];
      const adminId = HO.obtenerAdministrador(estado.hospitales, h);
      if (!adminId || !esClave(cuentas, adminId)) return [];
      if (!esTratanteDelHospital(estado, cuentaId, h) && !esMiembroActivoEn(estado, cuentaId, h, hoy)) return [];
      return [{ id: `${TIPOS_CONFIRMADOR.administrador}-${h}`, tipo: TIPOS_CONFIRMADOR.administrador, hospitalId: h, texto: `${cuentas[adminId].nombre}, administra ${nombre}` }];
    });
  }

  // datos = { quien, firmante, como, correo } o undefined (solo el botón). → { boton? } o { quien?, firmante?, como?, correo? }
  function validarDevolucion(estado, cuentaId, datos, hoy) {
    const opciones = listarConfirmadores(estado, cuentaId, hoy);
    const cuenta = buscarCuenta(estado, cuentaId);
    if (opciones.length === 0) return { boton: TEXTOS_DEVOLVER.sinConfirmadores(cuenta.nombre) };
    if (datos === undefined) return {};
    const d = datos || {};
    const errores = {};
    const opcion = opciones.find((o) => o.id === d.quien);
    if (!opcion) errores.quien = TEXTOS_DEVOLVER.quien;
    else if (opcion.tipo === TIPOS_CONFIRMADOR.firmante && estaVacio(d.firmante)) errores.firmante = TEXTOS_DEVOLVER.firmante;
    const maximo = AF.exigirNumero(estado.reglas, 'maximoPorque');
    if (estaVacio(d.como)) errores.como = TEXTOS_DEVOLVER.comoVacio;
    else if (AF.contarLetras(d.como) > maximo) errores.como = AF.describirSobran(maximo, AF.contarLetras(d.como));
    const correo = R.normalizarCorreo(d.correo);
    const otra = correo === '' ? null : Q.buscarCuentaPorCorreo(unirCuentas(estado), correo);
    if (correo === '') errores.correo = TEXTOS_DEVOLVER.correoVacio;
    else if (R.validarCorreo(d.correo)) errores.correo = R.validarCorreo(d.correo);
    else if (correo === R.normalizarCorreo(cuenta.correo)) errores.correo = TEXTOS_DEVOLVER.mismoCorreo;
    else if (otra && otra.cuentaId !== cuentaId) errores.correo = TEXTOS_DEVOLVER.otraCuenta;
    return errores;
  }

  const sinPuntoFinal = (texto) => limpiar(texto).replace(/[.\s]+$/u, '');

  // → { registradas, auditoriaCuentas, registroQuiro, entrada }. El correo nuevo queda sin confirmar: con él, la persona
  // restablece su contraseña. La contraseña y sus fechas no se tocan (C4); lo que llegue en los datos además del correo, se ignora.
  function devolverAcceso(estado, cuentaId, datos, actor, momento) {
    const quien = exigirEquipo(actor, 'DA');
    const d = datos || {};
    AF.lanzarPrimerError(validarDevolucion(estado, cuentaId, d, leerHoyDe(momento)));
    const opcion = listarConfirmadores(estado, cuentaId, leerHoyDe(momento)).find((o) => o.id === d.quien);
    const nombreHospital = estado.catalogos.HOSPITALES[opcion.hospitalId].nombre;
    const confirmo = opcion.tipo === TIPOS_CONFIRMADOR.firmante ? `${juntarEspacios(d.firmante)}, quien firmó el contrato de ${nombreHospital}` : opcion.texto;
    const cuenta = Object.assign({}, buscarCuenta(estado, cuentaId), { correo: R.normalizarCorreo(d.correo), correoConfirmado: false });
    delete cuenta.cuentaId;
    const firma = crearFirma(quien, momento);
    const auditoria = Object.assign({ que: `El equipo de QUIRO cambió su correo después de confirmar su identidad con ${confirmo} (${sinPuntoFinal(d.como)}).` }, firma, { cuentaId });
    const entrada = crearEntrada(TIPOS_ENTRADA.cuenta, `Cambió el correo de ${cuenta.nombre} después de confirmar su identidad con ${confirmo}: ${limpiar(d.como)}`, quien, momento);
    return {
      registradas: Object.assign({}, estado.cuentas, { [cuentaId]: cuenta }),
      auditoriaCuentas: [...(estado.auditoriaCuentas || []), auditoria],
      registroQuiro: agregarEntrada(estado.registroQuiro, entrada),
      entrada,
    };
  }

  // ---------- §8.3: validadores de lo guardado (la versión 10 los usa) ----------
  const CLAVES_CONVENIO = Object.freeze(['tipo', 'piloto', 'contrato']);
  const esPilotoGuardado = (p) => tieneLasClaves(p, ['inicio']) && esFecha(p.inicio);
  const esContratoGuardado = (c) => tieneLasClaves(c, ['desde']) && esFecha(c.desde);

  // convenios: claves de hospitales del catálogo o nuevos; forma exacta; ninguno sobre un hospital con contrato en el catálogo
  // ni un piloto sobre uno que ya tuvo piloto (C7, C10).
  function esConveniosValidos(convenios, catalogo, nuevos) {
    if (!esObjetoPlano(convenios) || R.tieneClavePeligrosa(convenios)) return false;
    return Object.keys(convenios).every((h) => {
      const c = convenios[h];
      const base = esClave(catalogo, h) ? catalogo[h] : null;
      if (!base && !esClave(nuevos, h)) return false;
      if (!tieneLasClaves(c, CLAVES_CONVENIO) || !esClave(TIPOS_CONVENIO, c.tipo)) return false;
      if (base && base.convenio === HO.CONVENIOS.contrato) return false;
      if (c.piloto !== null && (!esPilotoGuardado(c.piloto) || HO.tuvoPiloto(base))) return false;
      if (c.tipo === TIPOS_CONVENIO.piloto) return c.piloto !== null && c.contrato === null;
      return esContratoGuardado(c.contrato);
    });
  }

  const ES_ID_PEDIDO = /^ph-[1-9]\d*$/;
  const ES_ID_HOSPITAL = /^hq-[1-9]\d*$/;
  const esNombreYCiudadValidos = (p, reglas) => esTextoConLetras(p.nombre) && esTextoConLetras(p.ciudad)
    && AF.contarLetras(p.nombre) <= AF.exigirNumero(reglas, 'maximoNombreHospital') && AF.contarLetras(p.ciudad) <= AF.exigirNumero(reglas, 'maximoCiudad');

  // Cada pedido: forma exacta, cuenta de la unión, momento, y la resolución que cuadra con su estado.
  function esPedidoValido(p, cuentas, reglas) {
    if (!tieneLasClaves(p, CLAVES_PEDIDO) || typeof p.id !== 'string' || !ES_ID_PEDIDO.test(p.id) || !esNombreYCiudadValidos(p, reglas)) return false;
    if (!esClave(cuentas, p.cuentaId) || !AF.esMomento(p.cuando) || !esClave(ESTADOS_PEDIDO, p.estado)) return false;
    if (p.estado === ESTADOS_PEDIDO.pendiente) return p.resueltoPor === null && p.resueltoEl === null && p.motivo === null && p.hospitalId === null;
    if (!R.esFirmaValida(p.resueltoPor) || !AF.esMomento(p.resueltoEl)) return false;
    if (p.estado === ESTADOS_PEDIDO.agregado) return typeof p.hospitalId === 'string' && ES_ID_HOSPITAL.test(p.hospitalId) && p.motivo === null;
    return p.hospitalId === null && esTextoConLetras(p.motivo);
  }

  function esPedidosValidos(pedidos, cuentas, reglas) {
    if (!Array.isArray(pedidos) || !pedidos.every((p) => esPedidoValido(p, cuentas, reglas))) return false;
    return new Set(pedidos.map((p) => p.id)).size === pedidos.length;
  }

  // Cada entrada con su forma y el momento que no retrocede (C6)
  const esRegistroQuiroValido = (registro) => Array.isArray(registro) && registro.every(esEntradaValida)
    && registro.every((e, i) => i === 0 || registro[i - 1].cuando <= e.cuando);

  // loop_036, tanda 2d (C-16): un hospital nuevo solo existe si el equipo lo agregó: id hq-<n>, nombre y ciudad dentro de sus
  // topes y un pedido «agregado» que lo nombra (C10, C12).
  const CLAVES_HOSPITAL_NUEVO = Object.freeze(['nombre', 'ciudad']);
  function esHospitalesNuevosValidos(nuevos, pedidos, reglas) {
    if (!esObjetoPlano(nuevos) || R.tieneClavePeligrosa(nuevos) || !Array.isArray(pedidos)) return false;
    return Object.keys(nuevos).every((id) => ES_ID_HOSPITAL.test(id) && tieneLasClaves(nuevos[id], CLAVES_HOSPITAL_NUEVO) && esNombreYCiudadValidos(nuevos[id], reglas)
      && pedidos.some((p) => esObjetoPlano(p) && p.estado === ESTADOS_PEDIDO.agregado && p.hospitalId === id));
  }

  // loop_036, tanda 2d (C-16): una extensión solo de una cuenta con prueba guardada, una vez (la clave), con días enteros de 1 al
  // máximo que da quien llama (el límite de la prueba), su por qué y la firma del equipo (C7, C10).
  const CLAVES_EXTENSION = Object.freeze(['dias', 'porque', 'papel', 'nombre', 'cuando']);
  function esExtensionesValidas(extensiones, pruebas, maximoDias, reglas) {
    if (!esObjetoPlano(extensiones) || R.tieneClavePeligrosa(extensiones)) return false;
    const maximoPorque = AF.exigirNumero(reglas, 'maximoPorque');
    return Object.keys(extensiones).every((cuentaId) => {
      const e = extensiones[cuentaId];
      return esClave(pruebas, cuentaId) && tieneLasClaves(e, CLAVES_EXTENSION) && Number.isInteger(e.dias) && e.dias >= 1 && e.dias <= maximoDias
        && esTextoConLetras(e.porque) && AF.contarLetras(e.porque) <= maximoPorque && e.papel === HO.PAPEL_EQUIPO_QUIRO && esTextoConLetras(e.nombre) && AF.esMomento(e.cuando);
    });
  }

  const api = Object.freeze({
    TIPOS_ENTRADA,
    ESTADOS_PEDIDO,
    ESTADOS_PRUEBA,
    TIPOS_CONFIRMADOR,
    agregarEntrada,
    validarConvenio,
    abrirPiloto,
    pasarAContrato,
    validarPedidoHospital,
    pedirHospital,
    validarAltaHospital,
    agregarHospital,
    validarRechazoHospital,
    rechazarHospital,
    validarLugarNuevo,
    agregarLugar,
    describirContactoPedido,
    extenderConvenio,
    corregirLugar,
    describirCuenta,
    validarExtension,
    extenderPrueba,
    listarConfirmadores,
    validarDevolucion,
    devolverAcceso,
    esConveniosValidos,
    esPedidosValidos,
    esRegistroQuiroValido,
    esHospitalesNuevosValidos,
    esExtensionesValidas,
  });

  raiz.QuiroEquipoQuiro = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
