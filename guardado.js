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
// - Versión 9 (loop_035, DISENO_ADMINISTRADOR_HOSPITAL.md §8): una capa NUEVA encima de la 8, que no cambia su regla: quién
//   administra cada hospital con convenio y sus tratantes, ingresos, confirmación de las listas creadas, cargo de las listas,
//   registro de accesos, formatos de impresión, unidoA y el papel «administrador» de «Ver como». Abre sin pérdida los
//   guardados de la 8 (abrirGuardado) y su texto vuelve en respaldoV8.
// - Versión 10 (loop_036, DISENO_EQUIPO_QUIRO.md §8): una capa NUEVA encima de la 9, que no cambia su regla: convenios que abre
//   el equipo de QUIRO, hospitales nuevos y sus pedidos, la marca de las listas del catálogo, los parámetros de QUIRO, las
//   extensiones de prueba, lo hecho por el equipo y el papel «equipoQuiro» de «Ver como». La 9 se valida con los catálogos
//   vigentes que arma lo guardado. Abre sin pérdida los guardados de la 9 (abrirGuardado) y su texto vuelve en respaldoV9.
// - Versión 11 (loop_038, DISENO_HOSPITALES_Y_CLINICAS.md §9): una capa NUEVA encima de la 10, que no cambia su regla para la 10:
//   el tipo de lugar en hospitales nuevos y pedidos, lugares agregados sin pedido, los datos corregidos de cada lugar, las
//   extensiones de piloto o contrato y el historial de cada lugar. Abre sin pérdida los guardados de la 10 (abrirGuardado) y su
//   texto vuelve en respaldoV10.
// - Versión 12 (loop_039, DISENO_SOPORTE_QUIRO.md §10): una capa NUEVA encima de la 11, que no cambia su regla para la 11: el número,
//   quién lo atiende y la hora prometida de cada pedido de lugar, y los pedidos al equipo de QUIRO (pedidosQuiro). Abre sin pérdida los
//   guardados de la 11 (abrirGuardado) y su texto vuelve en respaldoV11.
// - Versión 13 (loop_040, DISENO_CATALOGO_IDIOMA_REPORTES.md §10): una capa NUEVA encima de la 12, que no cambia su regla para la 12: el catálogo
//   de suscripción guardado (el precio para todos de la 12 pasa a versiones de precio), las asignaciones de reportes (vacías hasta la tanda 2e) y el
//   país de cada lugar nuevo. Sin idioma (D-157). Abre sin pérdida los guardados de la 12 (abrirGuardado) y su texto vuelve en respaldoV12.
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
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const MH = enNode ? require('./medicos_hospital.js') : raiz.QuiroMedicosHospital;
  const CH = enNode ? require('./catalogo_hospital.js') : raiz.QuiroCatalogoHospital;
  const RP = enNode ? require('./reportes.js') : raiz.QuiroReportes;
  const AQ = enNode ? require('./ajustes_quiro.js') : raiz.QuiroAjustesQuiro;
  const EQ = enNode ? require('./equipo_quiro.js') : raiz.QuiroEquipoQuiro;
  const LQ = enNode ? require('./lugares_quiro.js') : raiz.QuiroLugaresQuiro;
  // loop_039 (§10, §11.1): la 12 valida con soporte_quiro.js y calcula la hora prometida de lo migrado con reloj_atencion.js
  const RL = enNode ? require('./reloj_atencion.js') : raiz.QuiroRelojAtencion;
  const SQ = enNode ? require('./soporte_quiro.js') : raiz.QuiroSoporteQuiro;
  // loop_040 (DISENO_CATALOGO_IDIOMA_REPORTES.md §10): la 13 valida el catálogo de suscripción con catalogo_suscripcion.js
  const CS = enNode ? require('./catalogo_suscripcion.js') : raiz.QuiroCatalogoSuscripcion;
  // loop_040, tanda 2e (§10.3): y las asignaciones de reportes con registro_reportes.js
  const RR = enNode ? require('./registro_reportes.js') : raiz.QuiroRegistroReportes;
  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §6): revisarIdentidades valida la identidad del paciente con identidad_paciente.js
  const IP = enNode ? require('./identidad_paciente.js') : raiz.QuiroIdentidadPaciente;
  // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §8): la clave opcional `cobros` de la 13 se valida con facturacion.js
  const FA = enNode ? require('./facturacion.js') : raiz.QuiroFacturacion;
  if (!R || !M || !A || !Q || !T || !P || !C || !E || !HO || !MH || !CH || !RP || !AQ || !EQ || !LQ || !RL || !SQ || !CS || !RR || !IP || !FA) {
    throw new Error('guardado.js necesita reglas.js, materiales.js, ajustes.js, equipo.js, tablas_referencia.js, plantillas_hospital.js, cobertura.js, estado.js, hospital.js, medicos_hospital.js, ajustes_quiro.js, equipo_quiro.js, lugares_quiro.js, catalogo_hospital.js, reportes.js, reloj_atencion.js, soporte_quiro.js, catalogo_suscripcion.js, registro_reportes.js, identidad_paciente.js y facturacion.js cargados antes');
  }

  // VERSION es la que valida esRegistroValido (la 5): la capa 6 va encima, con VERSION_6; loop_031: la capa 7, encima de
  // la 6 sin cambiar su regla (listas creadas, pruebas y planes), con VERSION_7; loop_034 (DISENO_CAMBIOS_DE_FLUJO.md §8):
  // la capa 8, encima de la 7 sin cambiar su regla (cuenta en uso, auditoría de cuentas, espera de las listas creadas,
  // celulares en E.164 y los hospitales de h3 a h8), con VERSION_8; loop_035 (§8): la capa 9, encima de la 8 sin cambiar su
  // regla, con VERSION_9; loop_036 (§8): la capa 10, encima de la 9 sin cambiar su regla, con VERSION_10; loop_038 (§9): la capa
  // 11, encima de la 10 sin cambiar su regla para la 10, con VERSION_11; loop_039 (§10): la capa 12, encima de la 11 sin cambiar su regla
  // para la 11, con VERSION_ACTUAL.
  const VERSION = 5;
  const VERSION_ANTERIOR = 4;
  const VERSION_6 = 6;
  const VERSION_7 = 7;
  const VERSION_8 = 8;
  const VERSION_9 = 9;
  const VERSION_10 = 10;
  const VERSION_11 = 11;
  const VERSION_12 = 12;
  // loop_040 (§10.1): la capa 13, encima de la 12 sin cambiar su regla para la 12
  const VERSION_13 = 13;
  const VERSION_ACTUAL = VERSION_13;
  const CLAVE = 'quiro-maqueta-registro';
  const CLAVE_RESPALDO_V4 = 'quiro-maqueta-registro-v4';
  const CLAVE_RESPALDO_V5 = 'quiro-maqueta-registro-v5';
  const CLAVE_RESPALDO_V6 = 'quiro-maqueta-registro-v6';
  const CLAVE_RESPALDO_V7 = 'quiro-maqueta-registro-v7';
  const CLAVE_RESPALDO_V8 = 'quiro-maqueta-registro-v8';
  const CLAVE_RESPALDO_V9 = 'quiro-maqueta-registro-v9';
  const CLAVE_RESPALDO_V10 = 'quiro-maqueta-registro-v10';
  const CLAVE_RESPALDO_V11 = 'quiro-maqueta-registro-v11';
  const CLAVE_RESPALDO_V12 = 'quiro-maqueta-registro-v12';
  // loop_035 (§2.3, B7): los papeles de «Ver como». Postgradista y tratante son también los de las firmas (PERSONAS); el de
  // administrador no lo es (L2): la 9 lo valida aparte y la regla de la 8 sigue mirando PERSONAS.
  // loop_036 (§2.2, §8.3): la 9 conserva sus tres (interna); desde la 10, también el del equipo de QUIRO (fuente única de app.js).
  const PAPELES_VER_COMO_V9 = Object.freeze(['postgradista', 'tratante', HO.PAPEL_ADMINISTRADOR]);
  const PAPELES_VER_COMO = Object.freeze([...PAPELES_VER_COMO_V9, HO.PAPEL_EQUIPO_QUIRO]);
  const FIRMA_MIGRACION_V9 = Object.freeze({ papel: 'maqueta', nombre: 'Paso a la versión 9 del guardado' });
  // loop_034 (§8.3): los guardados de la 4 a la 7 conocían solo estos hospitales; se validan y migran con ellos
  const HOSPITALES_HASTA_LA_VERSION_7 = Object.freeze(['h1', 'h2']);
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

  // loop_034 (§8.3): los catálogos con que se validan y migran las versiones 4 a 7 (solo los hospitales que conocían).
  // Idempotente: cada función pública de esas capas la aplica al entrar, así ninguna regla vieja cambia.
  function restringirHastaV7(catalogos) {
    exigirCatalogos(catalogos);
    const hospitales = Object.fromEntries(Object.entries(catalogos.HOSPITALES).filter(([h]) => HOSPITALES_HASTA_LA_VERSION_7.includes(h)));
    return Object.assign({}, catalogos, { HOSPITALES: hospitales });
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
    // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §6): el de revisarIdentidades (va encima de abrirGuardado, sin versión nueva: D-159)
    IDENTIDAD: 'un paciente tiene la identidad de antes o una que no vale',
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
    // loop_034: los de la capa 8
    V8_INVALIDA: 'la versión 8 no pasa la validación',
    V7_NO_MIGRABLE: 'la versión 7 no se pudo migrar',
    // loop_035: los de la capa 9
    V9_INVALIDA: 'la versión 9 no pasa la validación',
    V8_NO_MIGRABLE: 'la versión 8 no se pudo migrar',
    // loop_036: los de la capa 10
    V10_INVALIDA: 'la versión 10 no pasa la validación',
    V9_NO_MIGRABLE: 'la versión 9 no se pudo migrar',
    // loop_038: los de la capa 11
    V11_INVALIDA: 'la versión 11 no pasa la validación',
    V10_NO_MIGRABLE: 'la versión 10 no se pudo migrar',
    // loop_039: los de la capa 12
    V12_INVALIDA: 'la versión 12 no pasa la validación',
    V11_NO_MIGRABLE: 'la versión 11 no se pudo migrar',
    // loop_040: los de la capa 13
    V13_INVALIDA: 'la versión 13 no pasa la validación',
    V12_NO_MIGRABLE: 'la versión 12 no se pudo migrar',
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

  // loop_034: la regla de la 7, con la versión como parámetro (sin cambiarla): la 8 la usa con todos los hospitales.
  function esCapa7Valida(g, catalogos, version) {
    exigirCatalogosV6(catalogos);
    if (!esObjetoPlano(g) || g.version !== version || tieneClavesPeligrosas(g)) return false;
    if (!Q.esCuentasRegistradasValidas(g.cuentas, catalogos.CUENTAS)) return false;
    const cuentas = Q.unirCuentas(catalogos.CUENTAS, g.cuentas);
    if (!sonListasCreadasValidas(g.listasCreadas, catalogos, cuentas)) return false;
    const definiciones = [...catalogos.LISTAS, ...g.listasCreadas];
    const ids = definiciones.map((l) => l.id);
    if (!esObjetoPlano(g.listas) || !Object.keys(g.listas).every((id) => ids.includes(id))) return false;
    if (!C.esPruebasValidas(g.pruebas, cuentas, ids) || !C.esPlanesValidos(g.planes, cuentas)) return false;
    return esCapa6Valida(g, catalogos, version, definiciones);
  }

  const esRegistroV7Valido = (g, catalogos) => esCapa7Valida(g, catalogos, VERSION_7);

  // coberturaInicial = { pruebas, planes } (la arma app.js con los datos inventados y hoy). Nada se borra.
  function migrarDe6a7(g, coberturaInicial, catalogos) {
    exigirCatalogosV6(catalogos);
    if (!esObjetoPlano(g) || g.version !== VERSION_6) throw new Error('Solo se migra a la versión 7 un guardado de la versión 6');
    if (!esObjetoPlano(coberturaInicial)) throw new Error('Falta la cobertura inicial: pruebas y planes');
    const copia = copiarProfundo(g);
    copia.listasCreadas = [];
    copia.pruebas = copiarProfundo(coberturaInicial.pruebas || {});
    copia.planes = copiarProfundo(coberturaInicial.planes || {});
    copia.version = VERSION_7;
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
  // loop_034: la capa 7 conserva su función (abrirHastaV7) y su regla; abrirGuardado (capa 8) la usa por debajo.
  function abrirHastaV7(texto, semilla, catalogos, crearBase, crearCobertura) {
    if (!semilla) throw new Error('Falta la semilla de las tablas de referencia');
    exigirCatalogosV6(catalogos);
    if (typeof crearBase !== 'function') throw new Error('Falta crearBase: la función que arma un registro nuevo de la versión 5');
    if (typeof crearCobertura !== 'function') throw new Error('Falta crearCobertura: la función que arma las pruebas y los planes iniciales');
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_7) return pasarA7(abrirHastaV6(texto, semilla, catalogos, crearBase), texto, catalogos, crearCobertura);
    const extra = { desde: VERSION_7, respaldoDescartado: texto };
    try {
      return esRegistroV7Valido(leido, catalogos) ? resultado7(resultado6(leido, { desde: VERSION_7 })) : resultado7(descartar6(MOTIVOS.V7_INVALIDA, extra));
    } catch (error) {
      return resultado7(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra));
    }
  }

  // ---------- Versión 8 (loop_034, DISENO_CAMBIOS_DE_FLUJO.md §8): la cuenta y la espera de las listas ----------
  // §8.4 «fecha o null» (R-2): un campo ausente no vale; la migración desde la 7 y toda escritura los ponen.
  const esFechaONula = (v) => v === null || esFechaTexto(v);

  // §8.4: además de la regla de la 7 (con todos los hospitales): cuenta en uso, auditoría y espera de cada lista creada.
  // loop_035: la regla de la 8, con la versión como parámetro (sin cambiarla): la 9 la usa con su versión.
  function esCapa8Valida(g, catalogos, version) {
    if (!esCapa7Valida(g, catalogos, version)) return false;
    const cuentas = Q.unirCuentas(catalogos.CUENTAS, g.cuentas);
    const esDeLaUnion = (id) => typeof id === 'string' && Object.hasOwn(cuentas, id);
    if (!Object.hasOwn(g, 'cuentaEnUso') || !(g.cuentaEnUso === null || esDeLaUnion(g.cuentaEnUso))) return false;
    if (!Array.isArray(g.auditoriaCuentas) || !g.auditoriaCuentas.every((e) => Q.esEntradaHistorialValida(e) && esDeLaUnion(e.cuentaId))) return false;
    return g.listasCreadas.every((l) => esFechaONula(l.esperaDesde) && esFechaONula(l.avisoReenviadoEl));
  }

  const esRegistroV8Valido = (g, catalogos) => esCapa8Valida(g, catalogos, VERSION_8);

  // §8.2, matriz cerrada: nada se borra. hoy = el día de la migración (la espera empieza a contar ahí: ninguna lista se
  // cierra al abrir la 8). Sobre una copia; quien llama valida la 8 antes de usarla.
  function migrarDe7a8(g, semilla, catalogos, hoy) {
    if (!semilla) throw new Error('Falta la semilla de las tablas de referencia');
    exigirCatalogosV6(catalogos);
    if (!(hoy instanceof Date)) throw new Error('Pasar a la versión 8 necesita la fecha de hoy');
    if (!esObjetoPlano(g) || g.version !== VERSION_7) throw new Error('Solo se migra a la versión 8 un guardado de la versión 7');
    const copia = copiarProfundo(g);
    Object.values(esObjetoPlano(copia.cuentas) ? copia.cuentas : {}).forEach((c) => {
      const e164 = esObjetoPlano(c) ? R.normalizarCelular(c.telefono) : null;
      if (e164) c.telefono = e164; // un celular viejo que no cumple la regla queda como está
    });
    const hoyTexto = R.convertirFechaATexto(hoy);
    copia.listasCreadas = copia.listasCreadas.map((l) => Object.assign(l, { esperaDesde: l.titularAceptoEl ? null : hoyTexto, avisoReenviadoEl: null }));
    Object.keys(catalogos.HOSPITALES).filter((h) => !Object.hasOwn(copia.tablasHospital, h)).forEach((h) => {
      copia.tablasHospital[h] = T.crearTablasIniciales(semilla, h);
      copia.plantillasHospital[h] = [];
      copia.historialPlantillasHospital[h] = [];
    });
    return Object.assign(copia, { cuentaEnUso: null, auditoriaCuentas: [], version: VERSION_8 });
  }

  const resultado8 = (r, extra) => Object.assign({ respaldoV7: null }, r, extra);

  // Como pasarA7: una 7 que no se abre o no se deja migrar se respalda en su clave y no se pisa.
  function pasarA8(r7, texto, semilla, catalogos, hoy) {
    const respaldoV7 = r7.desde === VERSION_7 ? texto : null;
    if (r7.descartado) return resultado8(r7, respaldoV7 ? { respaldoV7, respaldoDescartado: null } : {});
    if (r7.registro === null) return resultado8(r7);
    const noMigrable = () => resultado8(descartar6(MOTIVOS.V7_NO_MIGRABLE, { desde: r7.desde, respaldoV4: r7.respaldoV4, respaldoV5: r7.respaldoV5 }),
      { respaldoV6: r7.respaldoV6, respaldoV7 });
    let migrado = null;
    try {
      migrado = migrarDe7a8(r7.registro, semilla, catalogos, hoy);
    } catch (error) {
      return noMigrable();
    }
    return esRegistroV8Valido(migrado, catalogos) ? resultado8(r7, { registro: migrado, migrado: true, respaldoV7 }) : noMigrable();
  }

  function exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy) {
    if (!semilla) throw new Error('Falta la semilla de las tablas de referencia');
    exigirCatalogosV6(catalogos);
    if (typeof crearBase !== 'function') throw new Error('Falta crearBase: la función que arma un registro nuevo de la versión 5');
    if (typeof crearCobertura !== 'function') throw new Error('Falta crearCobertura: la función que arma las pruebas y los planes iniciales');
    if (!(hoy instanceof Date)) throw new Error('Abrir el guardado necesita la fecha de hoy (para pasar a la versión 8 y a la 9)');
  }

  // → { registro, migrado, descartado, respaldoV4, respaldoV5, respaldoV6, respaldoV7, respaldoDescartado, motivo, desde }.
  // Nunca lanza por lo leído; sí lanza si faltan la semilla, los catálogos, crearBase, crearCobertura u hoy.
  // loop_035: la capa 8 conserva su función (abrirHastaV8) y su regla; abrirGuardado (capa 9) la usa por debajo.
  function abrirHastaV8(texto, semilla, catalogos, crearBase, crearCobertura, hoy) {
    exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy);
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_8) {
      return pasarA8(abrirHastaV7(texto, semilla, restringirHastaV7(catalogos), crearBase, crearCobertura), texto, semilla, catalogos, hoy);
    }
    const extra = { desde: VERSION_8, respaldoDescartado: texto };
    try {
      return esRegistroV8Valido(leido, catalogos) ? resultado8(resultado7(resultado6(leido, { desde: VERSION_8 })))
        : resultado8(resultado7(descartar6(MOTIVOS.V8_INVALIDA, extra)));
    } catch (error) {
      return resultado8(resultado7(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra)));
    }
  }

  // ---------- Versión 9 (loop_035, DISENO_ADMINISTRADOR_HOSPITAL.md §8): el administrador del hospital ----------
  function exigirCatalogosV9(catalogos) {
    exigirCatalogosV6(catalogos);
    if (!esObjetoPlano(catalogos.REGLAS_HOSPITAL)) throw new Error('Faltan los catálogos del guardado: REGLAS_HOSPITAL');
  }

  // El convenio del catálogo (no el de hoy): un piloto que terminó no borra lo que se guardó mientras regía.
  const tieneConvenioEnCatalogo = (catalogos, h) => Object.hasOwn(catalogos.HOSPITALES, h) && catalogos.HOSPITALES[h].convenio !== null
    && catalogos.HOSPITALES[h].convenio !== undefined;
  const esPapelVerComoV9Valido = (papel) => typeof papel === 'string' && PAPELES_VER_COMO_V9.includes(papel);
  // La regla de la 8 mira el papel en PERSONAS (el de las firmas); el de administrador, que no está ahí, pasa por este.
  const PAPEL_DE_FIRMAS = 'postgradista';
  const TIPOS_CON_NIVEL_LISTA = Object.freeze(Object.keys(T.TABLAS).filter((tipo) => T.TABLAS[tipo].niveles.includes('lista')));
  const CLAVES_FORMATO = Object.freeze(['titulo', 'codigo', 'recuadros', 'pie', 'historial']);

  // §8.3: una lista creada lleva su confirmación si su hospital tiene convenio y la lista está aceptada; si no, null. En un
  // piloto también vale null: si terminó cuando se creó o aceptó, alta.js no la marca (crearConfirmacion).
  function esConfirmacionDeListaValida(l, catalogos) {
    if (!Object.hasOwn(l, 'confirmacion')) return false;
    if (!tieneConvenioEnCatalogo(catalogos, l.hospitalId) || l.titularAceptoEl === null) return l.confirmacion === null;
    if (l.confirmacion === null) return catalogos.HOSPITALES[l.hospitalId].convenio === HO.CONVENIOS.piloto;
    return MH.esConfirmacionValida(l.confirmacion);
  }

  function esFormatoImpresionValido(f, reglas) {
    if (!tieneLasClaves(f, CLAVES_FORMATO) || !['titulo', 'codigo', 'pie'].every((c) => typeof f[c] === 'string')) return false;
    if (!Array.isArray(f.recuadros) || !f.recuadros.every(esTextoNoVacio)) return false;
    const { titulo, codigo, recuadros, pie } = f;
    if (Object.keys(M.validarFormatoImpresion({ titulo, codigo, recuadros, pie }, reglas)).length > 0) return false;
    return Array.isArray(f.historial) && f.historial.length > 0 && f.historial.every((e) => esObjetoPlano(e) && esTextoNoVacio(e.que) && R.esFirmaValida(e));
  }

  const sonFormatosImpresionValidos = (formatos, catalogos) => esObjetoPlano(formatos)
    && Object.keys(formatos).every((h) => tieneConvenioEnCatalogo(catalogos, h) && esFormatoImpresionValido(formatos[h], catalogos.REGLAS_HOSPITAL));

  // G12: unidoA de cada tabla de una lista apunta a un elemento de la tabla del mismo tipo del hospital de esa lista.
  const sonUnionesValidas = (lista, tablasHospital) => TIPOS_CON_NIVEL_LISTA.every((tipo) => T.esTablaValida(lista.tablas[tipo], tipo,
    { idsHospital: tablasHospital[tipo].elementos.map((e) => e.id) }));

  // §8.3, además de la regla de la 8 (con su papel de firmas): papel de «Ver como» (B7), administración (B1, B4, P5), accesos
  // y movimientos que no retroceden (B3), ingresos, confirmación, cargo, formatos y unidoA.
  // loop_036: la regla de la 9, con la versión como parámetro (sin cambiarla): la 10 la usa con su versión y sus catálogos vigentes.
  function esCapa9Valida(g, catalogos, version) {
    exigirCatalogosV9(catalogos);
    if (!esObjetoPlano(g) || !esPapelVerComoV9Valido(g.papel)) return false;
    const comoCapa8 = g.papel === HO.PAPEL_ADMINISTRADOR ? Object.assign({}, g, { papel: PAPEL_DE_FIRMAS }) : g;
    if (!esCapa8Valida(comoCapa8, catalogos, version)) return false;
    const cuentas = Q.unirCuentas(catalogos.CUENTAS, g.cuentas);
    const definiciones = [...catalogos.LISTAS, ...g.listasCreadas];
    const idsListas = definiciones.map((l) => l.id);
    if (!HO.esAdministracionValida(g.hospitales, catalogos.HOSPITALES, cuentas)) return false;
    if (!RP.esAperturasValidas(g.aperturas, catalogos) || !g.aperturas.every((a) => Object.hasOwn(cuentas, a.cuentaId) && idsListas.includes(a.listaId))) return false;
    if (!MH.esIngresosValidos(g.ingresos, catalogos.HOSPITALES, cuentas) || !MH.esCargoListasValido(g.cargoListas, idsListas, cuentas)) return false;
    if (!g.listasCreadas.every((l) => esConfirmacionDeListaValida(l, catalogos))) return false;
    if (!sonFormatosImpresionValidos(g.formatosImpresion, catalogos)) return false;
    return definiciones.every((d) => sonUnionesValidas(g.listas[d.id], g.tablasHospital[d.hospitalId]));
  }

  const esRegistroV9Valido = (g, catalogos) => esCapa9Valida(g, catalogos, VERSION_9);

  // §8.2: la marca de una lista creada al pasar a la 9 (K4 y K5). En espera o sin convenio: null.
  function confirmarAlPasarA9(l, catalogos, hoyTexto) {
    if (!tieneConvenioEnCatalogo(catalogos, l.hospitalId) || l.titularAceptoEl === null) return null;
    const estados = MH.ESTADOS_CONFIRMACION;
    if (catalogos.HOSPITALES[l.hospitalId].convenio === HO.CONVENIOS.contrato) return { estado: estados.confirmada, desde: l.creadaEl, por: null, avisoCerradoEl: l.creadaEl };
    return { estado: estados.porConfirmar, desde: hoyTexto, por: null, avisoCerradoEl: null };
  }

  // Desde cuándo administra (dato del catálogo): el inicio del piloto, o hace administraDesdeHaceDias del contrato.
  function calcularAdministraDesde(hospital, hoy) {
    if (hospital.convenio === HO.CONVENIOS.piloto) return HO.leerInicioPiloto(hospital.piloto, hoy);
    return E.sumarDias(hoy, -(Number.isInteger(hospital.administraDesdeHaceDias) ? hospital.administraDesdeHaceDias : 0));
  }

  // El titular de una lista del catálogo entró al hospital cuando abrió su lista (su fila de titular en el equipo); el de una
  // creada, el día que la creó. Uno con varias listas queda una vez, con la fecha más antigua.
  function listarTratantesAlPasar(listas, confirmadas, desdeSinFila) {
    const tratantes = [];
    confirmadas.forEach((d) => {
      const filas = (listas[d.id].equipo || []).filter((m) => m.titular && m.cuentaId === d.titularId).map((m) => m.desde).sort();
      const desde = Object.hasOwn(d, 'creadaEl') ? d.creadaEl : filas[0] || desdeSinFila;
      const ya = tratantes.find((t) => t.cuentaId === d.titularId);
      if (!ya) tratantes.push({ cuentaId: d.titularId, desde, como: HO.COMO_TRATANTE.catalogo });
      else if (desde < ya.desde) ya.desde = desde;
    });
    return tratantes;
  }

  // §8.2, matriz cerrada: nada se borra. Sobre una copia; quien llama valida la 9 antes de usarla.
  function migrarDe8a9(g, catalogos, hoy) {
    exigirCatalogosV9(catalogos);
    if (!(hoy instanceof Date)) throw new Error('Pasar a la versión 9 necesita la fecha de hoy');
    if (!esObjetoPlano(g) || g.version !== VERSION_8) throw new Error('Solo se migra a la versión 9 un guardado de la versión 8');
    const copia = copiarProfundo(g);
    const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    copia.listasCreadas = copia.listasCreadas.map((l) => Object.assign(l, { confirmacion: confirmarAlPasarA9(l, catalogos, R.convertirFechaATexto(dia)) }));
    const confirmadas = [...catalogos.LISTAS.filter((d) => tieneConvenioEnCatalogo(catalogos, d.hospitalId)),
      ...copia.listasCreadas.filter((l) => l.confirmacion && l.confirmacion.estado === MH.ESTADOS_CONFIRMACION.confirmada)];
    // D-113 (3) «sin cortes»: lo que la lista ya tenía con el nombre de uno del catálogo queda unido a él (K4)
    const firma = Object.assign({ cuando: R.convertirMomentoATexto(hoy) }, FIRMA_MIGRACION_V9);
    confirmadas.forEach((d) => {
      const lista = copia.listas[d.id];
      lista.tablas = CH.unirCoincidentes(copia.tablasHospital[d.hospitalId], lista.tablas, firma, catalogos.HOSPITALES[d.hospitalId].nombre).tablasLista;
    });
    const hospitales = Object.keys(catalogos.HOSPITALES).filter((h) => tieneConvenioEnCatalogo(catalogos, h)).map((h) => {
      const administraDesde = R.convertirFechaATexto(calcularAdministraDesde(catalogos.HOSPITALES[h], dia));
      const tratantes = listarTratantesAlPasar(copia.listas, confirmadas.filter((d) => d.hospitalId === h), administraDesde);
      return [h, { administraId: catalogos.HOSPITALES[h].administraId, administraDesde, tratantes, movimientos: [] }];
    });
    return Object.assign(copia, { hospitales: Object.fromEntries(hospitales), ingresos: [], cargoListas: {}, aperturas: [], formatosImpresion: {}, version: VERSION_9 });
  }

  const resultado9 = (r, extra) => Object.assign({ respaldoV8: null }, r, extra);

  // Como pasarA8: una 8 que no se abre o no se deja migrar se respalda en su clave y no se pisa.
  function pasarA9(r8, texto, catalogos, hoy) {
    const respaldoV8 = r8.desde === VERSION_8 ? texto : null;
    if (r8.descartado) return resultado9(r8, respaldoV8 ? { respaldoV8, respaldoDescartado: null } : {});
    if (r8.registro === null) return resultado9(r8);
    const noMigrable = () => resultado9(descartar6(MOTIVOS.V8_NO_MIGRABLE, { desde: r8.desde, respaldoV4: r8.respaldoV4, respaldoV5: r8.respaldoV5 }),
      { respaldoV6: r8.respaldoV6, respaldoV7: r8.respaldoV7, respaldoV8 });
    let migrado = null;
    try {
      migrado = migrarDe8a9(r8.registro, catalogos, hoy);
    } catch (error) {
      return noMigrable();
    }
    return esRegistroV9Valido(migrado, catalogos) ? resultado9(r8, { registro: migrado, migrado: true, respaldoV8 }) : noMigrable();
  }

  // → { registro, migrado, descartado, respaldoV4, respaldoV5, respaldoV6, respaldoV7, respaldoV8, respaldoDescartado, motivo,
  // desde }. Nunca lanza por lo leído; sí lanza si faltan la semilla, los catálogos (con REGLAS_HOSPITAL), crearBase,
  // crearCobertura u hoy.
  // loop_036: la capa 9 conserva su función (abrirHastaV9) y su regla; abrirGuardado (capa 10) la usa por debajo.
  function abrirHastaV9(texto, semilla, catalogos, crearBase, crearCobertura, hoy) {
    exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy);
    exigirCatalogosV9(catalogos);
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_9) return pasarA9(abrirHastaV8(texto, semilla, catalogos, crearBase, crearCobertura, hoy), texto, catalogos, hoy);
    const extra = { desde: VERSION_9, respaldoDescartado: texto };
    try {
      return esRegistroV9Valido(leido, catalogos) ? resultado9(resultado8(resultado7(resultado6(leido, { desde: VERSION_9 }))))
        : resultado9(resultado8(resultado7(descartar6(MOTIVOS.V9_INVALIDA, extra))));
    } catch (error) {
      return resultado9(resultado8(resultado7(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra))));
    }
  }

  // ---------- Versión 10 (loop_036, DISENO_EQUIPO_QUIRO.md §8): el equipo de QUIRO ----------
  const CLAVES_CAPA_10 = Object.freeze(['convenios', 'hospitalesNuevos', 'pedidosHospital', 'confirmacionesCatalogo', 'parametrosQuiro', 'extensionesPrueba',
    'registroQuiro']);
  const PARAMETRO_PRUEBA = 'prueba';

  function exigirCatalogosV10(catalogos) {
    exigirCatalogosV9(catalogos);
    if (!Array.isArray(catalogos.PARAMETROS_QUIRO)) throw new Error('Faltan los catálogos del guardado: PARAMETROS_QUIRO');
    if (!esObjetoPlano(catalogos.REGLAS_QUIRO)) throw new Error('Faltan los catálogos del guardado: REGLAS_QUIRO');
  }

  // §8.3: los catálogos con que se valida la capa 9 de una 10: los hospitales vigentes (con los convenios que abrió el equipo y
  // los hospitales nuevos, por la puerta única de hospital.js) y las listas del catálogo con su marca. Así la 9 exige
  // administrador donde hay convenio nuevo, tablas en los hospitales nuevos y confirmación donde corresponde.
  function armarCatalogosVigentes(g, catalogos) {
    const HOSPITALES = HO.armarHospitalesVigentes(catalogos.HOSPITALES, g.convenios, g.hospitalesNuevos);
    const marca = g.confirmacionesCatalogo;
    const LISTAS = catalogos.LISTAS.map((l) => (Object.hasOwn(marca, l.id) ? Object.assign({}, l, { confirmacion: marca[l.id] }) : l));
    return Object.assign({}, catalogos, { HOSPITALES, LISTAS });
  }

  // L7: las listas del catálogo de un hospital que pasó a tener convenio con el equipo (sin convenio en el catálogo) llevan su
  // marca, todas y solo ellas; sin ella, «del catálogo = confirmada» las haría pagar por el hospital sin que nadie las confirme.
  function sonConfirmacionesCatalogoValidas(confirmaciones, convenios, catalogos) {
    if (!esObjetoPlano(confirmaciones) || R.tieneClavePeligrosa(confirmaciones)) return false;
    const deben = catalogos.LISTAS.filter((l) => Object.hasOwn(convenios, l.hospitalId) && !tieneConvenioEnCatalogo(catalogos, l.hospitalId)).map((l) => l.id);
    return Object.keys(confirmaciones).length === deben.length && deben.every((id) => Object.hasOwn(confirmaciones, id) && MH.esConfirmacionValida(confirmaciones[id]));
  }

  // C12 de loop_036: un hospital nuevo solo existe si el equipo lo agregó con un pedido «agregado» que lo nombra (la regla de la 10)
  const tienePedidoAgregado = (pedidos, hospitalId) => Array.isArray(pedidos)
    && pedidos.some((p) => esObjetoPlano(p) && p.estado === EQ.ESTADOS_PEDIDO.agregado && p.hospitalId === hospitalId);

  // loop_038 (§9.1): EQ.esHospitalesNuevosValidos mide la forma de cada hospital nuevo y que lo nombre un pedido «agregado». Para
  // que la 11 cambie solo el origen (reglaNuevos), recibe el origen de cada uno escrito como lo lee esa regla.
  function armarOrigenesNuevos(nuevos, reglaNuevos) {
    if (!esObjetoPlano(nuevos)) return [];
    return Object.keys(nuevos).filter((id) => reglaNuevos(id)).map((id) => ({ estado: EQ.ESTADOS_PEDIDO.agregado, hospitalId: id }));
  }

  // §8.3, además de la regla de la 9 (con su papel de firmas y los catálogos vigentes): papel de «Ver como» de cuatro (C10),
  // convenios (C7), hospitales nuevos con su origen (C12), pedidos, marca de las listas del catálogo, parámetros dentro de su
  // límite (C8), extensiones (C7) y lo hecho por el equipo, que no retrocede (C6).
  // loop_038 (§9.1): la regla de la 10 con la versión y el origen de los hospitales nuevos como parámetros (reglaNuevos(id) →
  // true si el hospital nuevo tiene de dónde salir); para la 10, su regla de siempre: un pedido «agregado» que lo nombra.
  function esCapa10Valida(g, catalogos, version, reglaNuevos) {
    exigirCatalogosV10(catalogos);
    if (!esObjetoPlano(g) || g.version !== version || typeof g.papel !== 'string' || !PAPELES_VER_COMO.includes(g.papel) || tieneClavesPeligrosas(g)) return false;
    if (!CLAVES_CAPA_10.every((c) => Object.hasOwn(g, c)) || !esObjetoPlano(g.convenios) || !esObjetoPlano(g.confirmacionesCatalogo)) return false;
    const reglas = catalogos.REGLAS_QUIRO;
    if (!Array.isArray(g.pedidosHospital) || !EQ.esHospitalesNuevosValidos(g.hospitalesNuevos, armarOrigenesNuevos(g.hospitalesNuevos, reglaNuevos), reglas)) return false;
    if (!EQ.esConveniosValidos(g.convenios, catalogos.HOSPITALES, g.hospitalesNuevos)) return false;
    const vigentes = armarCatalogosVigentes(g, catalogos);
    const comoCapa9 = g.papel === HO.PAPEL_EQUIPO_QUIRO ? Object.assign({}, g, { papel: PAPEL_DE_FIRMAS }) : g;
    if (!esCapa9Valida(comoCapa9, vigentes, version)) return false;
    const cuentas = Q.unirCuentas(catalogos.CUENTAS, g.cuentas);
    if (!EQ.esPedidosValidos(g.pedidosHospital, cuentas, reglas) || !sonConfirmacionesCatalogoValidas(g.confirmacionesCatalogo, g.convenios, catalogos)) return false;
    if (!AQ.esCambiosValidos(g.parametrosQuiro, { parametros: catalogos.PARAMETROS_QUIRO, hospitales: vigentes.HOSPITALES, cuentas, reglas })) return false;
    const prueba = catalogos.PARAMETROS_QUIRO.find((d) => d.id === PARAMETRO_PRUEBA);
    if (!prueba || !prueba.limite) throw new Error('Falta el parámetro de QUIRO «prueba» con su límite');
    return EQ.esExtensionesValidas(g.extensionesPrueba, g.pruebas, prueba.limite.max, reglas) && EQ.esRegistroQuiroValido(g.registroQuiro);
  }

  const esRegistroV10Valido = (g, catalogos) => esCapa10Valida(g, catalogos, VERSION_10, (id) => tienePedidoAgregado(esObjetoPlano(g) ? g.pedidosHospital : null, id));

  // §8.2, matriz cerrada: nada se borra; las siete claves nuevas nacen vacías (las pruebas guardadas rigen con la prueba de fábrica,
  // 30 días: P14). Sobre una copia; quien llama valida la 10 antes de usarla. hoy: como las demás migraciones (aquí no se usa más).
  function migrarDe9a10(g, catalogos, hoy) {
    exigirCatalogosV10(catalogos);
    if (!(hoy instanceof Date)) throw new Error('Pasar a la versión 10 necesita la fecha de hoy');
    if (!esObjetoPlano(g) || g.version !== VERSION_9) throw new Error('Solo se migra a la versión 10 un guardado de la versión 9');
    return Object.assign(copiarProfundo(g), { convenios: {}, hospitalesNuevos: {}, pedidosHospital: [], confirmacionesCatalogo: {}, parametrosQuiro: [], extensionesPrueba: {},
      registroQuiro: [], version: VERSION_10 });
  }

  const resultado10 = (r, extra) => Object.assign({ respaldoV9: null }, r, extra);

  // Como pasarA9: una 9 que no se abre o no se deja migrar se respalda en su clave y no se pisa.
  function pasarA10(r9, texto, catalogos, hoy) {
    const respaldoV9 = r9.desde === VERSION_9 ? texto : null;
    if (r9.descartado) return resultado10(r9, respaldoV9 ? { respaldoV9, respaldoDescartado: null } : {});
    if (r9.registro === null) return resultado10(r9);
    const noMigrable = () => resultado10(descartar6(MOTIVOS.V9_NO_MIGRABLE, { desde: r9.desde, respaldoV4: r9.respaldoV4, respaldoV5: r9.respaldoV5 }),
      { respaldoV6: r9.respaldoV6, respaldoV7: r9.respaldoV7, respaldoV8: r9.respaldoV8, respaldoV9 });
    let migrado = null;
    try {
      migrado = migrarDe9a10(r9.registro, catalogos, hoy);
    } catch (error) {
      return noMigrable();
    }
    return esRegistroV10Valido(migrado, catalogos) ? resultado10(r9, { registro: migrado, migrado: true, respaldoV9 }) : noMigrable();
  }

  // → { registro, migrado, descartado, respaldoV4 … respaldoV9, respaldoDescartado, motivo, desde }. Nunca lanza por lo leído; sí
  // lanza si faltan la semilla, los catálogos (con REGLAS_HOSPITAL, PARAMETROS_QUIRO y REGLAS_QUIRO), crearBase, crearCobertura u hoy.
  // loop_038: la capa 10 conserva su función (abrirHastaV10) y su regla; abrirGuardado (capa 11) la usa por debajo.
  function abrirHastaV10(texto, semilla, catalogos, crearBase, crearCobertura, hoy) {
    exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy);
    exigirCatalogosV10(catalogos);
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_10) return pasarA10(abrirHastaV9(texto, semilla, catalogos, crearBase, crearCobertura, hoy), texto, catalogos, hoy);
    const extra = { desde: VERSION_10, respaldoDescartado: texto };
    const envolver = (r) => resultado10(resultado9(resultado8(resultado7(r))));
    try {
      return esRegistroV10Valido(leido, catalogos) ? envolver(resultado6(leido, { desde: VERSION_10 })) : envolver(descartar6(MOTIVOS.V10_INVALIDA, extra));
    } catch (error) {
      return envolver(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra));
    }
  }

  // ---------- Versión 11 (loop_038, DISENO_HOSPITALES_Y_CLINICAS.md §9): el tipo, los datos, las fechas y el historial de cada lugar ----------
  const CLAVES_CAPA_11 = Object.freeze(['datosLugares', 'extensionesConvenio', 'historialLugares']);
  // P7: la 10 solo pedía hospitales; si es una clínica, el equipo lo corrige con «Corregir datos»
  const TIPO_LUGAR_DE_LA_V10 = 'hospital';
  const CLAVE_TIPO = 'tipo';

  function exigirCatalogosV11(catalogos) {
    exigirCatalogosV10(catalogos);
    if (!Array.isArray(catalogos.TIPOS_LUGAR)) throw new Error('Faltan los catálogos del guardado: TIPOS_LUGAR');
    if (!Array.isArray(catalogos.REGLAS_QUIRO.diasExtensionConvenio)) throw new Error('Faltan los catálogos del guardado: REGLAS_QUIRO.diasExtensionConvenio');
  }

  const esTipoLugar = (objeto, tiposLugar) => esObjetoPlano(objeto) && Object.hasOwn(objeto, CLAVE_TIPO) && typeof objeto.tipo === 'string'
    && tiposLugar.some((t) => t.id === objeto.tipo);
  const quitarTipo = (objeto) => Object.fromEntries(Object.entries(objeto).filter(([clave]) => clave !== CLAVE_TIPO));
  const tieneLineaAgregar = (historialLugares, hospitalId) => esObjetoPlano(historialLugares) && Object.hasOwn(historialLugares, hospitalId)
    && Array.isArray(historialLugares[hospitalId]) && historialLugares[hospitalId].some((l) => esObjetoPlano(l) && l.tipo === LQ.TIPOS_HISTORIAL.agregar);

  // §9.3: la capa 10 de una 11 es una copia sin el tipo (en hospitales nuevos y pedidos) y sin las tres claves nuevas. Así la regla de la
  // 10 mide las claves exactas: un pedido con el contacto de quien pidió (o cualquier clave de más) no pasa (C4, C9).
  function armarCapa10DeLa11(g) {
    const capa = Object.fromEntries(Object.entries(g).filter(([clave]) => !CLAVES_CAPA_11.includes(clave)));
    capa.hospitalesNuevos = Object.fromEntries(Object.entries(g.hospitalesNuevos).map(([id, h]) => [id, quitarTipo(h)]));
    capa.pedidosHospital = g.pedidosHospital.map(quitarTipo);
    return capa;
  }

  // §9.3, además de la regla de la 10 (sobre su copia): tipo de la lista en hospitales nuevos y pedidos; un hospital nuevo sale de un
  // pedido «agregado» o de una línea «agregar» de su historial (C9); datos de los lugares (C7), extensiones (C5, C6) e historial (C3)
  // sobre los lugares vigentes, sin las capas.
  // loop_039 (§10.1): la regla de la 11, con la versión como parámetro (sin cambiarla): la 12 la usa sobre su copia de la capa 11.
  function esCapa11Valida(g, catalogos, version) {
    exigirCatalogosV11(catalogos);
    if (!esObjetoPlano(g) || g.version !== version || tieneClavesPeligrosas(g) || !CLAVES_CAPA_11.every((c) => Object.hasOwn(g, c))) return false;
    const tiposLugar = catalogos.TIPOS_LUGAR;
    if (!esObjetoPlano(g.hospitalesNuevos) || !Object.values(g.hospitalesNuevos).every((h) => esTipoLugar(h, tiposLugar))) return false;
    if (!Array.isArray(g.pedidosHospital) || !g.pedidosHospital.every((p) => esTipoLugar(p, tiposLugar))) return false;
    const reglaNuevos = (id) => tienePedidoAgregado(g.pedidosHospital, id) || tieneLineaAgregar(g.historialLugares, id);
    if (!esCapa10Valida(armarCapa10DeLa11(g), catalogos, version, reglaNuevos)) return false;
    const lugares = HO.armarHospitalesVigentes(catalogos.HOSPITALES, g.convenios, g.hospitalesNuevos);
    const reglas = catalogos.REGLAS_QUIRO;
    return LQ.esDatosLugaresValidos(g.datosLugares, lugares, reglas, tiposLugar) && LQ.esExtensionesConvenioValidas(g.extensionesConvenio, lugares, reglas)
      && LQ.esHistorialLugaresValido(g.historialLugares, lugares);
  }

  const esRegistroV11Valido = (g, catalogos) => esCapa11Valida(g, catalogos, VERSION_11);

  // §9.2: el historial que nace de lo que la 10 ya tenía estructurado, sin interpretar textos (P11): por cada pedido «agregado», su
  // línea «agregar» con la firma de quien lo resolvió; por cada movimiento firmado por el equipo, una línea «convenio» con su texto
  // literal. Ordenado por cuándo dentro de cada lugar (sort es estable: a igual momento, primero los agregados). El cuándo se copia tal
  // cual (no se vuelve a escribir desde una fecha: lo guardado no cambia ni en un segundo).
  const crearLineaDeLa10 = (tipo, que, despues, firma, cuando) => ({ tipo, que, antes: null, despues, motivo: null, papel: firma.papel, nombre: firma.nombre, cuando });

  function armarHistorialDeLa10(g, tiposLugar) {
    const nuevos = esObjetoPlano(g.hospitalesNuevos) ? g.hospitalesNuevos : {};
    const lineas = [];
    (Array.isArray(g.pedidosHospital) ? g.pedidosHospital : []).filter((p) => esObjetoPlano(p) && p.estado === EQ.ESTADOS_PEDIDO.agregado && Object.hasOwn(nuevos, p.hospitalId))
      .forEach((p) => {
        const lugar = Object.assign({}, nuevos[p.hospitalId], { tipo: TIPO_LUGAR_DE_LA_V10 });
        const que = `Agregó ${lugar.nombre} (${lugar.ciudad}) al catálogo`;
        lineas.push([p.hospitalId, crearLineaDeLa10(LQ.TIPOS_HISTORIAL.agregar, que, LQ.describirDatosLugar(lugar, tiposLugar), p.resueltoPor, p.resueltoEl)]);
      });
    Object.entries(esObjetoPlano(g.hospitales) ? g.hospitales : {}).forEach(([h, administracion]) => {
      const movimientos = esObjetoPlano(administracion) && Array.isArray(administracion.movimientos) ? administracion.movimientos : [];
      movimientos.filter((m) => esObjetoPlano(m) && m.papel === HO.PAPEL_EQUIPO_QUIRO)
        .forEach((m) => lineas.push([h, crearLineaDeLa10(LQ.TIPOS_HISTORIAL.convenio, m.que, null, m, m.cuando)]));
    });
    const historial = {};
    lineas.forEach(([h, linea]) => { historial[h] = [...(historial[h] || []), linea]; });
    Object.keys(historial).forEach((h) => historial[h].sort((a, b) => (a.cuando < b.cuando ? -1 : Number(a.cuando > b.cuando))));
    return historial;
  }

  // §9.2, matriz cerrada: nada se borra; el tipo «hospital» en hospitales nuevos y pedidos (P7), las dos capas vacías y el historial
  // de lo que ya estaba. Sobre una copia; quien llama valida la 11 antes de usarla. hoy: como las demás migraciones.
  function migrarDe10a11(g, catalogos, hoy) {
    exigirCatalogosV11(catalogos);
    if (!(hoy instanceof Date)) throw new Error('Pasar a la versión 11 necesita la fecha de hoy');
    if (!esObjetoPlano(g) || g.version !== VERSION_10) throw new Error('Solo se migra a la versión 11 un guardado de la versión 10');
    const copia = copiarProfundo(g);
    const conTipo = (objeto) => Object.assign(objeto, { tipo: TIPO_LUGAR_DE_LA_V10 });
    Object.values(esObjetoPlano(copia.hospitalesNuevos) ? copia.hospitalesNuevos : {}).forEach(conTipo);
    (Array.isArray(copia.pedidosHospital) ? copia.pedidosHospital : []).forEach(conTipo);
    return Object.assign(copia, { datosLugares: {}, extensionesConvenio: {}, historialLugares: armarHistorialDeLa10(g, catalogos.TIPOS_LUGAR), version: VERSION_11 });
  }

  const resultado11 = (r, extra) => Object.assign({ respaldoV10: null }, r, extra);

  // Como pasarA10: una 10 que no se abre o no se deja migrar se respalda en su clave y no se pisa.
  function pasarA11(r10, texto, catalogos, hoy) {
    const respaldoV10 = r10.desde === VERSION_10 ? texto : null;
    if (r10.descartado) return resultado11(r10, respaldoV10 ? { respaldoV10, respaldoDescartado: null } : {});
    if (r10.registro === null) return resultado11(r10);
    const noMigrable = () => resultado11(descartar6(MOTIVOS.V10_NO_MIGRABLE, { desde: r10.desde, respaldoV4: r10.respaldoV4, respaldoV5: r10.respaldoV5 }),
      { respaldoV6: r10.respaldoV6, respaldoV7: r10.respaldoV7, respaldoV8: r10.respaldoV8, respaldoV9: r10.respaldoV9, respaldoV10 });
    let migrado = null;
    try {
      migrado = migrarDe10a11(r10.registro, catalogos, hoy);
    } catch (error) {
      return noMigrable();
    }
    return esRegistroV11Valido(migrado, catalogos) ? resultado11(r10, { registro: migrado, migrado: true, respaldoV10 }) : noMigrable();
  }

  // → { registro, migrado, descartado, respaldoV4 … respaldoV10, respaldoDescartado, motivo, desde }. Nunca lanza por lo leído; sí
  // lanza si faltan la semilla, los catálogos (con REGLAS_HOSPITAL, PARAMETROS_QUIRO, REGLAS_QUIRO con diasExtensionConvenio y
  // TIPOS_LUGAR), crearBase, crearCobertura u hoy.
  // loop_039: la capa 11 conserva su función (abrirHastaV11) y su regla; abrirGuardado (capa 12) la usa por debajo.
  function abrirHastaV11(texto, semilla, catalogos, crearBase, crearCobertura, hoy) {
    exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy);
    exigirCatalogosV11(catalogos);
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_11) return pasarA11(abrirHastaV10(texto, semilla, catalogos, crearBase, crearCobertura, hoy), texto, catalogos, hoy);
    const extra = { desde: VERSION_11, respaldoDescartado: texto };
    const envolver = (r) => resultado11(resultado10(resultado9(resultado8(resultado7(r)))));
    try {
      return esRegistroV11Valido(leido, catalogos) ? envolver(resultado6(leido, { desde: VERSION_11 })) : envolver(descartar6(MOTIVOS.V11_INVALIDA, extra));
    } catch (error) {
      return envolver(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra));
    }
  }

  // ---------- Versión 12 (loop_039, DISENO_SOPORTE_QUIRO.md §10): los pedidos al equipo de QUIRO ----------
  const CLAVE_PEDIDOS_QUIRO = 'pedidosQuiro';
  // §6.2: lo que la 12 suma a cada pedido de lugar (la regla de la 11 lo mide sin estas claves)
  const CLAVES_LUGAR_12 = Object.freeze(['numero', 'atiende', 'venceEl']);
  const FUENTE_LUGAR = 'pedidosHospital';

  // §10.1: además de los de la 11, los tipos de pedido (válidos: uno solo de lugar) y el horario de atención (válido)
  function exigirCatalogosV12(catalogos) {
    exigirCatalogosV11(catalogos);
    if (!SQ.esTiposPedidoValidos(catalogos.TIPOS_PEDIDO, HO.ACCIONES)) throw new Error('Faltan los catálogos del guardado: TIPOS_PEDIDO');
    if (!RL.esHorarioValido(catalogos.HORARIO_ATENCION)) throw new Error('Faltan los catálogos del guardado: HORARIO_ATENCION');
  }

  const buscarTipoDeLugar = (catalogos) => catalogos.TIPOS_PEDIDO.find((t) => t.fuente === FUENTE_LUGAR);
  const quitarClavesLugar12 = (p) => (esObjetoPlano(p) ? Object.fromEntries(Object.entries(p).filter(([clave]) => !CLAVES_LUGAR_12.includes(clave))) : p);

  // §10.3: la capa 11 de una 12 es una copia sin pedidosQuiro y sin las tres claves nuevas de cada pedido de lugar (la 11 mide claves exactas)
  function armarCapa11DeLa12(g) {
    const capa = Object.fromEntries(Object.entries(g).filter(([clave]) => clave !== CLAVE_PEDIDOS_QUIRO));
    capa.pedidosHospital = g.pedidosHospital.map(quitarClavesLugar12);
    return capa;
  }

  // §10.3, además de la regla de la 11 (sobre su copia): cada pedido de lugar con su número, quién lo atiende y su hora prometida (S3, S11; un
  // pedido al que le falta alguna de las tres no vale: SQ.esAtencionHospitalValida); los pedidos al equipo con su forma (S2, S5, S10; sin la
  // lista, no vale); números que no se repiten entre las dos fuentes. parametrosQuiro, como en la 11.
  // loop_040 (§10.1): la regla de la 12, con la versión como parámetro (sin cambiarla): la 13 la usa sobre su copia de la capa 12.
  function esCapa12Valida(g, catalogos, version) {
    exigirCatalogosV12(catalogos);
    // H2 de loop_016 en todo el guardado, también dentro de pedidosQuiro (la capa 11 no la mira); la versión la exige la regla de la 11
    if (!esObjetoPlano(g) || tieneClavesPeligrosas(g) || !Array.isArray(g.pedidosHospital)) return false;
    if (!esCapa11Valida(armarCapa11DeLa12(g), catalogos, version)) return false;
    if (!SQ.esAtencionHospitalValida(g.pedidosHospital)) return false;
    const contexto = { tiposPedido: catalogos.TIPOS_PEDIDO, cuentas: Q.unirCuentas(catalogos.CUENTAS, g.cuentas),
      lugares: HO.armarHospitalesVigentes(catalogos.HOSPITALES, g.convenios, g.hospitalesNuevos), reglas: catalogos.REGLAS_QUIRO };
    return SQ.esPedidosQuiroValidos(g.pedidosQuiro, contexto) && SQ.esNumeracionValida(g.pedidosHospital, g.pedidosQuiro);
  }

  const esRegistroV12Valido = (g, catalogos) => esCapa12Valida(g, catalogos, VERSION_12);

  // §10.2: el número de cada pedido de lugar por orden de llegada (sort es estable: a igual momento, el orden de la lista)
  function numerarPorLlegada(pedidos) {
    const orden = pedidos.map((p, i) => ({ i, cuando: R.leerMomentoTexto(p.cuando).getTime() })).sort((a, b) => a.cuando - b.cuando);
    const numeros = new Array(pedidos.length);
    orden.forEach((x, n) => { numeros[x.i] = n + 1; });
    return numeros;
  }

  // §10.2, matriz cerrada: nada se borra ni cambia; pedidosQuiro vacío y, en cada pedido de lugar, su número (por llegada), quién lo atiende
  // (quien lo resolvió, si está resuelto; nadie, si espera: en la 11 un pendiente tiene resueltoPor null) y la hora prometida desde su llegada
  // con el plazo y el horario de los catálogos. Sobre una copia; quien llama valida la 12 antes de usarla. hoy: como las demás migraciones.
  function migrarDe11a12(g, catalogos, hoy) {
    exigirCatalogosV12(catalogos);
    if (!(hoy instanceof Date)) throw new Error('Pasar a la versión 12 necesita la fecha de hoy');
    if (!esObjetoPlano(g) || g.version !== VERSION_11) throw new Error('Solo se migra a la versión 12 un guardado de la versión 11');
    const copia = copiarProfundo(g);
    const pedidos = Array.isArray(copia.pedidosHospital) ? copia.pedidosHospital : [];
    const numeros = numerarPorLlegada(pedidos);
    const { plazoHoras } = buscarTipoDeLugar(catalogos);
    pedidos.forEach((p, i) => Object.assign(p, {
      numero: numeros[i],
      atiende: p.resueltoPor,
      venceEl: R.convertirMomentoATexto(RL.calcularVencimiento(p.cuando, plazoHoras, catalogos.HORARIO_ATENCION)),
    }));
    return Object.assign(copia, { [CLAVE_PEDIDOS_QUIRO]: [], version: VERSION_12 });
  }

  const resultado12 = (r, extra) => Object.assign({ respaldoV11: null }, r, extra);

  // Como pasarA11: una 11 que no se abre o no se deja migrar se respalda en su clave y no se pisa.
  function pasarA12(r11, texto, catalogos, hoy) {
    const respaldoV11 = r11.desde === VERSION_11 ? texto : null;
    if (r11.descartado) return resultado12(r11, respaldoV11 ? { respaldoV11, respaldoDescartado: null } : {});
    if (r11.registro === null) return resultado12(r11);
    const noMigrable = () => resultado12(descartar6(MOTIVOS.V11_NO_MIGRABLE, { desde: r11.desde, respaldoV4: r11.respaldoV4, respaldoV5: r11.respaldoV5 }),
      { respaldoV6: r11.respaldoV6, respaldoV7: r11.respaldoV7, respaldoV8: r11.respaldoV8, respaldoV9: r11.respaldoV9, respaldoV10: r11.respaldoV10, respaldoV11 });
    let migrado = null;
    try {
      migrado = migrarDe11a12(r11.registro, catalogos, hoy);
    } catch (error) {
      return noMigrable();
    }
    return esRegistroV12Valido(migrado, catalogos) ? resultado12(r11, { registro: migrado, migrado: true, respaldoV11 }) : noMigrable();
  }

  // → { registro, migrado, descartado, respaldoV4 … respaldoV11, respaldoDescartado, motivo, desde }. Nunca lanza por lo leído; sí lanza si
  // faltan la semilla, los catálogos (con los de la 11, TIPOS_PEDIDO y HORARIO_ATENCION, válidos), crearBase, crearCobertura u hoy.
  // loop_040: la capa 12 conserva su función (abrirHastaV12) y su regla; abrirGuardado (capa 13) la usa por debajo.
  function abrirHastaV12(texto, semilla, catalogos, crearBase, crearCobertura, hoy) {
    exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy);
    exigirCatalogosV12(catalogos);
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_12) return pasarA12(abrirHastaV11(texto, semilla, catalogos, crearBase, crearCobertura, hoy), texto, catalogos, hoy);
    const extra = { desde: VERSION_12, respaldoDescartado: texto };
    const envolver = (r) => resultado12(resultado11(resultado10(resultado9(resultado8(resultado7(r))))));
    try {
      return esRegistroV12Valido(leido, catalogos) ? envolver(resultado6(leido, { desde: VERSION_12 })) : envolver(descartar6(MOTIVOS.V12_INVALIDA, extra));
    } catch (error) {
      return envolver(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra));
    }
  }

  // ---------- Versión 13 (loop_040, DISENO_CATALOGO_IDIOMA_REPORTES.md §10): el catálogo de suscripción y el país de cada lugar nuevo ----------
  // Sin idioma (D-157): la 13 no guarda idiomas. Las asignaciones de reportes nacen vacías; desde la tanda 2e valen las de una pieza del programa y de
  // su tipo, en un lugar que existe, firmadas por el equipo en orden (se aflojó sin subir la versión: una 13 de antes, con la lista vacía, sigue valiendo; §19).
  const CLAVES_CAPA_13 = Object.freeze(['catalogoSuscripcion', 'asignacionesReporte']);
  // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §8; D-159, D-041-4, P3): `cobros` (periodo, datos de factura, 4 últimos números, facturas y cancelación de
  // cada cuenta con plan), clave OPCIONAL de la raíz, sin subir la versión (como se aflojaron las asignaciones): una 13 sin ella abre igual
  const CLAVE_COBROS = 'cobros';
  // Las claves de la raíz de una 12 (cuentas, opcional desde la 6) más las de la 13: una clave de más no se abre (G75)
  const CLAVES_RAIZ_13 = Object.freeze(['version', 'papel', 'listaActiva', 'listas', 'cambiosAjustes', 'plantillasHospital', 'sesiones', 'tablasHospital',
    'historialPlantillasHospital', 'listasCreadas', 'pruebas', 'planes', 'cuentaEnUso', 'auditoriaCuentas', 'hospitales', 'ingresos', 'cargoListas', 'aperturas',
    'formatosImpresion', ...CLAVES_CAPA_10, ...CLAVES_CAPA_11, CLAVE_PEDIDOS_QUIRO, 'cuentas', ...CLAVES_CAPA_13, CLAVE_COBROS]);
  const CLAVE_PAIS = 'paisId';
  // §10.2: lo que la 12 guardaba como parámetro «precio» de nivel general pasa a versiones de precio del plan con precio, en el país predeterminado
  const PARAMETRO_PRECIO = 'precio';
  const NIVEL_GENERAL = 'general';
  const PLAN_DEL_PRECIO_DE_LA_V12 = 'pro';
  const PERIODO_MENSUAL = 'mensual';
  const PERIODO_ANUAL = 'anual';
  // D-146: el precio al año de lo migrado es el de 10 meses (2 meses gratis); después, el anual es propio (P4)
  const MESES_PAGADOS_DEL_ANIO = 10;
  const PREFIJO_PRECIO = 'vpr';

  // §10.1: además de los de la 12, el catálogo de suscripción de fábrica, sus monedas y sus planes, válidos
  function exigirCatalogosV13(catalogos) {
    exigirCatalogosV12(catalogos);
    if (!esObjetoPlano(catalogos.CATALOGO_SUSCRIPCION_DE_FABRICA)) throw new Error('Faltan los catálogos del guardado: CATALOGO_SUSCRIPCION_DE_FABRICA');
    if (!Array.isArray(catalogos.MONEDAS)) throw new Error('Faltan los catálogos del guardado: MONEDAS');
    if (!Array.isArray(catalogos.PLANES)) throw new Error('Faltan los catálogos del guardado: PLANES');
    if (!CS.esFabricaValida(catalogos.CATALOGO_SUSCRIPCION_DE_FABRICA, { monedas: catalogos.MONEDAS, planes: catalogos.PLANES, reglas: catalogos.REGLAS_QUIRO })) {
      throw new Error('Faltan los catálogos del guardado: CATALOGO_SUSCRIPCION_DE_FABRICA (no es válido)');
    }
    // loop_040, tanda 2e (§10.1): los tipos de reporte y las piezas del programa (RR.listarPiezas), válidos
    if (!Array.isArray(catalogos.TIPOS_REPORTE)) throw new Error('Faltan los catálogos del guardado: TIPOS_REPORTE');
    try {
      RR.validarPiezas(catalogos.PIEZAS_REPORTE, catalogos.TIPOS_REPORTE);
    } catch (error) {
      throw new Error(`Faltan los catálogos del guardado: PIEZAS_REPORTE (${error.message})`);
    }
  }

  const quitarPais = (h) => (esObjetoPlano(h) ? Object.fromEntries(Object.entries(h).filter(([clave]) => clave !== CLAVE_PAIS)) : h);

  // §10.3: la capa 12 de una 13 es una copia sin las dos claves nuevas y sin el país de cada lugar nuevo (la 12 mide claves exactas)
  function armarCapa12DeLa13(g) {
    const capa = Object.fromEntries(Object.entries(g).filter(([clave]) => !CLAVES_CAPA_13.includes(clave) && clave !== CLAVE_COBROS));
    capa.hospitalesNuevos = Object.fromEntries(Object.entries(g.hospitalesNuevos).map(([id, h]) => [id, quitarPais(h)]));
    return capa;
  }

  const unirCatalogoSuscripcion = (g, catalogos) => CS.unirCatalogo(catalogos.CATALOGO_SUSCRIPCION_DE_FABRICA, g.catalogoSuscripcion,
    { monedas: catalogos.MONEDAS, planes: catalogos.PLANES });

  // §10.3, además de la regla de la 12 (sobre su copia): claves de la raíz, catálogo guardado (forma, ids, firmas, nada hacia atrás, montos y tasas
  // enteros en rango, monedas y países existentes), asignaciones vacías y el país de cada lugar nuevo, uno del catálogo unido (S2, S3, S17)
  function esRegistroV13Valido(g, catalogos) {
    exigirCatalogosV13(catalogos);
    if (!esObjetoPlano(g) || tieneClavesPeligrosas(g) || !Object.keys(g).every((clave) => CLAVES_RAIZ_13.includes(clave))) return false;
    if (!CLAVES_CAPA_13.every((clave) => Object.hasOwn(g, clave)) || !esObjetoPlano(g.hospitalesNuevos)) return false;
    if (!esCapa12Valida(armarCapa12DeLa13(g), catalogos, VERSION_13)) return false;
    const contexto = { fabrica: catalogos.CATALOGO_SUSCRIPCION_DE_FABRICA, monedas: catalogos.MONEDAS, planes: catalogos.PLANES, reglas: catalogos.REGLAS_QUIRO };
    if (!CS.esCatalogoGuardadoValido(g.catalogoSuscripcion, contexto)) return false;
    // §10.3 (S9): cada asignación, de una pieza del programa y de su tipo, en un lugar de fábrica o nuevo
    const lugares = Object.assign({}, catalogos.HOSPITALES, g.hospitalesNuevos);
    const contextoReportes = { tipos: catalogos.TIPOS_REPORTE, piezas: catalogos.PIEZAS_REPORTE, lugares, reglas: catalogos.REGLAS_QUIRO };
    if (!RR.esAsignacionesValidas(g.asignacionesReporte, contextoReportes)) return false;
    const paises = unirCatalogoSuscripcion(g, catalogos).paises;
    if (!Object.values(g.hospitalesNuevos).every((h) => typeof h[CLAVE_PAIS] === 'string' && paises.some((v) => v.paisId === h[CLAVE_PAIS]))) return false;
    return !Object.hasOwn(g, CLAVE_COBROS) || esCobrosValidos(g, catalogos);
  }

  // loop_041, tanda 2b (§8; T2, T9): `cobros` de cuentas de la unión con plan, con su forma exacta (FA.esCobrosValidos). Validarla pide las reglas de la
  // cuenta (los topes de los datos de la factura); sin `cobros` no hacen falta (una 13 de antes se valida con los catálogos de antes).
  function esCobrosValidos(g, catalogos) {
    if (!esObjetoPlano(catalogos.REGLAS_CUENTA)) throw new Error('Faltan los catálogos del guardado: REGLAS_CUENTA');
    return FA.esCobrosValidos(g[CLAVE_COBROS], { cuentas: Q.unirCuentas(catalogos.CUENTAS, g.cuentas), planes: g.planes,
      reglas: Object.assign({}, catalogos.REGLAS_QUIRO, catalogos.REGLAS_CUENTA) });
  }

  // §10.2: cada cambio aplicado del precio para todos, en orden de cuándo, da dos versiones (al mes y al año) del plan con precio en el país
  // predeterminado, con su día, su firma y su porqué. Un «Restablecer» da las de fábrica: AQ lo guarda con el valor de fábrica (valorNuevo). Lo de
  // tratante y lo frenado no rigen (P3): quedan como historial.
  function convertirPreciosDeLa12(cambios, catalogos) {
    const fabrica = catalogos.CATALOGO_SUSCRIPCION_DE_FABRICA;
    const paisId = fabrica.paisPredeterminado;
    const generales = (Array.isArray(cambios) ? cambios : []).map((c, i) => ({ c, i }))
      .filter(({ c }) => esObjetoPlano(c) && c.parametroId === PARAMETRO_PRECIO && c.nivel === NIVEL_GENERAL && c.resultado === AQ.RESULTADOS.aplicado)
      .sort((a, b) => (a.c.cuando === b.c.cuando ? a.i - b.i : (a.c.cuando < b.c.cuando ? -1 : 1))).map(({ c }) => c);
    const versiones = [];
    generales.forEach((c) => {
      const desde = c.cuando.slice(0, 10);
      const moneda = catalogos.MONEDAS.find((m) => m.codigo === CS.buscarVigente(fabrica.paises, { paisId }, desde).moneda);
      [[PERIODO_MENSUAL, 1], [PERIODO_ANUAL, MESES_PAGADOS_DEL_ANIO]].forEach(([periodo, meses]) => versiones.push({ id: `${PREFIJO_PRECIO}-${versiones.length + 1}`,
        planId: PLAN_DEL_PRECIO_DE_LA_V12, paisId, periodo, moneda: moneda.codigo, centavos: c.valorNuevo * (10 ** moneda.decimales) * meses, desde,
        firma: { papel: c.papel, nombre: c.nombre, cuando: c.cuando }, porque: c.porque }));
    });
    return versiones;
  }

  // §10.2, matriz cerrada: nada se borra; el país predeterminado en cada lugar nuevo, el catálogo con los precios convertidos y las asignaciones vacías.
  // Sobre una copia; quien llama valida la 13 antes de usarla. hoy: como las demás migraciones.
  function migrarDe12a13(g, catalogos, hoy) {
    exigirCatalogosV13(catalogos);
    if (!(hoy instanceof Date)) throw new Error('Pasar a la versión 13 necesita la fecha de hoy');
    if (!esObjetoPlano(g) || g.version !== VERSION_12) throw new Error('Solo se migra a la versión 13 un guardado de la versión 12');
    const copia = copiarProfundo(g);
    const paisId = catalogos.CATALOGO_SUSCRIPCION_DE_FABRICA.paisPredeterminado;
    Object.values(esObjetoPlano(copia.hospitalesNuevos) ? copia.hospitalesNuevos : {}).filter(esObjetoPlano).forEach((h) => { h[CLAVE_PAIS] = paisId; });
    const catalogoSuscripcion = { paises: [], impuestos: [], precios: convertirPreciosDeLa12(copia.parametrosQuiro, catalogos) };
    return Object.assign(copia, { catalogoSuscripcion, asignacionesReporte: [], version: VERSION_13 });
  }

  const resultado13 = (r, extra) => Object.assign({ respaldoV12: null }, r, extra);

  // Como pasarA12: una 12 que no se abre o no se deja migrar se respalda en su clave y no se pisa.
  function pasarA13(r12, texto, catalogos, hoy) {
    const respaldoV12 = r12.desde === VERSION_12 ? texto : null;
    if (r12.descartado) return resultado13(r12, respaldoV12 ? { respaldoV12, respaldoDescartado: null } : {});
    if (r12.registro === null) return resultado13(r12);
    const noMigrable = () => resultado13(descartar6(MOTIVOS.V12_NO_MIGRABLE, { desde: r12.desde, respaldoV4: r12.respaldoV4, respaldoV5: r12.respaldoV5 }),
      { respaldoV6: r12.respaldoV6, respaldoV7: r12.respaldoV7, respaldoV8: r12.respaldoV8, respaldoV9: r12.respaldoV9, respaldoV10: r12.respaldoV10,
        respaldoV11: r12.respaldoV11, respaldoV12 });
    let migrado = null;
    try {
      migrado = migrarDe12a13(r12.registro, catalogos, hoy);
    } catch (error) {
      return noMigrable();
    }
    return esRegistroV13Valido(migrado, catalogos) ? resultado13(r12, { registro: migrado, migrado: true, respaldoV12 }) : noMigrable();
  }

  // → { registro, migrado, descartado, respaldoV4 … respaldoV12, respaldoDescartado, motivo, desde }. Nunca lanza por lo leído; sí lanza si faltan la
  // semilla, los catálogos (con los de la 12, CATALOGO_SUSCRIPCION_DE_FABRICA, MONEDAS y PLANES, válidos), crearBase, crearCobertura u hoy.
  function abrirGuardado(texto, semilla, catalogos, crearBase, crearCobertura, hoy) {
    exigirArgumentosDeAbrir(semilla, catalogos, crearBase, crearCobertura, hoy);
    exigirCatalogosV13(catalogos);
    const { leido, version } = typeof texto === 'string' && texto !== '' ? leerVersion(texto) : { leido: null, version: null };
    if (version !== VERSION_13) return pasarA13(abrirHastaV12(texto, semilla, catalogos, crearBase, crearCobertura, hoy), texto, catalogos, hoy);
    const extra = { desde: VERSION_13, respaldoDescartado: texto };
    const envolver = (r) => resultado13(resultado12(resultado11(resultado10(resultado9(resultado8(resultado7(r)))))));
    try {
      return esRegistroV13Valido(leido, catalogos) ? envolver(resultado6(leido, { desde: VERSION_13 })) : envolver(descartar6(MOTIVOS.V13_INVALIDA, extra));
    } catch (error) {
      return envolver(descartar6(`${MOTIVOS.ERROR}: ${error && error.name ? error.name : 'Error'}`, extra));
    }
  }

  // ---------- loop_043 (DISENO_IDENTIDAD_PACIENTE.md §6; D-159): la identidad del paciente, encima de abrirGuardado ----------
  // De una edad no sale una fecha de nacimiento sin inventarla: un paciente con la forma vieja (cédula y edad) o con una identidad que
  // no vale reinicia la maqueta con los datos de ejemplo. El texto leído va al respaldo de descartados y ningún respaldo de versión
  // queda puesto: así no se protege contra escritura y se sigue guardando. abrirGuardado no cambia (esta capa se compone encima).
  function exigirCatalogosIdentidad(catalogos) {
    ['PAISES_IDENTIDAD', 'AJUSTES_DE_PRUEBA', 'CATALOGO_SUSCRIPCION_DE_FABRICA'].forEach((clave) => {
      if (!catalogos || !catalogos[clave]) throw new Error(`Faltan los catálogos de la identidad del paciente: ${clave}`);
    });
  }

  function revisarIdentidades(lectura, texto, catalogos, hoy) {
    exigirCatalogosIdentidad(catalogos);
    const registro = lectura.registro;
    if (registro === null) return Object.assign({}, lectura, { reinicioPorIdentidad: false });
    const contexto = { catalogo: unirCatalogoSuscripcion(registro, catalogos), paises: catalogos.PAISES_IDENTIDAD, hoy, ajustes: catalogos.AJUSTES_DE_PRUEBA };
    const pacientes = Object.values(registro.listas).flatMap((lista) => lista.pacientes);
    if (pacientes.every((p) => IP.esIdentidadGuardadaValida(p, contexto))) return Object.assign({}, lectura, { reinicioPorIdentidad: false });
    const respaldos = Object.fromEntries(['respaldoV4', 'respaldoV5', 'respaldoV6', 'respaldoV7', 'respaldoV8', 'respaldoV9', 'respaldoV10', 'respaldoV11', 'respaldoV12']
      .map((clave) => [clave, null]));
    return Object.assign(descartar6(MOTIVOS.IDENTIDAD, { desde: lectura.desde, respaldoDescartado: texto }), respaldos, { reinicioPorIdentidad: true });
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

  // loop_034 (§8.3): toda función pública de las capas 4 a 7 recibe los catálogos con los hospitales que esas versiones
  // conocían (posicion = el lugar de `catalogos` en sus argumentos); su regla no cambia.
  const hastaV7 = (funcion, posicion) => (...argumentos) => {
    const conCatalogos = [...argumentos];
    conCatalogos[posicion] = restringirHastaV7(argumentos[posicion]);
    return funcion(...conCatalogos);
  };

  const api = Object.freeze({
    VERSION,
    VERSION_ANTERIOR,
    VERSION_6,
    VERSION_7,
    VERSION_8,
    VERSION_9,
    VERSION_10,
    VERSION_11,
    VERSION_12,
    VERSION_13,
    VERSION_ACTUAL,
    CLAVE,
    CLAVE_RESPALDO_V4,
    CLAVE_RESPALDO_V5,
    CLAVE_RESPALDO_V6,
    CLAVE_RESPALDO_V7,
    CLAVE_RESPALDO_V8,
    CLAVE_RESPALDO_V9,
    CLAVE_RESPALDO_V10,
    CLAVE_RESPALDO_V11,
    CLAVE_RESPALDO_V12,
    CLAVE_RESPALDO_DESCARTADO,
    PAPELES_VER_COMO,
    LISTAS_HASTA_LA_VERSION_5,
    HOSPITALES_HASTA_LA_VERSION_7,
    ESPECIALIDAD_DE_LA_VERSION_5,
    MOTIVOS_DESCARTE,
    esRegistroV4Valido: hastaV7(esRegistroV4Valido, 1),
    esRegistroValido: hastaV7(esRegistroValido, 1),
    migrarDe4a5: hastaV7(migrarDe4a5, 2),
    leerGuardado: hastaV7(leerGuardado, 2),
    esRegistroV6Valido: hastaV7(esRegistroV6Valido, 1),
    migrarDe5a6: hastaV7(migrarDe5a6, 2),
    abrirHastaV6: hastaV7(abrirHastaV6, 2),
    esRegistroV7Valido: hastaV7(esRegistroV7Valido, 1),
    migrarDe6a7: hastaV7(migrarDe6a7, 2),
    abrirHastaV7: hastaV7(abrirHastaV7, 2),
    esRegistroV8Valido,
    migrarDe7a8,
    abrirHastaV8,
    esRegistroV9Valido,
    migrarDe8a9,
    abrirHastaV9,
    esRegistroV10Valido,
    migrarDe9a10,
    abrirHastaV10,
    esRegistroV11Valido,
    migrarDe10a11,
    abrirHastaV11,
    esRegistroV12Valido,
    migrarDe11a12,
    abrirHastaV12,
    esRegistroV13Valido,
    migrarDe12a13,
    abrirGuardado,
    revisarIdentidades,
  });

  raiz.QuiroGuardado = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
