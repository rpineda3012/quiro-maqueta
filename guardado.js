'use strict';
// Guardado de la maqueta en el navegador (decisión 17 de loop_016; decisión 1 de loop_022; §2 de
// DISENO_TABLAS_REFERENCIA.md): forma y versión del registro, sus validadores y la migración 4 → 5.
// - Versión 4 (loop_018): los validadores que vivían en app.js, movidos aquí SIN cambiar su regla.
// - Versión 5 (loop_022): tablas de referencia del hospital y de cada lista, vínculos «foto + vínculo» en pacientes,
//   autorizaciones, renglones y plantillas, y el CIE en el paciente.
// - Versión 6 (loop_025, §12.11): una capa NUEVA encima de la 5, que no cambia su regla: cirugías del hospital con su
//   especialidad, la lista l3, plantillas del hospital con su cirugía vinculada y «Cambios de esta tabla» de las
//   plantillas. Abre sin pérdida los guardados de la 5 (abrirGuardado) y su texto vuelve en respaldoV5.
// - loop_027: la 6 admite, opcionales, `cuentas` y los datos de contacto y alergias del paciente; un guardado de la 6 sin
//   ellos sigue valiendo: no hay migración.
// Nunca se migra basura: se valida la 4 antes, se migra sobre una copia y se valida la 5 después. Quien llama (app.js)
// guarda el texto de la 4 como respaldo antes de sobrescribir.
// Funciones puras (sin DOM ni localStorage): reciben la semilla de las tablas y los catálogos de datos.js.
// Navegador: globalThis.QuiroGuardado; Node: module.exports.

(function iniciarModuloGuardado(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const M = enNode ? require('./materiales.js') : raiz.QuiroMateriales;
  const A = enNode ? require('./ajustes.js') : raiz.QuiroAjustes;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const T = enNode ? require('./tablas_referencia.js') : raiz.QuiroTablas;
  const P = enNode ? require('./plantillas_hospital.js') : raiz.QuiroPlantillas;
  const C = enNode ? require('./cobertura.js') : raiz.QuiroCobertura;
  if (!R || !M || !A || !Q || !T || !P || !C) throw new Error('guardado.js necesita reglas.js, materiales.js, ajustes.js, equipo.js, tablas_referencia.js, plantillas_hospital.js y cobertura.js cargados antes');

  // VERSION es la que valida esRegistroValido (la 5): la capa 6 va encima, con VERSION_6; loop_031: la capa 7, encima de
  // la 6 sin cambiar su regla (listas creadas, pruebas y planes), con VERSION_ACTUAL.
  const VERSION = 5;
  const VERSION_ANTERIOR = 4;
  const VERSION_6 = 6;
  const VERSION_ACTUAL = 7;
  const CLAVE = 'quiro-maqueta-registro';
  const CLAVE_RESPALDO_V4 = 'quiro-maqueta-registro-v4';
  const CLAVE_RESPALDO_V5 = 'quiro-maqueta-registro-v5';
  const CLAVE_RESPALDO_V6 = 'quiro-maqueta-registro-v6';
  // H-QA4-5: el último texto descartado que no quedó respaldado como 4, 5 o 6 (ilegible, 7 inválida, otra versión).
  const CLAVE_RESPALDO_DESCARTADO = 'quiro-maqueta-registro-descartado';
  // Los guardados de la 4 y la 5 tenían estas listas; la 6 suma las del catálogo que falten (hoy l3).
  const LISTAS_HASTA_LA_VERSION_5 = Object.freeze(['l1', 'l2']);
  // Hasta la 5 todas las listas eran de traumatología: toda cirugía del hospital de un guardado viejo lo es.
  const ESPECIALIDAD_DE_LA_VERSION_5 = 'traumatologia';
  const VERSION_CIE_MIGRADA = 'cie10';
  const CATALOGOS_NECESARIOS = Object.freeze(['CUENTAS', 'LISTAS', 'HOSPITALES', 'CATALOGO_AJUSTES', 'PERSONAS']);
  // Firma de lo que no tenía firma en la versión 4 (un tipo local guardado solo como texto).
  const FIRMA_MIGRACION = Object.freeze({ papel: 'maqueta', nombre: 'Paso a la versión 5 del guardado' });
  const FIRMA_MIGRACION_V6 = Object.freeze({ papel: 'maqueta', nombre: 'Paso a la versión 6 del guardado' });

  const esObjetoPlano = (valor) => Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
  const esTextoNoVacio = (v) => typeof v === 'string' && v.trim() !== '';
  const esIdONulo = (v) => v === null || esTextoNoVacio(v);

  function exigirCatalogos(catalogos) {
    if (!esObjetoPlano(catalogos) || !CATALOGOS_NECESARIOS.every((c) => catalogos[c])) {
      throw new Error(`Faltan los catálogos del guardado: ${CATALOGOS_NECESARIOS.join(', ')}`);
    }
  }

  // H2 de loop_016 aplicada a todo el guardado: ninguna clave que pueda tocar el prototipo, en ningún nivel.
  function tieneClavesPeligrosas(valor) {
    if (Array.isArray(valor)) return valor.some(tieneClavesPeligrosas);
    if (!esObjetoPlano(valor)) return false;
    return R.tieneClavePeligrosa(valor) || Object.values(valor).some(tieneClavesPeligrosas);
  }

  // ---------- Versión 4 (los validadores de app.js de loop_018, sin cambiar su regla) ----------
  // Un papel solo vale si es una clave PROPIA de PERSONAS (H2 de la revisión de loop_016).
  const esPapelValido = (papel, catalogos) => typeof papel === 'string' && Object.hasOwn(catalogos.PERSONAS, papel);
  const tieneFechasCerradasValidas = (p, causas) => esObjetoPlano(p)
    && Array.isArray(p.fechasCerradas) && p.fechasCerradas.every((f) => R.esFechaCerradaValida(f, causas));

  // Lo común de una lista en las dos versiones; lo que cambia (tipos locales o tablas, y cada paciente) lo pone quien llama.
  const esListaComunValida = (lista, catalogos) => esObjetoPlano(lista)
    && Array.isArray(lista.pacientes)
    && Array.isArray(lista.fechasTentativas)
    && esObjetoPlano(lista.aprobaciones)
    && Array.isArray(lista.plantillas) && lista.plantillas.every(M.esPlantillaValida)
    && esObjetoPlano(lista.stock)
    && typeof lista.ultimaNovedad === 'string'
    && Number.isInteger(lista.siguienteNumero)
    && Array.isArray(lista.equipo) && lista.equipo.every((m) => Q.esMiembroValido(m, catalogos.CUENTAS))
    && Array.isArray(lista.equipoHistorial) && lista.equipoHistorial.every(Q.esEntradaHistorialValida)
    && Array.isArray(lista.pedidosAcceso) && lista.pedidosAcceso.every((p) => Q.esPedidoValido(p, catalogos.CUENTAS));

  const esListaV4Valida = (lista, catalogos) => esListaComunValida(lista, catalogos)
    && Array.isArray(lista.tiposLocales)
    && lista.pacientes.every((p) => tieneFechasCerradasValidas(p, R.CAUSAS));

  const sonPlantillasHospitalValidas = (todas, catalogos) => esObjetoPlano(todas)
    && Object.keys(todas).every((hid) => Object.hasOwn(catalogos.HOSPITALES, hid) && Array.isArray(todas[hid]) && todas[hid].every(M.esPlantillaValida));

  // Cada lista guardada tiene que ser una de las de los datos, y cada cambio de ajustes, uno del catálogo.
  // definiciones: las listas que esa versión tenía (loop_025: la 4 y la 5, solo LISTAS_HASTA_LA_VERSION_5).
  const esRaizValida = (g, version, catalogos, definiciones, esListaValida) => esObjetoPlano(g)
    && g.version === version
    && esPapelValido(g.papel, catalogos)
    && esObjetoPlano(g.listas)
    && definiciones.every((l) => Object.hasOwn(g.listas, l.id) && esListaValida(g.listas[l.id], l))
    && definiciones.some((l) => l.id === g.listaActiva)
    && Array.isArray(g.cambiosAjustes) && g.cambiosAjustes.every((c) => A.esCambioValido(c, catalogos.CATALOGO_AJUSTES))
    && sonPlantillasHospitalValidas(g.plantillasHospital, catalogos)
    && Q.esSesionesValidas(g.sesiones, catalogos.CUENTAS);

  const listarListasHastaLa5 = (catalogos) => catalogos.LISTAS.filter((l) => LISTAS_HASTA_LA_VERSION_5.includes(l.id));

  function esRegistroV4Valido(g, catalogos) {
    exigirCatalogos(catalogos);
    return esRaizValida(g, VERSION_ANTERIOR, catalogos, listarListasHastaLa5(catalogos), (lista) => esListaV4Valida(lista, catalogos));
  }

  // ---------- Versión 5 ----------
  const { esFirmaValida } = R; // la regla común de firma (M3 de la revisión)

  function esCieValido(cie) {
    if (cie === null) return true;
    return esObjetoPlano(cie) && esTextoNoVacio(cie.codigo) && typeof cie.version === 'string' && Object.hasOwn(T.VERSIONES_CIE, cie.version);
  }

  function esHojaV5Valida(hoja) {
    if (hoja === null || hoja === undefined) return true;
    if (!esObjetoPlano(hoja) || Object.hasOwn(hoja, 'cie10')) return false;
    if (!(hoja.correccion === null || esFirmaValida(hoja.correccion))) return false;
    return !Array.isArray(hoja.items) || hoja.items.every(M.esRenglonValido);
  }

  // Lo que la versión 4 no exigía (chequeo, materiales) sigue sin exigirse; lo nuevo de la 5 sí.
  function esPacienteV5Valido(p, motivos) {
    if (!tieneFechasCerradasValidas(p, motivos) || !esIdONulo(p.cirugiaId) || !esCieValido(p.cie)) return false;
    const autorizaciones = p.chequeo && Array.isArray(p.chequeo.autorizaciones) ? p.chequeo.autorizaciones : [];
    if (!autorizaciones.every((a) => esObjetoPlano(a) && esIdONulo(a.tipoId))) return false;
    return esHojaV5Valida(p.materiales ? p.materiales.hoja : null);
  }

  // Las fechas cerradas se validan con TODOS los motivos del hospital de la lista (también los retirados: lo viejo).
  function esListaV5Valida(lista, definicion, tablasHospital, catalogos) {
    if (!esListaComunValida(lista, catalogos) || Object.hasOwn(lista, 'tiposLocales') || !T.esTablasListaValidas(lista.tablas)) return false;
    const motivos = T.resolverTabla('motivos', tablasHospital[definicion.hospitalId], null);
    return lista.pacientes.every((p) => esPacienteV5Valido(p, motivos));
  }

  function sonTablasHospitalValidas(tablasHospital, catalogos) {
    if (!esObjetoPlano(tablasHospital)) return false;
    const hospitales = Object.keys(catalogos.HOSPITALES);
    return Object.keys(tablasHospital).every((h) => Object.hasOwn(catalogos.HOSPITALES, h))
      && hospitales.every((h) => Object.hasOwn(tablasHospital, h) && T.esTablasHospitalValidas(tablasHospital[h]));
  }

  function esRegistroValido(g, catalogos) {
    exigirCatalogos(catalogos);
    if (!esObjetoPlano(g) || tieneClavesPeligrosas(g) || !sonTablasHospitalValidas(g.tablasHospital, catalogos)) return false;
    return esRaizValida(g, VERSION, catalogos, listarListasHastaLa5(catalogos), (lista, definicion) => esListaV5Valida(lista, definicion, g.tablasHospital, catalogos));
  }

  // ---------- Migración 4 → 5 (§2) ----------
  const copiarProfundo = (valor) => JSON.parse(JSON.stringify(valor));

  // Por nombre, sin tildes ni mayúsculas: primero lo de la lista, luego lo del hospital. El texto no se toca.
  function vincularPorNombre(visibles, nombre) {
    const enLista = visibles.filter((e) => e.nivel === 'lista');
    const elemento = T.buscarPorNombre(enLista, nombre) || T.buscarPorNombre(visibles, nombre);
    return elemento ? elemento.id : null;
  }

  // La firma va al historial de la tabla: tiene que valer como firma de tabla (con hora); si no, firma el paso a la 5.
  function leerTipoLocal(tipo, lista) {
    const firmaMigracion = Object.assign({ cuando: lista.ultimaNovedad }, FIRMA_MIGRACION);
    if (typeof tipo === 'string') return { nombre: tipo, firma: firmaMigracion };
    const t = esObjetoPlano(tipo) ? tipo : {};
    const firma = { papel: t.papel, nombre: t.nombreFirma, cuando: t.cuando };
    return { nombre: t.nombre, firma: T.esFirmaDeTablaValida(firma) ? firma : firmaMigracion };
  }

  // Constancia de lo que se ajustó del nombre para que entrara a la tabla (H1 de la revisión).
  function describirAjusteNombre({ recortado, sinCaracteresNoValidos }) {
    const ajustes = [sinCaracteresNoValidos && 'se quitaron caracteres no válidos', recortado && `se recortó a ${T.MAXIMO_LETRAS_NOMBRE} letras`].filter(Boolean);
    if (ajustes.length === 0) return '';
    return `. Para entrar a la tabla su nombre se ajustó (${ajustes.join(' y ')}); el texto completo sigue en cada paciente y en el respaldo de la versión 4`;
  }

  // Cada tipo local pasa a la tabla de cirugías de la lista, con su firma; uno vacío o que ya está (en el hospital o
  // repetido) no se duplica: los pacientes que lo usan se vinculan al que ya está. La versión 4 aceptaba cualquier
  // nombre no vacío: el que la tabla no acepta tal cual (más de 120 letras, caracteres de control) entra ajustado y con
  // constancia; el texto de los pacientes no se toca (H1 de la revisión).
  function migrarTiposLocales(lista, listaId, tablasHospital) {
    let tabla = T.crearTablaVacia();
    (lista.tiposLocales || []).forEach((crudo) => {
      const { nombre: escrito, firma } = leerTipoLocal(crudo, lista);
      const ajuste = T.ajustarNombreElemento(escrito);
      const { nombre } = ajuste;
      const choques = T.resolverTabla('cirugias', tablasHospital, { cirugias: tabla });
      if (nombre === '' || T.buscarPorNombre(choques, nombre)) return;
      tabla = T.agregarElemento(tabla, 'cirugias', listaId, { nombre }, firma, 'manual').tabla;
      const ultima = tabla.historial.length - 1;
      const que = `Se creó «${nombre}» (tipo local de antes de la versión 5)${describirAjusteNombre(ajuste)}`;
      tabla.historial[ultima] = Object.assign({}, tabla.historial[ultima], { que });
    });
    return tabla;
  }

  function migrarPaciente(p, visibles) {
    if (!esObjetoPlano(p)) return;
    // Si el tipo local entró ajustado, el paciente (con el texto de antes) se vincula por el nombre ajustado.
    p.cirugiaId = vincularPorNombre(visibles.cirugias, p.cirugia) || vincularPorNombre(visibles.cirugias, T.ajustarNombreElemento(p.cirugia).nombre);
    const autorizaciones = p.chequeo && Array.isArray(p.chequeo.autorizaciones) ? p.chequeo.autorizaciones : [];
    autorizaciones.forEach((a) => { a.tipoId = vincularPorNombre(visibles.tiposExamen, a.quien); });
    const hoja = p.materiales ? p.materiales.hoja : null;
    const cie = hoja && typeof hoja.cie10 === 'string' ? hoja.cie10.trim() : '';
    p.cie = cie === '' ? null : { codigo: cie, version: VERSION_CIE_MIGRADA };
    if (!esObjetoPlano(hoja)) return;
    delete hoja.cie10;
    hoja.correccion = null;
    (Array.isArray(hoja.items) ? hoja.items : []).forEach((m) => {
      m.materialId = vincularPorNombre(visibles.materiales, m.nombre);
      m.propuesta = null;
    });
  }

  function vincularPlantillas(plantillas, materiales) {
    (plantillas || []).forEach((pl) => (pl.items || []).forEach((m) => { m.materialId = vincularPorNombre(materiales, m.nombre); }));
  }

  function migrarDe4a5(g, semilla, catalogos) {
    exigirCatalogos(catalogos);
    if (!esObjetoPlano(g) || g.version !== VERSION_ANTERIOR) throw new Error('Solo se migra un guardado de la versión 4');
    const copia = copiarProfundo(g);
    const tablasHospital = Object.fromEntries(Object.keys(catalogos.HOSPITALES).map((h) => [h, T.crearTablasIniciales(semilla, h)]));
    // Las listas que la 4 tenía y, además, toda lista del catálogo que venga en lo leído (así app.js sigue armando con
    // esta migración el registro nuevo, que ya trae l3).
    const definiciones = catalogos.LISTAS.filter((l) => LISTAS_HASTA_LA_VERSION_5.includes(l.id) || (esObjetoPlano(copia.listas) && Object.hasOwn(copia.listas, l.id)));
    definiciones.forEach((definicion) => {
      const lista = copia.listas[definicion.id];
      const delHospital = tablasHospital[definicion.hospitalId];
      const tablas = Object.assign(T.crearTablasListaVacias(), { cirugias: migrarTiposLocales(lista, definicion.id, delHospital) });
      delete lista.tiposLocales;
      lista.tablas = tablas;
      const visibles = Object.fromEntries(['cirugias', 'tiposExamen', 'materiales'].map((tipo) => [tipo, T.resolverTabla(tipo, delHospital, tablas)]));
      lista.pacientes.forEach((p) => migrarPaciente(p, visibles));
      vincularPlantillas(lista.plantillas, visibles.materiales);
    });
    Object.keys(copia.plantillasHospital).forEach((h) => vincularPlantillas(copia.plantillasHospital[h], T.resolverTabla('materiales', tablasHospital[h], null)));
    copia.tablasHospital = tablasHospital;
    copia.version = VERSION;
    return copia;
  }

  // ---------- Leer lo guardado (lo usa app.js al abrir) ----------
  // Si lo leído tenía versión 4, su texto vuelve SIEMPRE en respaldoV4 (también si se descarta): app.js lo respalda antes
  // de escribir nada de la 5 (H1 de la revisión: una versión 4 jamás se pierde en silencio).
  // Paso 6b (D1): todo descarte nombra su motivo; lo que se abre o no existe lleva motivo null.
  const MOTIVOS_DESCARTE = Object.freeze({
    ILEGIBLE: 'el texto no es JSON',
    FORMA_AJENA: 'no es un objeto',
    VERSION_AJENA: 'versión desconocida',
    V5_INVALIDA: 'la versión 5 no pasa la validación',
    V4_INVALIDA: 'la versión 4 no pasa la validación',
    V4_NO_MIGRABLE: 'la versión 4 no se pudo migrar',
    ERROR: 'error al validar',
    // loop_025: los de la capa 6
    V6_INVALIDA: 'la versión 6 no pasa la validación',
    V5_NO_MIGRABLE: 'la versión 5 no se pudo migrar',
    // loop_031: los de la capa 7
    V7_INVALIDA: 'la versión 7 no pasa la validación',
    V6_NO_MIGRABLE: 'la versión 6 no se pudo migrar',
  });
  const resultado = (registro, migrado, descartado, respaldoV4, motivo = null) => ({ registro, migrado, descartado, respaldoV4, motivo });
  const descartar = (motivo, respaldoV4 = null) => resultado(null, false, true, respaldoV4, motivo);

  function interpretarGuardado(guardado, texto, semilla, catalogos) {
    if (!esObjetoPlano(guardado)) return descartar(MOTIVOS_DESCARTE.FORMA_AJENA);
    if (guardado.version === VERSION) {
      return esRegistroValido(guardado, catalogos) ? resultado(guardado, false, false, null) : descartar(MOTIVOS_DESCARTE.V5_INVALIDA);
    }
    if (guardado.version !== VERSION_ANTERIOR) return descartar(MOTIVOS_DESCARTE.VERSION_AJENA);
    if (tieneClavesPeligrosas(guardado) || !esRegistroV4Valido(guardado, catalogos)) return descartar(MOTIVOS_DESCARTE.V4_INVALIDA, texto);
    let migrado = null;
    try {
      migrado = migrarDe4a5(guardado, semilla, catalogos);
    } catch (error) {
      // Una versión 4 válida que igual no se deja migrar (p. ej. una lista con la última novedad ilegible y un tipo local
      // sin firma): se descarta con aviso, y su texto vuelve para que app.js lo respalde y no lo sobrescriba.
      return descartar(MOTIVOS_DESCARTE.V4_NO_MIGRABLE, texto);
    }
    return esRegistroValido(migrado, catalogos) ? resultado(migrado, true, false, texto) : descartar(MOTIVOS_DESCARTE.V4_NO_MIGRABLE, texto);
  }

  // Los argumentos faltantes son un error de quien llama y sí lanzan; lo leído del navegador, nunca.
  function leerGuardado(texto, semilla, catalogos) {
    if (!semilla) throw new Error('Falta la semilla de las tablas de referencia');
    exigirCatalogos(catalogos);
    if (texto === null || texto === undefined || texto === '') return resultado(null, false, false, null);
    let guardado = null;
    try {
      guardado = JSON.parse(texto);
    } catch (error) {
      return descartar(MOTIVOS_DESCARTE.ILEGIBLE); // ilegible: no se sabe su versión, se descarta como hasta ahora
    }
    try {
      return interpretarGuardado(guardado, texto, semilla, catalogos);
    } catch (error) {
      // D1: un error al validar (p. ej. el desborde de pila de un valor anidado miles de niveles) es «no se pudo leer»;
      // si declaraba versión 4, su texto vuelve igual para respaldarlo y no sobrescribirlo (§5.8).
      const eraV4 = esObjetoPlano(guardado) && guardado.version === VERSION_ANTERIOR;
      return descartar(`${MOTIVOS_DESCARTE.ERROR}: ${error && error.name ? error.name : 'Error'}`, eraV4 ? texto : null);
    }
  }

  // ---------- Versión 6 (loop_025, §12.11): capa nueva encima de la 5 ----------
  function exigirCatalogosV6(catalogos) {
    exigirCatalogos(catalogos);
    if (!esObjetoPlano(catalogos.ESPECIALIDADES)) throw new Error('Faltan los catálogos del guardado: ESPECIALIDADES');
  }

  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));

  // loop_027 (§7 de DISENO_ALERTA_FICHA_EQUIPO.md): la 6 admite, opcionales, `cuentas` y los datos de contacto y alergias
  // del paciente; un guardado de la 6 sin ellos sigue valiendo: no hay migración (D-9). La 5 no cambia: esto se valida
  // solo en la 6.
  const esTextoOAusente = (v) => v === undefined || typeof v === 'string';
  const sonDatosContactoValidos = (p) => [p.telefono, p.telefonoFamiliar, p.alergias].every(esTextoOAusente);
  // loop_029 (§9, D-L10): el lado y el último cambio de lado de la hoja se validan en la 6, sin subir la versión. Un lado
  // ajeno («D») no se abre: nunca se muestra una abreviatura (A6).
  const sonDatosLadoValidos = (p) => (p.lado === undefined || p.lado === '' || R.esLadoValido(p.lado))
    && M.esCambioLadoValido(p.materiales && p.materiales.hoja ? p.materiales.hoja.cambioLado : undefined);

  function esRegistroV6Valido(g, catalogos) {
    exigirCatalogosV6(catalogos);
    return esCapa6Valida(g, catalogos, VERSION_6, catalogos.LISTAS);
  }

  // loop_031 (§7): la regla de la 6, con la versión y las definiciones de listas como parámetros (sin cambiarla): la 7 la
  // usa con las listas del catálogo más las creadas.
  function esCapa6Valida(g, catalogos, version, definiciones) {
    if (!esObjetoPlano(g) || tieneClavesPeligrosas(g) || !sonTablasHospitalValidas(g.tablasHospital, catalogos)) return false;
    const hospitales = Object.keys(catalogos.HOSPITALES);
    if (!hospitales.every((h) => T.sonCirugiasDelHospitalValidas(g.tablasHospital[h].cirugias, catalogos.ESPECIALIDADES))) return false;
    if (!esObjetoPlano(g.plantillasHospital) || !hospitales.every((h) => P.sonPlantillasHospitalValidas(g.plantillasHospital[h], h))) return false;
    const historial = g.historialPlantillasHospital;
    if (!tieneLasClaves(historial, hospitales) || !hospitales.every((h) => P.esHistorialValido(historial[h]))) return false;
    if (!Q.esCuentasRegistradasValidas(g.cuentas, catalogos.CUENTAS)) return false;
    // Un miembro, un pedido de acceso o una sesión con una cuenta creada al invitar vale: se valida contra la unión.
    const conCuentas = Object.assign({}, catalogos, { CUENTAS: Q.unirCuentas(catalogos.CUENTAS, g.cuentas) });
    return esRaizValida(g, version, conCuentas, definiciones, (lista, definicion) => esListaV5Valida(lista, definicion, g.tablasHospital, conCuentas)
      && lista.pacientes.every((p) => sonDatosContactoValidos(p) && sonDatosLadoValidos(p)));
  }

  // La firma de lo que agrega el paso a la 6: la novedad más reciente de las listas de ese hospital.
  function firmarPasoA6(listas) {
    const cuando = listas.map((l) => l.ultimaNovedad).filter((c) => typeof c === 'string' && T.esFirmaDeTablaValida({ papel: 'x', nombre: 'x', cuando: c })).sort().pop();
    if (!cuando) throw new Error('Ninguna lista del hospital tiene una última novedad legible para firmar el paso a la versión 6');
    return Object.assign({ cuando }, FIRMA_MIGRACION_V6);
  }

  const crearEntradaV6 = (que, firma) => R.crearEntradaHistorial(que, firma, R.leerMomentoTexto(firma.cuando));
  const vincularEnHospital = (visibles, nombre) => (T.buscarPorNombre(visibles, nombre) || { id: null }).id;
  const numeroDePlantilla = (id, h) => (typeof id === 'string' && new RegExp(`^ph-${h}-(\\d+)$`).test(id) ? Number(id.slice(`ph-${h}-`.length)) : 0);

  // Paso 3: lo de fábrica de la base que no esté por nombre (choque del §6: el hospital y sus listas), con id siguiente.
  function sumarSemillaNueva(tablas, tipo, baseTablas, listas, firma) {
    const tabla = tablas[tipo];
    const choques = T.armarChoques(tipo, tablas, listas.map((l) => l.tablas));
    const agregados = [];
    baseTablas[tipo].elementos.forEach((e) => {
      if (T.buscarPorNombre([...choques, ...agregados], e.nombre)) return;
      const nuevo = Object.assign(copiarProfundo(e), { id: `${T.TABLAS[tipo].prefijo}-${firma.hospitalId}-${tabla.siguiente}`, estado: 'activo', origen: 'semilla', retiro: null });
      tabla.elementos.push(nuevo);
      tabla.siguiente += 1;
      agregados.push(nuevo);
    });
    if (agregados.length) tabla.historial.push(crearEntradaV6(`Al pasar a la versión 6 del guardado se agregaron de fábrica: ${agregados.map((e) => e.nombre).join(', ')}`, firma.firma));
  }

  // Pasos 4 a 6 de un hospital: vínculo de cada plantilla con su cirugía y los ejemplos que falten.
  function migrarPlantillasDe(copia, h, base, firma) {
    const cirugias = T.resolverTabla('cirugias', copia.tablasHospital[h], null);
    const materiales = T.resolverTabla('materiales', copia.tablasHospital[h], null);
    const plantillas = ((esObjetoPlano(copia.plantillasHospital) && copia.plantillasHospital[h]) || []).map((p) => Object.assign({}, p, { cirugiaId: vincularEnHospital(cirugias, p.cirugia) }));
    const agregadas = [];
    ((base.plantillasHospital && base.plantillasHospital[h]) || []).forEach((p) => {
      const cirugiaId = vincularEnHospital(cirugias, p.cirugia);
      if (!cirugiaId || plantillas.some((x) => R.normalizarTexto(x.nombre) === R.normalizarTexto(p.nombre))) return;
      const id = `ph-${h}-${plantillas.reduce((n, x) => Math.max(n, numeroDePlantilla(x.id, h)), 0) + 1}`;
      const items = (p.items || []).map((m) => Object.assign({}, m, { materialId: vincularEnHospital(materiales, m.nombre) }));
      plantillas.push(Object.assign(copiarProfundo(p), { id, cirugia: T.buscarElemento(cirugias, cirugiaId).nombre, cirugiaId, items }));
      agregadas.push(p.nombre);
    });
    copia.plantillasHospital[h] = plantillas;
    copia.historialPlantillasHospital[h] = agregadas.length
      ? [crearEntradaV6(`Al pasar a la versión 6 del guardado se agregaron las plantillas de ejemplo: ${agregadas.join(', ')}`, firma)] : [];
  }

  // base: un registro NUEVO de la versión 5 armado con los datos inventados (lo que trae la 6 que la 5 no tenía). No se muta.
  function migrarDe5a6(g, base, catalogos) {
    exigirCatalogosV6(catalogos);
    if (!esObjetoPlano(g) || g.version !== VERSION) throw new Error('Solo se migra a la versión 6 un guardado de la versión 5');
    if (!esObjetoPlano(base) || !esObjetoPlano(base.listas) || !esObjetoPlano(base.tablasHospital)) throw new Error('Falta la base: un registro nuevo de la versión 5');
    const copia = copiarProfundo(g);
    // 1. Listas que falten, con los cambios de ajustes de esa lista (l3 nace dirigida por su titular, D-56; sin eso quedaría
    //    autogestionada sin responsable, solo para mirar). Lo de las listas que ya estaban no se toca.
    catalogos.LISTAS.forEach((l) => {
      if (Object.hasOwn(copia.listas, l.id) || !Object.hasOwn(base.listas, l.id)) return;
      copia.listas[l.id] = copiarProfundo(base.listas[l.id]);
      const suyos = (Array.isArray(base.cambiosAjustes) ? base.cambiosAjustes : []).filter((c) => c && c.nivel === 'lista' && c.nivelId === l.id);
      copia.cambiosAjustes = [...copia.cambiosAjustes, ...copiarProfundo(suyos)];
    });
    if (!esObjetoPlano(copia.plantillasHospital)) copia.plantillasHospital = {};
    copia.historialPlantillasHospital = {};
    Object.keys(catalogos.HOSPITALES).forEach((h) => {
      const tablas = copia.tablasHospital[h];
      tablas.cirugias.elementos = tablas.cirugias.elementos.map((e) => (e.especialidadId === undefined ? Object.assign({}, e, { especialidadId: ESPECIALIDAD_DE_LA_VERSION_5 }) : e)); // 2.
      const listas = catalogos.LISTAS.filter((l) => l.hospitalId === h && Object.hasOwn(copia.listas, l.id)).map((l) => copia.listas[l.id]);
      const firma = firmarPasoA6(listas);
      ['cirugias', 'materiales'].forEach((tipo) => sumarSemillaNueva(tablas, tipo, base.tablasHospital[h], listas, { hospitalId: h, firma })); // 3.
      migrarPlantillasDe(copia, h, base, firma); // 4 a 6.
    });
    copia.version = VERSION_6; // 7.
    return copia;
  }

  // ---------- Abrir lo guardado (lo usa app.js al arrancar): matriz cerrada de §12.11 ----------
  const MOTIVOS = MOTIVOS_DESCARTE;
  const resultado6 = (registro, extra) => Object.assign({ registro, migrado: false, descartado: false, respaldoV4: null, respaldoV5: null, respaldoDescartado: null, motivo: null, desde: null }, extra);
  const descartar6 = (motivo, extra) => resultado6(null, Object.assign({ descartado: true, motivo }, extra));

  function pasarA6(v5, extra, catalogos, crearBase) {
    let migrado = null;
    try {
      migrado = migrarDe5a6(v5, crearBase(), catalogos);
    } catch (error) {
      return descartar6(MOTIVOS.V5_NO_MIGRABLE, extra);
    }
    return esRegistroV6Valido(migrado, catalogos) ? resultado6(migrado, Object.assign({ migrado: true }, extra)) : descartar6(MOTIVOS.V5_NO_MIGRABLE, extra);
  }

  function interpretarV6(leido, texto, semilla, catalogos, crearBase) {
    if (!esObjetoPlano(leido)) return descartar6(MOTIVOS.FORMA_AJENA);
    const desde = Number.isInteger(leido.version) ? leido.version : null;
    if (leido.version === VERSION_6) {
      return esRegistroV6Valido(leido, catalogos) ? resultado6(leido, { desde }) : descartar6(MOTIVOS.V6_INVALIDA, { desde });
    }
    if (leido.version === VERSION) {
      const extra = { respaldoV5: texto, desde };
      if (tieneClavesPeligrosas(leido) || !esRegistroValido(leido, catalogos)) return descartar6(MOTIVOS.V5_INVALIDA, extra);
      return pasarA6(leido, extra, catalogos, crearBase);
    }
    if (leido.version === VERSION_ANTERIOR) {
      const v5 = leerGuardado(texto, semilla, catalogos);
      const extra = { respaldoV4: texto, desde };
      if (v5.descartado) return descartar6(v5.motivo, extra);
      return pasarA6(v5.registro, extra, catalogos, crearBase);
    }
    return descartar6(MOTIVOS.VERSION_AJENA, { desde });
  }

  // Lo descartado que no vuelve como respaldo de la 4 o la 5 vuelve en respaldoDescartado (H-QA4-5): app.js lo guarda aparte
  // antes de la primera escritura. No cambia qué se abre ni qué se descarta.
  function sumarRespaldoDescartado(r, texto) {
    const sinRespaldo = r.descartado && r.respaldoV4 === null && r.respaldoV5 === null;
    return sinRespaldo ? Object.assign(r, { respaldoDescartado: texto }) : r;
  }

  // → { registro, migrado, descartado, respaldoV4, respaldoV5, respaldoDescartado, motivo, desde }. Nunca lanza por lo
  // leído (§5.9); sí lanza si faltan la semilla, los catálogos o crearBase (función que arma la base; se llama solo si hay
  // que migrar). Lo leído de la 4 o la 5 devuelve su texto en su respaldo también si se descarta: app.js lo guarda y no lo
  // pisa; lo demás descartado vuelve en respaldoDescartado.
  // loop_031: la capa 6 conserva su función (abrirHastaV6) y su regla; abrirGuardado (capa 7) la usa por debajo.
  function abrirHastaV6(texto, semilla, catalogos, crearBase) {
    if (!semilla) throw new Error('Falta la semilla de las tablas de referencia');
    exigirCatalogosV6(catalogos);
    if (typeof crearBase !== 'function') throw new Error('Falta crearBase: la función que arma un registro nuevo de la versión 5');
    return sumarRespaldoDescartado(interpretarTexto(texto, semilla, catalogos, crearBase), texto);
  }

  // ---------- Versión 7 (loop_031, DISENO_ALTA_Y_PLAN.md §7): listas creadas en el alta, pruebas y planes ----------
  const esIdListaCreada = (id) => typeof id === 'string' && /^n\d+$/.test(id);
  const esFechaTexto = (v) => typeof v === 'string' && Boolean(R.leerFechaTexto(v));

  function sonListasCreadasValidas(creadas, catalogos, cuentas) {
    if (!Array.isArray(creadas)) return false;
    const ids = creadas.map((l) => (esObjetoPlano(l) ? l.id : null));
    if (new Set(ids).size !== ids.length) return false;
    return creadas.every((l) => esObjetoPlano(l) && esIdListaCreada(l.id) && !catalogos.LISTAS.some((d) => d.id === l.id)
      && esTextoNoVacio(l.nombre) && typeof l.hospitalId === 'string' && Object.hasOwn(catalogos.HOSPITALES, l.hospitalId)
      && typeof l.especialidadId === 'string' && Object.hasOwn(catalogos.ESPECIALIDADES, l.especialidadId)
      && typeof l.titularId === 'string' && Object.hasOwn(cuentas, l.titularId) && typeof l.creadaPor === 'string' && Object.hasOwn(cuentas, l.creadaPor)
      && esFechaTexto(l.creadaEl) && (l.titularAceptoEl === null || esFechaTexto(l.titularAceptoEl)));
  }

  function esRegistroV7Valido(g, catalogos) {
    exigirCatalogosV6(catalogos);
    if (!esObjetoPlano(g) || g.version !== VERSION_ACTUAL || tieneClavesPeligrosas(g)) return false;
    if (!Q.esCuentasRegistradasValidas(g.cuentas, catalogos.CUENTAS)) return false;
    const cuentas = Q.unirCuentas(catalogos.CUENTAS, g.cuentas);
    if (!sonListasCreadasValidas(g.listasCreadas, catalogos, cuentas)) return false;
    const definiciones = [...catalogos.LISTAS, ...g.listasCreadas];
    const ids = definiciones.map((l) => l.id);
    if (!esObjetoPlano(g.listas) || !Object.keys(g.listas).every((id) => ids.includes(id))) return false;
    if (!C.esPruebasValidas(g.pruebas, cuentas, ids) || !C.esPlanesValidos(g.planes, cuentas)) return false;
    return esCapa6Valida(g, catalogos, VERSION_ACTUAL, definiciones);
  }

  // coberturaInicial = { pruebas, planes } (la arma app.js con los datos inventados y hoy). Nada se borra.
  function migrarDe6a7(g, coberturaInicial, catalogos) {
    exigirCatalogosV6(catalogos);
    if (!esObjetoPlano(g) || g.version !== VERSION_6) throw new Error('Solo se migra a la versión 7 un guardado de la versión 6');
    if (!esObjetoPlano(coberturaInicial)) throw new Error('Falta la cobertura inicial: pruebas y planes');
    const copia = copiarProfundo(g);
    copia.listasCreadas = [];
    copia.pruebas = copiarProfundo(coberturaInicial.pruebas || {});
    copia.planes = copiarProfundo(coberturaInicial.planes || {});
    copia.version = VERSION_ACTUAL;
    return copia;
  }

  const resultado7 = (r, extra) => Object.assign({ respaldoV6: null }, r, extra);

  function pasarA7(r6, texto, catalogos, crearCobertura) {
    const respaldoV6 = r6.desde === VERSION_6 ? texto : null;
    if (r6.descartado) {
      // Una 6 que no se abre se respalda en su clave y no se pisa (como la 4 y la 5): no va a respaldoDescartado
      return resultado7(r6, respaldoV6 ? { respaldoV6, respaldoDescartado: null } : {});
    }
    if (r6.registro === null) return resultado7(r6);
    let migrado = null;
    try {
      migrado = migrarDe6a7(r6.registro, crearCobertura(), catalogos);
    } catch (error) {
      return resultado7(descartar6(MOTIVOS.V6_NO_MIGRABLE, { desde: r6.desde, respaldoV4: r6.respaldoV4, respaldoV5: r6.respaldoV5 }), { respaldoV6 });
    }
    if (!esRegistroV7Valido(migrado, catalogos)) {
      return resultado7(descartar6(MOTIVOS.V6_NO_MIGRABLE, { desde: r6.desde, respaldoV4: r6.respaldoV4, respaldoV5: r6.respaldoV5 }), { respaldoV6 });
    }
    return resultado7(r6, { registro: migrado, migrado: true, respaldoV6 });
  }

  function leerVersion(texto) {
    try {
      const leido = JSON.parse(texto);
      return esObjetoPlano(leido) ? { leido, version: leido.version } : { leido, version: null };
    } catch (error) {
      return { leido: null, version: null };
    }
  }

  // → { registro, migrado, descartado, respaldoV4, respaldoV5, respaldoV6, respaldoDescartado, motivo, desde }. Nunca lanza
  // por lo leído; sí lanza si faltan la semilla, los catálogos, crearBase o crearCobertura (se llama solo si hay que migrar).
  function abrirGuardado(texto, semilla, catalogos, crearBase, crearCobertura) {
    if (!semilla) throw new Error('Falta la semilla de las tablas de referencia');
    exigirCatalogosV6(catalogos);
    if (typeof crearBase !== 'function') throw new Error('Falta crearBase: la función que arma un registro nuevo de la versión 5');
    if (typeof crearCobertura !== 'function') throw new Error('Falta crearCobertura: la función que arma las pruebas y los planes iniciales');
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_ACTUAL) return pasarA7(abrirHastaV6(texto, semilla, catalogos, crearBase), texto, catalogos, crearCobertura);
    const extra = { desde: VERSION_ACTUAL, respaldoDescartado: texto };
    try {
      return esRegistroV7Valido(leido, catalogos) ? resultado7(resultado6(leido, { desde: VERSION_ACTUAL })) : resultado7(descartar6(MOTIVOS.V7_INVALIDA, extra));
    } catch (error) {
      return resultado7(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra));
    }
  }

  function interpretarTexto(texto, semilla, catalogos, crearBase) {
    if (texto === null || texto === undefined || texto === '') return resultado6(null);
    let leido = null;
    try {
      leido = JSON.parse(texto);
    } catch (error) {
      return descartar6(MOTIVOS.ILEGIBLE);
    }
    try {
      return interpretarV6(leido, texto, semilla, catalogos, crearBase);
    } catch (error) {
      const version = esObjetoPlano(leido) ? leido.version : null;
      const extra = { desde: Number.isInteger(version) ? version : null };
      if (version === VERSION_ANTERIOR) extra.respaldoV4 = texto;
      if (version === VERSION) extra.respaldoV5 = texto;
      return descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra);
    }
  }

  const api = Object.freeze({
    VERSION,
    VERSION_ANTERIOR,
    VERSION_6,
    VERSION_ACTUAL,
    CLAVE,
    CLAVE_RESPALDO_V4,
    CLAVE_RESPALDO_V5,
    CLAVE_RESPALDO_V6,
    CLAVE_RESPALDO_DESCARTADO,
    LISTAS_HASTA_LA_VERSION_5,
    ESPECIALIDAD_DE_LA_VERSION_5,
    MOTIVOS_DESCARTE,
    esRegistroV4Valido,
    esRegistroValido,
    migrarDe4a5,
    leerGuardado,
    esRegistroV6Valido,
    migrarDe5a6,
    abrirHastaV6,
    esRegistroV7Valido,
    migrarDe6a7,
    abrirGuardado,
  });

  raiz.QuiroGuardado = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
