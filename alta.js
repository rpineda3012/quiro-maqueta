'use strict';
// Listas creadas (loop_031: D-95, D-96, D-031-2 a D-031-4; DISENO_ALTA_Y_PLAN.md §2, §3, §4.3 y §5.3; loop_034: D-120,
// D-124, D-127, D-129, D-133, D-134; DISENO_CAMBIOS_DE_FLUJO.md §2.4, §2.5, §5.2 a §5.6): cómo nace una lista por
// cualquiera de las dos rutas (A: el tratante a cargo; B: alguien de su equipo, que nombra al titular por su cédula), cómo
// espera a su titular, cómo se acepta y se cierra, y qué listas son de una persona («Mis listas»).
// Control de abuso de la prueba (D-96): una prueba por tratante titular (existir en `pruebas` es haberla usado) y una
// lista repetida (mismo titular, hospital y servicio) no se crea (P2). También: las personas de «Ver como» de una lista.
// La cuenta de la persona vive en cuenta.js (D-127): el alta de un paso de loop_031 se retiró en la tanda 2c (C-13).
// Funciones puras (sin DOM ni reloj): hoy, el momento, el azar del código, los ajustes y las reglas entran por parámetro.
// Navegador: globalThis.QuiroAlta; Node: module.exports.

(function iniciarModuloAlta(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const A = enNode ? require('./ajustes.js') : raiz.QuiroAjustes;
  const T = enNode ? require('./tablas_referencia.js') : raiz.QuiroTablas;
  const C = enNode ? require('./cobertura.js') : raiz.QuiroCobertura;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  // loop_035 (§4.3): el convenio del hospital (contrato o piloto) decide la prueba y la confirmación de la lista nueva
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  if (!R || !Q || !A || !T || !C || !E || !HO) throw new Error('alta.js necesita reglas.js, equipo.js, ajustes.js, tablas_referencia.js, cobertura.js, estado.js y hospital.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  // Una ruta nueva = una entrada aquí y su fila en la tabla de §3.3 (papel con el que entra quien crea la lista).
  const PAPEL_TRATANTE = 'tratante';
  const PAPEL_POSTGRADISTA = 'postgradista';
  const RUTAS = crearMapa({ A: PAPEL_TRATANTE, B: PAPEL_POSTGRADISTA });
  const LADOS_LISTA = crearMapa({ si: 'Sí', no: 'No' });
  // loop_035 (§4.3): «hospital» (con contrato no se gastaba la prueba) pasa a «piloto» (D-120 (3), D-121 (3))
  const MOTIVOS_PRUEBA = crearMapa({ piloto: 'piloto', plan: 'plan', enCurso: 'enCurso', usada: 'usada', repetida: 'repetida', nueva: 'nueva' });
  // loop_035 (§4.3 y §5.2): la confirmación de una lista creada y el cargo de una lista (registro.cargoListas)
  const ESTADOS_CONFIRMACION = crearMapa({ porConfirmar: 'porConfirmar', confirmada: 'confirmada', rechazada: 'rechazada' });
  const ESTADOS_CARGO = crearMapa({ aCargo: 'aCargo', sinTratante: 'sinTratante', nombrado: 'nombrado' });
  const PREFIJO_LISTA_CREADA = 'n';
  const AJUSTE_MODO = 'C.1';
  const AJUSTE_DATOS = '1.3';
  const OPCION_LADO = 'lado';

  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const aTexto = (fecha) => R.convertirFechaATexto(fecha);

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  function lanzarPrimerError(errores) {
    const mensajes = Object.values(errores);
    if (mensajes.length) throw new Error(mensajes[0]);
  }

  // ---------- §5.6: el registro profesional que declara el titular al aceptar (D-134) ----------
  const validarRegistro = (texto, reglas) => R.validarRegistroProfesional(texto, exigirNumero(reglas, 'maximoLetrasRegistro'));

  // ---------- §2.5: la lista (y, en la ruta B, el tratante titular) ----------
  // P-9: una cuenta es de postgradista si en algún equipo figura como postgradista y en ninguno como tratante.
  // Una cuenta sin lista (p. ej. tr-tercero) no tiene papel conocido: vale, como una cédula sin cuenta.
  function esCuentaDePostgradista(cuentaId, equipos) {
    const papeles = new Set(equipos.flatMap((equipo) => equipo || []).filter((m) => m.cuentaId === cuentaId).map((m) => m.papel));
    return papeles.has(PAPEL_POSTGRADISTA) && !papeles.has(PAPEL_TRATANTE);
  }

  function validarTitular(d, cuentas, cedulaPropia, ajustes, equipos) {
    if (!Array.isArray(equipos)) throw new Error('Validar al tratante titular necesita los equipos de las listas');
    const errores = {};
    const cedula = limpiar(d.titularCedula);
    if (cedula !== '' && cedula === limpiar(cedulaPropia)) {
      errores.titularCedula = 'El tratante titular tiene que ser otra persona: usted entra como parte de su equipo.';
      return errores;
    }
    const existente = cedula !== '' ? Q.buscarCuentaPorCedula(cuentas, cedula) : null;
    if (existente && esCuentaDePostgradista(existente.cuentaId, equipos)) {
      errores.titularCedula = 'Esa cédula es de una cuenta de postgradista. La lista va a nombre de quien la dirige como tratante: escriba la cédula de esa persona.';
      return errores;
    }
    if (existente) return errores; // con cuenta de tratante: se usa la suya, sin revalidar
    const forma = R.validarCedulaPersona(cedula, ajustes);
    if (forma) {
      errores.titularCedula = forma;
      return errores;
    }
    if (estaVacio(d.titularNombre)) errores.titularNombre = 'Escriba los nombres y apellidos del tratante: con esa cédula no hay cuenta en QUIRO y se le crea una.';
    // Paso 3c (Q4b-1): el vacío se mira sobre lo visible; D-133 (1): el aviso le llega al correo, no al celular
    const celular = estaVacio(R.limpiarCelular(d.titularCelular)) ? 'Escriba el celular del tratante.' : R.validarCelularCuenta(d.titularCelular);
    if (celular) errores.titularCelular = celular;
    return errores;
  }

  // loop_033 (§4.2; D-128): el lado con que nace marcado el paso 3 según el servicio, del mapa del catálogo (dato, no
  // código). '' = sin marcar. Lanza si el catálogo no trae el mapa (no se adivina).
  function proponerLadoLista(catalogos, especialidadId) {
    const mapa = catalogos ? catalogos.LADO_DE_ENTRADA_POR_ESPECIALIDAD : null;
    if (!mapa || typeof mapa !== 'object') throw new Error('Proponer el lado necesita el mapa del lado de entrada por especialidad');
    const propuesto = typeof especialidadId === 'string' && Object.hasOwn(mapa, especialidadId) ? mapa[especialidadId] : '';
    return Object.hasOwn(LADOS_LISTA, propuesto) ? propuesto : '';
  }

  // Q4-5: lo pegado en una casilla, sin espacios a los lados, en el lugar de lo seleccionado y con el tope de la casilla.
  // Los espacios interiores se dejan: la regla de la casilla los señala con su mensaje.
  function pegarTextoRecortado(valor, inicio, fin, pegado, maximo) {
    if (!Number.isInteger(maximo) || maximo <= 0) throw new Error('Pegar en la casilla necesita su tope de caracteres');
    const actual = String(valor || '');
    const limpio = limpiar(pegado);
    const nuevo = `${actual.slice(0, inicio)}${limpio}${actual.slice(fin)}`.slice(0, maximo);
    return { valor: nuevo, cursor: Math.min(inicio + limpio.length, maximo) };
  }

  // ---------- §4.3: ¿abre la prueba la lista nueva? (matriz cerrada; gana la primera fila) ----------
  // estado = { definiciones: catálogo + creadas, pruebas, planes }; hospital = { id, nombre, convenio, piloto }; titularId null = cuenta nueva
  // loop_035 (DISENO_ADMINISTRADOR_HOSPITAL.md §4.3): la fila 1 era «el hospital adoptó QUIRO»; ahora, en piloto no se gasta
  // la prueba (la lista queda por confirmar) y con contrato la lista sigue a las filas de plan y prueba (D-120 (3)).
  function decidirPruebaListaNueva(estado, titularId, hospital, especialidadId, hoy, reglas) {
    const pruebas = estado.pruebas || {};
    const planes = estado.planes || {};
    const prueba = titularId && Object.hasOwn(pruebas, titularId) ? pruebas[titularId] : null;
    const plan = titularId && Object.hasOwn(planes, titularId) ? planes[titularId] : null;
    const repetida = Boolean(titularId) && (estado.definiciones || []).some((l) => l.titularId === titularId && l.hospitalId === hospital.id && l.especialidadId === especialidadId);
    const enPiloto = HO.describirConvenio(hospital, hoy, reglas).tipo === HO.CONVENIOS.piloto;
    const cubrir = (p) => C.calcularCobertura({ hospital, prueba: p, plan, porConfirmarPiloto: enPiloto }, hoy, reglas);
    const decidir = (abre, motivo, p) => ({ abre, repetida, motivo, cobertura: cubrir(p) });
    if (enPiloto) return decidir(false, MOTIVOS_PRUEBA.piloto, prueba);
    if (plan) return decidir(false, MOTIVOS_PRUEBA.plan, prueba);
    if (prueba) {
      const enCurso = cubrir(prueba).tipo === C.TIPOS_COBERTURA.prueba;
      return decidir(false, enCurso ? MOTIVOS_PRUEBA.enCurso : MOTIVOS_PRUEBA.usada, prueba);
    }
    if (repetida) return decidir(false, MOTIVOS_PRUEBA.repetida, null);
    return decidir(true, MOTIVOS_PRUEBA.nueva, { inicio: aTexto(hoy) });
  }

  // loop_035 (§4.3): una lista que su titular ya tiene, en un hospital con contrato o piloto vigente, queda por confirmar
  // por quien administra el hospital desde hoy; en uno sin convenio, null.
  function crearConfirmacion(hospital, hoy, reglas) {
    if (!HO.tieneConvenio(HO.describirConvenio(hospital, hoy, reglas).tipo)) return null;
    return { estado: ESTADOS_CONFIRMACION.porConfirmar, desde: aTexto(hoy), por: null, avisoCerradoEl: null };
  }

  // ---------- §3.2 y §3.3: el estado nuevo ----------
  function crearListaVacia(momentoTexto) {
    return {
      pacientes: [], fechasTentativas: [], aprobaciones: {}, plantillas: [], stock: { informadoEl: null, papel: null, nombre: null },
      ultimaNovedad: momentoTexto, recordatorioCerradoEl: null, siguienteNumero: 1, tablas: T.crearTablasListaVacias(),
      equipo: [], equipoHistorial: [], pedidosAcceso: [],
    };
  }

  function crearMiembroInicial(cuentaId, nombre, papel, hoyTexto, extra) {
    return Object.assign({ id: cuentaId, cuentaId, nombre, papel, titular: false, responsable: false, desde: hoyTexto, hasta: null, hastaPropuesto: false,
      bajaEl: null, ultimaEntrada: null, confirmoSigueEl: null, relevo: null }, extra);
  }

  function crearIdLista(listasCreadas) {
    const mayor = listasCreadas.reduce((n, l) => Math.max(n, Number(String(l.id).slice(PREFIJO_LISTA_CREADA.length)) || 0), 0);
    return `${PREFIJO_LISTA_CREADA}${mayor + 1}`;
  }

  function crearCambio(catalogo, id, lista, valorAnterior, valorNuevo, firma, cuando, porque) {
    return A.crearEntradaCambio({ definicion: catalogo.find((d) => d.id === id), nivel: 'lista', nivelId: lista.id, nivelNombre: lista.nombre,
      valorAnterior, valorNuevo, tipo: 'cambio', resultado: 'aplicado', porque, firma, cuando });
  }

  // Los cambios de ajustes con que nace una lista. D-56: la abre el tratante → dirigida por él; la abre alguien del equipo
  // → autogestionada (el de fábrica, sin entrada). Con lado, la lista anota el lado (D-128).
  function crearCambiosIniciales(catalogo, definicion, ruta, lado, firma, momentoTexto) {
    const cambios = [];
    if (ruta === 'A') cambios.push(crearCambio(catalogo, AJUSTE_MODO, definicion, 'autogestionada', 'dirigida', firma, momentoTexto, 'La lista la abrió su tratante titular: nace dirigida (D-56).'));
    if (lado === 'si') {
      const datosLista = catalogo.find((d) => d.id === AJUSTE_DATOS);
      const conLado = Object.keys(datosLista.opciones).filter((o) => o === OPCION_LADO || datosLista.fabrica.includes(o));
      cambios.push(crearCambio(catalogo, AJUSTE_DATOS, definicion, [...datosLista.fabrica], conLado, firma, momentoTexto, 'La lista anota el lado de la cirugía.'));
    }
    return cambios;
  }

  // ---------- loop_034 §5.2: la lista que espera a su titular (estado derivado: nada corre solo en la maqueta) ----------
  const ESTADOS_ESPERA = crearMapa({ aceptada: 'aceptada', esperando: 'esperando', cerrada: 'cerrada' });
  const sumarDiasATexto = (texto, dias) => aTexto(E.sumarDias(R.leerFechaTexto(texto), dias));

  // → { estado, desde, cierraEl, diasQuedan }. Gana la primera fila: aceptada (catálogo o con fecha), cerrada, esperando.
  function describirEspera(definicion, hoy, reglas) {
    const dias = exigirNumero(reglas, 'diasParaAceptar');
    const d = definicion || {};
    if (d.titularAceptoEl === undefined || d.titularAceptoEl) return { estado: ESTADOS_ESPERA.aceptada, desde: null, cierraEl: null, diasQuedan: null };
    const desde = d.esperaDesde || d.creadaEl;
    if (!R.leerFechaTexto(desde)) throw new Error(`La lista ${d.id} espera desde una fecha que no se puede leer`);
    const cierraEl = sumarDiasATexto(desde, dias);
    const diasQuedan = Math.max(0, E.calcularDiasEntre(hoy, R.leerFechaTexto(cierraEl)));
    return { estado: aTexto(hoy) >= cierraEl ? ESTADOS_ESPERA.cerrada : ESTADOS_ESPERA.esperando, desde, cierraEl, diasQuedan };
  }

  const fechaLegible = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));

  // ---------- loop_034 §2.4: «Mis listas» (D-120 (1) y (2): donde la persona es miembro) ----------
  // Titular, o miembro activo, más las cerradas que creó (así recibe el aviso). Las bajas y rotaciones terminadas, no.
  // loop_035 (§5.3): con cargoListas, el «titular» es el tratante vigente (el nombrado ve la lista; el anterior, de baja, no).
  function listarListasDe(cuentaId, definiciones, listas, hoy, reglas, cargoListas) {
    const cargos = cargoListas || {};
    return (definiciones || []).filter((def) => {
      if (obtenerTratanteVigente(def, Object.hasOwn(cargos, def.id) ? cargos[def.id] : undefined) === cuentaId) return true;
      const equipo = listas && listas[def.id] ? listas[def.id].equipo || [] : [];
      if (equipo.some((m) => m.cuentaId === cuentaId && Q.estaActivo(m, hoy))) return true;
      return def.creadaPor === cuentaId && describirEspera(def, hoy, reglas).estado === ESTADOS_ESPERA.cerrada;
    });
  }

  // ---------- loop_034 §2.5: «Agregar lista» (la persona ya tiene su cuenta; D-127) ----------
  const REQUISITOS_LISTA = Object.freeze({
    correo: 'Para agregar una lista, primero confirme su correo en «Mi cuenta › Mis datos».',
    registro: 'Para abrir una lista como tratante a cargo, anote su registro profesional en «Mi cuenta › Mis datos».',
  });

  // Matriz cerrada de §2.5 (correo confirmado × registro × ruta) → el aviso, o null si se puede.
  function validarRequisitosLista(cuenta, ruta) {
    if (!Object.hasOwn(RUTAS, ruta)) throw new Error(`La ruta «${ruta}» no existe`);
    const c = cuenta || {};
    if (c.correoConfirmado !== true || estaVacio(c.correo)) return REQUISITOS_LISTA.correo;
    if (ruta === 'A' && estaVacio(c.registroProfesional)) return REQUISITOS_LISTA.registro;
    return null;
  }

  // Ruta B: la cédula del titular (como hoy) y, si no tiene cuenta, sus datos con el correo (P5, D-133 (1)).
  function validarTitularNuevo(d, cuentas, cedulaPropia, ajustes, equipos) {
    const errores = validarTitular(Object.assign({}, d, { titularCelular: d.titularCelular === undefined ? '' : d.titularCelular }), cuentas, cedulaPropia, ajustes, equipos);
    if (errores.titularCedula || Q.buscarCuentaPorCedula(cuentas, d.titularCedula)) return errores;
    const correo = estaVacio(d.titularCorreo) ? 'Escriba el correo del tratante: ahí le llega el aviso para aceptar la lista.'
      : R.validarCorreo(d.titularCorreo) || (Q.buscarCuentaPorCorreo(cuentas, d.titularCorreo) ? 'Ese correo ya es de otra cuenta de QUIRO: revise la cédula del tratante.' : null);
    if (correo) errores.titularCorreo = correo;
    return errores;
  }

  // El titular de la lista que se va a crear: la persona (A), la cuenta de esa cédula (B) o null (cuenta nueva).
  function buscarTitularId(datos, cuentas) {
    if (datos.ruta === 'A') return datos.personaId;
    const existente = Q.buscarCuentaPorCedula(cuentas, (datos.lista || {}).titularCedula);
    return existente ? existente.cuentaId : null;
  }

  function describirListaRepetida(estado, titularId, lista, cuentas) {
    const repetida = [...estado.catalogos.LISTAS, ...(estado.listasCreadas || [])]
      .some((l) => l.titularId === titularId && l.hospitalId === lista.hospitalId && l.especialidadId === lista.especialidadId);
    if (!repetida) return null;
    return `Ya hay una lista de quien es titular (${cuentas[titularId].nombre}) en ${estado.catalogos.HOSPITALES[lista.hospitalId].nombre}, `
      + `${estado.catalogos.ESPECIALIDADES[lista.especialidadId]}. Ábrala desde «Mis listas» o pida que lo inviten a su equipo.`;
  }

  // estado = { catalogos, cuentas (registradas), listasCreadas, equipos }; datos = { ruta, personaId, lista }.
  // → { campo: texto } (requisitos en `ruta`; lista repetida en `hospital`, P2).
  function validarAgregarLista(estado, datos, ajustes) {
    const d = datos || {};
    if (!Object.hasOwn(RUTAS, d.ruta)) throw new Error(`La ruta «${d.ruta}» no existe`);
    const cuentas = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    const persona = typeof d.personaId === 'string' && Object.hasOwn(cuentas, d.personaId) ? cuentas[d.personaId] : null;
    if (!persona) throw new Error(`La cuenta ${d.personaId} no existe`);
    const requisito = validarRequisitosLista(persona, d.ruta);
    if (requisito) return { ruta: requisito };
    const l = d.lista || {};
    const errores = {};
    if (typeof l.hospitalId !== 'string' || !Object.hasOwn(estado.catalogos.HOSPITALES, l.hospitalId)) errores.hospital = 'Busque y elija el hospital de la lista.';
    if (typeof l.especialidadId !== 'string' || !Object.hasOwn(estado.catalogos.ESPECIALIDADES, l.especialidadId)) errores.especialidad = 'Elija el servicio o especialidad de la lista.';
    if (!Object.hasOwn(LADOS_LISTA, l.lado)) errores.lado = 'Elija si las cirugías de esta lista tienen lado.';
    // P-9: sin los equipos no se sabe quién es postgradista; validarTitular lanza (no se valida a ciegas)
    if (d.ruta === 'B') Object.assign(errores, validarTitularNuevo(l, cuentas, persona.cedula, ajustes, estado.equipos));
    if (Object.keys(errores).length) return errores;
    const titularId = buscarTitularId(d, cuentas);
    const repetida = titularId ? describirListaRepetida(estado, titularId, l, cuentas) : null;
    return repetida ? { hospital: repetida } : {};
  }

  // ruta A: lista aceptada hoy y prueba según decidirPruebaListaNueva; ruta B: lista esperando desde hoy, sin prueba (D-129);
  // titular nuevo: cuenta con el correo sin confirmar, sin contraseña ni registro. Valida todo antes: nunca a medias.
  // → { cuentas, listasCreadas, listaId, lista, pruebas, cambiosAjustes, titularId, decision }
  function registrarLista(estado, datos, hoy, momento, ajustes, reglas) {
    lanzarPrimerError(validarAgregarLista(estado, datos, ajustes));
    const hoyTexto = aTexto(hoy);
    const momentoTexto = R.convertirMomentoATexto(momento);
    const l = datos.lista;
    let registradas = Object.assign({}, estado.cuentas);
    let titularId = buscarTitularId(datos, Q.unirCuentas(estado.catalogos.CUENTAS, registradas));
    if (!titularId) {
      const nueva = Q.registrarCuentaNueva(registradas, Q.unirCuentas(estado.catalogos.CUENTAS, registradas),
        { cedula: l.titularCedula, nombre: l.titularNombre, telefono: l.titularCelular, correo: l.titularCorreo });
      ({ registradas, cuentaId: titularId } = nueva);
    }
    const union = Q.unirCuentas(estado.catalogos.CUENTAS, registradas);
    const persona = union[datos.personaId];
    const titular = union[titularId];
    const papel = RUTAS[datos.ruta];
    const esA = datos.ruta === 'A';
    const listasCreadas = estado.listasCreadas || [];
    const hospital = Object.assign({ id: l.hospitalId }, estado.catalogos.HOSPITALES[l.hospitalId]);
    const decision = decidirPruebaListaNueva({ definiciones: [...estado.catalogos.LISTAS, ...listasCreadas], pruebas: estado.pruebas, planes: estado.planes },
      titularId, hospital, l.especialidadId, hoy, reglas);
    const definicion = { id: crearIdLista(listasCreadas), nombre: `Lista de ${titular.nombre}`, hospitalId: hospital.id, especialidadId: l.especialidadId,
      titularId, creadaPor: datos.personaId, creadaEl: hoyTexto, titularAceptoEl: esA ? hoyTexto : null, esperaDesde: esA ? null : hoyTexto, avisoReenviadoEl: null,
      confirmacion: esA ? crearConfirmacion(hospital, hoy, reglas) : null }; // ruta B: hasta que el titular acepte (§4.3)
    const firmaPersona = { papel, nombre: persona.nombre };
    const lista = crearListaVacia(momentoTexto);
    const titularMiembro = crearMiembroInicial(titularId, titular.nombre, 'tratante', hoyTexto, { titular: true, ultimaEntrada: esA ? hoyTexto : null });
    if (esA) {
      lista.equipo = [titularMiembro];
      lista.equipoHistorial = [R.crearEntradaHistorial(`${titular.nombre} abrió la lista: es su tratante titular`, firmaPersona, momento)];
    } else {
      const hasta = Q.proponerFinRotacion(hoyTexto, 'postgradista', ajustes);
      lista.equipo = [titularMiembro, crearMiembroInicial(datos.personaId, persona.nombre, 'postgradista', hoyTexto, { responsable: true, hasta, hastaPropuesto: true, ultimaEntrada: hoyTexto })];
      lista.equipoHistorial = [R.crearEntradaHistorial(`${persona.nombre} abrió la lista y nombró tratante titular a ${titular.nombre} (falta que acepte)`, firmaPersona, momento)];
    }
    const pruebas = Object.assign({}, estado.pruebas);
    if (esA && decision.abre) pruebas[titularId] = { inicio: hoyTexto, listaId: definicion.id };
    return {
      cuentas: registradas, listasCreadas: [...listasCreadas, definicion], listaId: definicion.id, lista, pruebas,
      cambiosAjustes: [...(estado.cambiosAjustes || []), ...crearCambiosIniciales(estado.catalogos.CATALOGO_AJUSTES, definicion, datos.ruta, l.lado, firmaPersona, momentoTexto)],
      titularId, decision,
    };
  }

  // ---------- loop_034 §5.4: «Reenviar aviso al tratante» y el simulador de la espera vencida ----------
  // → null (se puede) o el porqué. Solo en espera, quien no es titular, una vez cada diasEntreReenvios.
  function validarReenvioAviso(definicion, cuentaId, hoy, reglas) {
    const cada = exigirNumero(reglas, 'diasEntreReenvios');
    if (describirEspera(definicion, hoy, reglas).estado !== ESTADOS_ESPERA.esperando) return 'La lista no espera al tratante: no hay aviso que reenviar.';
    if (definicion.titularId === cuentaId) return 'Quien es titular acepta la lista: el aviso es para usted.';
    const ultimo = R.leerFechaTexto(definicion.avisoReenviadoEl);
    if (ultimo && E.calcularDiasEntre(ultimo, hoy) < cada) return 'Ya se reenvió hoy; se puede reenviar mañana.';
    return null;
  }

  function cambiarListaCreada(listasCreadas, listaId, cambio) {
    if (!(listasCreadas || []).some((l) => l.id === listaId)) throw new Error(`La lista ${listaId} no es una lista creada`);
    return listasCreadas.map((l) => (l.id === listaId ? Object.assign({}, l, cambio(l)) : l));
  }

  function reenviarAviso(listasCreadas, listaId, cuentaId, hoy, reglas) {
    const definicion = (listasCreadas || []).find((l) => l.id === listaId);
    if (!definicion) throw new Error(`La lista ${listaId} no es una lista creada`);
    const error = validarReenvioAviso(definicion, cuentaId, hoy, reglas);
    if (error) throw new Error(error);
    return cambiarListaCreada(listasCreadas, listaId, () => ({ avisoReenviadoEl: aTexto(hoy) }));
  }

  // Simulador de la maqueta (§5.4): la espera empezó hace diasParaAceptar días, así la lista se ve cerrada hoy.
  function simularEsperaVencida(listasCreadas, listaId, hoy, reglas) {
    const dias = exigirNumero(reglas, 'diasParaAceptar');
    const definicion = (listasCreadas || []).find((l) => l.id === listaId);
    if (!definicion || describirEspera(definicion, hoy, reglas).estado === ESTADOS_ESPERA.aceptada) throw new Error('Solo se simula la espera vencida de una lista que espera a su titular');
    return cambiarListaCreada(listasCreadas, listaId, () => ({ esperaDesde: aTexto(E.sumarDias(hoy, -dias)) }));
  }

  // ---------- loop_034 §5.6: «Aceptar la lista» (se pide solo lo que falta en la cuenta del titular, D-130) ----------
  // → { fila, correo, contrasena, registro, casilla }: qué se pide. Un registro anotado sin la marca de declarado (cuenta
  // vieja) cuenta como «no»: se muestra lleno y se pide solo la casilla.
  function describirFaltaAceptar(cuenta) {
    if (!cuenta) throw new Error('Aceptar la lista necesita la cuenta del titular');
    const correo = cuenta.correoConfirmado !== true || estaVacio(cuenta.correo);
    const contrasena = !Q.esHuellaGuardadaValida(cuenta.contrasena);
    const registro = estaVacio(cuenta.registroProfesional);
    const declarado = !registro && cuenta.registroDeclarado === true;
    const fila = correo ? (declarado ? 5 : 6) : [[1, 2], [3, 4]][contrasena ? 1 : 0][declarado ? 0 : 1];
    return { fila, correo, contrasena, registro, casilla: !declarado };
  }

  const PROPOSITO_ACEPTAR = 'aceptar';
  const TEXTO_REGISTRO_REPETIDO ='Ese registro profesional ya está en otra cuenta de QUIRO. Si es suyo, escriba al equipo de QUIRO para revisarlo.';

  function validarCorreoAceptacion(d, cuenta, cuentas) {
    if (estaVacio(d.correo)) return 'Escriba su correo: ahí le llegan los códigos de QUIRO.';
    const forma = R.validarCorreo(d.correo);
    if (forma) return forma;
    // R-1 (A3 «atado a propósito»): solo vale el código emitido para aceptar la lista.
    const delProposito = Boolean(d.codigo) && d.codigo.proposito === PROPOSITO_ACEPTAR;
    const confirmado = delProposito && typeof d.codigo.confirmadoPara === 'string' ? d.codigo.confirmadoPara : null;
    if (confirmado === null) return 'Confirme su correo con el código antes de seguir.';
    if (confirmado !== R.normalizarCorreo(d.correo)) return 'Cambió el correo: confírmelo de nuevo.';
    const otra = Q.buscarCuentaPorCorreo(cuentas, d.correo);
    return otra && otra.cedula !== cuenta.cedula ? 'Ese correo ya es de otra cuenta de QUIRO. Si es suyo, entre con esa cuenta; si no, escriba otro.' : null;
  }

  // datos = { correo, codigo, huella, registro, declaro }; cuentas: la unión (para los repetidos).
  function validarAceptacion(datos, cuenta, cuentas, reglas) {
    const falta = describirFaltaAceptar(cuenta);
    const d = datos || {};
    const errores = {};
    if (falta.correo) {
      const correo = validarCorreoAceptacion(d, cuenta, cuentas);
      if (correo) errores.correo = correo;
    }
    if (falta.contrasena && !Q.esHuellaGuardadaValida(d.huella)) errores.contrasena = 'Escriba una contraseña.';
    if (falta.registro) {
      const forma = estaVacio(d.registro) ? 'Escriba su número de registro profesional.' : validarRegistro(d.registro, reglas);
      const otra = forma ? null : Q.buscarCuentaPorRegistro(cuentas, d.registro);
      const registro = forma || (otra && otra.cedula !== cuenta.cedula ? TEXTO_REGISTRO_REPETIDO : null);
      if (registro) errores.registro = registro;
    }
    if (falta.casilla && d.declaro !== true) errores.declaro = 'Marque que el registro profesional es suyo.';
    return errores;
  }

  // estado = { catalogos, cuentas (registradas), listasCreadas, listas, pruebas, planes }; datos.quienAceptaId: la persona.
  // → { cuentas, listasCreadas, lista, pruebas, decision }. Revalida y lanza si la lista está cerrada o falta lo de §5.6.
  function aceptarLista(estado, listaId, datos, hoy, momento, reglas) {
    const definicion = (estado.listasCreadas || []).find((l) => l.id === listaId);
    if (!definicion) throw new Error(`La lista ${listaId} no es una lista creada`);
    // loop_035, R-5 (§7.4; amenaza B5): solo su titular la acepta; la identidad la pone quien llama, nunca se adivina
    const quienAceptaId = datos ? datos.quienAceptaId : undefined;
    if (typeof quienAceptaId !== 'string' || quienAceptaId !== definicion.titularId) {
      throw new Error(`Solo quien es titular (${Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas)[definicion.titularId].nombre}) acepta esta lista.`);
    }
    const espera = describirEspera(definicion, hoy, reglas);
    if (espera.estado === ESTADOS_ESPERA.aceptada) throw new Error('La lista ya fue aceptada por su titular');
    if (espera.estado === ESTADOS_ESPERA.cerrada) throw new Error(`Esta lista se cerró el ${fechaLegible(espera.cierraEl)}: ya no se puede aceptar.`);
    const union = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    const cuenta = union[definicion.titularId];
    const d = datos || {};
    lanzarPrimerError(validarAceptacion(d, cuenta, union, reglas));
    const falta = describirFaltaAceptar(cuenta);
    const momentoTexto = R.convertirMomentoATexto(momento);
    const propia = Object.assign({}, Object.hasOwn(estado.cuentas || {}, definicion.titularId) ? estado.cuentas[definicion.titularId] : cuenta);
    if (falta.correo) Object.assign(propia, { correo: R.normalizarCorreo(d.correo), correoConfirmado: true });
    if (falta.contrasena) Object.assign(propia, { contrasena: Object.assign({}, d.huella), contrasenaCreadaEl: momentoTexto });
    if (falta.registro) propia.registroProfesional = limpiar(d.registro);
    if (falta.casilla) propia.registroDeclarado = true;
    const registradas = Object.assign({}, estado.cuentas, { [definicion.titularId]: propia });
    const hoyTexto = aTexto(hoy);
    const hospital = Object.assign({ id: definicion.hospitalId }, estado.catalogos.HOSPITALES[definicion.hospitalId]);
    const listasCreadas = cambiarListaCreada(estado.listasCreadas, listaId, () => ({ titularAceptoEl: hoyTexto, confirmacion: crearConfirmacion(hospital, hoy, reglas) }));
    // La lista propia no cuenta como repetida (hoy se contaría a sí misma): se decide sin ella
    const otras = [...estado.catalogos.LISTAS, ...estado.listasCreadas.filter((l) => l.id !== listaId)];
    const decision = decidirPruebaListaNueva({ definiciones: otras, pruebas: estado.pruebas, planes: estado.planes }, definicion.titularId, hospital, definicion.especialidadId, hoy, reglas);
    const pruebas = Object.assign({}, estado.pruebas);
    if (decision.abre) pruebas[definicion.titularId] = { inicio: hoyTexto, listaId };
    const anterior = estado.listas[listaId];
    const entrada = R.crearEntradaHistorial(`${cuenta.nombre} aceptó ser el tratante titular de la lista`, { papel: 'tratante', nombre: cuenta.nombre }, momento);
    const lista = Object.assign({}, anterior, {
      equipoHistorial: R.agregarAlHistorial(anterior.equipoHistorial, entrada), ultimaNovedad: entrada.cuando,
      equipo: anterior.equipo.map((m) => (m.cuentaId === definicion.titularId && m.titular ? Object.assign({}, m, { ultimaEntrada: hoyTexto }) : m)),
    });
    return { cuentas: registradas, listasCreadas, lista, pruebas, decision };
  }

  // ---------- loop_035 (§5.2 y §5.3): quién es el tratante de una lista según su cargo (registro.cargoListas[listaId]) ----------
  // Sin cargo o a cargo sin titular nuevo: el de la definición; a cargo con titularId: ese; sin tratante: nadie; nombrado:
  // el nombrado (solo para aceptar la lista: los permisos los apaga app.js).
  function obtenerTratanteVigente(definicion, cargo) {
    if (!cargo || cargo.estado === ESTADOS_CARGO.aCargo) return cargo && typeof cargo.titularId === 'string' ? cargo.titularId : definicion.titularId;
    return cargo.estado === ESTADOS_CARGO.nombrado && typeof cargo.nombradoId === 'string' ? cargo.nombradoId : null;
  }

  // ---------- §5.3: las personas de «Ver como» de una lista (catálogo: las suyas; creada: derivadas del equipo) ----------
  function derivarPersonas(definicion, equipo, hoy, cargo) {
    const tratante = obtenerTratanteVigente(definicion, cargo);
    if (definicion.personas) return Object.assign({}, definicion.personas, { tratante });
    const activos = (equipo || []).filter((m) => m.papel === 'postgradista' && !m.titular && Q.estaActivo(m, hoy));
    const creadora = activos.find((m) => m.cuentaId === definicion.creadaPor);
    const postgradista = creadora || activos[0] || null;
    return { tratante, postgradista: postgradista ? postgradista.cuentaId : null };
  }

  const api = Object.freeze({
    RUTAS,
    LADOS_LISTA,
    MOTIVOS_PRUEBA,
    ESTADOS_CONFIRMACION,
    ESTADOS_CARGO,
    obtenerTratanteVigente,
    proponerLadoLista,
    pegarTextoRecortado,
    decidirPruebaListaNueva,
    crearListaVacia,
    ESTADOS_ESPERA,
    describirEspera,
    listarListasDe,
    validarRequisitosLista,
    validarAgregarLista,
    registrarLista,
    validarReenvioAviso,
    reenviarAviso,
    simularEsperaVencida,
    describirFaltaAceptar,
    validarAceptacion,
    aceptarLista,
    derivarPersonas,
  });

  raiz.QuiroAlta = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
