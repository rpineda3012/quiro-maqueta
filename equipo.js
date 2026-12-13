'use strict';
// Reglas del equipo de cada lista y de la cuenta de loop_018 (decisiones 1 y 3 a 6; catálogo C.1 a C.8; D-7 a D-14,
// D-56, D-59): alta (una persona con su propia cuenta, nunca una compartida), baja (cierra el acceso y no borra nada),
// fin de rotación propuesto, avisos de rotación, «¿sigues en este servicio?» e inactividad, relevo en un paso que no se
// puede saltar, lista solo para mirar con «Pedir el acceso», cambio de modo y sesiones por tipo de equipo.
// Las fechas del equipo van como texto AAAA-MM-DD, igual que lo que guarda el navegador.
// Funciones puras (sin DOM ni reloj). Navegador: globalThis.QuiroEquipo; Node: module.exports.

(function iniciarModuloEquipo(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!E || !R) throw new Error('equipo.js necesita estado.js y reglas.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const PAPELES = crearMapa({ tratante: 'Tratante', postgradista: 'Postgradista' });
  const MODOS = crearMapa({ dirigida: 'Dirigida por el tratante', autogestionada: 'Autogestionada' });
  const TIPOS_EQUIPO = crearMapa({ computador: 'Computador', tablet: 'Tablet', telefono: 'Teléfono' });
  // Con su artículo: «la sesión de la tablet», no «del tablet» (H6 de la revisión de loop_018).
  const SESION_DE = crearMapa({ computador: 'la sesión del computador', tablet: 'la sesión de la tablet', telefono: 'la sesión del teléfono' });
  // loop_031 (§6.1): la causa de solo lectura que pone app.js cuando la cobertura de la lista terminó
  const CAUSA_COBERTURA = 'cobertura';
  // loop_034 (§5.3; D-129): la lista se cerró porque nadie la aceptó en el plazo. Como la cobertura, no tiene salida por el equipo.
  const CAUSA_CERRADA = 'cerrada';

  function exigirNumero(ajustes, clave) {
    if (!ajustes || typeof ajustes[clave] !== 'number') throw new Error(`Falta el ajuste «${clave}»`);
    return ajustes[clave];
  }

  const aTexto = (fecha) => R.convertirFechaATexto(fecha);
  const fechaLegible = (texto) => E.formatearFecha(R.leerFechaTexto(texto));

  function leerFechaObligatoria(texto, que) {
    const fecha = R.leerFechaTexto(texto);
    if (!fecha) throw new Error(`La fecha ${que} «${texto}» no se puede leer`);
    return fecha;
  }

  // ---------- Fin de rotación propuesto (C.6, D-59) ----------
  function proponerFinRotacion(desdeTexto, papel, ajustes) {
    if (papel !== 'postgradista') return null;
    const meses = exigirNumero(ajustes, 'mesesRotacionPropuesta');
    return aTexto(E.sumarMeses(leerFechaObligatoria(desdeTexto, 'de inicio'), meses));
  }

  // H2 de la revisión: la fecha de fin no puede quedar antes de hoy; si no, quien lleva la lista saltaría el relevo
  // (dar de baja es otra acción, con sus propias reglas).
  function validarHasta(miembro, texto, hoy) {
    if (!(hoy instanceof Date)) throw new Error('validarHasta necesita la fecha de hoy');
    const limpio = String(texto || '').trim();
    if (limpio === '') return miembro.papel === 'postgradista' ? 'Escriba hasta cuándo está en esta lista.' : null;
    const fecha = R.leerFechaTexto(limpio);
    if (!fecha) return 'Escriba una fecha válida.';
    if (limpio < miembro.desde) return `La fecha de fin no puede ser antes de que empiece (el ${fechaLegible(miembro.desde)}).`;
    if (limpio < aTexto(hoy)) return 'La fecha de fin no puede quedar antes de hoy. Para dejar la lista, comparta el acceso con quien llega.';
    return null;
  }

  // ---------- Quién está activo y cómo se lee (C.6, C.7) ----------
  function estaActivo(miembro, hoy) {
    const hoyTexto = aTexto(hoy);
    return !miembro.bajaEl && miembro.desde <= hoyTexto && (!miembro.hasta || miembro.hasta >= hoyTexto);
  }

  function describirMiembro(miembro, hoy, ajustes) {
    const avisarDesde = exigirNumero(ajustes, 'diasAvisoFinRotacion');
    const hoyTexto = aTexto(hoy);
    if (miembro.bajaEl) return { estado: 'baja', texto: `Dado de baja el ${fechaLegible(miembro.bajaEl)}` };
    if (miembro.desde > hoyTexto) return { estado: 'porEmpezar', texto: `Empieza el ${fechaLegible(miembro.desde)}` };
    if (miembro.hasta && miembro.hasta < hoyTexto) {
      return { estado: 'termino', texto: `Terminó el ${fechaLegible(miembro.hasta)}${miembro.relevo ? '' : ', sin dejar a nadie a cargo'}` };
    }
    if (miembro.hasta) {
      const dias = E.calcularDiasEntre(hoy, R.leerFechaTexto(miembro.hasta));
      if (dias <= avisarDesde) return { estado: 'terminaPronto', texto: dias === 0 ? 'Termina hoy' : `Termina en ${dias === 1 ? '1 día' : `${dias} días`}` };
      return { estado: 'activo', texto: 'Activo' };
    }
    return { estado: 'activo', texto: 'Activo' };
  }

  // loop_033 (§7; D-131 (2)): cómo se lee la última entrada de un miembro. Sin entrada: «Todavía no ha entrado.» solo si
  // aún puede entrar (P8: de baja o con la rotación terminada, nada). null = no se muestra.
  function describirUltimaEntrada(miembro, hoy) {
    if (miembro.ultimaEntrada) return `Entró por última vez el ${R.formatearFechaConDia(R.leerFechaTexto(miembro.ultimaEntrada))}.`;
    const yaNoEntra = Boolean(miembro.bajaEl) || (Boolean(miembro.hasta) && miembro.hasta < aTexto(hoy));
    return yaNoEntra ? null : 'Todavía no ha entrado.';
  }

  // ---------- Avisos (C.2, C.3, C.4): no se apagan ----------
  function calcularAvisoRotacion(miembro, hoy, ajustes) {
    const avisarDesde = exigirNumero(ajustes, 'diasAvisoFinRotacion');
    if (!estaActivo(miembro, hoy) || !miembro.hasta || miembro.relevo) return { mostrar: false, dias: null };
    const dias = E.calcularDiasEntre(hoy, R.leerFechaTexto(miembro.hasta));
    return { mostrar: dias >= 0 && dias <= avisarDesde, dias };
  }

  function calcularAvisoSigue(miembro, hoy, ajustes) {
    const cada = exigirNumero(ajustes, 'diasConfirmarSigue');
    if (!estaActivo(miembro, hoy) || miembro.hasta) return { mostrar: false, dias: null };
    const dias = E.calcularDiasEntre(R.leerFechaTexto(miembro.confirmoSigueEl || miembro.desde), hoy);
    return { mostrar: dias >= cada, dias };
  }

  function buscarMiembro(miembros, id) {
    const miembro = miembros.find((m) => m.id === id);
    if (!miembro) throw new Error(`No existe el miembro ${id}`);
    return miembro;
  }

  function confirmarQueSigue(miembros, id, hoy) {
    buscarMiembro(miembros, id);
    return miembros.map((m) => (m.id === id ? Object.assign({}, m, { confirmoSigueEl: aTexto(hoy) }) : m));
  }

  function listarInactivos(miembros, hoy, ajustes) {
    const umbral = exigirNumero(ajustes, 'diasInactividad');
    return miembros
      .filter((m) => estaActivo(m, hoy) && m.ultimaEntrada)
      .map((m) => ({ id: m.id, nombre: m.nombre, dias: E.calcularDiasEntre(R.leerFechaTexto(m.ultimaEntrada), hoy) }))
      .filter((x) => x.dias >= umbral);
  }

  // ---------- Alta (D-59: cada persona con su propia cuenta) ----------
  function buscarCuentaPorCedula(cuentas, cedula) {
    const limpia = String(cedula || '').trim();
    const cuentaId = Object.keys(cuentas).find((id) => Object.hasOwn(cuentas, id) && cuentas[id].cedula === limpia);
    return cuentaId ? Object.assign({ cuentaId }, cuentas[cuentaId]) : null;
  }

  function validarFechaFinNueva(texto, hoy) {
    const limpio = String(texto || '').trim();
    if (limpio === '') return null;
    if (!R.leerFechaTexto(limpio)) return 'Escriba una fecha válida.';
    return limpio < aTexto(hoy) ? 'La fecha de fin no puede haber pasado.' : null;
  }

  // ---------- loop_027 (D-85; DISENO_ALERTA_FICHA_EQUIPO.md §5): una persona, una sola cuenta, identificada por su cédula ----------
  // Las cuentas creadas al invitar y los datos corregidos viven en registro.cuentas; la cuenta de una persona es la unión
  // con el catálogo. La cédula del catálogo no cambia nunca (D-12).
  // Paso 3b (H3-5): una sola copia de «limpiar», la de reglas.js
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const PREFIJO_CUENTA_NUEVA = 'c-';
  const SIN_TELEFONO = 'Escriba el celular: la cuenta queda ligada a él.';

  // loop_034 (§4.8, L8): lo registrado sobre una cuenta del catálogo se une ENTERO (nombre, celular, correo, registro,
  // huella y sus marcas), salvo la cédula, que es la del catálogo (D-12). Antes solo se unían nombre y teléfono, y un
  // registro o un correo cambiados se perdían.
  function unirCuentas(catalogo, registradas) {
    const union = Object.assign({}, catalogo);
    Object.keys(registradas || {}).forEach((id) => {
      if (!Object.hasOwn(registradas, id)) return;
      const propia = registradas[id];
      const anteriores = Array.isArray(propia.nombresAnteriores) ? { nombresAnteriores: [...propia.nombresAnteriores] } : {};
      union[id] = Object.hasOwn(catalogo, id)
        ? Object.assign({}, catalogo[id], propia, anteriores, { cedula: catalogo[id].cedula })
        : Object.assign({}, propia, anteriores);
    });
    return union;
  }

  // loop_034 (§2.3, §4.7, §6.4): una cuenta por correo y por registro (D-134: los dos son únicos en QUIRO).
  function buscarCuentaPor(cuentas, campo, normalizar, texto) {
    const buscado = normalizar(texto);
    if (buscado === '') return null;
    const cuentaId = Object.keys(cuentas).find((id) => Object.hasOwn(cuentas, id) && normalizar(cuentas[id][campo]) === buscado);
    return cuentaId ? Object.assign({ cuentaId }, cuentas[cuentaId]) : null;
  }
  const buscarCuentaPorCorreo = (cuentas, correo) => buscarCuentaPor(cuentas, 'correo', R.normalizarCorreo, correo);
  const buscarCuentaPorRegistro = (cuentas, registro) => buscarCuentaPor(cuentas, 'registroProfesional', R.normalizarRegistro, registro);

  // Paso 3b (H3-1): lo firmado queda con el nombre de ese momento; «Mis acciones» lo busca con todos los nombres de la
  // cuenta, el de hoy primero.
  function listarNombresDeCuenta(cuenta) {
    if (!cuenta || typeof cuenta.nombre !== 'string') throw new Error('listarNombresDeCuenta necesita una cuenta con su nombre');
    const anteriores = Array.isArray(cuenta.nombresAnteriores) ? cuenta.nombresAnteriores : [];
    return [cuenta.nombre, ...anteriores.filter((n) => n !== cuenta.nombre)];
  }

  // loop_033 (§5.4; D-131 (1)): el dato de contacto de una cuenta es un celular de Ecuador (R.validarCelularCuenta).
  function validarTelefonoCuenta(texto) {
    // Paso 3c (Q4b-1): el vacío se mira sobre lo visible (solo marcas invisibles es vacío)
    return estaVacio(R.limpiarCelular(texto)) ? SIN_TELEFONO : R.validarCelularCuenta(texto);
  }

  function validarDatosCuenta(datos) {
    const d = datos || {};
    const errores = {};
    if (estaVacio(d.nombre)) errores.nombre = 'Escriba los nombres y apellidos.';
    const telefono = validarTelefonoCuenta(d.telefono);
    if (telefono) errores.telefono = telefono;
    return errores;
  }

  // loop_034 (§6.2 a §6.4; D-132, D-133 (1), P5): la cuenta nueva de quien entra (invitar) o llega (relevo) pide nombre,
  // celular y correo (el aviso de entrada le llega al correo). La cédula ya pasó el dígito verificador.
  function validarDatosCuentaNueva(cuentas, d) {
    const errores = {};
    if (estaVacio(d.nombre)) errores.nombre = 'Escriba los nombres y apellidos: con esa cédula no hay cuenta en QUIRO y se le crea una.';
    const telefono = estaVacio(R.limpiarCelular(d.telefono)) ? 'Escriba el celular.' : R.validarCelularCuenta(d.telefono);
    if (telefono) errores.telefono = telefono;
    const correo = estaVacio(d.correo) ? 'Escriba el correo: ahí le llega el aviso para entrar a QUIRO.'
      : R.validarCorreo(d.correo) || (buscarCuentaPorCorreo(cuentas, d.correo) ? 'Ese correo ya es de otra cuenta de QUIRO: revise la cédula.' : null);
    if (correo) errores.correo = correo;
    return errores;
  }

  // Una cédula sin cuenta: primero su dígito verificador (loop_031, §3.4); si vale, los datos de la cuenta nueva.
  function validarCedulaSinCuenta(cuentas, d, ajustes) {
    const cedula = R.validarCedulaPersona(d.cedula, ajustes);
    return cedula ? { cedula } : validarDatosCuentaNueva(cuentas, d);
  }

  // loop_034 (§6.2; D-132): «cédula primero». Lo que la zona de la cuenta hace al escribir la cédula (relevo, «Invitar» y
  // el titular de «Agregar lista»): incompleta → nada; con cuenta → su nombre; sin cuenta y válida → aparecen nombre,
  // celular y correo, sin error; sin cuenta e inválida → nada (el error sale al enviar, D-126).
  const ESTADOS_CEDULA = crearMapa({ incompleta: 'incompleta', existente: 'existente', nueva: 'nueva', invalida: 'invalida' });
  function describirCedulaEscrita(cuentas, cedula, ajustes) {
    const digitos = exigirNumero(ajustes, 'digitosCedula');
    const limpia = limpiar(cedula);
    const cuenta = limpia === '' ? null : buscarCuentaPorCedula(cuentas, limpia);
    if (cuenta) return { estado: ESTADOS_CEDULA.existente, cuenta };
    if (limpia.length < digitos) return { estado: ESTADOS_CEDULA.incompleta, cuenta: null };
    return { estado: R.validarCedulaPersona(limpia, ajustes) ? ESTADOS_CEDULA.invalida : ESTADOS_CEDULA.nueva, cuenta: null };
  }

  // Gana la primera fila de la matriz de §5.2 que aplica para la cédula. validarCedula corre solo cuando no hay cuenta
  // (la de una cuenta existente ya es válida); por eso quien invita una cuenta del catálogo no necesita los ajustes.
  function validarInvitacion(miembros, cuentas, datos, hoy, ajustes) {
    const d = datos || {};
    let errores = {};
    const cuenta = estaVacio(d.cedula) ? null : buscarCuentaPorCedula(cuentas, d.cedula);
    if (estaVacio(d.cedula)) errores.cedula = 'Escriba la cédula de quien entra al equipo.';
    else if (cuenta && miembros.some((m) => m.cuentaId === cuenta.cuentaId && estaActivo(m, hoy))) errores.cedula = `${cuenta.nombre} ya está en el equipo.`;
    else if (!cuenta) errores = validarCedulaSinCuenta(cuentas, d, ajustes);
    if (!esClave(PAPELES, d.papel)) errores.papel = 'Elija el papel: tratante o postgradista.';
    const hasta = validarFechaFinNueva(d.hasta, hoy);
    if (hasta) errores.hasta = hasta;
    return errores;
  }

  // loop_034 (§4.6, §6.4, D-133 (1)): el celular se guarda en E.164 (un celular viejo que no cumple, limpio, como está); el
  // correo es obligatorio (R-2), normalizado y sin confirmar (lo confirma su dueño). Sin correo, mal formado o de otra cuenta lanza.
  function registrarCuentaNueva(registradas, cuentas, datos) {
    const d = datos || {};
    const cedula = limpiar(d.cedula);
    if (cedula === '') throw new Error('Falta la cédula de la cuenta nueva');
    if (buscarCuentaPorCedula(cuentas, cedula)) throw new Error(`La cédula ${cedula} ya tiene cuenta en QUIRO: no se crea otra`);
    lanzarPrimerError(validarDatosCuenta(d));
    if (estaVacio(d.correo)) throw new Error('Escriba el correo: ahí le llega el aviso para entrar a QUIRO.');
    const correo = R.validarCorreo(d.correo) || (buscarCuentaPorCorreo(cuentas, d.correo) ? 'Ese correo ya es de otra cuenta de QUIRO: revise la cédula.' : null);
    if (correo) throw new Error(correo);
    const cuentaId = `${PREFIJO_CUENTA_NUEVA}${cedula}`;
    // Paso 3b (Q4-2): el celular se guarda sin caracteres invisibles
    const nueva = { nombre: limpiar(d.nombre), cedula, telefono: R.normalizarCelular(d.telefono) || R.limpiarCelular(d.telefono), registroProfesional: '',
      correo: R.normalizarCorreo(d.correo), correoConfirmado: false };
    return { registradas: Object.assign({}, registradas, { [cuentaId]: nueva }), cuentaId };
  }

  // El mismo celular escrito distinto no es otro celular (§4.6): se compara en E.164, o limpio si alguno no la tiene.
  function esMismoCelular(a, b) {
    const na = R.normalizarCelular(a);
    const nb = R.normalizarCelular(b);
    return na !== null && nb !== null ? na === nb : R.limpiarCelular(a) === R.limpiarCelular(b);
  }

  // loop_034 (P3; D-133 (3)): desde Equipo se corrige solo el nombre. El celular lo cambia su dueño en «Mi cuenta», con un
  // código a su correo: si llega otro celular, lanza. Lo demás de la cuenta (correo, registro, huella) se conserva.
  function corregirCuenta(registradas, cuentas, cuentaId, datos) {
    if (typeof cuentaId !== 'string' || !Object.hasOwn(cuentas, cuentaId)) throw new Error(`La cuenta ${cuentaId} no existe`);
    const d = datos || {};
    if (estaVacio(d.nombre)) throw new Error('Escriba los nombres y apellidos.');
    const actual = cuentas[cuentaId];
    if (d.telefono !== undefined && !esMismoCelular(d.telefono, actual.telefono)) {
      throw new Error('El celular lo cambia cada persona en «Mi cuenta», con un código a su correo.');
    }
    const nombre = limpiar(d.nombre);
    const propia = registradas && Object.hasOwn(registradas, cuentaId) ? registradas[cuentaId] : actual;
    const corregida = Object.assign({}, propia, { nombre, cedula: actual.cedula, registroProfesional: actual.registroProfesional || '' });
    delete corregida.nombresAnteriores;
    // H3-1: el nombre que deja de usar se guarda (sin repetir) para seguir encontrando lo que firmó con él
    const anteriores = [...new Set(listarNombresDeCuenta(actual).slice(1).concat(actual.nombre))].filter((n) => n !== nombre);
    if (anteriores.length > 0) corregida.nombresAnteriores = anteriores;
    return Object.assign({}, registradas, { [cuentaId]: corregida });
  }

  // loop_034 (Q4-3, amenaza A7): lo que ve el equipo en sus movimientos. El celular sin números; correo y registro no
  // van (no son del equipo). El antes → después completo queda en la auditoría de la cuenta (cuenta.js).
  function describirCambiosCuenta(antes, despues) {
    const cambios = [];
    if (limpiar(antes.nombre) !== limpiar(despues.nombre)) cambios.push(`nombre «${limpiar(antes.nombre)}» → «${limpiar(despues.nombre)}»`);
    if (!esMismoCelular(antes.telefono, despues.telefono)) cambios.push('celular');
    return cambios.join('; ');
  }

  // El nombre que muestra el equipo es una copia del de la cuenta: se pone al día en las entradas de esa cuenta.
  function actualizarNombreEnEquipo(miembros, cuentaId, nombre) {
    return miembros.map((m) => (m.cuentaId === cuentaId ? Object.assign({}, m, { nombre }) : m));
  }

  // D-11: desde Equipo, solo los datos de un postgradista activo; tratantes y uno mismo, en «Mi cuenta».
  function puedeCorregirDatosMiembro(quien, miembro, hoy) {
    return puedeAdministrarEquipo(quien) && Boolean(miembro) && miembro.papel === 'postgradista' && !miembro.titular
      && estaActivo(miembro, hoy) && miembro.cuentaId !== quien.cuentaId;
  }

  function crearIdUnico(miembros, base) {
    if (!miembros.some((m) => m.id === base)) return base;
    let n = 2;
    while (miembros.some((m) => m.id === `${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  }

  function crearMiembro(miembros, cuenta, papel, hastaTexto, hoy, ajustes) {
    const desde = aTexto(hoy);
    const escrito = String(hastaTexto || '').trim();
    const hasta = escrito || proponerFinRotacion(desde, papel, ajustes);
    return {
      id: crearIdUnico(miembros, cuenta.cuentaId), cuentaId: cuenta.cuentaId, nombre: cuenta.nombre, papel, titular: false, responsable: false,
      desde, hasta, hastaPropuesto: !escrito && Boolean(hasta), bajaEl: null, ultimaEntrada: null, confirmoSigueEl: null, relevo: null,
    };
  }

  function lanzarPrimerError(errores) {
    const mensajes = Object.values(errores);
    if (mensajes.length) throw new Error(mensajes[0]);
  }

  function agregarMiembro(miembros, cuentas, datos, hoy, ajustes) {
    lanzarPrimerError(validarInvitacion(miembros, cuentas, datos, hoy, ajustes));
    return [...miembros, crearMiembro(miembros, buscarCuentaPorCedula(cuentas, datos.cedula), datos.papel, datos.hasta, hoy, ajustes)];
  }

  // ---------- Baja: cierra el acceso y no borra nada (C.6) ----------
  function validarBaja(miembros, id, modo, hoy) {
    const miembro = miembros.find((m) => m.id === id);
    if (!miembro) return 'No existe ese miembro del equipo.';
    if (miembro.bajaEl) return `${miembro.nombre} ya está de baja desde el ${fechaLegible(miembro.bajaEl)}.`;
    if (miembro.titular) return 'Al tratante titular no se lo da de baja: la lista es suya.';
    if (modo === 'autogestionada' && miembro.responsable && estaActivo(miembro, hoy)) {
      return 'Antes, comparta el acceso con quien llega: el relevo no se puede saltar.';
    }
    return null;
  }

  function darDeBaja(miembros, id, hoy) {
    buscarMiembro(miembros, id);
    return miembros.map((m) => (m.id === id ? Object.assign({}, m, { bajaEl: aTexto(hoy) }) : m));
  }

  // ---------- Responsable y lista solo para mirar (D-8, D-9) ----------
  function obtenerResponsable(miembros, modo, hoy) {
    if (!esClave(MODOS, modo)) throw new Error(`El modo «${modo}» no existe`);
    if (modo === 'dirigida') return miembros.find((m) => m.titular && estaActivo(m, hoy)) || null;
    return miembros.find((m) => m.responsable && estaActivo(m, hoy)) || null;
  }

  function calcularAccesoLista(miembros, modo, hoy) {
    const responsable = obtenerResponsable(miembros, modo, hoy);
    if (responsable) return { soloMirar: false, responsable, ultimoResponsable: null };
    const anteriores = miembros.filter((m) => (modo === 'dirigida' ? m.titular : m.responsable));
    const ultimo = anteriores.sort((a, b) => String(b.hasta || '').localeCompare(String(a.hasta || '')))[0] || null;
    return { soloMirar: true, responsable: null, ultimoResponsable: ultimo };
  }

  function pedirAcceso(pedidos, cuentaId, nombre, cuando) {
    if (pedidos.some((p) => p.cuentaId === cuentaId && !p.atendidoEl)) return pedidos;
    return [...pedidos, { cuentaId, nombre, cuando, atendidoEl: null }];
  }

  function atenderPedidos(pedidos, cuentaId, cuando) {
    return pedidos.map((p) => (p.cuentaId === cuentaId && !p.atendidoEl ? Object.assign({}, p, { atendidoEl: cuando }) : p));
  }

  // ---------- Relevo: «Compartir el acceso con quien llega», en un paso (C.5, D-59) ----------
  // loop_034 (§6.2 a §6.4; D-132): «cédula primero», como «Invitar». Con cuenta, se usa la suya; sin cuenta, se piden
  // nombre, celular y correo para crearla (sin SIN_CUENTA). ajustes: para el dígito verificador de una cédula sin cuenta.
  function validarRelevo(miembros, cuentas, datos, quien, hoy, ajustes) {
    const d = datos || {};
    const errores = {};
    const sale = miembros.find((m) => m.id === d.saleId);
    if (!sale) errores.saleId = 'Elija quién sale.';
    else if (sale.titular) errores.saleId = 'Del tratante titular no se hace relevo aquí: la lista es suya.';
    else if (sale.bajaEl) errores.saleId = `${sale.nombre} ya está de baja.`;
    else if (quien.causaSoloMirar === CAUSA_COBERTURA) errores.saleId = 'La lista está en solo lectura: nadie comparte el acceso hasta que vuelva a tener cobertura.';
    else if (quien.causaSoloMirar === CAUSA_CERRADA) errores.saleId = 'La lista se cerró: nadie comparte el acceso.';
    else if (quien.soloMirar && !quien.esTitular) errores.saleId = 'Mientras la lista está solo para mirar, el acceso lo comparte solo el tratante titular. Usted puede pedirlo.';
    else if (!quien.esTitular && quien.cuentaId !== sale.cuentaId) errores.saleId = 'El acceso lo comparte el tratante titular o quien sale.';
    const cuenta = estaVacio(d.cedula) ? null : buscarCuentaPorCedula(cuentas, d.cedula);
    if (estaVacio(d.cedula)) errores.cedula = 'Escriba la cédula de quien llega.';
    else if (!cuenta) Object.assign(errores, validarCedulaSinCuenta(cuentas, d, ajustes));
    else if (sale && cuenta.cuentaId === sale.cuentaId) errores.cedula = 'Quien llega tiene que ser otra persona, con su propia cuenta.';
    const hasta = validarFechaFinNueva(d.hasta, hoy);
    if (hasta) errores.hasta = hasta;
    return errores;
  }

  // Sigue exigiendo la cuenta de quien llega (§6.4): quien llama la crea antes con registrarCuentaNueva, nunca a medias.
  function compartirAcceso(miembros, cuentas, datos, quien, modo, hoy, ajustes) {
    lanzarPrimerError(validarRelevo(miembros, cuentas, datos, quien, hoy, ajustes));
    if (!esClave(MODOS, modo)) throw new Error(`El modo «${modo}» no existe`);
    const sale = buscarMiembro(miembros, datos.saleId);
    const cuenta = buscarCuentaPorCedula(cuentas, datos.cedula);
    if (!cuenta) throw new Error('Quien llega todavía no tiene su cuenta en QUIRO: se crea antes de compartir el acceso.');
    const cuando = aTexto(hoy);
    const pasaLaLista = modo === 'autogestionada' && sale.responsable;
    let lista = miembros.map((m) => (m.id === sale.id ? Object.assign({}, m, { relevo: { a: cuenta.cuentaId, cuando }, responsable: false }) : m));
    const yaEsta = lista.find((m) => m.cuentaId === cuenta.cuentaId && estaActivo(m, hoy));
    let llegaId;
    if (yaEsta) {
      llegaId = yaEsta.id;
      lista = lista.map((m) => (m.id === llegaId ? Object.assign({}, m, { responsable: m.responsable || pasaLaLista }) : m));
    } else {
      const nuevo = Object.assign(crearMiembro(lista, cuenta, 'postgradista', datos.hasta, hoy, ajustes), { responsable: pasaLaLista });
      llegaId = nuevo.id;
      lista = [...lista, nuevo];
    }
    return { miembros: lista, llegaId };
  }

  // ---------- Modo de gestión (C.1, D-56, D-59) ----------
  function validarCambioModo(actual, nuevo, quien, miembros, responsableId, hoy) {
    if (!quien || !quien.esTitular) return 'El modo lo cambia solo el tratante titular.';
    if (quien.causaSoloMirar === CAUSA_COBERTURA) return 'La lista está en solo lectura: el modo no se cambia hasta que vuelva a tener cobertura.';
    if (quien.causaSoloMirar === CAUSA_CERRADA) return 'La lista se cerró: el modo no se cambia.';
    if (!esClave(MODOS, nuevo)) return 'Elija el modo: dirigida por el tratante o autogestionada.';
    if (nuevo === actual) return `La lista ya es ${MODOS[nuevo].toLowerCase()}.`;
    if (nuevo === 'autogestionada') {
      const lleva = miembros.find((m) => m.id === responsableId);
      if (!lleva || lleva.papel !== 'postgradista' || !estaActivo(lleva, hoy)) return 'Elija qué postgradista activo la lleva.';
    }
    return null;
  }

  function aplicarModoAMiembros(miembros, nuevo, responsableId) {
    if (!esClave(MODOS, nuevo)) throw new Error(`El modo «${nuevo}» no existe`);
    return miembros.map((m) => Object.assign({}, m, { responsable: nuevo === 'autogestionada' && m.id === responsableId }));
  }

  const puedeAdministrarEquipo = (quien) => Boolean(quien && !quien.soloMirar && (quien.esTitular || quien.esResponsable));

  // H3 de la revisión (decisión del Director): con la lista solo para mirar, el acceso lo comparte solo el tratante
  // titular (los demás lo piden); antes, el titular o quien sale, si todavía no hizo su relevo (D-59).
  // loop_031 (§6.2): en solo lectura por cobertura nadie comparte el acceso, tampoco el titular (la salida es el plan).
  // loop_034 (§5.3): en una lista cerrada, tampoco
  function puedeCompartirAcceso(quien) {
    if (!quien || quien.causaSoloMirar === CAUSA_COBERTURA || quien.causaSoloMirar === CAUSA_CERRADA) return false;
    if (quien.esTitular) return true;
    if (quien.soloMirar) return false;
    return Boolean(quien.miembro && !quien.miembro.titular && !quien.miembro.relevo);
  }

  // ---------- H5 de la revisión: lo que se lee del guardado del navegador ----------
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const esFechaONula = (v) => v === null || v === undefined || Boolean(R.leerFechaTexto(v));
  const esMomento = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Boolean(R.leerMomentoTexto(v));
  const esCuenta = (cuentas, id) => typeof id === 'string' && Object.hasOwn(cuentas, id);

  // loop_035 (§5.1): bajaPor, opcional, solo 'administrador' (la baja que hizo quien administra el hospital: se puede revertir)
  const BAJA_POR_ADMINISTRADOR = 'administrador';
  function esMiembroValido(m, cuentas) {
    if (!esObjetoPlano(m) || typeof m.id !== 'string' || !esCuenta(cuentas, m.cuentaId) || !esClave(PAPELES, m.papel)) return false;
    if (!R.leerFechaTexto(m.desde) || ![m.hasta, m.bajaEl, m.ultimaEntrada, m.confirmoSigueEl].every(esFechaONula)) return false;
    if (Object.hasOwn(m, 'bajaPor') && m.bajaPor !== BAJA_POR_ADMINISTRADOR) return false;
    if (m.relevo === null || m.relevo === undefined) return true;
    return esObjetoPlano(m.relevo) && esCuenta(cuentas, m.relevo.a) && Boolean(R.leerFechaTexto(m.relevo.cuando));
  }

  const esPedidoValido = (p, cuentas) => esObjetoPlano(p) && esCuenta(cuentas, p.cuentaId) && esMomento(p.cuando)
    && (p.atendidoEl === null || p.atendidoEl === undefined || esMomento(p.atendidoEl));

  function esSesionesValidas(sesiones, cuentas) {
    if (!esObjetoPlano(sesiones)) return false;
    return Object.keys(sesiones).every((id) => esCuenta(cuentas, id) && Array.isArray(sesiones[id])
      && sesiones[id].every((s) => esObjetoPlano(s) && esClave(TIPOS_EQUIPO, s.tipo) && esMomento(s.desde)));
  }

  // loop_027 (§7): registro.cuentas leído del navegador. Ausente vale (un guardado de antes); lo demás se revisa entero.
  const esTextoConLetras = (v) => typeof v === 'string' && v.trim() !== '';
  // nombresAnteriores (paso 3b, H3-1) es opcional: un guardado de antes no lo trae.
  // loop_031 (Q6): telefonoConfirmado y registroPorValidar, booleanos u omitidos (ausente = falso).
  const esBooleanoOAusente = (v) => v === undefined || typeof v === 'boolean';
  // loop_034 (§3.6, §4.8; D-034-1, amenaza A1): la contraseña se guarda solo como huella PBKDF2-SHA-256 (sal de 16 bytes,
  // huella de 32, al menos 100 000 iteraciones). Un texto, o cualquier otra forma, hace inválida la cuenta (G7).
  const HUELLA = Object.freeze({ algoritmo: 'PBKDF2-SHA-256', iteracionesMinimas: 100000, bytesSal: 16, bytesHuella: 32 });
  const CLAVES_HUELLA = Object.freeze(['algoritmo', 'huella', 'iteraciones', 'sal']);
  function contarBytesBase64(texto) {
    if (typeof texto !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(texto) || texto.length % 4 !== 0) return -1;
    return (texto.length / 4) * 3 - (texto.endsWith('==') ? 2 : texto.endsWith('=') ? 1 : 0);
  }
  const esHuellaGuardadaValida = (h) => esObjetoPlano(h) && Object.keys(h).sort().join() === CLAVES_HUELLA.join()
    && h.algoritmo === HUELLA.algoritmo && Number.isInteger(h.iteraciones) && h.iteraciones >= HUELLA.iteracionesMinimas
    && contarBytesBase64(h.sal) === HUELLA.bytesSal && contarBytesBase64(h.huella) === HUELLA.bytesHuella;
  const esMomentoOAusente = (v) => v === undefined || esMomento(v);
  const esCorreoOAusente = (v) => v === undefined || (typeof v === 'string' && v.trim() !== '' && R.validarCorreo(v) === null);
  const esCuentaGuardadaValida = (c) => esObjetoPlano(c) && esTextoConLetras(c.nombre)
    && typeof c.cedula === 'string' && typeof c.telefono === 'string' && typeof c.registroProfesional === 'string'
    && (c.nombresAnteriores === undefined || (Array.isArray(c.nombresAnteriores) && c.nombresAnteriores.every(esTextoConLetras)))
    && esBooleanoOAusente(c.telefonoConfirmado) && esBooleanoOAusente(c.registroPorValidar)
    && esCorreoOAusente(c.correo) && esBooleanoOAusente(c.correoConfirmado) && esBooleanoOAusente(c.registroDeclarado)
    && (c.contrasena === undefined || esHuellaGuardadaValida(c.contrasena))
    && esMomentoOAusente(c.contrasenaCreadaEl) && esMomentoOAusente(c.contrasenaCambiadaEl);

  // Dos cuentas nuevas no pueden repetir la cédula: el id «c-<cédula>» es la clave del objeto y la cédula debe coincidir
  // con él (paso 3b, H3-5: por eso no hace falta otra revisión de repetidas).
  function esCuentasRegistradasValidas(registradas, catalogo) {
    if (registradas === undefined) return true;
    if (!esObjetoPlano(registradas)) return false;
    return Object.keys(registradas).every((id) => {
      const c = registradas[id];
      if (!esCuentaGuardadaValida(c)) return false;
      if (Object.hasOwn(catalogo, id)) return c.cedula === catalogo[id].cedula;
      const cedula = /^c-(\d+)$/.exec(id);
      return Boolean(cedula) && c.cedula === cedula[1] && !buscarCuentaPorCedula(catalogo, c.cedula);
    });
  }

  const esEntradaHistorialValida = (e) => esObjetoPlano(e) && typeof e.que === 'string' && e.que.trim() !== ''
    && typeof e.papel === 'string' && typeof e.nombre === 'string' && e.nombre.trim() !== '' && esMomento(e.cuando);

  // ---------- Cuenta: una sesión por tipo de equipo y aviso de equipo nuevo (C.8) ----------
  function registrarSesion(sesiones, tipo, momento) {
    if (!esClave(TIPOS_EQUIPO, tipo)) throw new Error(`El tipo de equipo «${tipo}» no existe`);
    const previa = sesiones.find((s) => s.tipo === tipo);
    const nueva = { tipo, desde: momento, equipoNuevo: !previa, reconocida: Boolean(previa) };
    return previa ? sesiones.map((s) => (s.tipo === tipo ? nueva : s)) : [...sesiones, nueva];
  }

  const cerrarSesion = (sesiones, tipo) => sesiones.filter((s) => s.tipo !== tipo);

  function nombrarSesion(tipo) {
    if (!esClave(SESION_DE, tipo)) throw new Error(`El tipo de equipo «${tipo}» no existe`);
    return SESION_DE[tipo];
  }

  // Lo que firmó una persona (C.8: sus acciones son visibles), de todas las fuentes; lo más reciente arriba.
  // nombres: todos los de su cuenta (listarNombresDeCuenta), porque cada firma lleva el nombre de ese momento.
  function listarAccionesDe(nombres, entradas) {
    if (!Array.isArray(nombres)) throw new Error('listarAccionesDe necesita la lista de nombres de la persona');
    return entradas.filter((e) => nombres.includes(e.nombre)).sort((a, b) => b.cuando.localeCompare(a.cuando));
  }

  const api = Object.freeze({
    PAPELES,
    MODOS,
    TIPOS_EQUIPO,
    CAUSA_COBERTURA,
    CAUSA_CERRADA,
    proponerFinRotacion,
    validarHasta,
    estaActivo,
    describirMiembro,
    describirUltimaEntrada,
    calcularAvisoRotacion,
    calcularAvisoSigue,
    confirmarQueSigue,
    listarInactivos,
    buscarCuentaPorCedula,
    esMismoCelular,
    buscarCuentaPorCorreo,
    buscarCuentaPorRegistro,
    esHuellaGuardadaValida,
    validarInvitacion,
    ESTADOS_CEDULA,
    describirCedulaEscrita,
    agregarMiembro,
    unirCuentas,
    validarDatosCuenta,
    registrarCuentaNueva,
    corregirCuenta,
    describirCambiosCuenta,
    actualizarNombreEnEquipo,
    puedeCorregirDatosMiembro,
    esCuentasRegistradasValidas,
    validarBaja,
    darDeBaja,
    obtenerResponsable,
    calcularAccesoLista,
    pedirAcceso,
    atenderPedidos,
    validarRelevo,
    compartirAcceso,
    validarCambioModo,
    aplicarModoAMiembros,
    puedeAdministrarEquipo,
    puedeCompartirAcceso,
    BAJA_POR_ADMINISTRADOR,
    esMiembroValido,
    esPedidoValido,
    esSesionesValidas,
    esEntradaHistorialValida,
    registrarSesion,
    cerrarSesion,
    nombrarSesion,
    listarAccionesDe,
    listarNombresDeCuenta,
  });

  raiz.QuiroEquipo = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
