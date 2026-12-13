'use strict';
// Los médicos del hospital y el cargo de cada lista, de loop_035 (DISENO_ADMINISTRADOR_HOSPITAL.md §4.2, §4.3 y §5; D-120 (3),
// D-121 (3), D-122): el ingreso de un tratante al hospital (lo pide desde «Mis listas» o lo da de alta quien administra),
// la confirmación de las listas nuevas (y la cobertura que de ella sale), las bajas que hace quien administra el hospital
// y la lista que queda sin tratante a cargo hasta que se nombra a otro (nunca se cierra sola).
// Amenazas: B1 (toda escritura pide el permiso a hospital.js con el hospital que el actor administra según lo guardado),
// B5 (solo el nombrado acepta el cargo), B8 (de una cuenta ajena solo sale su nombre).
// estado = { catalogos: { HOSPITALES, CUENTAS, LISTAS, ESPECIALIDADES }, cuentas (registradas), hospitales, ingresos,
//   listasCreadas, listas, cargoListas, pruebas, planes, modos: { [listaId]: modo }, reglas, ajustes }.
// Funciones puras (sin DOM ni reloj): hoy, el momento, los ajustes y las reglas entran por parámetro.
// Navegador: globalThis.QuiroMedicosHospital; Node: module.exports.

(function iniciarModuloMedicosHospital(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const AL = enNode ? require('./alta.js') : raiz.QuiroAlta;
  if (!E || !R || !Q || !HO || !AL) throw new Error('medicos_hospital.js necesita estado.js, reglas.js, equipo.js, hospital.js y alta.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const CONFIRMACION = AL.ESTADOS_CONFIRMACION;
  const CARGO = AL.ESTADOS_CARGO;
  const ESTADOS_INGRESO = crearMapa({ pendiente: 'pendiente', aprobado: 'aprobado', rechazado: 'rechazado' });
  const SITUACIONES_INGRESO = crearMapa({ noAplica: 'noAplica', miembro: 'miembro', pendiente: 'pendiente', rechazado: 'rechazado', ninguno: 'ninguno' });
  const DECISIONES_INGRESO = crearMapa({ aprobar: ESTADOS_INGRESO.aprobado, rechazar: ESTADOS_INGRESO.rechazado });
  const DECISIONES_CONFIRMACION = crearMapa({ confirmar: CONFIRMACION.confirmada, rechazar: CONFIRMACION.rechazada });
  // Paso 4b (Q-6, D-035-6): quién sostiene las listas por confirmar de un tratante que no entró al hospital
  const PAGOS_SIN_INGRESO = crearMapa({ piloto: 'piloto', tratante: 'tratante' });
  const PAPEL_TRATANTE = 'tratante';
  const MODO_AUTOGESTIONADA = 'autogestionada';
  const PREFIJO_INGRESO = 'i';
  const TEXTO_SIN_CUENTA = 'Esa cédula no tiene cuenta en QUIRO: pídale que cree la suya en «Crear mi cuenta» y vuelva a intentarlo.';

  const aTexto = (fecha) => R.convertirFechaATexto(fecha);
  const aMomentoTexto = (momento) => R.convertirMomentoATexto(momento);
  const fechaLegible = (texto) => E.formatearFecha(R.leerFechaTexto(texto));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date)) throw new Error('Falta la fecha de hoy');
    return hoy;
  }

  function leerHoyDe(momento) {
    if (!(momento instanceof Date)) throw new Error('Falta el momento');
    return new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
  }

  // ---------- Lectura del estado ----------
  const unirCuentas = (estado) => Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
  function nombrarCuenta(estado, cuentaId) {
    const cuentas = unirCuentas(estado);
    if (!esClave(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    return cuentas[cuentaId].nombre;
  }
  const nombrarHospital = (estado, hospitalId) => estado.catalogos.HOSPITALES[hospitalId].nombre;
  const tipoConvenio = (estado, hospitalId, hoy) => HO.describirConvenio(estado.catalogos.HOSPITALES[hospitalId], hoy, estado.reglas).tipo;
  const tratantesDe = (estado, hospitalId) => (estado.hospitales && esClave(estado.hospitales, hospitalId) ? estado.hospitales[hospitalId].tratantes || [] : []);
  const esMiembroDelHospital = (estado, hospitalId, cuentaId) => tratantesDe(estado, hospitalId).some((t) => t.cuentaId === cuentaId);
  const buscarCargo = (cargoListas, listaId) => (cargoListas && esClave(cargoListas, listaId) ? cargoListas[listaId] : null);
  const listarDefiniciones = (estado) => [...estado.catalogos.LISTAS, ...(estado.listasCreadas || [])];

  function buscarDefinicion(estado, listaId) {
    const definicion = listarDefiniciones(estado).find((l) => l.id === listaId);
    if (!definicion) throw new Error(`La lista ${listaId} no existe`);
    return aplicarCargo(definicion, estado.cargoListas);
  }

  function buscarEquipo(estado, listaId) {
    if (!estado.listas || !esClave(estado.listas, listaId)) throw new Error(`La lista ${listaId} no tiene equipo`);
    return estado.listas[listaId].equipo || [];
  }

  // ---------- Permiso (B1): el hospital que administra el actor sale de lo guardado; esta vía es solo de quien administra ----------
  function exigirAdministrador(estado, actor, hospitalId, accion, hoy, extra) {
    const quien = HO.reconocerActor(estado.hospitales, actor);
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) throw new Error(HO.MOTIVOS.soloAdministrador);
    HO.exigirPermiso(quien, HO.describirObjetivo(estado, hospitalId, hoy, extra), accion);
    return quien;
  }

  function anotarMovimiento(hospitales, hospitalId, que, quien, momento) {
    const movimiento = HO.crearMovimiento(que, quien, momento);
    return { hospitales: HO.agregarMovimiento(hospitales, hospitalId, movimiento), movimiento };
  }

  const crearFirma = (quien, momento) => ({ papel: quien.papel, nombre: quien.nombre, cuentaId: quien.cuentaId, cuando: aMomentoTexto(momento) });

  function sumarTratante(hospitales, hospitalId, tratante) {
    if (!hospitales || !esClave(hospitales, hospitalId)) throw new Error(`El hospital ${hospitalId} no tiene administración en QUIRO`);
    const h = hospitales[hospitalId];
    return Object.assign({}, hospitales, { [hospitalId]: Object.assign({}, h, { tratantes: [...(h.tratantes || []), tratante] }) });
  }

  // ---------- §4.3: la confirmación de una lista ----------
  // Las listas del catálogo no la guardan: con convenio están confirmadas desde siempre. Una creada, la suya (o null si
  // es de antes de la marca o su estado no existe). Sin convenio vigente (o el piloto terminó) la marca no rige: null.
  // loop_036 (§3.5, L7): una lista del catálogo en un hospital que empezó su convenio con el equipo de QUIRO trae su marca
  // propia (registro.confirmacionesCatalogo, que app.js pone en la definición): manda esa marca.
  const esDelCatalogo = (d) => !Object.hasOwn(d, 'creadaEl');
  const tieneMarcaPropia = (d) => esDelCatalogo(d) && Object.hasOwn(d, 'confirmacion');

  function describirConfirmacion(definicion, tipoConvenioHospital) {
    if (!HO.tieneConvenio(tipoConvenioHospital)) return null;
    const d = definicion || {};
    if (esDelCatalogo(d) && !tieneMarcaPropia(d)) return { estado: CONFIRMACION.confirmada, desde: null, por: null, avisoCerradoEl: null };
    const c = d.confirmacion;
    return c && typeof c === 'object' && esClave(CONFIRMACION, c.estado) ? c : null;
  }

  const esPiloto = (tipo) => tipo === HO.CONVENIOS.piloto;

  // La puerta única de app.js para la cobertura (§4.3): la cubre el hospital = convenio y lista confirmada; en piloto, la
  // lista por confirmar no gasta la prueba de nadie. → { cubiertaPorHospital, porConfirmarPiloto }
  function derivarCoberturaHospital(definicion, hospital, hoy, reglas) {
    const tipo = HO.describirConvenio(hospital, hoy, reglas).tipo;
    const confirmacion = describirConfirmacion(definicion, tipo);
    const estado = confirmacion ? confirmacion.estado : null;
    return { cubiertaPorHospital: estado === CONFIRMACION.confirmada, porConfirmarPiloto: esPiloto(tipo) && estado === CONFIRMACION.porConfirmar };
  }

  // Paso 4b (Q-6, D-035-6 opción (a); D-121 (3) y (6)): mientras dure el piloto, las listas por confirmar de un tratante
  // que no entró (o cuyo ingreso no se aprobó) no gastan la prueba de nadie; con contrato, sin convenio o al terminar el
  // piloto, van con su prueba o su plan (D-122 (1)). La misma regla del piloto que porConfirmarPiloto. → PAGOS_SIN_INGRESO
  function describirPagoSinIngreso(hospital, hoy, reglas) {
    return esPiloto(HO.describirConvenio(hospital, hoy, reglas).tipo) ? PAGOS_SIN_INGRESO.piloto : PAGOS_SIN_INGRESO.tratante;
  }

  function estaConfirmada(estado, definicion, hoy) {
    const c = describirConfirmacion(definicion, tipoConvenio(estado, definicion.hospitalId, hoy));
    return Boolean(c) && c.estado === CONFIRMACION.confirmada;
  }

  const describirObjetivoLista = (estado, definicion, hoy) => HO.describirObjetivo(estado, definicion.hospitalId, hoy, { listaConfirmada: estaConfirmada(estado, definicion, hoy) });

  // → string | null. Gana la primera: en espera, ya confirmada, titular no miembro.
  function validarConfirmacion(estado, listaId) {
    const d = buscarDefinicion(estado, listaId);
    if (esDelCatalogo(d) && !tieneMarcaPropia(d)) return 'Ya está confirmada.';
    if (!esDelCatalogo(d) && (d.titularAceptoEl === null || d.titularAceptoEl === undefined)) return `Esta lista espera que ${nombrarCuenta(estado, d.titularId)} la acepte.`;
    if (d.confirmacion && d.confirmacion.estado === CONFIRMACION.confirmada) return 'Ya está confirmada.';
    if (!esMiembroDelHospital(estado, d.hospitalId, d.titularId)) return `Primero apruebe el ingreso de ${nombrarCuenta(estado, d.titularId)}.`;
    return null;
  }

  // decision: 'confirmar' | 'rechazar' → { listasCreadas, confirmacionesCatalogo, pruebas, hospitales, movimiento }. En piloto,
  // no confirmar deja la lista con la cobertura de su titular: si nunca usó la prueba, empieza hoy (§4.3). loop_036 (§3.5): la
  // marca de una lista del catálogo va en confirmacionesCatalogo; la de una creada, en listasCreadas.
  function resolverConfirmacion(estado, listaId, decision, actor, hoy, momento) {
    exigirHoy(hoy);
    const d = buscarDefinicion(estado, listaId);
    const quien = exigirAdministrador(estado, actor, d.hospitalId, 'CL', hoy);
    if (!esClave(DECISIONES_CONFIRMACION, decision)) throw new Error(`La decisión «${decision}» no existe`);
    const error = validarConfirmacion(estado, listaId);
    if (error) throw new Error(error);
    if (decision === 'rechazar' && d.confirmacion && d.confirmacion.estado === CONFIRMACION.rechazada) throw new Error('Esta lista ya figura como no confirmada.');
    const confirmacion = { estado: DECISIONES_CONFIRMACION[decision], desde: aTexto(hoy), por: crearFirma(quien, momento), avisoCerradoEl: null };
    const delCatalogo = esDelCatalogo(d);
    const listasCreadas = delCatalogo ? estado.listasCreadas : estado.listasCreadas.map((l) => (l.id === listaId ? Object.assign({}, l, { confirmacion }) : l));
    const confirmacionesCatalogo = Object.assign({}, estado.confirmacionesCatalogo, delCatalogo ? { [listaId]: confirmacion } : {});
    const pruebas = Object.assign({}, estado.pruebas);
    if (decision === 'rechazar' && tipoConvenio(estado, d.hospitalId, hoy) === HO.CONVENIOS.piloto) {
      const sinConvenio = Object.assign({ id: d.hospitalId }, estado.catalogos.HOSPITALES[d.hospitalId], { convenio: null });
      const otras = [...estado.catalogos.LISTAS, ...listasCreadas].filter((l) => l.id !== listaId);
      const prueba = AL.decidirPruebaListaNueva({ definiciones: otras, pruebas: estado.pruebas, planes: estado.planes }, d.titularId, sinConvenio, d.especialidadId, hoy, estado.reglas);
      if (prueba.abre) pruebas[d.titularId] = { inicio: aTexto(hoy), listaId };
    }
    const que = decision === 'confirmar' ? `Confirmó ${d.nombre}` : `No confirmó ${d.nombre}`;
    return Object.assign({ listasCreadas, confirmacionesCatalogo, pruebas }, anotarMovimiento(estado.hospitales, d.hospitalId, que, quien, momento));
  }

  // ---------- §4.2: el ingreso de un tratante al hospital (D-122 (1) y (2)) ----------
  // → { estado, desde }. Gana la primera fila: sin convenio, miembro, pedido pendiente, último rechazado, ninguno.
  function describirIngreso(hospitales, ingresos, hospitalId, cuentaId) {
    if (!hospitales || !esClave(hospitales, hospitalId)) return { estado: SITUACIONES_INGRESO.noAplica, desde: null };
    const miembro = (hospitales[hospitalId].tratantes || []).find((t) => t.cuentaId === cuentaId);
    if (miembro) return { estado: SITUACIONES_INGRESO.miembro, desde: miembro.desde };
    const propios = (ingresos || []).filter((i) => i.hospitalId === hospitalId && i.cuentaId === cuentaId);
    const pendiente = propios.find((i) => i.estado === ESTADOS_INGRESO.pendiente);
    if (pendiente) return { estado: SITUACIONES_INGRESO.pendiente, desde: pendiente.pedidoEl };
    const ultimo = propios.at(-1);
    if (ultimo && ultimo.estado === ESTADOS_INGRESO.rechazado) return { estado: SITUACIONES_INGRESO.rechazado, desde: ultimo.resueltoEl };
    return { estado: SITUACIONES_INGRESO.ninguno, desde: null };
  }

  function crearIdIngreso(ingresos) {
    const mayor = ingresos.reduce((n, i) => Math.max(n, Number(String(i.id).slice(PREFIJO_INGRESO.length)) || 0), 0);
    return `${PREFIJO_INGRESO}${mayor + 1}`;
  }

  // → { ingresos }. Lanza (con el motivo de la matriz, acción PI) si es postgradista, sin convenio, miembro o con pedido pendiente.
  function pedirIngreso(estado, hospitalId, cuentaId, momento) {
    const hoy = leerHoyDe(momento);
    const cuenta = unirCuentas(estado)[cuentaId];
    if (!cuenta || !esClave(unirCuentas(estado), cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    const situacion = describirIngreso(estado.hospitales, estado.ingresos, hospitalId, cuentaId).estado;
    const actor = { papel: estaVacio(cuenta.registroProfesional) ? 'postgradista' : PAPEL_TRATANTE, cuentaId,
      esMiembroHospital: situacion === SITUACIONES_INGRESO.miembro, tienePedidoPendiente: situacion === SITUACIONES_INGRESO.pendiente };
    HO.exigirPermiso(actor, HO.describirObjetivo(estado, hospitalId, hoy), 'PI');
    if (situacion === SITUACIONES_INGRESO.noAplica) throw new Error(`El hospital ${hospitalId} no tiene administración en QUIRO`);
    const ingresos = estado.ingresos || [];
    return { ingresos: [...ingresos, { id: crearIdIngreso(ingresos), hospitalId, cuentaId, pedidoEl: aMomentoTexto(momento), estado: ESTADOS_INGRESO.pendiente,
      resueltoPor: null, resueltoEl: null }] };
  }

  // §4.2 «Pedido automático»: al crear (ruta A) o aceptar (ruta B) una lista en un hospital con convenio, si el titular
  // (tratante) no es miembro ni tiene un pedido. → { ingresos, pedido } (nunca lanza por la situación: no hay nada que pedir).
  function pedirIngresoAutomatico(estado, hospitalId, cuentaId, momento) {
    const cuentas = unirCuentas(estado);
    const nada = { ingresos: estado.ingresos || [], pedido: false };
    if (!esClave(cuentas, cuentaId) || estaVacio(cuentas[cuentaId].registroProfesional)) return nada;
    if (describirIngreso(estado.hospitales, estado.ingresos, hospitalId, cuentaId).estado !== SITUACIONES_INGRESO.ninguno) return nada;
    if (!HO.tieneConvenio(tipoConvenio(estado, hospitalId, leerHoyDe(momento)))) return nada;
    return { ingresos: pedirIngreso(estado, hospitalId, cuentaId, momento).ingresos, pedido: true };
  }

  // decision: 'aprobar' | 'rechazar' → { ingresos, hospitales, movimiento }. Aprobar lo suma con como «ingreso».
  function resolverIngreso(estado, ingresoId, decision, actor, momento) {
    const hoy = leerHoyDe(momento);
    const ingreso = (estado.ingresos || []).find((i) => i.id === ingresoId);
    if (!ingreso) throw new Error(`El pedido de ingreso ${ingresoId} no existe`);
    const quien = exigirAdministrador(estado, actor, ingreso.hospitalId, 'IN', hoy);
    if (!esClave(DECISIONES_INGRESO, decision)) throw new Error(`La decisión «${decision}» no existe`);
    if (ingreso.estado !== ESTADOS_INGRESO.pendiente) throw new Error('Ese pedido de ingreso ya se resolvió.');
    const firma = crearFirma(quien, momento);
    const ingresos = estado.ingresos.map((i) => (i.id === ingresoId ? Object.assign({}, i, { estado: DECISIONES_INGRESO[decision], resueltoPor: firma, resueltoEl: firma.cuando }) : i));
    const nombre = nombrarCuenta(estado, ingreso.cuentaId);
    const aprobar = decision === 'aprobar';
    const hospitales = aprobar ? sumarTratante(estado.hospitales, ingreso.hospitalId, { cuentaId: ingreso.cuentaId, desde: aTexto(hoy), como: HO.COMO_TRATANTE.ingreso }) : estado.hospitales;
    return Object.assign({ ingresos }, anotarMovimiento(hospitales, ingreso.hospitalId, aprobar ? `Aprobó el ingreso de ${nombre}` : `No aprobó el ingreso de ${nombre}`, quien, momento));
  }

  // D-122 (1)(b): el alta directa por cédula. → { error, cuenta: { cuentaId, nombre } | null } (B8: nunca celular ni correo).
  // Una cédula con cuenta no pasa por el dígito verificador (como al invitar, loop_031 Q1/Q2): la forma se mira solo sin cuenta.
  function validarAltaTratante(estado, hospitalId, cedula, ajustes) {
    const fallar = (error) => ({ error, cuenta: null });
    if (estaVacio(cedula)) return fallar('Escriba la cédula del tratante.');
    const existente = Q.buscarCuentaPorCedula(unirCuentas(estado), limpiar(cedula));
    if (!existente) return fallar(R.validarCedulaPersona(limpiar(cedula), ajustes) || TEXTO_SIN_CUENTA);
    if (estaVacio(existente.registroProfesional)) return fallar('Esa cuenta no tiene registro profesional: solo un tratante entra al hospital.');
    const situacion = describirIngreso(estado.hospitales, estado.ingresos, hospitalId, existente.cuentaId).estado;
    if (situacion === SITUACIONES_INGRESO.miembro) return fallar(`${existente.nombre} ya es parte de ${nombrarHospital(estado, hospitalId)}.`);
    if (situacion === SITUACIONES_INGRESO.pendiente) return fallar(`${existente.nombre} ya pidió el ingreso: apruébelo en «Pedidos de ingreso».`);
    return { error: null, cuenta: { cuentaId: existente.cuentaId, nombre: existente.nombre } };
  }

  // → { hospitales, movimiento }: lo suma con como «alta».
  function darDeAltaTratante(estado, hospitalId, cedula, actor, momento) {
    const hoy = leerHoyDe(momento);
    const quien = exigirAdministrador(estado, actor, hospitalId, 'IN', hoy);
    if (!estado.ajustes) throw new Error('Dar de alta a un tratante necesita los ajustes (la forma de la cédula)');
    const v = validarAltaTratante(estado, hospitalId, cedula, estado.ajustes);
    if (v.error) throw new Error(v.error);
    const hospitales = sumarTratante(estado.hospitales, hospitalId, { cuentaId: v.cuenta.cuentaId, desde: aTexto(hoy), como: HO.COMO_TRATANTE.alta });
    return anotarMovimiento(hospitales, hospitalId, `Dio de alta a ${v.cuenta.nombre} en ${nombrarHospital(estado, hospitalId)}`, quien, momento);
  }

  // ---------- §5.2: el cargo de la lista (registro.cargoListas, encima del titular del catálogo o de la lista creada) ----------
  // La única puerta del titular vigente (app.js la aplica en obtenerDefinicionLista y listarDefiniciones).
  function aplicarCargo(definicion, cargoListas) {
    const cargo = buscarCargo(cargoListas, definicion.id);
    if (!cargo || cargo.estado !== CARGO.aCargo || typeof cargo.titularId !== 'string' || cargo.titularId === '' || cargo.titularId === definicion.titularId) return definicion;
    return Object.assign({}, definicion, { titularId: cargo.titularId });
  }

  // → { estado, desde, dias, recordar, anteriorId, nombradoId }. Nunca se cierra sola (D-122 (3)): no hay estado «cerrada».
  function describirCargo(cargoListas, definicion, hoy, reglas) {
    exigirHoy(hoy);
    const cargo = buscarCargo(cargoListas, definicion.id);
    if (!cargo || cargo.estado === CARGO.aCargo) {
      return { estado: CARGO.aCargo, desde: cargo ? cargo.desde || null : null, dias: null, recordar: false, anteriorId: cargo ? cargo.anteriorId || null : null, nombradoId: null };
    }
    if (!esClave(CARGO, cargo.estado)) throw new Error(`El estado de cargo «${cargo.estado}» no existe`);
    const umbral = exigirNumero(reglas, 'diasRecordatorioSinTratante');
    const dias = E.calcularDiasEntre(R.leerFechaTexto(cargo.desde), hoy);
    return { estado: cargo.estado, desde: cargo.desde, dias, recordar: dias >= umbral, anteriorId: cargo.anteriorId || null, nombradoId: cargo.nombradoId || null };
  }

  // ---------- §5.1: la baja que hace quien administra el hospital (solo en listas confirmadas de su hospital) ----------
  const ACCION_BAJA = (miembro) => (miembro.papel === PAPEL_TRATANTE ? 'BT' : 'BP');

  function describirErrorBaja(estado, definicion, miembroId, quien, hoy) {
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) return HO.MOTIVOS.soloAdministrador;
    const miembro = buscarEquipo(estado, definicion.id).find((m) => m.id === miembroId);
    const permiso = HO.decidirPermiso(quien, HO.describirObjetivo(estado, definicion.hospitalId, hoy, { listaConfirmada: true }), miembro ? ACCION_BAJA(miembro) : 'BP');
    if (!permiso.permitido) return permiso.motivo;
    if (!estaConfirmada(estado, definicion, hoy)) return `Esta lista todavía no es del hospital: la paga ${nombrarCuenta(estado, definicion.titularId)}.`;
    if (!miembro) return 'No existe ese miembro del equipo.';
    if (miembro.bajaEl) return `${miembro.nombre} ya está de baja desde el ${fechaLegible(miembro.bajaEl)}.`;
    if (miembro.responsable && Q.estaActivo(miembro, hoy)) {
      const modos = estado.modos || {};
      if (!esClave(modos, definicion.id)) throw new Error('Dar de baja necesita el modo de la lista');
      if (modos[definicion.id] === MODO_AUTOGESTIONADA) return 'Antes, que comparta el acceso con quien llega: el relevo no se puede saltar.';
    }
    return null;
  }

  // → string | null (gana la primera fila de §5.1)
  function validarBajaPorAdministrador(estado, listaId, miembroId, actor, hoy) {
    exigirHoy(hoy);
    return describirErrorBaja(estado, buscarDefinicion(estado, listaId), miembroId, HO.reconocerActor(estado.hospitales, actor), hoy);
  }

  // → { equipo, cargoListas, entradaEquipo, hospitales, movimiento }. La baja del titular deja la lista sin tratante a cargo.
  function darDeBajaPorAdministrador(estado, listaId, miembroId, actor, hoy, momento) {
    exigirHoy(hoy);
    const d = buscarDefinicion(estado, listaId);
    const quien = HO.reconocerActor(estado.hospitales, actor);
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) throw new Error(HO.MOTIVOS.soloAdministrador);
    const equipo = buscarEquipo(estado, listaId);
    const miembro = equipo.find((m) => m.id === miembroId);
    HO.exigirPermiso(quien, describirObjetivoLista(estado, d, hoy), miembro ? ACCION_BAJA(miembro) : 'BP');
    const error = describirErrorBaja(estado, d, miembroId, quien, hoy);
    if (error) throw new Error(error);
    const hoyTexto = aTexto(hoy);
    const cargoListas = Object.assign({}, estado.cargoListas);
    if (miembro.titular && miembro.cuentaId === d.titularId) {
      cargoListas[listaId] = { estado: CARGO.sinTratante, desde: hoyTexto, anteriorId: miembro.cuentaId, nombradoId: null, nombradoEl: null, titularId: null };
    }
    const hospital = nombrarHospital(estado, d.hospitalId);
    return Object.assign({
      equipo: equipo.map((m) => (m.id === miembroId ? Object.assign({}, m, { bajaEl: hoyTexto, bajaPor: Q.BAJA_POR_ADMINISTRADOR }) : m)),
      cargoListas,
      entradaEquipo: R.crearEntradaHistorial(`${miembro.nombre} dado de baja por quien administra ${hospital}: se cerró su acceso; lo que anotó sigue en la lista`, quien, momento),
    }, anotarMovimiento(estado.hospitales, d.hospitalId, `Dio de baja a ${miembro.nombre} de ${d.nombre}`, quien, momento));
  }

  // → string | null: por qué no se revierte la baja de ese miembro (una sola regla para revertirBaja y la pantalla).
  // P10 con el cargo: la baja de un titular solo se revierte si el cargo aún lo nombra como el anterior; si no (R-1,
  // C-80), otro aceptó la lista después de él, aunque a ese otro también se le haya dado de baja.
  function describirErrorReversion(estado, cargo, miembro) {
    if (!miembro.bajaEl || miembro.bajaPor !== Q.BAJA_POR_ADMINISTRADOR) return 'Solo se revierte una baja que hizo quien administra el hospital.';
    if (cargo && cargo.anteriorId === miembro.cuentaId) {
      return cargo.estado === CARGO.aCargo ? `Ya aceptó la lista ${nombrarCuenta(estado, cargo.titularId)}: la baja de ${miembro.nombre} no se revierte desde aquí.` : null;
    }
    if (miembro.titular) return `Después de la baja de ${miembro.nombre} otro tratante aceptó la lista: su baja no se revierte desde aquí.`;
    return null;
  }

  // D-122 (3) «una baja por error se revierte reactivándolo»: solo las que hizo quien administra; si era el titular y nadie
  // aceptó el cargo, vuelve a estar a cargo (se descarta el nombramiento). Si otro ya aceptó, no (P10).
  function revertirBaja(estado, listaId, miembroId, actor, hoy, momento) {
    exigirHoy(hoy);
    const d = buscarDefinicion(estado, listaId);
    const quien = HO.reconocerActor(estado.hospitales, actor);
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) throw new Error(HO.MOTIVOS.soloAdministrador);
    const equipo = buscarEquipo(estado, listaId);
    const miembro = equipo.find((m) => m.id === miembroId);
    if (!miembro) throw new Error('No existe ese miembro del equipo.');
    HO.exigirPermiso(quien, describirObjetivoLista(estado, d, hoy), ACCION_BAJA(miembro));
    const cargo = buscarCargo(estado.cargoListas, listaId);
    const error = describirErrorReversion(estado, cargo, miembro);
    if (error) throw new Error(error);
    const cargoListas = Object.assign({}, estado.cargoListas);
    let descartado = '';
    if (cargo && cargo.anteriorId === miembro.cuentaId) {
      if (cargo.estado === CARGO.nombrado) descartado = ` (se descartó el nombramiento de ${nombrarCuenta(estado, cargo.nombradoId)})`;
      cargoListas[listaId] = { estado: CARGO.aCargo, desde: aTexto(hoy), anteriorId: null, nombradoId: null, nombradoEl: null, titularId: miembro.cuentaId };
    }
    const que = `Se revirtió la baja de ${miembro.nombre} en ${d.nombre}${descartado}`;
    const reactivar = (m) => {
      const copia = Object.assign({}, m, { bajaEl: null });
      delete copia.bajaPor;
      return copia;
    };
    return Object.assign({ equipo: equipo.map((m) => (m.id === miembroId ? reactivar(m) : m)), cargoListas, entradaEquipo: R.crearEntradaHistorial(que, quien, momento) },
      anotarMovimiento(estado.hospitales, d.hospitalId, que, quien, momento));
  }

  // ---------- §5.3: nombrar a un tratante del hospital y aceptar el cargo con un clic ----------
  // → string | null. Gana la primera: vacío, no es del hospital, es quien estaba a cargo, ya es titular de ese servicio aquí.
  function validarNombramiento(estado, listaId, tratanteId) {
    const d = buscarDefinicion(estado, listaId);
    if (estaVacio(tratanteId)) return `Elija el tratante que queda a cargo de ${d.nombre}.`;
    if (!esMiembroDelHospital(estado, d.hospitalId, tratanteId)) return `Solo un tratante que ya entró a ${nombrarHospital(estado, d.hospitalId)} puede quedar a cargo.`;
    const cargo = buscarCargo(estado.cargoListas, listaId);
    if (cargo && cargo.anteriorId === tratanteId) return `${nombrarCuenta(estado, tratanteId)} es quien estaba a cargo: para que vuelva, revierta su baja.`;
    const repetida = listarDefiniciones(estado).some((l) => l.id !== listaId && l.hospitalId === d.hospitalId && l.especialidadId === d.especialidadId
      && AL.obtenerTratanteVigente(l, buscarCargo(estado.cargoListas, l.id) || undefined) === tratanteId);
    if (repetida) return `${nombrarCuenta(estado, tratanteId)} ya es titular de una lista de ${estado.catalogos.ESPECIALIDADES[d.especialidadId]} en este hospital.`;
    return null;
  }

  // → { cargoListas, hospitales, movimiento }. Nombrar a otro reemplaza al nombrado (el «desde» sin tratante no cambia).
  function nombrarTratante(estado, listaId, tratanteId, actor, hoy, momento) {
    exigirHoy(hoy);
    const d = buscarDefinicion(estado, listaId);
    const quien = exigirAdministrador(estado, actor, d.hospitalId, 'BT', hoy, { listaConfirmada: estaConfirmada(estado, d, hoy) });
    const cargo = buscarCargo(estado.cargoListas, listaId);
    if (!cargo || (cargo.estado !== CARGO.sinTratante && cargo.estado !== CARGO.nombrado)) throw new Error('Esta lista tiene tratante a cargo: no hay a quién nombrar.');
    const error = validarNombramiento(estado, listaId, tratanteId);
    if (error) throw new Error(error);
    const cargoListas = Object.assign({}, estado.cargoListas, { [listaId]: Object.assign({}, cargo, { estado: CARGO.nombrado, nombradoId: tratanteId, nombradoEl: aTexto(hoy) }) });
    return Object.assign({ cargoListas }, anotarMovimiento(estado.hospitales, d.hospitalId, `Nombró a ${nombrarCuenta(estado, tratanteId)} a cargo de ${d.nombre}`, quien, momento));
  }

  function crearIdMiembro(equipo, cuentaId) {
    if (!equipo.some((m) => m.id === cuentaId)) return cuentaId;
    let n = 2;
    while (equipo.some((m) => m.id === `${cuentaId}-${n}`)) n += 1;
    return `${cuentaId}-${n}`;
  }

  // R-5 en el cargo (§5.3; B5): solo el nombrado acepta. Hereda pacientes, historial y equipo: nada de eso se toca; el
  // nombrado entra como titular (o, si ya estaba en el equipo, pasa a serlo). → { cargoListas, equipo, entradaEquipo, hospitales, movimiento }
  function aceptarCargo(estado, listaId, quienAceptaId, hoy, momento) {
    exigirHoy(hoy);
    const d = buscarDefinicion(estado, listaId);
    const cargo = buscarCargo(estado.cargoListas, listaId);
    if (!cargo || cargo.estado !== CARGO.nombrado) throw new Error('Esta lista no tiene a nadie nombrado para aceptarla.');
    if (typeof quienAceptaId !== 'string' || quienAceptaId !== cargo.nombradoId) {
      throw new Error(`Solo quien fue nombrado (${nombrarCuenta(estado, cargo.nombradoId)}) acepta el cargo de esta lista.`);
    }
    const nombre = nombrarCuenta(estado, quienAceptaId);
    const quien = { papel: PAPEL_TRATANTE, cuentaId: quienAceptaId, nombre, esNombrado: true };
    HO.exigirPermiso(quien, describirObjetivoLista(estado, d, hoy), 'AC');
    const hoyTexto = aTexto(hoy);
    const equipo = buscarEquipo(estado, listaId);
    const actual = equipo.find((m) => m.cuentaId === quienAceptaId && Q.estaActivo(m, hoy));
    const nuevoEquipo = actual ? equipo.map((m) => (m === actual ? Object.assign({}, m, { papel: PAPEL_TRATANTE, titular: true }) : m))
      : [...equipo, { id: crearIdMiembro(equipo, quienAceptaId), cuentaId: quienAceptaId, nombre, papel: PAPEL_TRATANTE, titular: true, responsable: false, desde: hoyTexto,
        hasta: null, hastaPropuesto: false, bajaEl: null, ultimaEntrada: hoyTexto, confirmoSigueEl: null, relevo: null }];
    const hospital = nombrarHospital(estado, d.hospitalId);
    return Object.assign({
      cargoListas: Object.assign({}, estado.cargoListas, { [listaId]: { estado: CARGO.aCargo, desde: hoyTexto, anteriorId: cargo.anteriorId, nombradoId: null, nombradoEl: null,
        titularId: quienAceptaId } }),
      equipo: nuevoEquipo,
      entradaEquipo: R.crearEntradaHistorial(`${nombre} aceptó quedar a cargo de la lista (la nombró quien administra ${hospital})`, quien, momento),
    }, anotarMovimiento(estado.hospitales, d.hospitalId, `${nombre} aceptó quedar a cargo de ${d.nombre}`, quien, momento));
  }

  // ---------- loop_035, tanda 2e (§4.4, §5.3): lo que ve «Médicos y listas» de quien administra el hospital ----------
  // Una sola regla arma las filas (la vista solo dibuja): pedidos de ingreso, listas por confirmar (con la razón que deja el
  // botón desactivado), listas confirmadas con su cargo y su equipo, y los tratantes. B1: exige que el actor administre
  // ESE hospital según lo guardado; nada de otro hospital sale de aquí. B8: de cada cuenta, solo su nombre (y el registro
  // profesional declarado en los pedidos, que §4.4 muestra).
  const ESPERANDO = 'esperando';

  function describirPorConfirmar(estado, d, hoy) {
    const espera = AL.describirEspera(d, hoy, estado.reglas);
    if (espera.estado === AL.ESTADOS_ESPERA.cerrada) return null;
    if (espera.estado === AL.ESTADOS_ESPERA.esperando) return { estado: ESPERANDO, desde: null };
    const c = d.confirmacion;
    if (!c || (c.estado !== CONFIRMACION.porConfirmar && c.estado !== CONFIRMACION.rechazada)) return null;
    return { estado: c.estado, desde: c.desde };
  }

  function armarMiembro(estado, d, m, cargo, hoy) {
    const activo = Q.estaActivo(m, hoy);
    const revertible = describirErrorReversion(estado, cargo, m) === null;
    const quien = HO.reconocerActor(estado.hospitales, estado.actor);
    return { id: m.id, cuentaId: m.cuentaId, nombre: m.nombre, papel: m.papel, desde: m.desde, hasta: m.hasta || null, bajaEl: m.bajaEl || null,
      titular: activo && Boolean(m.titular), activo, revertible, errorBaja: activo ? describirErrorBaja(estado, d, m.id, quien, hoy) : null };
  }

  function armarListaDelHospital(estado, d, hoy) {
    const cargoGuardado = buscarCargo(estado.cargoListas, d.id);
    const cargo = describirCargo(estado.cargoListas, d, hoy, estado.reglas);
    const vigente = AL.obtenerTratanteVigente(d, cargoGuardado || undefined);
    const nombre = (id) => (id ? nombrarCuenta(estado, id) : null);
    // En el equipo: los activos y las bajas que todavía se revierten (P10, C-80: §4.4 muestra el equipo activo); el anterior
    // titular, no: su «Revertir» va en la tarjeta, desde el cargo
    const filas = buscarEquipo(estado, d.id);
    const equipo = filas.filter((m) => Q.estaActivo(m, hoy) || m.cuentaId !== cargo.anteriorId)
      .map((m) => armarMiembro(estado, d, m, cargoGuardado, hoy)).filter((m) => m.activo || m.revertible);
    const sinCargo = cargo.estado !== CARGO.aCargo;
    // «Revertir la baja de <anterior>» (§5.3) necesita su fila del equipo (la de su baja por quien administra)
    const anterior = sinCargo ? filas.find((m) => m.cuentaId === cargo.anteriorId && m.bajaPor === Q.BAJA_POR_ADMINISTRADOR) : null;
    const candidatos = sinCargo ? tratantesDe(estado, d.hospitalId).filter((t) => validarNombramiento(estado, d.id, t.cuentaId) === null)
      .map((t) => ({ cuentaId: t.cuentaId, nombre: nombrarCuenta(estado, t.cuentaId) })) : [];
    return { listaId: d.id, nombre: d.nombre, servicio: estado.catalogos.ESPECIALIDADES[d.especialidadId], titular: sinCargo ? null : nombre(vigente),
      cargo: Object.assign({}, cargo, { anterior: nombre(cargo.anteriorId), anteriorMiembroId: anterior ? anterior.id : null, nombrado: nombre(cargo.nombradoId),
        nombradoEl: cargoGuardado ? cargoGuardado.nombradoEl || null : null }),
      equipo, candidatos };
  }

  // → { hospital: { id, nombre, convenio, pagoSinIngreso }, pedidos, porConfirmar, listas, tratantes, recordatorios }
  function armarPantallaMedicos(estado, hospitalId, actor, hoy) {
    exigirHoy(hoy);
    const quien = exigirAdministrador(estado, actor, hospitalId, 'IN', hoy);
    const conActor = Object.assign({}, estado, { actor: quien });
    const propias = listarDefiniciones(estado).filter((d) => d.hospitalId === hospitalId).map((d) => aplicarCargo(d, estado.cargoListas));
    const titularDe = (d) => AL.obtenerTratanteVigente(d, buscarCargo(estado.cargoListas, d.id) || undefined);
    const pedidos = (estado.ingresos || []).filter((i) => i.hospitalId === hospitalId && i.estado === ESTADOS_INGRESO.pendiente).map((i) => ({
      ingresoId: i.id, cuentaId: i.cuentaId, nombre: nombrarCuenta(estado, i.cuentaId), registroProfesional: unirCuentas(estado)[i.cuentaId].registroProfesional || '',
      pedidoEl: i.pedidoEl, listasEnHospital: propias.filter((d) => titularDe(d) === i.cuentaId).length }));
    const porConfirmar = propias.filter((d) => Object.hasOwn(d, 'creadaEl')).map((d) => ({ d, c: describirPorConfirmar(estado, d, hoy) })).filter((x) => x.c)
      .map(({ d, c }) => ({ listaId: d.id, nombre: d.nombre, servicio: estado.catalogos.ESPECIALIDADES[d.especialidadId], titularId: d.titularId,
        titular: nombrarCuenta(estado, d.titularId), creadaEl: d.creadaEl, estado: c.estado, desde: c.desde, error: validarConfirmacion(estado, d.id) }));
    const listas = propias.filter((d) => estaConfirmada(estado, d, hoy) && estado.listas && esClave(estado.listas, d.id))
      .map((d) => armarListaDelHospital(conActor, d, hoy));
    return {
      hospital: { id: hospitalId, nombre: nombrarHospital(estado, hospitalId), convenio: HO.describirConvenio(estado.catalogos.HOSPITALES[hospitalId], hoy, estado.reglas),
        pagoSinIngreso: describirPagoSinIngreso(estado.catalogos.HOSPITALES[hospitalId], hoy, estado.reglas) },
      pedidos, porConfirmar, listas,
      tratantes: tratantesDe(estado, hospitalId).map((t) => ({ cuentaId: t.cuentaId, nombre: nombrarCuenta(estado, t.cuentaId), desde: t.desde, como: t.como })),
      recordatorios: listas.filter((l) => l.cargo.recordar).map((l) => ({ listaId: l.listaId, nombre: l.nombre, dias: l.cargo.dias })),
    };
  }

  // ---------- §8.3 (lo lee la versión 9 del guardado): la confirmación, los ingresos y el cargo guardados ----------
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const esFecha = (v) => typeof v === 'string' && Boolean(R.leerFechaTexto(v));
  const esFechaONula = (v) => v === null || esFecha(v);
  const esMomento = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Boolean(R.leerMomentoTexto(v));
  const esCuentaONula = (cuentas, v) => v === null || esClave(cuentas, v);
  const tieneConvenioEnCatalogo = (catalogoHospitales, h) => esClave(catalogoHospitales, h) && catalogoHospitales[h].convenio !== null && catalogoHospitales[h].convenio !== undefined;
  const CLAVES_CONFIRMACION = Object.freeze(['estado', 'desde', 'por', 'avisoCerradoEl']);
  const CLAVES_INGRESO = Object.freeze(['id', 'hospitalId', 'cuentaId', 'pedidoEl', 'estado', 'resueltoPor', 'resueltoEl']);
  const CLAVES_CARGO = Object.freeze(['estado', 'desde', 'anteriorId', 'nombradoId', 'nombradoEl', 'titularId']);

  // La marca de una lista creada (§4.3): por quien administra (firma) o null si la puso el alta o la migración.
  const esConfirmacionValida = (c) => tieneLasClaves(c, CLAVES_CONFIRMACION) && esClave(CONFIRMACION, c.estado) && esFecha(c.desde)
    && (c.por === null || R.esFirmaValida(c.por)) && esFechaONula(c.avisoCerradoEl);

  // Un pedido: de un hospital con convenio y de una cuenta de la unión; pendiente sin resolución, resuelto con firma y momento.
  function esIngresoValido(i, catalogoHospitales, cuentas) {
    if (!tieneLasClaves(i, CLAVES_INGRESO) || typeof i.id !== 'string' || estaVacio(i.id) || !tieneConvenioEnCatalogo(catalogoHospitales, i.hospitalId)) return false;
    if (!esClave(cuentas, i.cuentaId) || !esMomento(i.pedidoEl) || !esClave(ESTADOS_INGRESO, i.estado)) return false;
    if (i.estado === ESTADOS_INGRESO.pendiente) return i.resueltoPor === null && i.resueltoEl === null;
    return R.esFirmaValida(i.resueltoPor) && esMomento(i.resueltoEl);
  }

  function esIngresosValidos(ingresos, catalogoHospitales, cuentas) {
    if (!Array.isArray(ingresos) || !ingresos.every((i) => esIngresoValido(i, catalogoHospitales, cuentas))) return false;
    return new Set(ingresos.map((i) => i.id)).size === ingresos.length;
  }

  // Cada estado con lo que lo define (§5.2): aCargo con su titular, nombrado con quién y desde cuándo.
  function esCargoValido(c, cuentas) {
    if (!tieneLasClaves(c, CLAVES_CARGO) || !esClave(CARGO, c.estado) || !esFecha(c.desde) || !esFechaONula(c.nombradoEl)) return false;
    if (![c.anteriorId, c.nombradoId, c.titularId].every((v) => esCuentaONula(cuentas, v))) return false;
    if (c.estado === CARGO.aCargo) return c.titularId !== null;
    if (c.estado === CARGO.nombrado) return c.nombradoId !== null && c.nombradoEl !== null;
    return true;
  }

  const esCargoListasValido = (cargoListas, idsListas, cuentas) => esObjetoPlano(cargoListas) && !R.tieneClavePeligrosa(cargoListas)
    && Object.keys(cargoListas).every((id) => idsListas.includes(id) && esCargoValido(cargoListas[id], cuentas));

  const api = Object.freeze({
    ESTADOS_CONFIRMACION: CONFIRMACION,
    ESTADOS_INGRESO,
    SITUACIONES_INGRESO,
    PAGOS_SIN_INGRESO,
    describirConfirmacion,
    derivarCoberturaHospital,
    describirPagoSinIngreso,
    validarConfirmacion,
    resolverConfirmacion,
    describirIngreso,
    pedirIngreso,
    pedirIngresoAutomatico,
    resolverIngreso,
    validarAltaTratante,
    darDeAltaTratante,
    aplicarCargo,
    describirCargo,
    validarBajaPorAdministrador,
    darDeBajaPorAdministrador,
    revertirBaja,
    validarNombramiento,
    nombrarTratante,
    aceptarCargo,
    armarPantallaMedicos,
    esConfirmacionValida,
    esIngresosValidos,
    esCargoListasValido,
  });

  raiz.QuiroMedicosHospital = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
