'use strict';
// Alta de loop_031 (D-95, D-96, D-031-2 a D-031-4; DISENO_ALTA_Y_PLAN.md §2, §3, §4.3 y §5.3): cómo nace una cuenta con su
// primera lista por cualquiera de las dos rutas (A: el tratante a cargo; B: alguien de su equipo, que nombra al titular
// por su cédula), con el celular confirmado por un código y el registro profesional «por validar por QUIRO».
// Control de abuso de la prueba (D-96): una prueba por tratante titular (existir en `pruebas` es haberla usado) y una
// lista repetida (mismo titular, hospital y servicio) no abre otra. También: aceptar la lista (titular nombrado) y las
// personas de «Ver como» de una lista creada.
// Funciones puras (sin DOM ni reloj): hoy, el momento, el azar del código, los ajustes y las reglas entran por parámetro.
// Navegador: globalThis.QuiroAlta; Node: module.exports.

(function iniciarModuloAlta(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const A = enNode ? require('./ajustes.js') : raiz.QuiroAjustes;
  const T = enNode ? require('./tablas_referencia.js') : raiz.QuiroTablas;
  const C = enNode ? require('./cobertura.js') : raiz.QuiroCobertura;
  if (!R || !Q || !A || !T || !C) throw new Error('alta.js necesita reglas.js, equipo.js, ajustes.js, tablas_referencia.js y cobertura.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  // Una ruta nueva = una entrada aquí y su fila en la tabla de §3.3 (papel con el que entra quien crea la lista).
  const PAPEL_TRATANTE = 'tratante';
  const PAPEL_POSTGRADISTA = 'postgradista';
  const RUTAS = crearMapa({ A: PAPEL_TRATANTE, B: PAPEL_POSTGRADISTA });
  const LADOS_LISTA = crearMapa({ si: 'Sí', no: 'No' });
  const MOTIVOS_PRUEBA = crearMapa({ hospital: 'hospital', plan: 'plan', enCurso: 'enCurso', usada: 'usada', repetida: 'repetida', nueva: 'nueva' });
  const PREFIJO_LISTA_CREADA = 'n';
  const AJUSTE_MODO = 'C.1';
  const AJUSTE_DATOS = '1.3';
  const OPCION_LADO = 'lado';
  const TIPO_EQUIPO_ALTA = 'computador';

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

  // ---------- §2.2: celular, código y registro profesional ----------
  function validarCelular(texto) {
    if (estaVacio(texto)) return 'Escriba su celular: la cuenta queda ligada a él.';
    return R.validarTelefono(texto);
  }

  // codigo = { enviado, confirmadoPara }: confirmadoPara es el celular que se confirmó (otro celular pierde la confirmación).
  function validarCelularConfirmado(texto, codigo) {
    const forma = validarCelular(texto);
    if (forma) return forma;
    const confirmado = codigo && typeof codigo.confirmadoPara === 'string' ? codigo.confirmadoPara : null;
    if (confirmado !== null && confirmado !== limpiar(texto)) return 'Cambió el celular: confírmelo de nuevo.';
    if (confirmado === null) return 'Confirme su celular con el código antes de seguir.';
    return null;
  }

  function validarRegistro(texto, reglas) {
    const maximo = exigirNumero(reglas, 'maximoLetrasRegistro');
    const limpio = limpiar(texto);
    if (limpio === '') return 'Escriba su número de registro profesional. Lo valida el equipo de QUIRO.';
    if (limpio.length > maximo) return `El registro profesional lleva hasta ${maximo} caracteres; tiene ${limpio.length}.`;
    return null;
  }

  function validarCodigo(escrito, enviado) {
    const limpio = limpiar(escrito);
    if (limpio === '') return 'Escriba el código que se muestra en pantalla.';
    return limpio === enviado ? null : 'El código no coincide. Revise el que se muestra en pantalla o pida otro.';
  }

  function crearCodigo(azar, reglas) {
    if (typeof azar !== 'function') throw new Error('crearCodigo necesita el generador de azar');
    const cifras = exigirNumero(reglas, 'cifrasCodigo');
    const tope = 10 ** cifras;
    return String(Math.min(tope - 1, Math.floor(azar() * tope))).padStart(cifras, '0');
  }

  function validarDatosPersona(datos, cuentas, codigo, ajustes, reglas) {
    const d = datos || {};
    const errores = {};
    const cedula = R.validarCedulaPersona(d.cedula, ajustes)
      || (Q.buscarCuentaPorCedula(cuentas, d.cedula)
        ? 'Ya hay una cuenta de QUIRO con esa cédula: cada persona tiene una sola. Si es suya, entre con ella (en la maqueta, con «Ver como» o «Cambiar de lista»).'
        : null);
    if (cedula) errores.cedula = cedula;
    if (estaVacio(d.nombre)) errores.nombre = 'Escriba los nombres y apellidos.';
    const celular = validarCelularConfirmado(d.celular, codigo);
    if (celular) errores.celular = celular;
    const registro = validarRegistro(d.registro, reglas);
    if (registro) errores.registro = registro;
    return errores;
  }

  // ---------- §2.3: la lista (y, en la ruta B, el tratante titular) ----------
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
    const celular = estaVacio(d.titularCelular) ? 'Escriba el celular del tratante: ahí le llega la invitación.' : R.validarTelefono(d.titularCelular);
    if (celular) errores.titularCelular = celular;
    return errores;
  }

  // equipos: los equipos de todas las listas (catálogo y creadas), para saber quién es postgradista (P-9; solo ruta B)
  function validarDatosLista(datos, cuentas, ruta, cedulaPropia, ajustes, catalogos, equipos) {
    if (!Object.hasOwn(RUTAS, ruta)) throw new Error(`La ruta «${ruta}» no existe`);
    const d = datos || {};
    const errores = {};
    if (typeof d.hospitalId !== 'string' || !Object.hasOwn(catalogos.HOSPITALES, d.hospitalId)) errores.hospital = 'Elija el hospital de la lista.';
    if (typeof d.especialidadId !== 'string' || !Object.hasOwn(catalogos.ESPECIALIDADES, d.especialidadId)) errores.especialidad = 'Elija el servicio o especialidad de la lista.';
    if (!Object.hasOwn(LADOS_LISTA, d.lado)) errores.lado = 'Elija si la lista anota el lado de la cirugía.';
    return ruta === 'B' ? Object.assign(errores, validarTitular(d, cuentas, cedulaPropia, ajustes, equipos)) : errores;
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
  // estado = { definiciones: catálogo + creadas, pruebas, planes }; hospital = { id, nombre, adoptoQuiro }; titularId null = cuenta nueva
  function decidirPruebaListaNueva(estado, titularId, hospital, especialidadId, hoy, reglas) {
    const pruebas = estado.pruebas || {};
    const planes = estado.planes || {};
    const prueba = titularId && Object.hasOwn(pruebas, titularId) ? pruebas[titularId] : null;
    const plan = titularId && Object.hasOwn(planes, titularId) ? planes[titularId] : null;
    const repetida = Boolean(titularId) && (estado.definiciones || []).some((l) => l.titularId === titularId && l.hospitalId === hospital.id && l.especialidadId === especialidadId);
    const cubrir = (p) => C.calcularCobertura({ hospital, prueba: p, plan }, hoy, reglas);
    const decidir = (abre, motivo, p) => ({ abre, repetida, motivo, cobertura: cubrir(p) });
    if (hospital.adoptoQuiro) return decidir(false, MOTIVOS_PRUEBA.hospital, prueba);
    if (plan) return decidir(false, MOTIVOS_PRUEBA.plan, prueba);
    if (prueba) {
      const enCurso = cubrir(prueba).tipo === C.TIPOS_COBERTURA.prueba;
      return decidir(false, enCurso ? MOTIVOS_PRUEBA.enCurso : MOTIVOS_PRUEBA.usada, prueba);
    }
    if (repetida) return decidir(false, MOTIVOS_PRUEBA.repetida, null);
    return decidir(true, MOTIVOS_PRUEBA.nueva, { inicio: aTexto(hoy) });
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

  // La cuenta de quien se registra (celular confirmado, registro por validar) y la del titular nuevo de la ruta B.
  function crearCuentas(registradas, cuentas, datos) {
    const p = datos.persona;
    const persona = Q.registrarCuentaNueva(registradas, cuentas, { cedula: p.cedula, nombre: p.nombre, telefono: p.celular });
    persona.registradas[persona.cuentaId] = Object.assign(persona.registradas[persona.cuentaId], {
      registroProfesional: limpiar(p.registro), telefonoConfirmado: true, registroPorValidar: true,
    });
    if (datos.ruta === 'A') return { registradas: persona.registradas, personaId: persona.cuentaId, titularId: persona.cuentaId };
    const conPersona = Q.unirCuentas(cuentas, persona.registradas);
    const existente = Q.buscarCuentaPorCedula(conPersona, datos.lista.titularCedula);
    if (existente) return { registradas: persona.registradas, personaId: persona.cuentaId, titularId: existente.cuentaId };
    const l = datos.lista;
    const titular = Q.registrarCuentaNueva(persona.registradas, conPersona, { cedula: l.titularCedula, nombre: l.titularNombre, telefono: l.titularCelular });
    titular.registradas[titular.cuentaId] = Object.assign(titular.registradas[titular.cuentaId], { telefonoConfirmado: false });
    return { registradas: titular.registradas, personaId: persona.cuentaId, titularId: titular.cuentaId };
  }

  function validarAlta(estado, datos, ajustes, reglas) {
    if (!datos || !Object.hasOwn(RUTAS, datos.ruta)) throw new Error(`La ruta «${datos ? datos.ruta : ''}» no existe`);
    const cuentas = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    lanzarPrimerError(validarDatosPersona(datos.persona, cuentas, datos.codigo, ajustes, reglas));
    lanzarPrimerError(validarDatosLista(datos.lista, cuentas, datos.ruta, datos.persona.cedula, ajustes, estado.catalogos, estado.equipos));
    return cuentas;
  }

  // estado = { catalogos: { CUENTAS, LISTAS, HOSPITALES, ESPECIALIDADES, CATALOGO_AJUSTES }, cuentas (registradas), listasCreadas,
  //   pruebas, planes, cambiosAjustes, sesiones, equipos (P-9) }; datos = { ruta, persona, codigo, lista }. Valida todo antes: nunca a medias.
  function registrarAlta(estado, datos, hoy, momento, ajustes, reglas) {
    const cuentas = validarAlta(estado, datos, ajustes, reglas);
    const hoyTexto = aTexto(hoy);
    const momentoTexto = R.convertirMomentoATexto(momento);
    const { registradas, personaId, titularId } = crearCuentas(estado.cuentas || {}, cuentas, datos);
    const union = Q.unirCuentas(estado.catalogos.CUENTAS, registradas);
    const persona = union[personaId];
    const titular = union[titularId];
    const papel = RUTAS[datos.ruta];
    const listasCreadas = estado.listasCreadas || [];
    const hospital = Object.assign({ id: datos.lista.hospitalId }, estado.catalogos.HOSPITALES[datos.lista.hospitalId]);
    const decision = decidirPruebaListaNueva({ definiciones: [...estado.catalogos.LISTAS, ...listasCreadas], pruebas: estado.pruebas, planes: estado.planes },
      titularId, hospital, datos.lista.especialidadId, hoy, reglas);
    const definicion = { id: crearIdLista(listasCreadas), nombre: `Lista de ${titular.nombre}`, hospitalId: hospital.id, especialidadId: datos.lista.especialidadId,
      titularId, creadaPor: personaId, creadaEl: hoyTexto, titularAceptoEl: datos.ruta === 'A' ? hoyTexto : null };
    const firmaPersona = { papel, nombre: persona.nombre };
    const lista = crearListaVacia(momentoTexto);
    const titularMiembro = crearMiembroInicial(titularId, titular.nombre, 'tratante', hoyTexto, { titular: true, ultimaEntrada: datos.ruta === 'A' ? hoyTexto : null });
    if (datos.ruta === 'A') {
      lista.equipo = [titularMiembro];
      lista.equipoHistorial = [R.crearEntradaHistorial(`${titular.nombre} abrió la lista: es su tratante titular`, firmaPersona, momento)];
    } else {
      const hasta = Q.proponerFinRotacion(hoyTexto, 'postgradista', ajustes);
      lista.equipo = [titularMiembro, crearMiembroInicial(personaId, persona.nombre, 'postgradista', hoyTexto, { responsable: true, hasta, hastaPropuesto: true, ultimaEntrada: hoyTexto })];
      lista.equipoHistorial = [R.crearEntradaHistorial(`${persona.nombre} abrió la lista y nombró tratante titular a ${titular.nombre} (falta que acepte)`, firmaPersona, momento)];
    }
    const catalogo = estado.catalogos.CATALOGO_AJUSTES;
    const cambios = [];
    // D-56: la abre el tratante → dirigida por él; la abre alguien del equipo → autogestionada (el de fábrica, sin entrada)
    if (datos.ruta === 'A') cambios.push(crearCambio(catalogo, AJUSTE_MODO, definicion, 'autogestionada', 'dirigida', firmaPersona, momentoTexto, 'La lista la abrió su tratante titular: nace dirigida (D-56).'));
    if (datos.lista.lado === 'si') {
      const datosLista = catalogo.find((d) => d.id === AJUSTE_DATOS);
      const conLado = Object.keys(datosLista.opciones).filter((o) => o === OPCION_LADO || datosLista.fabrica.includes(o));
      cambios.push(crearCambio(catalogo, AJUSTE_DATOS, definicion, [...datosLista.fabrica], conLado, firmaPersona, momentoTexto, 'La lista anota el lado de la cirugía.'));
    }
    const pruebas = Object.assign({}, estado.pruebas);
    if (decision.abre) pruebas[titularId] = { inicio: hoyTexto, listaId: definicion.id };
    const sesiones = Object.assign({}, estado.sesiones, { [personaId]: [{ tipo: TIPO_EQUIPO_ALTA, desde: momentoTexto, actual: true, equipoNuevo: false, reconocida: true }] });
    return {
      cuentas: registradas, listasCreadas: [...listasCreadas, definicion], listaId: definicion.id, lista, pruebas,
      cambiosAjustes: [...(estado.cambiosAjustes || []), ...cambios], sesiones, listaActiva: definicion.id, papel, personaId, titularId, decision,
    };
  }

  // ---------- §2.5: aceptar la lista (titular nombrado en la ruta B) ----------
  // Una cuenta con el celular confirmado y su registro acepta con un clic; si no, confirma ambos aquí.
  function validarAceptacion(datos, cuenta, codigo, reglas) {
    if (!cuenta) throw new Error('Aceptar la lista necesita la cuenta del titular');
    if (cuenta.telefonoConfirmado && !estaVacio(cuenta.registroProfesional)) return {};
    const d = datos || {};
    const errores = {};
    const celular = validarCelularConfirmado(d.celular, codigo);
    if (celular) errores.celular = celular;
    const registro = validarRegistro(d.registro, reglas);
    if (registro) errores.registro = registro;
    return errores;
  }

  // estado = { catalogos, cuentas (registradas), listasCreadas, listas }; datos = { celular, registro, codigo }
  function aceptarLista(estado, listaId, datos, hoy, momento, reglas) {
    const definicion = (estado.listasCreadas || []).find((l) => l.id === listaId);
    if (!definicion) throw new Error(`La lista ${listaId} no es una lista creada`);
    if (definicion.titularAceptoEl) throw new Error('La lista ya fue aceptada por su titular');
    const union = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    const cuenta = union[definicion.titularId];
    const d = datos || {};
    lanzarPrimerError(validarAceptacion(d, cuenta, d.codigo, reglas));
    let registradas = Object.assign({}, estado.cuentas);
    if (!(cuenta.telefonoConfirmado && !estaVacio(cuenta.registroProfesional))) {
      const propia = Object.assign({}, registradas[definicion.titularId] || { nombre: cuenta.nombre, cedula: cuenta.cedula, telefono: cuenta.telefono, registroProfesional: '' });
      registradas = Object.assign(registradas, { [definicion.titularId]: Object.assign(propia, {
        telefono: limpiar(d.celular), telefonoConfirmado: true, registroProfesional: limpiar(d.registro), registroPorValidar: true,
      }) });
    }
    const hoyTexto = aTexto(hoy);
    const listasCreadas = estado.listasCreadas.map((l) => (l.id === listaId ? Object.assign({}, l, { titularAceptoEl: hoyTexto }) : l));
    const anterior = estado.listas[listaId];
    const entrada = R.crearEntradaHistorial(`${cuenta.nombre} aceptó ser el tratante titular de la lista`, { papel: 'tratante', nombre: cuenta.nombre }, momento);
    const lista = Object.assign({}, anterior, {
      equipoHistorial: R.agregarAlHistorial(anterior.equipoHistorial, entrada), ultimaNovedad: entrada.cuando,
      equipo: anterior.equipo.map((m) => (m.cuentaId === definicion.titularId && m.titular ? Object.assign({}, m, { ultimaEntrada: hoyTexto }) : m)),
    });
    return { cuentas: registradas, listasCreadas, lista };
  }

  // ---------- §5.3: las personas de «Ver como» de una lista (catálogo: las suyas; creada: derivadas del equipo) ----------
  function derivarPersonas(definicion, equipo, hoy) {
    if (definicion.personas) return Object.assign({}, definicion.personas);
    const activos = (equipo || []).filter((m) => m.papel === 'postgradista' && !m.titular && Q.estaActivo(m, hoy));
    const creadora = activos.find((m) => m.cuentaId === definicion.creadaPor);
    const postgradista = creadora || activos[0] || null;
    return { tratante: definicion.titularId, postgradista: postgradista ? postgradista.cuentaId : null };
  }

  const api = Object.freeze({
    RUTAS,
    LADOS_LISTA,
    MOTIVOS_PRUEBA,
    validarCelular,
    validarCodigo,
    crearCodigo,
    validarDatosPersona,
    validarDatosLista,
    pegarTextoRecortado,
    decidirPruebaListaNueva,
    crearListaVacia,
    registrarAlta,
    validarAceptacion,
    aceptarLista,
    derivarPersonas,
  });

  raiz.QuiroAlta = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
