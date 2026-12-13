'use strict';
// Arranque de la maqueta: registro (datos inventados y guardado en el navegador), estado de la interfaz,
// persona y firma, navegación entre pantallas, ayuda, menú plegable, confirmación y atajos de URL.
// Piezas comunes: interfaz.js · pantallas: vista_*.js · reglas: estado.js, reglas.js, materiales.js,
// medicion.js, ajustes.js, equipo.js, tablas_referencia.js, plantillas_hospital.js, lector_csv.js y buscador_cie.js ·
// guardado: guardado.js (versión 9 desde loop_035, que abre de la 8 a la 4 sin pérdida) · datos: datos.js.
// loop_031: alta por dos rutas (alta.js, vista_alta.js) y cobertura de cada lista (cobertura.js, vista_plan.js).
// loop_036, tanda 2e: el cuarto papel de «Ver como» (equipo de QUIRO: no ve listas ni pacientes), los hospitales vigentes
// (HO.armarHospitalesVigentes, una sola puerta), la prueba que rige por titular (AQ.armarReglasPlan) y «Hospitales y clínicas».
// loop_038, tanda 2f: el papel del administrador con el nombre del lugar (LQ.nombrarConArticulo) y lo que «Hospitales y clínicas»
// hace con un lugar (agregar sin pedido, extender, corregir datos, historial, contacto de quien pide).
// loop_036, tanda 2f: «Ajustes de QUIRO», la franja de D-111 (FR.describirFranja), «Mi plan» con los puestos y la prueba que
// rigen, e «Invitar» con el tope de equipo y el tratante en lista ajena.
// Todo cambio queda en el registro, que se guarda SOLO en este navegador (decisión 17 de loop_016).
// Desde loop_018 el registro tiene todas las listas de la persona de ejemplo (decisión 7; tres desde loop_025, D.LISTAS); las pantallas ven la lista
// abierta, y los ajustes que la maqueta usa se leen del valor que rige en esa lista (decisión 9).

(function iniciarApp() {
  const E = globalThis.QuiroEstado;
  const R = globalThis.QuiroReglas;
  const D = globalThis.QuiroDatos;
  const M = globalThis.QuiroMateriales;
  const MED = globalThis.QuiroMedicion;
  const A = globalThis.QuiroAjustes;
  const Q = globalThis.QuiroEquipo;
  const T = globalThis.QuiroTablas;
  const P = globalThis.QuiroPlantillas;
  const G = globalThis.QuiroGuardado;
  const CSV = globalThis.QuiroCsv;
  const CIE = globalThis.QuiroCie;
  // loop_031: la cobertura de cada lista y el alta (DISENO_ALTA_Y_PLAN.md)
  const C = globalThis.QuiroCobertura;
  const AL = globalThis.QuiroAlta;
  // loop_034: la cuenta de la persona (correo, código, «Mis datos», auditoría) y su contraseña (política y huella)
  const CU = globalThis.QuiroCuenta;
  const CT = globalThis.QuiroContrasena;
  // loop_035: el convenio de cada hospital y la confirmación de las listas (DISENO_ADMINISTRADOR_HOSPITAL.md §2.2 y §4.3)
  const MH = globalThis.QuiroMedicosHospital;
  // loop_035, tanda 2d (§2.3, §2.4): el papel de quien administra el hospital y su catálogo con la cola de lo propuesto
  const HO = globalThis.QuiroHospital;
  const CH = globalThis.QuiroCatalogoHospital;
  // loop_035, tanda 2f (§6): los reportes del hospital y el registro de accesos (solo se agrega)
  const RP = globalThis.QuiroReportes;
  // loop_036, tanda 2c (DISENO_EQUIPO_QUIRO.md §5): los parámetros que administra el equipo de QUIRO (el precio, por ahora)
  const AQ = globalThis.QuiroAjustesQuiro;
  // loop_036, tanda 2d (§8.2): lo que hace el equipo de QUIRO (el pedido de hospital de muestra del registro nuevo)
  // loop_036, tanda 2e (§3, §4): y sus acciones sobre hospitales (piloto, contrato, hospitales nuevos)
  const EQ = globalThis.QuiroEquipoQuiro;
  // loop_036, tanda 2f (§6): la franja de cobertura de D-111 (textos y días que administra el equipo de QUIRO)
  const FR = globalThis.QuiroFranja;
  // loop_038, tanda 2f (DISENO_HOSPITALES_Y_CLINICAS.md §3.3, §5, §6): los datos de un lugar, su artículo, la extensión y su historial
  const LQ = globalThis.QuiroLugaresQuiro;
  // loop_039, tanda 2d (DISENO_SOPORTE_QUIRO.md §4 a §6, §10): la hora prometida y los pedidos al equipo de QUIRO (suscripción, muestras, acuse)
  const RL = globalThis.QuiroRelojAtencion;
  const SQ = globalThis.QuiroSoporteQuiro;
  // loop_040, tanda 2c (DISENO_CATALOGO_IDIOMA_REPORTES.md §4, §5.1): el catálogo de suscripción (precios e impuestos por país)
  const CS = globalThis.QuiroCatalogoSuscripcion;
  // loop_040, tanda 2e (§8.3): las piezas de reporte, cuál imprime cada hospital y el armado con los datos de un solo hospital
  const RR = globalThis.QuiroRegistroReportes;
  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §3): la identidad del paciente (fecha de nacimiento, documento, nacionalidad y repetidos)
  const IP = globalThis.QuiroIdentidadPaciente;
  // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §6.1): entrar, Google o Microsoft de ejemplo, olvidé mi contraseña y la sesión de este equipo
  const AC = globalThis.QuiroAcceso;
  // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §5.1, §6.3 a §6.5): el estado del plan de la persona, cobrar y facturar Pro, la Kushki de ejemplo
  // (detrás del contrato PasarelaPago) y descargar mis datos
  const PC = globalThis.QuiroPlanCuenta;
  const FA = globalThis.QuiroFacturacion;
  const PE = globalThis.QuiroPasarelaEjemplo;
  const DP = globalThis.QuiroDatosPersonales;
  const VISTAS = {
    lista: globalThis.QuiroVistaLista,
    anotar: globalThis.QuiroVistaAnotar,
    ficha: globalThis.QuiroVistaFicha,
    calendario: globalThis.QuiroVistaCalendario,
    materiales: globalThis.QuiroVistaMateriales,
    llamada: globalThis.QuiroVistaLlamada,
    desenlace: globalThis.QuiroVistaDesenlace,
    medicion: globalThis.QuiroVistaMedicion,
    cuenta: globalThis.QuiroVistaCuenta,
    equipo: globalThis.QuiroVistaEquipo,
    ajustes: globalThis.QuiroVistaAjustes,
    tablas: globalThis.QuiroVistaTablas,
    alta: globalThis.QuiroVistaAlta,
    plan: globalThis.QuiroVistaPlan,
    seguridad: globalThis.QuiroVistaEntradaSeguridad, // loop_034 (§3.8): sección de «Mi cuenta», como plan
    susPedidos: globalThis.QuiroVistaSusPedidos, // loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8.1): sección de «Mi cuenta», como seguridad
    misListas: globalThis.QuiroVistaMisListas, // loop_034 (§2.4): «Mis listas»
    agregar: globalThis.QuiroVistaAgregarLista, // loop_034 (§2.5): «Agregar lista»
    medicos: globalThis.QuiroVistaMedicos, // loop_035, tanda 2e (§4.4): «Médicos y listas» de quien administra el hospital
    reportes: globalThis.QuiroVistaReportes, // loop_035, tanda 2f (§6.2): «Reportes» con el detalle que queda registrado
    administracion: globalThis.QuiroVistaAdministracion, // loop_035, tanda 2f (§7.1): «Administración del hospital»
    formatoImpresion: globalThis.QuiroVistaFormatoImpresion, // loop_035, tanda 2f (§3.5): segmento de «Catálogo y ajustes», como plan
    hospitalesQuiro: globalThis.QuiroVistaHospitalesQuiro, // loop_036, tanda 2e (§3.1): «Hospitales y clínicas» del equipo de QUIRO (loop_038)
    parametrosQuiro: globalThis.QuiroVistaParametrosQuiro, // loop_036, tanda 2f (§5.4): «Ajustes de QUIRO»
    catalogoQuiro: globalThis.QuiroVistaCatalogoQuiro, // loop_040, tanda 2d (§7.2, §7.3): «Planes y precios» y «Países e impuestos», dentro de «Ajustes de QUIRO»
    reportesQuiro: globalThis.QuiroVistaReportesQuiro, // loop_040, tanda 2f (§8.6): «Reportes», dentro de «Ajustes de QUIRO», y el dibujo de un reporte
    soporteQuiro: globalThis.QuiroVistaSoporteQuiro, // loop_036, tanda 2g (§7.1): «Cuentas y pruebas»
    pedidosQuiro: globalThis.QuiroVistaPedidosQuiro, // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §7): «Pedidos», la bandeja del equipo de QUIRO
    // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4): la zona pública (portada, planes, términos, entrar, olvidé mi contraseña), la
    // bienvenida y el buzón «Correos de ejemplo» de la maqueta
    portada: globalThis.QuiroVistaPortada,
    entrar: globalThis.QuiroVistaEntrar,
    bienvenida: globalThis.QuiroVistaBienvenida,
    correosEjemplo: globalThis.QuiroVistaCorreosEjemplo,
    // loop_041, tanda 2b (§4.2, §4.3): «Mi plan y facturas», pagar y cancelar; descargar mis datos; «Hablemos»
    miPlan: globalThis.QuiroVistaMiPlan,
    descargarDatos: globalThis.QuiroVistaDescargarDatos,
    hablemos: globalThis.QuiroVistaHablemos,
  };
  if (!E || !R || !D || !M || !MED || !A || !Q || !T || !P || !G || !CSV || !CIE || !C || !AL || !CU || !CT || !AC || !PC || !FA || !PE || !DP || !MH || !HO || !CH || !RP || !AQ || !EQ || !FR || !LQ || !RL || !SQ || !CS || !RR || !globalThis.QuiroInterfaz || !globalThis.QuiroVistaPlantillas || Object.values(VISTAS).some((v) => !v)) {
    throw new Error('La maqueta necesita estado.js, reglas.js, materiales.js, medicion.js, ajustes.js, equipo.js, buscador_cie.js, tablas_referencia.js, plantillas_hospital.js, lector_csv.js, guardado.js, datos.js, contrasena.js, cuenta.js, acceso.js, facturacion.js, plan_cuenta.js, pasarela_ejemplo.js, datos_personales.js, reloj_atencion.js, hospital.js, medicos_hospital.js, lugares_quiro.js, soporte_quiro.js, catalogo_suscripcion.js, ajustes_quiro.js, equipo_quiro.js, franja_cobertura.js, catalogo_hospital.js, reportes.js, registro_reportes.js, interfaz.js y las vistas cargados antes de app.js');
  }
  // loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8.1; C-16): el nombre de la sección de «Mi cuenta» que dicen los acuses sale de su vista (una sola fuente)
  const TITULO_SUS_PEDIDOS = VISTAS.susPedidos.TITULO;

  // Ajustes que rigen en la lista abierta (decisión 9 de loop_018). Es SIEMPRE el mismo objeto: las vistas lo reciben
  // una vez y leen sus valores al pintar; al cambiar de lista o un ajuste se rellena de nuevo (actualizarAjustes).
  const AJ = Object.assign({}, D.AJUSTES_DE_PRUEBA);
  // Guardado (loop_022, decisión 1): la versión, la clave y los validadores viven en guardado.js. La semilla de las tablas
  // de referencia sale de los datos de fábrica (T.armarSemilla); los catálogos validan lo leído del navegador.
  // loop_025: las cirugías de fábrica de cada especialidad, con su especialidad.
  const SEMILLA_TABLAS = T.armarSemilla({ materialesPorCirugia: D.MATERIALES_POR_CIRUGIA, tiposCirugia: T.armarCirugiasSemilla(D.CIRUGIAS_POR_ESPECIALIDAD),
    tiposExamen: D.AUTORIZACIONES_BASE, causas: R.CAUSAS });
  // loop_036 (§8.3): la 10 valida los parámetros de QUIRO y lo que escribe el equipo con su catálogo y sus topes
  // loop_038 (§9.1): la 11 valida además el tipo de cada lugar (TIPOS_LUGAR) y las extensiones (REGLAS_QUIRO.diasExtensionConvenio)
  // loop_039, tanda 2d (§10.1): la 12 valida los pedidos con sus tipos (TIPOS_PEDIDO) y migra la hora prometida con el horario (HORARIO_ATENCION)
  // loop_040, tanda 2c (§10.1): la 13 valida el catálogo de suscripción guardado con el de fábrica, sus monedas y sus planes
  // loop_040, tanda 2e (§10.1, §10.3): y las asignaciones de reportes con los tipos y las piezas del programa
  const CATALOGOS_GUARDADO = Object.freeze({ CUENTAS: D.CUENTAS, LISTAS: D.LISTAS, HOSPITALES: D.HOSPITALES, CATALOGO_AJUSTES: D.CATALOGO_AJUSTES, PERSONAS: D.PERSONAS,
    ESPECIALIDADES: D.ESPECIALIDADES, REGLAS_HOSPITAL: D.REGLAS_HOSPITAL, PARAMETROS_QUIRO: D.PARAMETROS_QUIRO, REGLAS_QUIRO: D.REGLAS_QUIRO, TIPOS_LUGAR: D.TIPOS_LUGAR,
    TIPOS_PEDIDO: D.TIPOS_PEDIDO, HORARIO_ATENCION: D.HORARIO_ATENCION, CATALOGO_SUSCRIPCION_DE_FABRICA: D.CATALOGO_SUSCRIPCION_DE_FABRICA, MONEDAS: D.MONEDAS,
    PLANES: D.PLANES, TIPOS_REPORTE: D.TIPOS_REPORTE, PIEZAS_REPORTE: RR.listarPiezas(D.TIPOS_REPORTE),
    // loop_043 (§6): con qué se valida la identidad del paciente al abrir el guardado (G.revisarIdentidades)
    PAISES_IDENTIDAD: D.PAISES_IDENTIDAD, AJUSTES_DE_PRUEBA: D.AJUSTES_DE_PRUEBA,
    // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §8; A13): con qué se validan los datos de la factura de la clave opcional `cobros`
    REGLAS_CUENTA: D.REGLAS_CUENTA });
  const DURACION_AVISO_BREVE_MS = 4000;
  const PANTALLAS = Object.freeze(['lista', 'anotar', 'calendario', 'materiales', 'medicion', 'equipo', 'ajustes', 'cuenta', 'alta', 'listas', 'agregar', 'medicos', 'reportes', 'administracion', 'hospitales', 'parametros', 'soporte', 'pedidos', 'portada', 'planes', 'terminos', 'entrar', 'recuperar', 'bienvenida', 'plan', 'pagar', 'cancelar', 'descargar', 'hablemos']);
  const TITULOS_PANTALLA = Object.freeze({
    lista: 'Lista de espera', anotar: 'Anotar paciente', calendario: 'Calendario del quirófano', materiales: 'Hoja de materiales', medicion: 'Medición',
    equipo: 'Equipo de esta lista', ajustes: 'Ajustes', cuenta: 'Mi cuenta', alta: 'Crear cuenta', listas: 'Mis listas', agregar: 'Agregar lista',
    medicos: 'Médicos y listas', reportes: 'Reportes', administracion: 'Administración del hospital', hospitales: 'Hospitales y clínicas',
    parametros: 'Ajustes de QUIRO', soporte: 'Suscripciones', pedidos: 'Pedidos', // loop_040, tanda 2d (§7.4): antes «Cuentas y pruebas»
    // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.2): el título de cada pantalla nueva (WCAG 2.4.2)
    portada: 'La lista de espera quirúrgica, sin hojas de cálculo', planes: 'Planes', terminos: 'Términos y política de privacidad', entrar: 'Iniciar sesión',
    recuperar: 'Olvidé mi contraseña', bienvenida: 'Le damos la bienvenida',
    // loop_041, tanda 2b (§4.2)
    plan: 'Mi plan y facturas', pagar: 'Elegir plan y pagar', cancelar: 'Cancelar el plan', descargar: 'Descargar mis datos', hablemos: 'Hablemos',
  });
  // loop_041, tanda 2a (§4.1, matriz M4): la zona pública (antes de entrar no hay menú de la aplicación; no es de una lista ni de un modo)
  // y las pantallas de la cuenta propia (piden una persona con cuenta). Tanda 2b (A10 cerrado): «Hablemos» es pública; las de «Mi plan», de la cuenta
  const PANTALLAS_PUBLICAS = Object.freeze(['portada', 'planes', 'terminos', 'alta', 'entrar', 'recuperar', 'hablemos']);
  const PANTALLAS_DE_CUENTA = Object.freeze(['bienvenida', 'plan', 'pagar', 'cancelar', 'descargar']);
  // loop_041, paso 4b (Q-1 de la QA; M4 fila 1, T12, T13; A27): lo elegido en ESTA pestaña: nada (null), «Ver como» o «Cerrar sesión». Sin cuenta en uso
  // la persona es la de «Ver como» de la lista abierta, que siempre tiene cuenta (y tras salir suele ser la cuenta que salió): la guarda de M4 mira esto
  const ELECCION_PESTANA = Object.freeze({ verComo: 'verComo', salio: 'salio' });
  const CLAVE_ELECCION_PESTANA = 'quiro-maqueta-eleccion-pestana';
  // loop_034 (§2.2, fila 4): sin lista abierta solo se ven la cuenta y sus listas (loop_041: y la zona pública, la bienvenida y las de «Mi plan»)
  const PANTALLAS_SIN_LISTA = Object.freeze(['cuenta', 'alta', 'listas', 'agregar', 'bienvenida', 'plan', 'pagar', 'cancelar', 'descargar', ...PANTALLAS_PUBLICAS]);
  // loop_035 (§2.4; B2): el administrador del hospital solo ve las del hospital y su cuenta; las del hospital, solo él
  const PANTALLAS_ADMINISTRADOR = Object.freeze(['medicos', 'ajustes', 'reportes', 'administracion', 'cuenta']);
  const PANTALLAS_DEL_HOSPITAL = Object.freeze(['medicos', 'reportes', 'administracion']);
  const PAPEL_CUENTA = 'cuenta';
  const PAPEL_VISIBLE_SIN_LISTA = 'Sin lista abierta';
  // loop_035 (§2.3, §2.4; D-106): el tercer papel de «Ver como» (no es un papel de pacientes: no está en D.PERSONAS, L2)
  // loop_038, tanda 2f (§3.3): el papel visible lleva el nombre del lugar (nombrarPapelAdministrador, más abajo)
  const PAPEL_ADMINISTRADOR = HO.PAPEL_ADMINISTRADOR;
  const SERVICIO_ADMINISTRADOR = 'Administración del hospital';
  const TEXTO_FUERA_DEL_MODO = 'Como administrador no trabaja en las listas: los pacientes se ven en «Reportes», sin modificar.';
  const TITULO_CATALOGO = 'Catálogo y ajustes del hospital';
  // loop_036, tanda 2e (§2.3; D-108 (3), D-036-3): el cuarto papel de «Ver como». No es de un hospital ni de una lista y no tiene
  // cuenta: solo ve sus pantallas («Ajustes de QUIRO» desde la tanda 2f; «Cuentas y pruebas» desde la 2g). Fuera del modo, nadie las abre.
  const PAPEL_EQUIPO_QUIRO = HO.PAPEL_EQUIPO_QUIRO;
  const PAPEL_VISIBLE_EQUIPO_QUIRO = 'Equipo de QUIRO';
  const SERVICIO_EQUIPO_QUIRO = 'Equipo de QUIRO';
  const TEXTO_FUERA_DEL_EQUIPO = 'El equipo de QUIRO no ve listas ni pacientes: administra cuentas, precios y contratos.';
  const TEXTO_ENTRA_EQUIPO_QUIRO = (nombre) => `Ve la maqueta como ${nombre} (equipo de QUIRO). No ve listas ni pacientes: administra cuentas, precios y contratos.`;
  // tanda 2f (C-37): suma «Ajustes de QUIRO»; tanda 2g: y «Cuentas y pruebas»
  // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §7.1; S15): y «Pedidos», que es su pantalla de inicio (muestra el contacto de quien pide: en
  // las dos listas, para que nadie fuera del modo la abra ni «Reiniciar maqueta» la pinte para otro papel)
  const PANTALLAS_EQUIPO_QUIRO = Object.freeze(['pedidos', 'hospitales', 'parametros', 'soporte']);
  const PANTALLAS_DEL_EQUIPO_QUIRO = Object.freeze(['pedidos', 'hospitales', 'parametros', 'soporte']);
  const INICIO_EQUIPO_QUIRO = 'pedidos';
  // loop_034: las reglas de la cuenta (código, contraseña, huella) con las del plan (cifras del código, registro)
  // loop_035 (§2.2): y las del hospital (el piloto decide la prueba y la confirmación de una lista nueva)
  const REGLAS_CUENTA = Object.freeze(Object.assign({}, D.REGLAS_PLAN, D.REGLAS_CUENTA, D.REGLAS_HOSPITAL));
  // loop_031 (§2.5): los catálogos con los que alta.js valida y arma una lista nueva
  // loop_033 (D-128): y el lado con que nace marcada la lista según el servicio
  // loop_036, tanda 2e (§2.4): con los hospitales vigentes y las listas del catálogo con su marca (armarCatalogosAlta, más abajo)
  // loop_034 (§2.2): lo que se hace sin lista (crear la cuenta, cambiar sus datos) se firma «Su cuenta»
  // loop_036, tanda 2e (§2.3): y lo que hace el equipo de QUIRO, «Equipo de QUIRO»
  const PAPELES_FIRMA = Object.freeze({ administrador: 'Administra QUIRO por el hospital', maqueta: 'Maqueta', cuenta: 'Su cuenta', equipoQuiro: 'Equipo de QUIRO' });
  // loop_031 (§6.1): la causa de «solo para mirar» de D-9 (nadie a cargo); la otra es Q.CAUSA_COBERTURA
  const CAUSA_EQUIPO = 'equipo';
  // loop_034 (§5.3; D-129): la lista que se cerró porque nadie la aceptó en el plazo (se ve todo y no se cambia nada)
  const CAUSA_CERRADA = Q.CAUSA_CERRADA;
  const TEXTO_CERRADA = 'La lista se cerró porque nadie la aceptó en el plazo: se ve todo y no se cambia nada.';
  const DEFINICION_MODO = D.CATALOGO_AJUSTES.find((d) => d.id === 'C.1');

  const RESUMEN_GENERAL = Object.freeze({
    listo: 'Listo para operarse',
    caduca: 'Algo caduca pronto',
    falta: 'Le falta algo',
  });

  // Mapas sin prototipo: un atajo de URL como ?ayuda=toString no encuentra nada heredado (H4 de loop_015).
  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));

  // Los textos que dicen un valor de prueba o el modo de la lista se arman al abrir la ayuda (son funciones): así dicen
  // el valor que rige en la lista abierta, no el del arranque (decisión 9 de loop_018).
  const TEXTOS_AYUDA = crearMapa({
    chequeo: {
      titulo: 'Chequeo antes de la cirugía',
      parrafos: () => [
        'Son los exámenes de sangre, las autorizaciones que pidió su médico (por ejemplo, Medicina Interna) y, si el paciente la tiene, la cobertura del seguro.',
        'Se mira hasta cuándo vale cada uno. Manda el que vence primero.',
        `En esta lista una autorización nunca vale más de ${describirAjuste('2.3')} (ajuste 2.3). A los exámenes se les sugieren ${AJ.mesesVigenciaExamenes} meses y el aviso llega ${AJ.diasAvisoCaduca} días antes: son valores de prueba que usted puede corregir.`,
      ],
      estados: true,
    },
    materiales: {
      titulo: 'Materiales',
      parrafos: () => [
        AJ.usaHojaMateriales
          ? 'La hoja de materiales de la cirugía (quién pone cada material: casa comercial, hospital o el paciente), si ya se pidió y si llegó.'
          : 'Lo que se pide para la cirugía (quién pone cada material: casa comercial, hospital o el paciente), si ya se pidió y si llegó. Esta lista no usa hoja revisada (ajuste 5.1).',
        'Queda «Listo» solo cuando alguien marcó que llegó todo lo que se pidió. Lo que trae el paciente no se pide: se le dice en la llamada de confirmación.',
        'Si se pidió y aún no llega, dice «Falta · pedido el …, aún no llega» o cuánto llegó.',
      ],
    },
    hoja: {
      titulo: 'Hoja de materiales',
      parrafos: () => [
        AJ.usaHojaMateriales
          ? `En esta lista (${describirModoLista()}), ${describirQuienApruebaHoja()}`
          : 'Esta lista no usa hoja revisada por el tratante (ajuste 5.1 = no): se anota qué se pide, cuándo se pidió y si llegó, sin enviarla a revisión.',
        AJ.usaHojaMateriales
          ? 'Estados: borrador, en revisión, aprobada o devuelta. Una hoja aprobada se puede corregir mientras no se pida el material: vuelve a borrador y hay que enviarla otra vez.'
          : 'Lo anotado se puede cambiar mientras no se pida. Pregunta para la prueba (caso 12): ¿sirve una hoja, o basta con anotar qué se pidió y si llegó?',
        `Al pedir, QUIRO no le escribe a la casa comercial: se anota cuándo y por dónde se pidió. Hora límite: el día de quirófano anterior a la cirugía, antes de las ${describirAjuste('6.1')} (ajuste 6.1).`,
        AJ.constanciaLlegada
          ? 'Este hospital pide anotar la constancia de llegada (hoja de recepción, hoja de ruta o guía) al marcar que llegó (ajuste 7.2).'
          : 'Si dos cirugías del mismo día piden el mismo material, la hoja lo muestra para que el equipo decida. El código CIE-10 se puede anotar; no es obligatorio.',
      ],
    },
    plantilla: {
      titulo: 'Plantillas de materiales',
      parrafos: () => [
        'Una plantilla propone los materiales de una cirugía; no decide. Usted revisa cada uno, quita lo que no corresponde a este paciente y recién entonces se agrega.',
        'Hay tres fuentes: las plantillas de la lista (se guardan con «Guardar como plantilla»), las del hospital (las ven todas las listas del hospital) y «Lo que se pidió la última vez para esta cirugía», la hoja pedida más reciente de otro paciente con la misma cirugía.',
        'Las del hospital se usan igual que las de la lista: proponen y usted decide. Las mantiene quien administra QUIRO por el hospital.',
      ],
    },
    quienPone: {
      titulo: 'Quién pone cada material',
      parrafos: [
        'Cada material dice quién lo pone: la casa comercial, el hospital o el paciente.',
        'Lo de la casa comercial y del hospital se pide y se marca cuando llega. Lo que pone el paciente no se pide: QUIRO le recuerda al equipo decírselo en la llamada.',
      ],
    },
    stock: {
      titulo: 'Listado de stock',
      parrafos: () => [
        `El listado de stock dice qué material hay. Si pasó más de ${AJ.mesesStockViejo} mes desde el último (valor de prueba), la hoja avisa que puede estar viejo.`,
        'Pregunta para la prueba: ¿cada cuánto llega un listado nuevo?',
      ],
    },
    llamada: {
      titulo: 'Llamada de confirmación',
      parrafos: () => [
        `QUIRO le recuerda al equipo llamar al paciente ${describirAjuste('8.1')} antes de su fecha autorizada (ajuste 8.1 de esta lista). QUIRO no le escribe: llama una persona del equipo.`,
        `En la llamada se le dice qué material traer, que deje el antiagregante (con sus días anotados o ${AJ.diasAntiagreganteSinDato}, nunca menos) y lo que le vence antes de la fecha. El recordatorio del antiagregante no se apaga.`,
        'Se anota qué pasó: confirmó, no contesta (queda la hora; se puede volver a llamar), ya no desea operarse o se operó en otro lugar (estos dos lo sacan de la lista con ese motivo).',
      ],
    },
    causas: {
      titulo: 'Catálogo de causas',
      parrafos: [
        'Toda fecha que no se opera, y toda fecha que se mueve, lleva un motivo de la tabla de motivos del hospital, más «otra» con texto.',
        'Cada causa trae su marca: evitable, no evitable o por confirmar. Las por confirmar (examen alterado, falta de personal, quirófano cerrado por obras y «otra») se cuentan aparte hasta que se decida.',
        'En el examen alterado se anota cuándo se supo: si fue el día de la cirugía, no es evitable.',
        'Un motivo retirado no se ofrece para una fecha nueva; las fechas que ya lo usan lo siguen mostrando, con «(retirado)», y la Medición lo sigue contando.',
      ],
    },
    medicion: {
      titulo: 'La medición',
      parrafos: [
        'M1: de cada 100 fechas de cirugía dadas, cuántas se perdieron por una causa evitable. M2: cuántas se confirmaron con el paciente a tiempo. M3: cuántos pacientes vieron vencer algo de su chequeo mientras esperaban.',
        'Se calculan solo con lo anotado en la lista abierta: el desenlace y el motivo de cada fecha, las llamadas y los vencimientos.',
        'Con datos inventados solo se comprueba que la medición se puede hacer. La cifra real se mide con pacientes reales, después de la revisión legal.',
      ],
    },
    quirofano: {
      titulo: 'Quirófano',
      parrafos: () => [
        'La fecha de cirugía del paciente. QUIRO no reparte el quirófano: la fecha la pone una persona del equipo, en una de las fechas tentativas del calendario.',
        obtenerModo() === 'dirigida'
          ? 'En esta lista, dirigida por el tratante, el postgradista propone la fecha y el tratante la autoriza o la devuelve con un motivo. Mientras no se autorice, dice «Falta · fecha tentativa, sin aprobar».'
          : 'En esta lista, autogestionada, el postgradista da la fecha y el tratante ve y puede revisar cada elección, sin que se le pida permiso antes (D-59).',
        'Si la fecha ya pasó, la ficha pide «Anotar qué pasó»: operada, suspendida o movida, con su motivo. Hasta anotarlo se marca en rojo y se avisa en la lista, para que no se pierda el registro.',
      ],
    },
    orden: {
      titulo: 'El orden de la lista',
      parrafos: [
        '«Del que más espera»: la lista sale del paciente que más espera al que llegó último, como en la hoja de hoy.',
        'Los de «Fecha en riesgo» se muestran arriba, en su propio grupo, con cualquier orden. Es solo un aviso: no les cambia su lugar.',
        '«Listos primero» solo cambia cómo la ve usted: primero los listos, luego los que tienen algo por caducar y al final a los que les falta algo. No mueve a nadie.',
        '«Poner primero» (en la ficha o en «Más acciones» de cada fila) sube al paciente al grupo «Puestos primero», arriba de la lista, y queda anotado quién lo hizo y cuándo. «Quitar de primero» lo devuelve a su lugar.',
        'QUIRO no decide a quién operar ni cambia el orden por su cuenta: lo decide una persona del equipo.',
      ],
    },
    // loop_027 (D-83)
    riesgo: {
      titulo: 'Fecha en riesgo',
      parrafos: [
        'Avisa, solo en los pacientes que ya tienen fecha de quirófano, que algo puede hacer que la pierdan: un papel del chequeo que ya venció o que vence antes del día de la cirugía, o una hoja de materiales que falta, no está aprobada o fue devuelta.',
        'El nombre va en rojo, con la etiqueta «Fecha en riesgo» y el motivo, y estos pacientes se muestran primero. No cambia su lugar en la lista: solo cómo se ve.',
        'Lo que vence el mismo día de la cirugía todavía vale ese día: no avisa. Cuando se resuelve el motivo, el aviso desaparece solo.',
      ],
    },
    estados: {
      titulo: 'Qué quiere decir cada estado',
      parrafos: ['Cada paciente tiene tres puntos: chequeo, materiales y quirófano.'],
      estados: true,
    },
    verComo: {
      titulo: 'Ver como y reiniciar',
      parrafos: () => [
        'Es una ayuda de la maqueta, no de QUIRO: le deja probar la lista abierta con el papel de postgradista o con el de tratante, ver lo que hace quien administra QUIRO por un hospital con contrato o piloto y lo que hace el equipo de QUIRO.',
        `La lista abierta es ${describirModoLista()}: ${obtenerModo() === 'dirigida'
          ? 'el postgradista propone las fechas y arma la hoja de materiales; el tratante autoriza las fechas, aprueba o devuelve la hoja y aprueba la organización del mes.'
          : 'el postgradista elige y da las fechas; el tratante ve y puede revisar cada elección.'}`,
        'Cada cambio queda firmado con el nombre del papel que esté viendo.',
        // loop_035 (§2.3; D-106)
        'Como administrador de un hospital o clínica no se trabaja en las listas: se ven sus médicos y sus listas, su catálogo y sus ajustes, los reportes y la administración. En QUIRO real entra con su propia cuenta.',
        // loop_036, tanda 2e (§2.2; D-108 (3))
        'Como equipo de QUIRO no se ve ninguna lista ni ningún paciente: se ven los hospitales y sus contratos, los ajustes de QUIRO (precio, prueba, tope de equipo y la franja de cobertura) y las cuentas, para extender una prueba o devolver el acceso. En QUIRO real entra con su propia cuenta.',
        'Los cambios quedan guardados solo en este navegador. «Reiniciar maqueta» borra los cambios y vuelve a los datos inventados del inicio.',
      ],
    },
    // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): el documento con su tipo y su país (D-150)
    documentoPaciente: {
      titulo: 'Documento del paciente',
      parrafos: [
        'La cédula de Ecuador se revisa con su dígito verificador; el pasaporte y el documento de otro país, con la regla de ese país o de 5 a 20 letras o números.',
        'Si no tiene o no lo trae, elija «Sin documento». Con o sin documento, QUIRO avisa si ya hay alguien en la lista con el mismo nombre y la misma fecha de nacimiento.',
        'Si el documento ya está en la lista, no se anota dos veces.',
      ],
    },
    emision: {
      titulo: 'Fecha de emisión de la autorización',
      parrafos: () => [
        `Escriba la fecha en que se emitió el papel. QUIRO calcula hasta cuándo vale: ${describirAjuste('2.3')} como máximo en esta lista (ajuste 2.3).`,
        'Si el papel dice una fecha «válido hasta» anterior, escríbala en «Vale hasta». Una fecha posterior no se acepta.',
        'Pregunta para la prueba: ¿el papel de la autorización trae la fecha hasta la que vale?',
      ],
    },
    tipoLocal: {
      titulo: 'Tipos de cirugía',
      parrafos: () => [
        'Las cirugías salen de la tabla de referencia: primero las del hospital y después las que agregó esta lista. Lo retirado no se ofrece para un paciente nuevo.',
        `El tratante titular (${nombreDeCuenta(obtenerDefinicionLista().titularId)}) agrega una cirugía a la tabla de esta lista con «Agregar tipo local». Los demás pueden escribir la cirugía de un paciente a mano: queda solo en ese paciente y no entra a la tabla.`,
        'Pregunta para la prueba: ¿le sirve escribirla a mano, o prefiere pedirle al titular que la agregue?',
      ],
    },
    // loop_029 (§5)
    lado: {
      titulo: 'Lado de la cirugía',
      parrafos: [
        'El lado va junto a la cirugía y se elige siempre: Derecho, Izquierdo, Bilateral o No aplica, si la cirugía no tiene lado. No viene elegido de antemano.',
        'Se lee escrito completo en la lista, la ficha, la hoja de materiales (también la impresa), el calendario, la llamada de confirmación y las fechas. «No aplica» no agrega nada junto a la cirugía.',
        'Se corrige en la ficha, con «Modificar datos» y un motivo; queda en el historial. Si la hoja de materiales ya estaba enviada o aprobada, vuelve a borrador para revisarla.',
        'Esta lista usa el lado (ajuste 1.3). Operar del lado equivocado es un error que se previene verificando el sitio en cada paso (OMS, Lista de Verificación de la Seguridad de la Cirugía, 2009).',
      ],
    },
    camposLista: {
      titulo: 'Datos que usa esta lista',
      parrafos: [
        'Además de los datos básicos, cada lista puede llevar los suyos (ajuste 1.3). Este formulario de ejemplo pide los teléfonos y las observaciones.',
        'Son opcionales: puede dejarlos vacíos.',
      ],
    },
    calendario: {
      titulo: 'Calendario del quirófano',
      parrafos: () => [
        'QUIRO no reparte el quirófano. Aquí se anotan las fechas tentativas que dio quien lo reparte y se coloca en ellas a los pacientes que el equipo elige.',
        `Cada día dice cuántas cirugías lleva, sin tope (valor de prueba). En esta maqueta hay quirófano ${R.describirDiasSemana(AJ.diasSemanaQuirofano)}.`,
        obtenerModo() === 'dirigida'
          ? 'Lo que se coloca queda como fecha tentativa, sin aprobar, hasta que el tratante aprueba la organización del mes.'
          : 'Lo que se coloca queda como fecha tentativa, sin aprobar, hasta que se aprueba la organización del mes (en esta lista, autogestionada, la aprueba también el postgradista).',
        'Con el teclado: las flechas recorren los días, Inicio y Fin van al primero y al último de la semana, Re Pág y Av Pág cambian de mes, y Entrar elige el día.',
      ],
    },
    recordatorio: {
      titulo: 'Recordatorio de lista sin novedades',
      parrafos: () => [
        `Si en ${describirAjuste('1.4')} nadie anota nada en la lista, QUIRO le recuerda ponerla al día (ajuste 1.4 de esta lista).`,
        'Puede cerrarlo por hoy; vuelve mañana si sigue sin novedades.',
      ],
    },
    // ---------- loop_018 ----------
    // loop_034 (§2.4; D-120 (1)): un solo lugar para ver, abrir y agregar listas
    cambiarLista: {
      titulo: 'Sus listas',
      parrafos: [
        'En «Mis listas» están todas las listas donde usted trabaja, agrupadas por hospital: las de los hospitales con contrato y las que paga usted o su tratante. Ahí se abren y se agregan; «Cambiar de lista» lleva ahí.',
        'Quién ve cada lista: su tratante titular y las personas de su equipo que están activas. Un tratante no ve las listas de otros tratantes. Un postgradista ve solo las listas donde fue invitado y sigue activo, aunque sean de varios tratantes o de varios hospitales.',
        'El servicio, la lista y el hospital quedan siempre a la vista, para no trabajar en la lista equivocada.',
      ],
    },
    soloMirar: {
      titulo: 'Lista solo para mirar',
      parrafos: [
        'Cuando quien lleva una lista termina su rotación sin dejar a nadie a cargo, la lista queda solo para mirar: nadie anota ni cambia nada hasta que alguien la reciba.',
        '«Pedir el acceso» le avisa al tratante titular. Mientras la lista está solo para mirar, solo él comparte el acceso con quien llega, en «Equipo», en un paso; los demás, del equipo o no, lo piden.',
        'Pregunta para la prueba: ¿le sirve que la lista quede solo para mirar, o prefiere otra cosa?',
      ],
    },
    // loop_034 (§2.6; D-127, D-132): el equipo es de esta lista; invitar con «cédula primero»
    equipo: {
      titulo: 'Equipo de esta lista',
      parrafos: () => [
        'Cada lista tiene su equipo. Una persona puede estar en el equipo de varias listas; lo que se hace aquí vale solo para esta lista.',
        'Todos los del equipo ven a todos: nombre, papel, desde y hasta cuándo, y las bajas con su fecha.',
        `Cada persona entra con su propia cuenta: QUIRO no usa cuentas compartidas, porque así cada anotación queda firmada por quien la hizo. Para un postgradista, el fin se propone a ${AJ.mesesRotacionPropuesta} meses de su inicio y se puede cambiar.`,
        'Dar de baja cierra el acceso de esa persona; no borra nada de lo que anotó.',
        'Quién ve esta lista: solo las personas de «En el equipo». Al dar de baja a alguien, o al terminar su rotación, deja de verla; lo que anotó se queda.',
        'Al invitar se escribe primero la cédula. Si ya tiene cuenta en QUIRO, se usa la suya; si no, se escriben su nombre, su celular y su correo y QUIRO le crea la cuenta. El tratante titular, o quien lleva la lista, puede corregir el nombre de un postgradista; el celular y el correo los cambia cada uno en «Mi cuenta».',
      ],
    },
    modo: {
      titulo: 'Modo de gestión',
      parrafos: [
        'Dirigida por el tratante: el postgradista propone y el tratante autoriza. Autogestionada: el postgradista elige y el tratante ve y puede revisar cada elección, sin que se le pida permiso antes.',
        'Una lista nace autogestionada si la abre un postgradista, y dirigida si la abre el tratante (D-56).',
        'El modo lo cambia solo el tratante titular: queda en el registro de cambios y se avisa al equipo. No se restablece.',
      ],
    },
    relevo: {
      titulo: 'Relevo al terminar una rotación',
      parrafos: () => [
        `Desde ${AJ.diasAvisoFinRotacion} días antes de que termine su rotación, QUIRO le avisa que deje a alguien a cargo (valor de prueba).`,
        '«Compartir el acceso con quien llega» lo hace el tratante titular o quien sale, en un paso: se escribe la cédula de quien llega: si ya tiene cuenta, se usa la suya; si no, se escriben su nombre, su celular y su correo y QUIRO le crea la cuenta. Hasta cuándo es opcional.',
        'El relevo no se puede saltar: el aviso no se cierra hasta hacerlo. Si nadie recibe la lista, queda solo para mirar.',
      ],
    },
    sigue: {
      titulo: '¿Sigue en este servicio?',
      parrafos: () => [
        `A quien no tiene fecha de fin, QUIRO le pregunta cada ${describirAjuste('C.2')} si sigue en el servicio (ajuste C.2).`,
        `Y le avisa al tratante si alguien del equipo no entra hace ${describirAjuste('C.3')} o más (ajuste C.3). Estos avisos no se apagan ni se cambian por persona.`,
      ],
    },
    ajustes: {
      titulo: 'Ajustes de la lista',
      parrafos: [
        'Un ajuste es algo que cambia de un hospital o de una lista a otra. Trae un valor por defecto que alguien con permiso puede cambiar.',
        'Cada ajuste dice el valor que rige en esta lista y de dónde sale: de la lista, heredado del hospital o de la especialidad, o de fábrica. Si la lista no tiene valor propio, usa el del nivel de arriba.',
        'Restablecer quita el valor propio y vuelve a heredar; antes de aplicarlo le dice qué valor quedará. Nada se borra: todo queda en «Cambios de ajustes».',
      ],
    },
    // loop_035 (§3.3): la pantalla de quien administra el hospital
    catalogoHospital: {
      titulo: 'Catálogo y ajustes del hospital',
      parrafos: [
        'Aquí se mantiene el catálogo del hospital: materiales, cirugías, tipos de examen, motivos de suspensión y plantillas por cirugía, más los ajustes y el formato de la hoja impresa. Rige en todas las listas confirmadas del hospital.',
        'Lo que una lista agrega o escribe y no está en el catálogo llega como «propuesto por» esa lista. Mientras usted decide, esa lista lo sigue usando. Al aceptarlo entra al catálogo; al asignarle un equivalente, la lista usa el del catálogo para lo nuevo. Lo ya anotado no cambia.',
        'Los pacientes no se ven aquí: se ven en «Reportes», sin modificar.',
      ],
    },
    herencia: {
      titulo: 'De dónde sale cada valor',
      parrafos: [
        'Orden de la herencia: persona → lista → hospital → especialidad → fábrica. Manda el primero que tenga un valor propio.',
        'La lista la cambia el tratante titular (o quien la lleva, si es autogestionada). El hospital, quien administra QUIRO por el hospital; si el hospital no adoptó QUIRO, lo del hospital se cambia en la lista (D-56). La especialidad y la fábrica las mantiene el equipo de QUIRO: aquí solo se miran.',
        'Por ahora no hay ajustes por persona: ninguna fuente nombra uno (pregunta 19).',
      ],
    },
    limite: {
      titulo: 'Límite de seguridad',
      parrafos: [
        'Es lo que un ajuste nunca puede hacer, aunque alguien lo cambie: por ejemplo, que una autorización valga más de 3 meses o que el recordatorio del antiagregante baje de 7 días.',
        'Un intento fuera del límite se frena y queda anotado en «Cambios de ajustes» como frenado. Los ajustes con límite no se cambian por persona.',
      ],
    },
    cambiosAjustes: {
      titulo: 'Cambios de ajustes',
      parrafos: [
        'Cada cambio y cada restablecimiento quedan anotados: quién y con qué papel, cuándo, qué ajuste, en qué nivel, el valor anterior y el nuevo, si se aplicó o lo frenó un límite, y por qué (si lo escribió).',
        'No se borra ni se edita: si un cambio estuvo mal, se corrige con otro cambio. Lo ven el tratante titular, para su lista, y quien administra cada nivel.',
        '«¿Qué valor regía el …?» responde, para un día y un ajuste, qué valor regía en esta lista y de dónde salía. La medición lo necesita para saber qué regla regía el día de cada suspensión.',
      ],
    },
    preguntas: {
      titulo: 'Preguntas para la prueba',
      parrafos: [
        'Lo que nadie sabe si cambia de un hospital a otro no se convierte en ajuste: se prueba con un valor y se pregunta (D-33).',
        'Cada pregunta es la exacta del catálogo de ajustes. Las respuestas de la prueba con la postgradista deciden si se vuelve ajuste, regla fija o se queda como está.',
      ],
    },
    // ---------- loop_022 ----------
    tablas: {
      titulo: 'Tablas de referencia',
      parrafos: [
        'Las tablas dan las opciones de los desplegables: materiales, cirugías, tipos de examen del chequeo y motivos de suspensión.',
        'Lo del hospital lo ven todas sus listas; lo de la lista, solo esta. Cada fila dice de dónde viene. Un nombre no se repite entre el hospital y sus listas.',
        'Lo que nunca se usó se borra (y se puede deshacer unos segundos). Lo que ya se usó no se borra: se retira. Retirado, no se ofrece para lo nuevo, sigue visible en los registros viejos con «(retirado)» y se puede reactivar.',
        'Los motivos de suspensión son solo del hospital, porque de su marca sale la Medición. Los que vienen con QUIRO no cambian de nombre ni de marca; uno nuevo nace «por confirmar», y la marca de uno ya usado no se cambia: se retira y se crea otro.',
      ],
    },
    // loop_025 (§12.8): el título y el formato (columnas, ejemplo y «Descargar plantilla») son los de la tabla elegida
    csv: {
      titulo: () => ctx.tablas.describirTituloCsv(),
      parrafos: [
        'Un CSV es una planilla guardada como texto: se arma en Excel o en Hojas de cálculo y se guarda como «CSV UTF-8». La primera fila lleva los títulos de las columnas.',
        'Antes de cargar, QUIRO muestra cada renglón: «se carga», «ya existe» o «con error», con el motivo. Nada entra a la tabla hasta que usted aprieta «Cargar».',
        'Hasta 500 renglones y 1 MB por archivo. Lo que dice el archivo se muestra tal cual, como texto.',
      ],
      contenido: () => ctx.tablas.crearAyudaFormatoCsv(),
    },
    loUsan: {
      titulo: '«Lo usan»',
      parrafos: [
        'Cuántos registros tienen este elemento: renglones de hojas y materiales de plantillas (materiales); pacientes y plantillas del hospital (cirugías); autorizaciones (tipos de examen); fechas cerradas (motivos).',
        'Se calcula solo: no se edita. Sirve para saber, antes de retirar algo, a cuántos registros toca; lo que nadie usa se puede borrar.',
      ],
    },
    plantillasHospital: {
      titulo: 'Plantillas por cirugía',
      parrafos: [
        'Son del hospital: las ven todas sus listas, en la hoja de cada paciente de la misma especialidad.',
        'Proponen y no deciden: en la hoja se revisa cada material antes de agregarlo.',
        'La especialidad sale de la cirugía. Eliminar una plantilla no cambia las hojas ya armadas: copiaron sus materiales.',
      ],
    },
    propuesto: {
      titulo: 'Materiales de la tabla y propuestos',
      parrafos: () => [
        'Busque el material en la tabla de materiales (la del hospital y la de esta lista) y elíjalo: entra a la hoja con cantidad 1, y ahí mismo se cambia la cantidad, la medida o nota, quién lo pone y la descripción.',
        `Si no está en la tabla, la última opción lo agrega como material nuevo. Si lo escribe ${nombreDeCuenta(obtenerDefinicionLista().titularId)}, el tratante titular, entra a la tabla de esta lista. Si lo escribe otra persona del equipo, queda «propuesto»: entra a la hoja y espera que el titular lo acepte (entra a la tabla) o lo rechace (queda solo en esa hoja). Los propuestos se ven también en Ajustes › Tablas de referencia › Materiales.`,
        'Lo cambiado en la hoja queda en este navegador recién al apretar «Guardar borrador» o «Enviar», con una sola entrada firmada en el historial del paciente.',
      ],
    },
    cie: {
      titulo: 'Códigos CIE',
      parrafos: [
        'La CIE es la clasificación de enfermedades de la OMS. El código del diagnóstico es opcional.',
        'Esta tabla la mantiene QUIRO y no se edita. La maqueta trae una muestra pequeña de traumatología, escrita para la prueba: está por validar clínicamente.',
        'Cada hospital usa una versión. Hoy, CIE-10; la CIE-11 llegará más adelante.',
      ],
    },
    // loop_034 (§4.5; D-133, D-134): la entrada ya no va atada al celular; las sesiones siguen, dentro de «Entrada y seguridad»
    cuenta: {
      titulo: 'Mi cuenta',
      parrafos: [
        'Cada persona tiene su cuenta, identificada por su cédula; entra con su contraseña y le llegan los códigos a su correo. El registro profesional es obligatorio y se declara como suyo.',
        'Se ve una sesión por tipo de equipo (computador, tablet, teléfono) y se puede cerrar cualquiera. Si se entra desde un equipo nuevo, QUIRO lo avisa. No hay bloqueo automático.',
        'En «Mis acciones» está todo lo que usted firmó, como en el historial de cada paciente.',
      ],
    },
    // ---------- loop_031 (D-95, D-96) ----------
    soloLectura: {
      titulo: 'Lista en solo lectura',
      parrafos: () => [
        'Una lista la cubre el hospital con contrato, el plan de su tratante titular o la prueba gratis del titular. Cuando nada la cubre (terminó la prueba, o pasaron los días de gracia de un pago fallido), queda en solo lectura.',
        `En solo lectura se ve todo y nada se borra: los pacientes no pierden su lugar. No se anota ni se cambia nada hasta que el titular elija Pro o el hospital la cubra con un contrato. Tras un pago fallido hay ${D.REGLAS_PLAN.diasGracia} días de gracia.`,
        'Pregunta para la prueba: ¿qué esperaría que pase con su lista cuando termina la prueba?',
      ],
    },
    // ---------- loop_035, tanda 2e (§4.4) ----------
    medicos: {
      titulo: 'Médicos y listas',
      parrafos: [
        'Aquí entran los tratantes al hospital: o piden el ingreso desde «Mis listas» y usted lo aprueba, o usted los da de alta con su cédula. A los postgradistas los suma cada tratante a su lista.',
        'Una lista nueva funciona desde el primer día con la prueba o el plan de su tratante (en el piloto, sin gastar la prueba). Cuando usted la confirma, la paga el hospital y sus tablas pasan al catálogo del hospital.',
        'Puede dar de baja a un postgradista o a un tratante de una lista confirmada. Si da de baja al titular, la lista queda sin tratante a cargo hasta que usted nombre a otro; nunca se cierra sola. Una baja suya por error se revierte.',
      ],
    },
    // loop_035, tanda 2f (§6.2): «Reportes» de quien administra el hospital
    reportes: {
      titulo: 'Reportes',
      parrafos: [
        // loop_040, tanda 2h (D-154, «¿qué hago aquí?»): qué se hace en esta pantalla
        'En esta pantalla ve cuántos pacientes esperan y cuántas fechas de quirófano se perdieron en cada lista de su hospital, imprime los totales y pide al equipo de QUIRO un reporte nuevo o un cambio.',
        'Por defecto se ven totales. La cifra principal es la de QUIRO: de cada 100 fechas de quirófano dadas, cuántas se perdieron por una causa evitable.',
        'El detalle por paciente es de solo lectura: muestra lo necesario para revisar las cifras, sin cédula, teléfonos ni datos clínicos. Cada vez que se abre queda en el registro de accesos de «Administración».',
      ],
    },
    // loop_035, tanda 2f (§7.1): «Administración del hospital»
    administracion: {
      titulo: 'Administración del hospital',
      parrafos: [
        'Cada hospital tiene una sola persona que lo administra. Antes de irse, ella misma pasa el papel a otra persona del hospital, sin trámite: queda registrado y se avisa a las dos.',
        'Si se fue sin pasarlo, quien firmó el contrato lo pide al dueño de QUIRO.',
        'Los movimientos y los accesos no se borran ni se editan, ni siquiera el dueño de QUIRO.',
      ],
    },
    // loop_036, tanda 2e (§3.1): la ayuda del equipo de QUIRO (los 30 días salen de REGLAS_HOSPITAL.diasPiloto)
    // loop_038, tanda 2f (§4.5): «Hospitales y clínicas»; los días de extender salen de REGLAS_QUIRO.diasExtensionConvenio
    hospitalesQuiro: {
      titulo: 'Hospitales y clínicas',
      parrafos: () => [
        `Un piloto dura ${D.REGLAS_HOSPITAL.diasPiloto} días y se abre una sola vez por hospital o clínica: funciona como con contrato, quien lo administra confirma las listas y los médicos no gastan su prueba. La cuenta regresiva la ven solo quien administra ese lugar y el equipo de QUIRO.`,
        'Al pasar de piloto a contrato solo cambia una marca: nada cambia para los médicos. Un hospital o clínica sin contrato que firma nombra a su primer administrador, que entra con su propia cuenta.',
        'Un hospital o clínica entra al catálogo cuando el equipo de QUIRO lo agrega, lo haya pedido un médico o no. Mientras un pedido espera, el equipo ve el celular y el correo de quien lo pidió.',
        `El fin de un piloto y la renovación de un contrato se extienden ${describirDiasExtension()} días, las veces que haga falta, siempre con un motivo; nunca se acortan.`,
        'Corregir datos cambia el nombre, la ciudad o el tipo: el lugar sigue siendo el mismo, con sus listas, su convenio y quien lo administra. Todo queda en el historial del lugar, que ven el equipo de QUIRO y quien administra ese lugar.',
      ],
    },
    // loop_036, tanda 2f (§5.5; D-103 (3) y (4), D-104): los días de la prueba y el precio que rigen para quien mira
    miPlan: {
      titulo: 'Mi plan',
      parrafos: () => [
        `La prueba gratis dura ${obtenerDiasPrueba(obtenerPersona().cuentaId)} días y es una sola por tratante titular. La paga el profesional o el hospital, nunca el paciente.`,
        `El plan del tratante cubre todas sus listas de hospitales sin contrato, e incluye puestos para su equipo en cada hospital (el tope lo fija el equipo de QUIRO). La maqueta no cobra: el pago es un formulario de ejemplo que solo acepta tarjetas de prueba; el precio es de ${describirPrecio(obtenerPersona().cuentaId)}.`,
        'Pregunta para la prueba: en su servicio, ¿quién crearía la lista: el tratante o la postgradista?',
      ],
    },
    // loop_036, tanda 2f (§5.4): «Ajustes de QUIRO» del equipo de QUIRO
    parametrosQuiro: {
      titulo: 'Ajustes de QUIRO',
      parrafos: [
        // loop_040, tanda 2h (D-154, «¿qué hago aquí?»): qué se hace en esta pantalla, con sus siete partes
        'En esta pantalla cambia lo que rige en QUIRO para todos: la prueba gratis y el equipo, los precios y los impuestos de cada país, los textos de la franja, el correo de soporte y el reporte que imprime cada hospital. Elija arriba qué quiere cambiar.',
        'Prueba, tope de equipo y tratante en lista ajena tienen tres niveles: para todos, por hospital y por tratante. Manda el más específico: el del tratante, después el del hospital, después el de todos.',
        'La duración de la prueba que rige es la del día en que empieza: un cambio no acorta ni alarga las pruebas que ya corren (para eso está «Extender la prueba»).',
        'Los textos de la franja usan marcadores: <hospital>, <tratante> y <días>. Sin <días> no se guardan. La vista previa muestra cómo se leen.',
        // loop_040, tanda 2d (§7.2, §7.3)
        'Los precios y los impuestos de cada país rigen desde el día que se elija; lo ya cobrado no cambia. Cada cambio queda en sus versiones, con quién y por qué.',
      ],
    },
    // loop_036, tanda 2g (§7.1): «Cuentas y pruebas» del equipo de QUIRO
    // loop_040, tanda 2d (DISENO_CATALOGO_IDIOMA_REPORTES.md §7.4): «Suscripciones»
    soporteQuiro: {
      titulo: 'Suscripciones',
      parrafos: [
        'La prueba gratis se extiende una sola vez por tratante, con su motivo anotado.',
        'Quien perdió su correo no puede restablecer su contraseña. El equipo de QUIRO confirma que es la persona con quien administra su hospital (o con quien firmó el contrato, si ella lo administra) y le cambia el correo; queda registrado. Nunca le fija una contraseña.',
        // loop_044, CR-1 (§4.1)
        'Plan y facturas: lo mismo que la persona ve en «Mi plan y facturas», sin los datos de su tarjeta ni de su factura.',
      ],
    },
    // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §7.6): «Pedidos»; los tipos, el horario y los plazos salen de los datos (armarAyudaPedidos)
    pedidosQuiro: {
      titulo: 'Pedidos',
      parrafos: () => armarAyudaPedidos(),
    },
  });

  const armarEstadosAyuda = () => [
    ['listo', 'Listo: está vigente o ya está resuelto.'],
    ['caduca', `Caduca pronto: vence en los próximos ${AJ.diasAvisoCaduca} días.`],
    ['falta', 'Vencido o Falta: ya venció, no está anotado, no se ha hecho o espera un paso (material pedido que no llega, fecha sin aprobar).'],
  ];

  // ---------- Fechas ----------
  // loop_039, tanda 2f (C-28 corregido): el momento en que se abrió la maqueta (HOY es ese día a las 00:00); de aquí se cuentan las muestras «hace N horas»
  const MOMENTO_DE_CARGA = new Date();
  const HOY = new Date();
  HOY.setHours(0, 0, 0, 0);
  const aTexto = (fecha) => (fecha ? R.convertirFechaATexto(fecha) : null);
  const leerFecha = (texto) => R.leerFechaTexto(texto);
  const describirFecha = (texto) => R.formatearFechaConDia(leerFecha(texto));
  const describirMomento = (texto) => R.formatearFechaHora(R.leerMomentoTexto(texto));

  function crearMomento(fecha, hora) {
    const momento = new Date(fecha);
    momento.setHours(hora, 0, 0, 0);
    return momento;
  }

  const pluralizarCirugias = (n) => (n === 1 ? '1 cirugía' : `${n} cirugías`);
  const describirCuentaDia = (n) => (n === 0 ? 'sin cirugías' : pluralizarCirugias(n));

  // ---------- Registro inicial a partir de los datos inventados ----------
  // Un paciente recién anotado: sin chequeo, sin material ni fecha (paso 1).
  // loop_022: cirugiaId (vínculo con la tabla de cirugías) y cie (código del diagnóstico, opcional) son del paciente.
  // loop_027: teléfonos y alergias, opcionales; en blanco = no tiene. loop_029: el lado, en blanco = sin anotar.
  function crearPacienteNuevo(datos) {
    return Object.assign({ cirugiaId: null, cie: null, lado: '', telefono: '', telefonoFamiliar: '', alergias: '' }, datos, {
      chequeo: { examenes: { tomadosEl: null, venceEl: null }, autorizaciones: [], coberturaVenceEl: null },
      materiales: { hoja: null },
      quirofano: { fecha: null, aprobada: false, propuestaPor: null },
      antiagregante: { toma: null, nombre: '', dias: null },
      llamadas: [],
      fechasCerradas: [],
      puestoPrimero: null,
      operadoEl: null,
      salidaEl: null,
      salida: null,
      historial: [],
    });
  }

  // ---------- loop_017: hoja, llamadas y fechas cerradas de los datos inventados ----------
  // Quién firma el historial inventado de la lista que se está armando (loop_018: cada lista tiene su equipo).
  let firmantes = { postgradista: D.PERSONAS.postgradista, tratante: D.PERSONAS.tratante };
  const momentoTexto = (fecha, hora) => R.convertirMomentoATexto(crearMomento(fecha, hora));
  const firmaInventada = (persona, fecha, hora) => ({ papel: persona.papel, nombre: persona.nombre, cuando: momentoTexto(fecha, hora) });
  const entradaInventada = (que, persona, fecha, hora) => R.crearEntradaHistorial(`${que} (dato inventado)`, persona, crearMomento(fecha, hora));

  function crearMaterialesDe(cirugia) {
    const lista = Object.hasOwn(D.MATERIALES_POR_CIRUGIA, cirugia) ? D.MATERIALES_POR_CIRUGIA[cirugia] : [];
    return lista.map(([nombre, quienPone, cantidad, nota], i) => ({ id: `m${i + 1}`, nombre, quienPone, cantidad, nota: nota || '', llegoEl: null }));
  }

  function convertirHoja(crudo, ingreso, historial) {
    const m = crudo.materiales;
    if (!m.estado) return null;
    const pg = firmantes.postgradista;
    const tr = firmantes.tratante;
    const hoja = { estado: m.estado, items: crearMaterialesDe(crudo.cirugia), cie10: '', pedido: null, devolucion: null, aprobacion: null, envio: null };
    const pedidoEl = m.pedidoHaceDias === null ? null : E.sumarDias(HOY, -m.pedidoHaceDias);
    const antes = E.sumarDias(pedidoEl || HOY, -1);
    const armada = antes < ingreso ? ingreso : antes;
    if (m.estado !== 'borrador') {
      hoja.envio = firmaInventada(pg, armada, 9);
      historial.push(entradaInventada('Hoja de materiales enviada a revisión', pg, armada, 9));
    }
    if (m.estado === 'aprobada') {
      hoja.aprobacion = firmaInventada(tr, armada, 13);
      historial.push(entradaInventada('Hoja de materiales aprobada', tr, armada, 13));
    }
    if (m.estado === 'devuelta') {
      const motivo = Object.hasOwn(D.MOTIVO_HOJA_DEVUELTA, crudo.id) ? D.MOTIVO_HOJA_DEVUELTA[crudo.id] : 'Revisar los materiales.';
      hoja.devolucion = Object.assign({ motivo }, firmaInventada(tr, armada, 13));
      historial.push(entradaInventada(`Hoja de materiales devuelta. Motivo: ${motivo}`, tr, armada, 13));
    }
    if (pedidoEl) {
      hoja.pedido = { cuando: momentoTexto(pedidoEl, 8), medio: D.PEDIDOS_POR_TELEFONO.includes(crudo.id) ? 'telefono' : 'chat', otroMedio: '', papel: pg.papel, nombre: pg.nombre };
      historial.push(entradaInventada(`Material pedido el ${R.formatearFechaHora(crearMomento(pedidoEl, 8))}, por ${M.describirMedio(hoja.pedido)}`, pg, pedidoEl, 8));
    }
    const aPedir = hoja.items.filter((x) => x.quienPone !== 'paciente');
    if (typeof m.llegada === 'number' || (m.llegada && typeof m.llegada.parcial === 'number')) {
      const parcial = typeof m.llegada !== 'number';
      const dias = parcial ? m.llegada.parcial : m.llegada;
      const llego = E.sumarDias(HOY, -dias);
      const hora = dias === 0 ? 7 : 15;
      (parcial ? aPedir.slice(0, 1) : aPedir).forEach((x) => { x.llegoEl = momentoTexto(llego, hora); });
      historial.push(entradaInventada(parcial ? `Material llegó: ${aPedir[0].nombre}` : 'Llegó todo el material', pg, llego, hora));
    }
    return hoja;
  }

  function crearLlamada(fecha, resultado, momento) {
    const pg = firmantes.postgradista;
    const dichos = resultado === 'confirmo' ? ['material', 'antiagregante', 'vencimientos'] : [];
    return { fecha, resultado, dichos, cuando: R.convertirMomentoATexto(momento), papel: pg.papel, nombre: pg.nombre };
  }

  function crearFechaCerrada(fecha, desenlace, causa, extra) {
    const pg = firmantes.postgradista;
    const e = extra || {};
    return {
      fecha: aTexto(fecha), aprobada: true, desenlace, causa: causa || null, otraTexto: '', supo: e.supo || '',
      marca: causa ? R.calcularMarcaCausa(causa, e.supo) : null, quienAviso: e.quienAviso || '', destino: e.destino || '',
      nuevaFecha: e.nuevaFecha || '', papel: pg.papel, nombre: pg.nombre, cuando: momentoTexto(fecha, 18),
    };
  }

  function describirCierreInventado(f) {
    const aviso = f.quienAviso ? ` Le avisó: ${R.QUIENES_AVISAN[f.quienAviso]}.` : '';
    const destino = f.desenlace === 'movida' ? ` ${R.DESTINOS[f.destino]}` : '';
    return `Fecha del ${R.formatearFechaConDia(R.leerFechaTexto(f.fecha))}: ${R.DESENLACES[f.desenlace].toLowerCase()}${destino}. Motivo: ${R.describirMotivo(f)}.${aviso}`;
  }

  // Llamadas, fechas pasadas, operación y salida de los datos inventados (decisión 13 de loop_017).
  function completarRegistroInventado(crudo, paciente, fechaQ) {
    const pg = firmantes.postgradista;
    const { historial } = paciente;
    D.LLAMADAS.filter(([id]) => id === crudo.id).forEach(([, haceDias, resultado, hora]) => {
      const momento = crearMomento(E.sumarDias(HOY, -haceDias), hora);
      paciente.llamadas.push(crearLlamada(aTexto(fechaQ), resultado, momento));
      historial.push(R.crearEntradaHistorial(`Llamada de confirmación: ${R.RESULTADOS_LLAMADA[resultado].toLowerCase()} (dato inventado)`, pg, momento));
    });
    if (Object.hasOwn(D.LLAMADAS_OPERADOS, crudo.id) && D.LLAMADAS_OPERADOS[crudo.id] !== null) {
      const momento = crearMomento(E.sumarDias(fechaQ, -D.LLAMADAS_OPERADOS[crudo.id]), 10);
      paciente.llamadas.push(crearLlamada(aTexto(fechaQ), 'confirmo', momento));
      historial.push(R.crearEntradaHistorial('Llamada de confirmación: confirmó (dato inventado)', pg, momento));
    }
    D.FECHAS_PASADAS.filter(([id]) => id === crudo.id).forEach(([, haceDias, desenlace, causa, extra]) => {
      const fecha = R.ajustarADiaHabil(E.sumarDias(HOY, -haceDias), AJ.diasSemanaQuirofano, -1);
      const nuevaFecha = extra.destino === 'otraFecha' ? aTexto(fechaQ) : '';
      const cerrada = crearFechaCerrada(fecha, desenlace, causa, Object.assign({ nuevaFecha }, extra));
      paciente.fechasCerradas.push(cerrada);
      historial.push(R.crearEntradaHistorial(`${describirCierreInventado(cerrada)} (dato inventado)`, pg, crearMomento(fecha, 18)));
    });
    if (crudo.operadoHaceDias !== undefined) paciente.fechasCerradas.push(crearFechaCerrada(fechaQ, 'operada'));
    if (crudo.salida) {
      const s = crudo.salida;
      const salio = E.sumarDias(HOY, -s.haceDias);
      const cerrada = crearFechaCerrada(fechaQ, s.desenlace.desenlace, s.causa, s.desenlace);
      paciente.fechasCerradas.push(cerrada);
      if (s.desenlace.porLlamada) {
        paciente.llamadas.push(crearLlamada(aTexto(fechaQ), s.desenlace.porLlamada, crearMomento(salio, 10)));
        historial.push(entradaInventada(`Llamada de confirmación: ${R.RESULTADOS_LLAMADA[s.desenlace.porLlamada].toLowerCase()}. Sale de la lista`, pg, salio, 10));
      } else {
        historial.push(R.crearEntradaHistorial(`${describirCierreInventado(cerrada)} Sale de la lista (dato inventado)`, pg, crearMomento(salio, 18)));
      }
      paciente.salidaEl = aTexto(salio);
      paciente.salida = { motivo: s.desenlace.porLlamada ? `${R.RESULTADOS_LLAMADA[s.desenlace.porLlamada]} (llamada de confirmación)` : `Derivado a otro prestador. ${R.describirMotivo(cerrada)}` };
      paciente.quirofano = { fecha: null, aprobada: false, propuestaPor: null };
    }
  }

  // loop_027 (§4.5): teléfonos y alergias inventados; quien no aparece en D.DATOS_CONTACTO, en blanco.
  function crearDatosContacto(id) {
    const c = Object.hasOwn(D.DATOS_CONTACTO, id) ? D.DATOS_CONTACTO[id] : {};
    return { telefono: c.telefono || '', telefonoFamiliar: c.telefonoFamiliar || '', alergias: c.alergias || '' };
  }

  function convertirCrudo(crudo) {
    const pg = firmantes.postgradista;
    const tr = firmantes.tratante;
    const dias = (n, signo) => (n === null || n === undefined ? null : E.sumarDias(HOY, signo * n));
    const ingreso = dias(crudo.ingresoHaceDias, -1);
    const operado = crudo.operadoHaceDias !== undefined;
    let fechaQ = dias(crudo.quirofano.enDias, 1);
    if (fechaQ) {
      const sentido = E.calcularDiasEntre(HOY, fechaQ) < 0 ? -1 : 1;
      fechaQ = R.ajustarADiaHabil(fechaQ, AJ.diasSemanaQuirofano, sentido);
    }
    const ayer = E.sumarDias(HOY, -1);
    const historial = [R.crearEntradaHistorial('Anotado en la lista (dato inventado)', pg, crearMomento(ingreso, 9))];
    let propuestaPor = null;
    if (fechaQ && crudo.quirofano.aprobada) {
      const cuando = [E.sumarDias(fechaQ, -10), ayer].reduce((a, b) => (a < b ? a : b));
      historial.push(R.crearEntradaHistorial(`Fecha de cirugía autorizada: ${R.formatearFechaConDia(fechaQ)}`, tr,
        crearMomento(cuando < ingreso ? ingreso : cuando, 12)));
    } else if (fechaQ) {
      propuestaPor = R.crearEntradaHistorial('Fecha propuesta', pg, crearMomento(ayer, 11));
      historial.push(R.crearEntradaHistorial(`Fecha propuesta: ${R.formatearFechaConDia(fechaQ)}`, pg, crearMomento(ayer, 11)));
    }
    if (operado) {
      historial.push(R.crearEntradaHistorial(`Operado el ${R.formatearFechaConDia(fechaQ)} (dato inventado)`, pg, crearMomento(fechaQ, 18)));
    }
    const hoja = convertirHoja(crudo, ingreso, historial);
    const paciente = {
      id: crudo.id,
      nombre: crudo.nombre,
      // loop_043 (§3): la fecha se cuenta hacia atrás desde hoy con la edad y los días de datos.js (la edad que se ve es la declarada)
      fechaNacimiento: IP.calcularFechaNacimiento(crudo.nacimiento, HOY),
      documento: Object.assign({}, crudo.documento),
      nacionalidad: crudo.nacionalidad,
      diagnostico: crudo.diagnostico,
      cirugia: crudo.cirugia,
      // loop_029 (§8.2): el lado inventado de la l1; quien no aparece, en blanco (sin anotar)
      lado: Object.hasOwn(D.LADOS_INVENTADOS, crudo.id) ? D.LADOS_INVENTADOS[crudo.id] : '',
      observaciones: '',
      ...crearDatosContacto(crudo.id),
      ingresoEl: aTexto(ingreso),
      chequeo: {
        examenes: { tomadosEl: aTexto(dias(crudo.chequeo.examenesTomadosHaceDias, -1)), venceEl: null },
        autorizaciones: crudo.chequeo.autorizaciones.map((a) => ({ quien: a.quien, emitidaEl: aTexto(dias(a.emitidaHaceDias, -1)), venceEl: null })),
        coberturaVenceEl: aTexto(dias(crudo.chequeo.coberturaVenceEnDias, 1)),
      },
      materiales: { hoja },
      quirofano: { fecha: aTexto(fechaQ), aprobada: Boolean(fechaQ) && crudo.quirofano.aprobada, propuestaPor },
      antiagregante: Object.assign({ toma: null, nombre: '', dias: null }, Object.hasOwn(D.ANTIAGREGANTES, crudo.id) ? D.ANTIAGREGANTES[crudo.id] : {}),
      llamadas: [],
      fechasCerradas: [],
      puestoPrimero: null,
      operadoEl: operado ? aTexto(fechaQ) : null,
      salidaEl: null,
      salida: null,
      historial,
    };
    completarRegistroInventado(crudo, paciente, fechaQ);
    paciente.historial.sort((a, b) => a.cuando.localeCompare(b.cuando));
    return paciente;
  }

  // ---------- loop_018: dos listas, su equipo, cambios de ajustes, plantillas del hospital y sesiones ----------
  const copiarItemsDe = (cirugia) => crearMaterialesDe(cirugia).map(({ nombre, quienPone, cantidad, nota }) => ({ nombre, quienPone, cantidad, nota }));
  const fechaHaceDias = (n) => aTexto(E.sumarDias(HOY, -n));
  // loop_027 (§5.5): las cuentas creadas al invitar y los datos corregidos viven en registro.cuentas y se unen al
  // catálogo. Es una variable aparte porque crearRegistroInicial nombra cuentas antes de que exista el registro.
  let cuentasRegistradas = {};
  const obtenerCuentas = () => Q.unirCuentas(D.CUENTAS, cuentasRegistradas);
  const nombreDeCuenta = (cuentaId) => obtenerCuentas()[cuentaId].nombre;
  const crearFirmante = (cuentaId, papel) => ({ papel, nombre: nombreDeCuenta(cuentaId), cuentaId, papelVisible: D.PERSONAS[papel].papelVisible });

  function crearRegistroLista(definicion) {
    const fuente = D.DATOS_INVENTADOS_POR_LISTA[definicion.id];
    firmantes = {
      postgradista: crearFirmante(definicion.firmanDatosInventados.postgradista, 'postgradista'),
      tratante: crearFirmante(definicion.firmanDatosInventados.tratante, 'tratante'),
    };
    const pg = firmantes.postgradista;
    const tr = firmantes.tratante;
    const pacientes = fuente.pacientes.map(convertirCrudo);
    const plantillas = fuente.plantillas.map((p, i) => Object.assign({ id: `pl${i + 1}`, nombre: p.nombre, cirugia: p.cirugia },
      { items: copiarItemsDe(p.cirugia) },
      { papel: pg.papel, nombreFirma: pg.nombre, cuando: momentoTexto(E.sumarDias(HOY, -p.hechaHaceDias), 12) }));
    const firmaInicial = (fecha) => Object.assign({ fecha },
      R.crearEntradaHistorial('Fecha tentativa anotada (dato inventado)', pg, crearMomento(E.sumarDias(HOY, -9), 10)));
    const fechas = new Set(fuente.fechasTentativasEnDias
      .map((n) => aTexto(R.ajustarADiaHabil(E.sumarDias(HOY, n), AJ.diasSemanaQuirofano))));
    pacientes.filter((p) => !p.operadoEl && p.quirofano.fecha).forEach((p) => fechas.add(p.quirofano.fecha));
    const numeros = pacientes.map((p) => Number(p.id.slice(1)));
    return {
      pacientes,
      tiposLocales: [],
      fechasTentativas: [...fechas].sort().map(firmaInicial),
      aprobaciones: {},
      plantillas,
      stock: { informadoEl: momentoTexto(E.sumarDias(HOY, -fuente.stockHaceDias), 11), papel: tr.papel, nombre: definicion.id === 'l2' ? pg.nombre : tr.nombre },
      ultimaNovedad: R.convertirMomentoATexto(crearMomento(E.sumarDias(HOY, -fuente.ultimaNovedadHaceDias), 18)),
      recordatorioCerradoEl: null,
      siguienteNumero: Math.max(...numeros) + 1,
      ...crearEquipoInicial(definicion),
      pedidosAcceso: [],
    };
  }

  // Equipo inventado de una lista (C.6) y sus movimientos (altas, relevos y bajas), firmados; nada se borra.
  function crearEquipoInicial(definicion) {
    const titular = crearFirmante(definicion.titularId, 'tratante');
    const historial = [];
    const anotar = (que, firma, fecha) => historial.push(R.crearEntradaHistorial(`${que} (dato inventado)`, firma, crearMomento(R.leerFechaTexto(fecha), 9)));
    const equipo = D.EQUIPOS[definicion.id].map((m) => {
      const desde = fechaHaceDias(m.desdeHaceDias);
      let hasta = m.hasta;
      if (hasta === 'propuesto') hasta = Q.proponerFinRotacion(desde, m.papel, AJ);
      else if (hasta) hasta = fechaHaceDias(hasta.haceDias);
      const bajaEl = m.bajaHaceDias === undefined ? null : fechaHaceDias(m.bajaHaceDias);
      const nombre = nombreDeCuenta(m.cuentaId);
      anotar(m.titular ? `${nombre} abrió la lista: es su tratante titular` : `${nombre} entró al equipo como ${m.papel}`, titular, desde);
      if (m.relevoA) anotar(`${nombre} compartió el acceso con ${nombreDeCuenta(m.relevoA)}`, crearFirmante(m.cuentaId, m.papel), bajaEl || hasta);
      if (bajaEl) anotar(`${nombre} dado de baja: se cerró su acceso; lo que anotó sigue en la lista`, titular, bajaEl);
      return {
        id: m.cuentaId, cuentaId: m.cuentaId, nombre, papel: m.papel, titular: m.titular, responsable: m.responsable,
        desde, hasta, hastaPropuesto: m.hasta === 'propuesto', bajaEl,
        ultimaEntrada: fechaHaceDias(m.ultimaEntradaHaceDias),
        confirmoSigueEl: m.confirmoSigueHaceDias === undefined ? null : fechaHaceDias(m.confirmoSigueHaceDias),
        relevo: m.relevoA ? { a: m.relevoA, cuando: bajaEl || hasta } : null,
      };
    });
    historial.sort((a, b) => a.cuando.localeCompare(b.cuando));
    return { equipo, equipoHistorial: historial };
  }

  function crearCambiosIniciales() {
    const nombreNivel = (nivel, id) => (nivel === 'hospital' ? D.HOSPITALES[id].nombre : D.LISTAS.find((l) => l.id === id).nombre);
    return D.CAMBIOS_AJUSTES.map((c) => A.crearEntradaCambio({
      definicion: D.CATALOGO_AJUSTES.find((d) => d.id === c.ajusteId), nivel: c.nivel, nivelId: c.nivelId, nivelNombre: nombreNivel(c.nivel, c.nivelId),
      valorAnterior: c.valorAnterior, valorNuevo: c.valorNuevo, tipo: c.tipo, resultado: c.resultado, motivoFreno: c.motivoFreno || '',
      porque: c.porque ? `${c.porque} (dato inventado)` : '(dato inventado)', firma: { papel: c.papel, nombre: nombreDeCuenta(c.cuentaId) },
      cuando: momentoTexto(E.sumarDias(HOY, -c.haceDias), c.hora),
    }));
  }

  // Cada plantilla de ejemplo dice quién la firmó (loop_025: en el Docente, que no adoptó QUIRO, el titular)
  // loop_034 (§8.3): solo los hospitales con plantillas de ejemplo (h1, h2): la 5 no conoce los demás; los suma la 8
  function crearPlantillasHospital() {
    return Object.fromEntries(Object.keys(D.PLANTILLAS_HOSPITAL).map((hid) => [hid, D.PLANTILLAS_HOSPITAL[hid].map((p, i) => ({
      id: `ph-${hid}-${i + 1}`, nombre: p.nombre, cirugia: p.cirugia, items: copiarItemsDe(p.cirugia),
      papel: p.papel, nombreFirma: nombreDeCuenta(p.cuentaId), cuando: momentoTexto(E.sumarDias(HOY, -p.hechaHaceDias), 12),
    }))]));
  }

  function crearSesiones() {
    return Object.fromEntries(Object.keys(D.SESIONES).map((cuentaId) => [cuentaId, D.SESIONES[cuentaId].map((s) => ({
      tipo: s.tipo, desde: momentoTexto(E.sumarDias(HOY, -s.haceDias), s.hora), actual: s.actual, equipoNuevo: s.equipoNuevo, reconocida: s.reconocida,
    }))]));
  }

  // Los datos inventados se arman en la forma de la versión 4 y pasan por la misma migración que un guardado viejo: así
  // un registro nuevo sale igual a uno migrado (prueba 12 del §2 de la design note) y no hay dos caminos que mantener.
  // loop_025: esto da un registro nuevo de la versión 5 (con l3); es también la «base» que guardado.js usa al pasar un
  // guardado viejo a la 6.
  function crearRegistroNuevoV5() {
    const listas = Object.fromEntries(D.LISTAS.map((l) => [l.id, crearRegistroLista(l)]));
    return G.migrarDe4a5({
      version: G.VERSION_ANTERIOR,
      papel: 'postgradista',
      listaActiva: D.LISTAS[0].id,
      listas,
      cambiosAjustes: crearCambiosIniciales(),
      plantillasHospital: crearPlantillasHospital(),
      sesiones: crearSesiones(),
    }, SEMILLA_TABLAS, CATALOGOS_GUARDADO);
  }

  // loop_031 (§7): las pruebas y los planes iniciales, relativos a hoy (PRUEBAS_INICIALES y PLANES_INICIALES de datos.js)
  function crearCoberturaInicial() {
    const pruebas = Object.fromEntries(Object.entries(D.PRUEBAS_INICIALES).map(([id, p]) => [id, { inicio: fechaHaceDias(p.inicioHaceDias), listaId: p.listaId }]));
    const planes = Object.fromEntries(Object.entries(D.PLANES_INICIALES).map(([id, p]) => [id, { estado: p.estado, desde: fechaHaceDias(p.desdeHaceDias), pagoFallidoEl: null }]));
    return { pruebas, planes };
  }

  // loop_035 (§8.2, P6): solo el registro NUEVO recibe los datos de muestra (un pedido de ingreso y un material de una lista
  // que no está en el catálogo del hospital), con las mismas reglas que los crean en la maqueta; un guardado migrado, nunca.
  function sembrarAdministracion(nuevo) {
    const momento = (m) => crearMomento(E.sumarDias(HOY, -m.haceDias), m.hora);
    const estado = { catalogos: { HOSPITALES: D.HOSPITALES, CUENTAS: D.CUENTAS }, cuentas: nuevo.cuentas || {}, hospitales: nuevo.hospitales, reglas: D.REGLAS_HOSPITAL };
    const ingresos = D.MUESTRAS_ADMINISTRACION.ingresos.reduce((lista, m) => MH.pedirIngreso(Object.assign({}, estado, { ingresos: lista }), m.hospitalId, m.cuentaId,
      momento(m)).ingresos, nuevo.ingresos);
    D.MUESTRAS_ADMINISTRACION.materiales.forEach((m) => {
      const tablas = nuevo.listas[m.listaId].tablas;
      const firma = { papel: m.papel, nombre: D.CUENTAS[m.cuentaId].nombre, cuando: R.convertirMomentoATexto(momento(m)) };
      tablas.materiales = T.agregarElemento(tablas.materiales, 'materiales', m.listaId, { nombre: m.nombre, quienPone: m.quienPone }, firma, 'manual').tabla;
    });
    return Object.assign(nuevo, { ingresos });
  }

  // loop_036 (§8.2, patrón C-36): solo el registro NUEVO recibe el pedido de hospital de muestra, con la misma regla que lo crea
  // en la maqueta (EQ.pedirHospital), para que «Hospitales propuestos por médicos» no salga vacía; un guardado migrado, nunca.
  // loop_038 (tanda 2e, §9.2): se siembra sobre la 11, así que el pedido de muestra se guarda con su tipo (el de datos.js).
  // loop_039 (tanda 2d, §6.4 (c), §10.2): se siembra sobre la 12: el pedido pasa la regla de suscripción y nace con número y hora prometida.
  function sembrarEquipoQuiro(nuevo) {
    const momento = (m) => crearMomento(E.sumarDias(HOY, -m.haceDias), m.hora);
    const estado = (pedidos, m) => ({ catalogos: { HOSPITALES: HO.armarHospitalesVigentes(D.HOSPITALES, nuevo.convenios, nuevo.hospitalesNuevos), CUENTAS: D.CUENTAS },
      cuentas: nuevo.cuentas || {}, pedidosHospital: pedidos, reglas: D.REGLAS_QUIRO, tiposLugar: D.TIPOS_LUGAR, pedidosQuiro: nuevo.pedidosQuiro,
      tiposPedido: D.TIPOS_PEDIDO, horarioAtencion: D.HORARIO_ATENCION, suscripcionDeQuienPide: decidirSuscripcionDeMuestra(nuevo, m) });
    const pedidosHospital = D.MUESTRAS_EQUIPO_QUIRO.pedidosHospital.reduce((pedidos, m) => EQ.pedirHospital(estado(pedidos, m), { nombre: m.nombre, ciudad: m.ciudad, tipo: m.tipo },
      { papel: m.papel, cuentaId: m.cuentaId, nombre: D.CUENTAS[m.cuentaId].nombre }, momento(m)).pedidosHospital, nuevo.pedidosHospital);
    return Object.assign(nuevo, { pedidosHospital });
  }

  // loop_039 (tanda 2d, §3.4, §5): la suscripción de quien pide una muestra, con la misma regla que app.js (SQ.decidirSuscripcion): el lugar que
  // administra según lo guardado y la cobertura de su lista, que la muestra dice (armarSuscripcion la calcula igual una vez armado el registro)
  function decidirSuscripcionDeMuestra(nuevo, m) {
    const administrado = HO.buscarHospitalAdministrado(nuevo.hospitales, m.cuentaId);
    const vigentes = HO.armarHospitalesVigentes(D.HOSPITALES, nuevo.convenios, nuevo.hospitalesNuevos);
    const convenio = administrado ? HO.describirConvenio(vigentes[administrado], HOY, D.REGLAS_HOSPITAL).tipo : null;
    return SQ.decidirSuscripcion({ administra: HO.tieneConvenio(convenio) ? convenio : null, coberturas: m.coberturaDeQuienPide ? [m.coberturaDeQuienPide] : [] });
  }

  // loop_039 (tanda 2d, §3.4, §10.2; patrón C-36): solo el registro NUEVO recibe los tres pedidos al equipo de QUIRO de muestra, uno de cada estado,
  // con las reglas que los crean en la maqueta (crear o anotar según el origen de su tipo, atender, resolver); un guardado migrado, nunca.
  // loop_039, tanda 2f (C-28 corregido): una muestra con haceHoras llega esas horas antes de que se abriera la maqueta (por componentes, como el reloj de
  // atención): siempre en el pasado
  function sembrarSoporteQuiro(nuevo) {
    const momento = (m, hora, minuto) => {
      const dia = E.sumarDias(HOY, -m.haceDias);
      return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora, minuto);
    };
    const c = MOMENTO_DE_CARGA;
    const llegada = (m) => (m.haceHoras === undefined ? momento(m, m.hora, m.minuto)
      : new Date(c.getFullYear(), c.getMonth(), c.getDate(), c.getHours() - m.haceHoras, c.getMinutes()));
    const equipo = { papel: HO.PAPEL_EQUIPO_QUIRO, nombre: D.EQUIPO_QUIRO.nombre };
    const estado = (pedidosQuiro, suscripcion) => ({ catalogos: { HOSPITALES: HO.armarHospitalesVigentes(D.HOSPITALES, nuevo.convenios, nuevo.hospitalesNuevos), CUENTAS: D.CUENTAS },
      cuentas: nuevo.cuentas || {}, hospitales: nuevo.hospitales, pedidosHospital: nuevo.pedidosHospital, pedidosQuiro, tiposPedido: D.TIPOS_PEDIDO,
      horarioAtencion: D.HORARIO_ATENCION, suscripcionDeQuienPide: suscripcion, reglas: Object.assign({}, D.REGLAS_HOSPITAL, D.REGLAS_QUIRO), ajustes: D.AJUSTES_DE_PRUEBA,
      tiposLugar: D.TIPOS_LUGAR });
    const pedidosQuiro = D.MUESTRAS_SOPORTE_QUIRO.pedidosQuiro.reduce((pedidos, m) => {
      const llega = llegada(m);
      const porCorreo = D.TIPOS_PEDIDO.find((t) => t.id === m.tipo).origen === 'correo';
      const r = porCorreo
        ? SQ.anotarPedidoPorCorreo(estado(pedidos, null), { cedula: D.CUENTAS[m.cuentaId].cedula, correo: m.correo }, equipo, llega)
        : SQ.crearPedido(estado(pedidos, decidirSuscripcionDeMuestra(nuevo, m)), m.tipo, { detalle: m.detalle, hospitalId: m.hospitalId },
          { papel: m.papel, cuentaId: m.cuentaId, nombre: D.CUENTAS[m.cuentaId].nombre }, llega);
      let lista = r.pedidosQuiro;
      if (m.atendido) lista = SQ.atenderPedido(estado(lista, null), r.pedido.id, equipo, momento(m, m.atendido.hora, m.atendido.minuto)).pedidosQuiro;
      if (m.resuelto) {
        lista = SQ.resolverPedido(estado(lista, null), r.pedido.id, { respuesta: m.resuelto.respuesta }, equipo, momento(m, m.resuelto.hora, m.resuelto.minuto)).pedidosQuiro;
      }
      return lista;
    }, nuevo.pedidosQuiro);
    return Object.assign(nuevo, { pedidosQuiro });
  }

  // loop_040, tanda 2e (§3.4, §10.2; patrón C-36): solo el registro NUEVO recibe la asignación de muestra (la hoja de bodega en h1), con la regla real
  // (RR.asignarPieza, firmada por el equipo de QUIRO), para que «Reportes» no salga con todo de fábrica; un guardado migrado, nunca.
  function sembrarReportes(nuevo) {
    const equipo = { papel: HO.PAPEL_EQUIPO_QUIRO, nombre: D.EQUIPO_QUIRO.nombre };
    const contexto = { tipos: CATALOGOS_GUARDADO.TIPOS_REPORTE, piezas: CATALOGOS_GUARDADO.PIEZAS_REPORTE,
      lugares: HO.armarHospitalesVigentes(D.HOSPITALES, nuevo.convenios, nuevo.hospitalesNuevos), reglas: Object.assign({}, D.REGLAS_HOSPITAL, D.REGLAS_QUIRO) };
    const asignacionesReporte = D.MUESTRAS_REPORTES.asignaciones.reduce((lista, m) => RR.asignarPieza(contexto, lista,
      { hospitalId: m.hospitalId, tipo: m.tipo, piezaId: m.piezaId, porque: m.porque }, equipo, crearMomento(E.sumarDias(HOY, -m.haceDias), m.hora)).asignacionesReporte,
    nuevo.asignacionesReporte);
    return Object.assign(nuevo, { asignacionesReporte });
  }

  // Un registro nuevo y uno migrado siguen el mismo camino: el nuevo de la 5 se pasa a la 6 con él mismo como base, a la 7,
  // a la 8 (loop_034, §8.3), a la 9 (loop_035, §8.2), a la 10 (loop_036, §8.2), a la 11 (loop_038, §9.2), a la 12 (loop_039, §10.2) y a la 13
  // (loop_040, §10.2); en el camino recibe los datos de muestra (desvío C-13: los del equipo de QUIRO y del soporte, después de pasar a la 13).
  function crearRegistroInicial() {
    const v5 = crearRegistroNuevoV5();
    const v8 = G.migrarDe7a8(G.migrarDe6a7(G.migrarDe5a6(v5, v5, CATALOGOS_GUARDADO), crearCoberturaInicial(), CATALOGOS_GUARDADO), SEMILLA_TABLAS, CATALOGOS_GUARDADO, HOY);
    const v9 = sembrarAdministracion(G.migrarDe8a9(v8, CATALOGOS_GUARDADO, HOY));
    const v10 = G.migrarDe9a10(v9, CATALOGOS_GUARDADO, HOY);
    const v12 = G.migrarDe11a12(G.migrarDe10a11(v10, CATALOGOS_GUARDADO, HOY), CATALOGOS_GUARDADO, HOY);
    return sembrarReportes(sembrarSoporteQuiro(sembrarEquipoQuiro(G.migrarDe12a13(v12, CATALOGOS_GUARDADO, HOY))));
  }

  // ---------- Guardado en el navegador (decisión 17 de loop_016; decisión 1 de loop_022; loop_025) ----------
  // migrado: se abrió un guardado de la versión 4 a la 12 y se pasó a la 13 (sin aviso de pérdida: no se pierde nada).
  // versionViejaProtegida: lo leído era de la versión 4 a la 12 y no se pudo abrir; quedó respaldado y su clave no se pisa: se
  // trabaja con los datos inventados solo en memoria hasta que la persona pida «Reiniciar maqueta» (H1 de loop_022).
  // loop_043 (§6): reinicioPorIdentidad: lo guardado tenía pacientes con la identidad de antes; volvieron los datos de ejemplo
  const almacen = { disponible: true, descartado: false, migrado: false, versionViejaProtegida: false, reinicioPorIdentidad: false };
  const AVISO_REINICIO_POR_IDENTIDAD = 'Cambió cómo se anota a un paciente: la maqueta volvió a los datos de ejemplo. Lo que tenía quedó guardado aparte en este navegador.';

  // Un papel viene de la URL o de lo guardado: solo vale si es una clave PROPIA de D.PERSONAS
  // («constructor», «toString» o «__proto__» no lo son; H2 de la revisión de loop_016).
  const esPapelValido = (papel) => typeof papel === 'string' && Object.hasOwn(D.PERSONAS, papel);
  // loop_035 (§2.3): los papeles de «Ver como» salen de guardado.js (fuente única); esPapelValido sigue siendo el de las firmas.
  // loop_036, tanda 2e (§2.2; C-32 invertido): los cuatro papeles del guardado 10, el del equipo de QUIRO incluido (su modo existe)
  const esPapelVerComoValido = (papel) => typeof papel === 'string' && G.PAPELES_VER_COMO.includes(papel);

  // Antes de cualquier escritura de la versión 13 se guarda aparte el texto de la 4 a la 12 (revertir = volver a leerlo).
  // Si el navegador no deja guardar el respaldo, tampoco se sobrescribe nada: se sigue solo en memoria.
  function guardarRespaldo(clave, texto) {
    try {
      globalThis.localStorage.setItem(clave, texto);
      return true;
    } catch (error) {
      almacen.disponible = false;
      return false;
    }
  }

  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §6): un solo camino para abrir lo guardado: abrirGuardado y, encima, la identidad del paciente
  // (un paciente con cédula y edad, o con una identidad que no vale, reinicia con los datos de ejemplo y deja el texto en el respaldo)
  function abrirGuardadoConIdentidad(texto) {
    const lectura = G.abrirGuardado(texto, SEMILLA_TABLAS, CATALOGOS_GUARDADO, crearRegistroNuevoV5, crearCoberturaInicial, HOY);
    return G.revisarIdentidades(lectura, texto, CATALOGOS_GUARDADO, HOY);
  }

  // Lee y valida con guardado.js (abrirGuardado): la 13 válida se usa; de la 4 a la 12 válidas se respaldan y se pasan a la 13;
  // una 4 a 12 que no se puede abrir se respalda y no se pisa (versionViejaProtegida); lo demás (ilegible, una 13 inválida o
  // de otra versión) se descarta con el aviso de siempre y vuelven los datos inventados.
  // loop_043 (§6): lo que abre con la identidad de antes se reinicia (reinicioPorIdentidad) con su aviso propio y se sigue guardando.
  function leerRegistroGuardado() {
    let texto = null;
    try {
      texto = globalThis.localStorage.getItem(G.CLAVE);
    } catch (error) {
      almacen.disponible = false;
      return null;
    }
    const lectura = abrirGuardadoConIdentidad(texto);
    const respaldos = [[G.CLAVE_RESPALDO_V4, lectura.respaldoV4], [G.CLAVE_RESPALDO_V5, lectura.respaldoV5], [G.CLAVE_RESPALDO_V6, lectura.respaldoV6],
      [G.CLAVE_RESPALDO_V7, lectura.respaldoV7], [G.CLAVE_RESPALDO_V8, lectura.respaldoV8], [G.CLAVE_RESPALDO_V9, lectura.respaldoV9],
      [G.CLAVE_RESPALDO_V10, lectura.respaldoV10], [G.CLAVE_RESPALDO_V11, lectura.respaldoV11], [G.CLAVE_RESPALDO_V12, lectura.respaldoV12]].filter(([, t]) => t !== null);
    const respaldada = respaldos.length > 0 && respaldos.every(([clave, t]) => guardarRespaldo(clave, t));
    // H-QA4-5: lo descartado que no es una 4 o una 5 se guarda aparte antes de la primera escritura; si no se puede,
    // guardarRespaldo apaga el guardado y nada se pisa.
    if (lectura.respaldoDescartado !== null) guardarRespaldo(G.CLAVE_RESPALDO_DESCARTADO, lectura.respaldoDescartado);
    if (lectura.descartado) {
      almacen.descartado = true; // se avisa al pintar: vuelven los datos inventados
      almacen.versionViejaProtegida = respaldos.length > 0;
      almacen.reinicioPorIdentidad = lectura.reinicioPorIdentidad === true;
      return null;
    }
    almacen.migrado = lectura.migrado && respaldada;
    return lectura.registro;
  }

  const sePuedeEscribir = () => almacen.disponible && !almacen.versionViejaProtegida;

  function guardarRegistro() {
    if (!sePuedeEscribir()) return;
    try {
      globalThis.localStorage.setItem(G.CLAVE, JSON.stringify(registro));
    } catch (error) {
      almacen.disponible = false;
      pintarAvisoGuardado();
    }
  }

  function borrarRegistroGuardado() {
    if (!sePuedeEscribir()) return;
    try {
      globalThis.localStorage.removeItem(G.CLAVE); // el respaldo de la versión 4 no se toca
    } catch (error) {
      almacen.disponible = false;
    }
  }

  // O-Q3 de la QA de loop_043 (D-159): lo que se borra por no poderse pintar va antes, tal cual, al respaldo de descartados,
  // como los demás descartes. Si el respaldo no se puede guardar, guardarRespaldo apaga el guardado y no se borra nada.
  function borrarRegistroGuardadoConRespaldo() {
    if (!sePuedeEscribir()) return;
    let texto = null;
    try {
      texto = globalThis.localStorage.getItem(G.CLAVE);
    } catch (error) {
      almacen.disponible = false;
      return;
    }
    if (texto !== null && !guardarRespaldo(G.CLAVE_RESPALDO_DESCARTADO, texto)) return;
    borrarRegistroGuardado();
  }

  // H-QA4c-5: el desplazamiento de la ventana no se restaura al recargar (la maqueta abre arriba; el «#» elige pantalla)
  if ('scrollRestoration' in globalThis.history) globalThis.history.scrollRestoration = 'manual';

  // loop_027 (§5.5): un solo lugar para poner un registro en uso. Los datos inventados se arman con los nombres del
  // catálogo (por eso se vacían antes las cuentas del registro anterior); un guardado sin `cuentas` vale {} (§7).
  function usarRegistro(crear) {
    cuentasRegistradas = {};
    const nuevo = crear();
    if (!nuevo.cuentas) nuevo.cuentas = {};
    cuentasRegistradas = nuevo.cuentas;
    return nuevo;
  }

  let registro = usarRegistro(() => leerRegistroGuardado() || crearRegistroInicial());
  if (almacen.migrado) guardarRegistro(); // ya con el respaldo de la 4 en su clave

  // ---------- Lista abierta, sus ajustes y su contexto (loop_018, decisiones 7 a 9) ----------
  // Las pantallas leen la lista abierta por ctx.registro; aquí se ve el registro entero (todas las listas de D.LISTAS).
  const obtenerRegistroLista = () => registro.listas[registro.listaActiva];
  // loop_031 (§5.4): las listas del catálogo más las creadas en el alta; un solo lugar
  // loop_035, tanda 2e (§5.2, K6): con el cargo de cada lista aplicado (MH.aplicarCargo: el titular que aceptó la lista)
  // loop_036, tanda 2e (§3.5, L7; C-18): y una lista del catálogo con la marca que le puso un convenio del equipo de QUIRO
  // (registro.confirmacionesCatalogo): MH.describirConfirmacion mira esa marca antes del «catálogo = confirmada»
  const aplicarMarcaCatalogo = (l) => (registro.confirmacionesCatalogo && Object.hasOwn(registro.confirmacionesCatalogo, l.id) ? Object.assign({}, l, { confirmacion: registro.confirmacionesCatalogo[l.id] }) : l);
  const listarListasCatalogo = () => D.LISTAS.map(aplicarMarcaCatalogo);
  const listarDefiniciones = () => [...listarListasCatalogo(), ...registro.listasCreadas].map((l) => MH.aplicarCargo(l, registro.cargoListas));
  // Se lee sola (sin listarDefiniciones): las pruebas de loop_028 la aíslan con un registro de prueba sin listas creadas
  const obtenerDefinicionLista = (id) => { const l = [...D.LISTAS, ...(registro.listasCreadas || [])].find((x) => x.id === (id || registro.listaActiva)); const marcas = registro.confirmacionesCatalogo || {}; return l && MH.aplicarCargo(Object.hasOwn(marcas, l.id) && !Object.hasOwn(l, 'creadaEl') ? Object.assign({}, l, { confirmacion: marcas[l.id] }) : l, registro.cargoListas); };
  // loop_036, tanda 2e (§2.4, L3; una sola puerta): el catálogo con los convenios que abrió el equipo de QUIRO y los hospitales
  // nuevos que validó. Todo lo que lee un hospital lo lee de aquí (nunca de D.HOSPITALES, salvo el guardado y los datos de inicio)
  // loop_038 (L1, §5.2, §6.3): y, desde la 11, los datos corregidos y las fechas extendidas de cada lugar (capas por id: el nombre nuevo
  // y el fin extendido llegan a todo lector sin tocarlo; una segunda extensión parte de la primera)
  const obtenerHospitales = () => HO.armarHospitalesVigentes(D.HOSPITALES, registro.convenios, registro.hospitalesNuevos, { datosLugares: registro.datosLugares, extensionesConvenio: registro.extensionesConvenio });
  const obtenerHospital = () => obtenerHospitales()[obtenerDefinicionLista().hospitalId];
  // loop_035 (§2.2): el convenio que rige hoy en un hospital (contrato, piloto o sin; un piloto que terminó es «sin»)
  const obtenerConvenio = (hospitalId) => HO.describirConvenio(obtenerHospitales()[hospitalId], HOY, D.REGLAS_HOSPITAL);
  const tieneConvenioHoy = (hospitalId) => HO.tieneConvenio(obtenerConvenio(hospitalId).tipo);

  // loop_031 (§2.5): los catálogos con los que alta.js valida y arma una lista nueva; loop_033 (D-128): y el lado de entrada.
  // loop_036, tanda 2e (§2.4, §3.5): con los hospitales vigentes y las listas del catálogo con su marca (se arman al pedirlos)
  function armarCatalogosAlta() {
    return Object.freeze({ CUENTAS: D.CUENTAS, LISTAS: listarListasCatalogo(), HOSPITALES: obtenerHospitales(), ESPECIALIDADES: D.ESPECIALIDADES,
      CATALOGO_AJUSTES: D.CATALOGO_AJUSTES, LADO_DE_ENTRADA_POR_ESPECIALIDAD: D.LADO_DE_ENTRADA_POR_ESPECIALIDAD });
  }

  function obtenerLugar() {
    const l = obtenerDefinicionLista();
    return { listaId: l.id, hospitalId: l.hospitalId, especialidadId: l.especialidadId, personaId: null };
  }

  const obtenerNombresNivel = () => ({
    lista: obtenerDefinicionLista().nombre, hospital: obtenerHospital().nombre, especialidad: D.ESPECIALIDADES[obtenerDefinicionLista().especialidadId],
  });

  let valoresAjustes = A.aplicarCambios(registro.cambiosAjustes);
  const obtenerValoresAjustes = () => valoresAjustes;
  const obtenerModo = () => A.resolverAjuste(DEFINICION_MODO, valoresAjustes, obtenerLugar()).valor;

  function describirAjuste(id) {
    const definicion = D.CATALOGO_AJUSTES.find((d) => d.id === id);
    return A.formatearValor(definicion, A.resolverAjuste(definicion, valoresAjustes, obtenerLugar()).valor);
  }

  function describirModoLista() {
    return obtenerModo() === 'dirigida' ? `dirigida por ${nombreDeCuenta(obtenerDefinicionLista().titularId)}` : 'autogestionada';
  }

  function describirQuienApruebaHoja() {
    return obtenerModo() === 'dirigida'
      ? 'el postgradista arma la hoja y la envía; el tratante la revisa y la aprueba, o la devuelve con un motivo.'
      : 'el postgradista arma la hoja, la envía y también la puede aprobar; el tratante ve y puede revisar cada hoja.';
  }

  function actualizarAjustes() {
    valoresAjustes = A.aplicarCambios(registro.cambiosAjustes);
    Object.keys(AJ).forEach((clave) => { delete AJ[clave]; });
    Object.assign(AJ, A.armarAjustesQueRigen(D.CATALOGO_AJUSTES, valoresAjustes, obtenerLugar(), D.AJUSTES_DE_PRUEBA));
  }

  // loop_034 (§2.2, fila 4): sin lista abierta el contexto dice «Sin lista abierta» y deja vacíos servicio, lista y hospital
  // loop_035 (§2.4): en el modo administrador, el hospital y «Administración del hospital», sin lista ni tratante
  function actualizarContexto() {
    const l = obtenerDefinicionLista();
    const persona = obtenerPersona();
    // loop_035, tanda 2e (§5.3): sin tratante a cargo (o con uno nombrado que no aceptó), el titular de la definición ya no lo es
    const aCargo = MH.describirCargo(registro.cargoListas, l, HOY, D.REGLAS_HOSPITAL).estado === AL.ESTADOS_CARGO.aCargo;
    const contexto = { hospital: obtenerHospital().nombre, servicio: D.ESPECIALIDADES[l.especialidadId], lista: l.nombre, tratante: aCargo ? nombreDeCuenta(l.titularId) : 'Sin tratante a cargo',
      modo: obtenerModo() };
    if (persona.sinLista) Object.assign(contexto, { hospital: '', servicio: PAPEL_VISIBLE_SIN_LISTA, lista: '', tratante: '' });
    if (persona.esAdministrador) Object.assign(contexto, { servicio: SERVICIO_ADMINISTRADOR, lista: '', tratante: '' });
    // loop_036, tanda 2e (§2.3): el equipo de QUIRO no es de un hospital ni de una lista
    if (persona.esEquipoQuiro) Object.assign(contexto, { hospital: '', servicio: SERVICIO_EQUIPO_QUIRO, lista: '', tratante: '' });
    Object.assign(D.CONTEXTO, contexto);
  }

  // ---------- Persona, permisos y firma ----------
  // loop_031 (§5.3): las personas de «Ver como» de una lista creada se derivan de su equipo; si el papel pedido no tiene a
  // nadie (lista sin postgradista), se ve con el otro papel: nunca una persona sin cuenta.
  // loop_035, tanda 2e (§5.3): con el cargo guardado de la lista (sin tratante a cargo: nadie es «tratante»; nombrado: el nombrado)
  const buscarCargoGuardado = (id) => (registro.cargoListas && Object.hasOwn(registro.cargoListas, id) ? registro.cargoListas[id] : undefined);
  const obtenerPersonasLista = (id) => AL.derivarPersonas(obtenerDefinicionLista(id), registro.listas[id || registro.listaActiva].equipo, HOY, buscarCargoGuardado(id || registro.listaActiva));
  const OTRO_PAPEL = Object.freeze({ postgradista: 'tratante', tratante: 'postgradista' });
  const PAPEL_VISIBLE_NOMBRADO = 'Nombrado tratante a cargo';
  // §5.3: en qué estado está el cargo de una lista (a cargo, sin tratante o con uno nombrado), con sus días y el día del nombramiento
  const obtenerCargo = (id) => Object.assign({ nombradoEl: (buscarCargoGuardado(id || registro.listaActiva) || {}).nombradoEl || null },
    MH.describirCargo(registro.cargoListas, obtenerDefinicionLista(id), HOY, D.REGLAS_HOSPITAL));

  // loop_034 (§2.2): la cuenta en uso, si la hay y existe en la unión (la pone «Crear mi cuenta»; la quita «Ver como»)
  function obtenerCuentaEnUso() {
    const id = registro.cuentaEnUso;
    return typeof id === 'string' && Object.hasOwn(obtenerCuentas(), id) ? id : null;
  }

  // Filas 2 a 4 de la matriz cerrada de §2.2 (gana la primera que aplica)
  // loop_035, tanda 2e (§5.3; D-122 (3)): el titular lo es solo con la lista a cargo (dado de baja pierde el acceso en el
  // acto); el nombrado se ve como tal, solo para aceptar la lista
  function obtenerPersonaDeCuenta(cuentaId) {
    const cargo = MH.describirCargo(registro.cargoListas, obtenerDefinicionLista(), HOY, D.REGLAS_HOSPITAL);
    const aCargo = cargo.estado === AL.ESTADOS_CARGO.aCargo;
    if (aCargo && obtenerDefinicionLista().titularId === cuentaId) return Object.assign(crearFirmante(cuentaId, 'tratante'), { papelVisible: 'Tratante titular' });
    if (cargo.estado === AL.ESTADOS_CARGO.nombrado && cargo.nombradoId === cuentaId) return Object.assign(crearFirmante(cuentaId, 'tratante'), { papelVisible: PAPEL_VISIBLE_NOMBRADO });
    const miembro = obtenerEquipo().find((m) => m.cuentaId === cuentaId && Q.estaActivo(m, HOY));
    if (miembro) return crearFirmante(cuentaId, miembro.papel);
    return { papel: PAPEL_CUENTA, nombre: nombreDeCuenta(cuentaId), cuentaId, papelVisible: PAPEL_VISIBLE_SIN_LISTA, sinLista: true };
  }

  // loop_035 (§2.3, matriz «Ver como»; B4, B7): el modo administrador = «administrador» guardado, sin cuenta en uso, con la
  // lista abierta en un hospital con contrato o piloto que tiene administrador. Si falta algo, se ve como postgradista.
  function estaEnModoAdministrador() {
    if (obtenerCuentaEnUso() || registro.papel !== PAPEL_ADMINISTRADOR) return false;
    const hospitalId = obtenerDefinicionLista().hospitalId;
    return tieneConvenioHoy(hospitalId) && HO.obtenerAdministrador(registro.hospitales, hospitalId) !== null;
  }

  // loop_038, tanda 2f (§3.3; D-138, D-141, P6): «Administrador del Hospital General de Ejemplo», «Administrador de la Clínica del Valle
  // de Ejemplo»: el artículo sale del tipo del lugar y el nombre, del vigente (con «Corregir datos» aplicado: nunca se guarda escrito)
  function nombrarPapelAdministrador(hospitalId) {
    return `Administrador ${LQ.nombrarConArticulo(obtenerHospitales()[hospitalId], D.TIPOS_LUGAR)}`;
  }

  // §2.4 (L2): la persona del administrador, sin crearFirmante. Quién administra y qué hospital salen de lo guardado (B1); el papel
  // nombra el hospital que administra según lo guardado, nunca el de la lista abierta (C13).
  function obtenerPersonaAdministrador() {
    const cuentaId = HO.obtenerAdministrador(registro.hospitales, obtenerDefinicionLista().hospitalId);
    const administraHospitalId = HO.buscarHospitalAdministrado(registro.hospitales, cuentaId);
    return { papel: PAPEL_ADMINISTRADOR, nombre: nombreDeCuenta(cuentaId), cuentaId, papelVisible: nombrarPapelAdministrador(administraHospitalId), esAdministrador: true,
      administraHospitalId };
  }

  // loop_036, tanda 2e (§2.3; D-108 (3), D-036-3): el modo del equipo de QUIRO = su papel guardado y ninguna cuenta en uso. No mira
  // la lista abierta (L2): el papel no depende del hospital. Se evalúa antes que el modo administrador.
  function estaEnModoEquipoQuiro() {
    return !obtenerCuentaEnUso() && registro.papel === PAPEL_EQUIPO_QUIRO;
  }

  // Sin cuentaId (no es una cuenta de la unión) ni crearFirmante: firma { papel, nombre, cuando } (PAPELES_FIRMA)
  function obtenerPersonaEquipoQuiro() {
    return { papel: PAPEL_EQUIPO_QUIRO, nombre: D.EQUIPO_QUIRO.nombre, papelVisible: PAPEL_VISIBLE_EQUIPO_QUIRO, esEquipoQuiro: true };
  }

  function obtenerPersona() {
    const enUso = obtenerCuentaEnUso();
    if (enUso) return obtenerPersonaDeCuenta(enUso);
    if (estaEnModoEquipoQuiro()) return obtenerPersonaEquipoQuiro();
    if (estaEnModoAdministrador()) return obtenerPersonaAdministrador();
    const pedido = esPapelValido(registro.papel) ? registro.papel : 'postgradista';
    const personas = obtenerPersonasLista();
    const papel = personas[pedido] ? pedido : OTRO_PAPEL[pedido];
    return crearFirmante(personas[papel], papel);
  }

  const obtenerEquipo = () => obtenerRegistroLista().equipo;
  // loop_031 (P-9): los equipos de todas las listas dicen quién es postgradista (no puede ser titular en la ruta B)
  const listarEquipos = () => Object.values(registro.listas).map((l) => l.equipo);

  // ---------- loop_031 (§4, §6.1): cobertura de una lista y acceso efectivo (equipo o cobertura) ----------
  // loop_034 (§5.2; D-129): si la lista espera a su titular, se cerró o está aceptada (derivado: nada corre solo)
  const obtenerEspera = (listaId) => AL.describirEspera(obtenerDefinicionLista(listaId), HOY, REGLAS_CUENTA);

  // loop_034 (§5.5): una lista en espera sin prueba ni plan tiene la cobertura «espera» (no es solo lectura)
  // loop_035 (§4.3): la cubre el hospital si tiene convenio y la lista está confirmada (MH.derivarCoberturaHospital)
  // loop_036, tanda 2e (§5.2, P3; C-26): las reglas del plan de una lista: la prueba que rige para su titular (la del día en que
  // empezó, en el hospital de la lista de esa prueba; sin prueba, la de hoy en esta lista) más su extensión, y el ámbar de la prueba
  function armarReglasPlan(listaId) {
    const def = obtenerDefinicionLista(listaId);
    const delTitular = (mapa) => (mapa && Object.hasOwn(mapa, def.titularId) ? mapa[def.titularId] : null);
    const prueba = delTitular(registro.pruebas);
    const extension = delTitular(registro.extensionesPrueba);
    const deLaPrueba = prueba ? obtenerDefinicionLista(prueba.listaId) : null;
    return AQ.armarReglasPlan({ reglasPlan: D.REGLAS_PLAN, parametros: D.PARAMETROS_QUIRO, cambios: registro.parametrosQuiro, cuentaId: def.titularId,
      hospitalId: (deLaPrueba || def).hospitalId, inicio: prueba ? prueba.inicio : null, extensionDias: extension ? extension.dias : 0, hoy: HOY });
  }

  // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §5.1, §8; M1 fila 4): los cobros de cada cuenta (clave opcional de la 13: un registro sin ella no tiene
  // ninguno) y el plan que rige para la cobertura: un Pro cancelado y vencido ya no rige (la lista cae a solo lectura igual que con la prueba vencida)
  const obtenerCobros = () => registro.cobros || {};
  function obtenerPlanQueRige(cuentaId) {
    const delMapa = (mapa) => (mapa && Object.hasOwn(mapa, cuentaId) ? mapa[cuentaId] : null);
    return PC.derivarPlanVigente(delMapa(registro.planes), delMapa(obtenerCobros()), aTexto(HOY));
  }

  function obtenerCobertura(listaId) {
    const def = obtenerDefinicionLista(listaId);
    const delTitular = (mapa) => (Object.hasOwn(mapa, def.titularId) ? mapa[def.titularId] : null);
    const esperando = obtenerEspera(def.id).estado === AL.ESTADOS_ESPERA.esperando;
    const hospital = obtenerHospitales()[def.hospitalId];
    return C.calcularCobertura(Object.assign({ hospital, prueba: delTitular(registro.pruebas), plan: obtenerPlanQueRige(def.titularId), esperando },
      MH.derivarCoberturaHospital(def, hospital, HOY, D.REGLAS_HOSPITAL)), HOY, armarReglasPlan(def.id));
  }

  // loop_035, tanda 2f (C-66, como C-60 en vista_plan.js): la paga el hospital si la cubre o si está por confirmar en el piloto
  // (la puerta de MH.derivarCoberturaHospital que usa obtenerCobertura); el simulador de cobertura no aplica ahí
  const pagaElHospital = (listaId) => [C.TIPOS_COBERTURA.hospital, C.TIPOS_COBERTURA.porConfirmar].includes(obtenerCobertura(listaId).tipo);

  // Las palabras de la cobertura, en la voz de quien mira (el titular o los demás)
  function describirCoberturaLista(listaId, cuentaId) {
    const def = obtenerDefinicionLista(listaId);
    const mira = cuentaId || obtenerPersona().cuentaId;
    return C.describirCobertura(obtenerCobertura(def.id), { nombreHospital: obtenerHospitales()[def.hospitalId].nombre, nombreTitular: nombreDeCuenta(def.titularId),
      esTitular: mira === def.titularId, reglas: armarReglasPlan(def.id) });
  }

  // Si las dos causas están, gana la cobertura: que alguien reciba la lista no la saca de solo lectura (la salida es el plan).
  // loop_034 (§5.3): una lista cerrada gana a las dos (no tiene salida). En espera no es solo para mirar: se preparan tablas
  // y equipo; los permisos de pacientes los apaga obtenerPermisos.
  // loop_035 (§5.3, L8; D-122 (3)): una lista sin tratante a cargo (o con uno nombrado que no aceptó) no queda solo para
  // mirar por su equipo: los postgradistas siguen con lo que no necesita aprobación.
  function obtenerAcceso() {
    const equipo = Q.calcularAccesoLista(obtenerEquipo(), obtenerModo(), HOY);
    const cobertura = obtenerCobertura(registro.listaActiva);
    const espera = obtenerEspera();
    const sinTratanteACargo = MH.describirCargo(registro.cargoListas, obtenerDefinicionLista(), HOY, D.REGLAS_HOSPITAL).estado !== AL.ESTADOS_CARGO.aCargo;
    let causa = null;
    if (espera.estado === AL.ESTADOS_ESPERA.cerrada) causa = CAUSA_CERRADA;
    else if (cobertura.soloLectura) causa = Q.CAUSA_COBERTURA;
    else if (equipo.soloMirar && !sinTratanteACargo) causa = CAUSA_EQUIPO;
    return Object.assign({}, equipo, { soloMirar: causa !== null, causa, cobertura, espera });
  }

  // Quién está mirando, para las reglas de ajustes y de equipo.
  // loop_035 (§3.2): con el hospital de la lista, su nombre, si la lista está bajo el hospital (convenio y lista confirmada)
  // y el papel de administrador. Lo que la lista tenga de solo para mirar no alcanza al administrador: su catálogo es del hospital.
  function obtenerQuien() {
    const persona = obtenerPersona();
    const acceso = obtenerAcceso();
    const def = obtenerDefinicionLista();
    const hospital = obtenerHospitales()[def.hospitalId];
    const esAdministrador = persona.esAdministrador === true;
    // loop_035, tanda 2e (§5.3): el nombrado que todavía no aceptó no prepara tablas, ajustes ni equipo: solo acepta
    const nombrado = !esAdministrador && esNombradoQueMira();
    return {
      cuentaId: persona.cuentaId, papel: persona.papel, nombre: persona.nombre,
      esTitular: !esAdministrador && persona.cuentaId === def.titularId,
      esResponsable: !esAdministrador && Boolean(acceso.responsable && acceso.responsable.cuentaId === persona.cuentaId),
      esAdministrador,
      administraHospitalId: esAdministrador ? persona.administraHospitalId : null,
      hospitalId: def.hospitalId,
      nombreHospital: hospital.nombre,
      hospitalAdopto: tieneConvenioHoy(def.hospitalId),
      listaBajoHospital: MH.derivarCoberturaHospital(def, hospital, HOY, D.REGLAS_HOSPITAL).cubiertaPorHospital,
      soloMirar: !esAdministrador && (acceso.soloMirar || nombrado),
      causaSoloMirar: esAdministrador ? null : acceso.causa,
      motivoSoloMirar: esAdministrador ? null : { [Q.CAUSA_COBERTURA]: C.TEXTO_SOLO_LECTURA, [CAUSA_CERRADA]: TEXTO_CERRADA }[acceso.causa] || null,
      cobertura: acceso.cobertura,
      miembro: esAdministrador ? null : obtenerEquipo().find((m) => m.cuentaId === persona.cuentaId && Q.estaActivo(m, HOY)) || null,
    };
  }

  // loop_034, paso 4b (§5.3; D-034-6, Q-3): mientras la lista espera al titular, quien la creó (y sigue en el equipo) prepara
  // las tablas de referencia y los ajustes de la lista como el titular; el resto del equipo propuesto no, aunque sea la
  // responsable. Solo lo piden Tablas y Ajustes: «Aceptar la lista», el equipo y el plan siguen con obtenerQuien. Cerrada,
  // nadie (soloMirar); aceptada, quien mira tal cual.
  function obtenerQuienQuePrepara() {
    const quien = obtenerQuien();
    if (obtenerEspera().estado !== AL.ESTADOS_ESPERA.esperando) return quien;
    const prepara = quien.esTitular || Boolean(quien.miembro && quien.cuentaId === obtenerDefinicionLista().creadaPor);
    return Object.assign({}, quien, { esTitular: prepara, esResponsable: prepara });
  }

  // loop_035, tanda 2e (§5.3; B5): quien mira es el tratante nombrado que todavía no aceptó la lista (solo puede aceptarla)
  function esNombradoQueMira() {
    const cargo = MH.describirCargo(registro.cargoListas, obtenerDefinicionLista(), HOY, D.REGLAS_HOSPITAL);
    return cargo.estado === AL.ESTADOS_CARGO.nombrado && obtenerPersona().cuentaId === cargo.nombradoId;
  }

  // Una lista solo para mirar no deja anotar ni cambiar nada (D-9): todos los permisos en falso.
  // loop_034 (§2.2): con una cuenta en uso mandan los de su papel en la lista; sin lista abierta, ninguno.
  // loop_034 (§5.3; D-129, A6): mientras el titular no acepta (o si la lista se cerró), nadie anota ni cambia pacientes.
  // loop_035 (§2.4; B2, B7): en el modo administrador, ninguno; un papel de «Ver como» que no es de pacientes se ve como postgradista.
  // loop_035, tanda 2e (§5.3): el nombrado que todavía no aceptó, ninguno (lo único que hace es «Aceptar la lista»).
  function obtenerPermisos() {
    const persona = registro.cuentaEnUso ? obtenerPersona() : null;
    const sinLista = Boolean(persona && persona.sinLista);
    const papelVerComo = esPapelValido(registro.papel) ? registro.papel : 'postgradista';
    const permisos = R.obtenerPermisos(persona && !sinLista ? persona.papel : papelVerComo, obtenerModo());
    const aceptada = obtenerEspera().estado === AL.ESTADOS_ESPERA.aceptada;
    // loop_036, tanda 2e (§2.3; C1): en el modo del equipo de QUIRO, ninguno
    if (!sinLista && !estaEnModoAdministrador() && !estaEnModoEquipoQuiro() && aceptada && !obtenerAcceso().soloMirar && !esNombradoQueMira()) return permisos;
    return Object.freeze(Object.fromEntries(Object.keys(permisos).map((clave) => [clave, false])));
  }

  function firmar(paciente, que) {
    const entrada = R.crearEntradaHistorial(que, obtenerPersona(), new Date());
    paciente.historial = R.agregarAlHistorial(paciente.historial, entrada);
    obtenerRegistroLista().ultimaNovedad = entrada.cuando;
    return entrada;
  }

  function anotarNovedadDeLista() {
    obtenerRegistroLista().ultimaNovedad = R.convertirMomentoATexto(new Date());
  }

  function describirFirma(firma) {
    let papel = String(firma.papel);
    if (esPapelValido(firma.papel)) papel = D.PERSONAS[firma.papel].papelVisible;
    else if (Object.hasOwn(PAPELES_FIRMA, firma.papel)) papel = PAPELES_FIRMA[firma.papel];
    return `${papel} · ${firma.nombre} · ${describirMomento(firma.cuando)}`;
  }

  // Movimientos del equipo (altas, bajas, relevos, modo): firmados, nada se borra.
  function firmarEquipo(que) {
    const lista = obtenerRegistroLista();
    const entrada = R.crearEntradaHistorial(que, obtenerPersona(), new Date());
    lista.equipoHistorial = R.agregarAlHistorial(lista.equipoHistorial, entrada);
    lista.ultimaNovedad = entrada.cuando;
    return entrada;
  }

  // loop_027 (§5.3 a §5.5): cuentas creadas al invitar y datos corregidos. El nombre del equipo es una copia del de la
  // cuenta: se pone al día en todas las listas. Lo ya firmado no se reescribe (R-4).
  function guardarCuentas(registradas) {
    registro.cuentas = registradas;
    cuentasRegistradas = registradas;
    const cuentas = obtenerCuentas();
    Object.values(registro.listas).forEach((lista) => {
      Object.keys(registradas).forEach((id) => { lista.equipo = Q.actualizarNombreEnEquipo(lista.equipo, id, cuentas[id].nombre); });
    });
    guardarRegistro();
  }

  // Un cambio de la propia cuenta queda en los movimientos del equipo de cada lista donde está esa cuenta.
  function anotarCambioDeCuenta(cuentaId, que) {
    const entrada = R.crearEntradaHistorial(que, obtenerPersona(), new Date());
    Object.values(registro.listas).filter((lista) => lista.equipo.some((m) => m.cuentaId === cuentaId)).forEach((lista) => {
      lista.equipoHistorial = R.agregarAlHistorial(lista.equipoHistorial, entrada);
      lista.ultimaNovedad = entrada.cuando;
    });
  }

  // loop_034 (§4.4; D-108 (4)): la auditoría de la cuenta solo se agrega (nunca se borra ni se edita); la ve su dueño
  function anotarAuditoriaCuenta(entradas) {
    registro.auditoriaCuentas = [...registro.auditoriaCuentas, ...entradas];
  }

  // loop_034 (§3.8; D-133 (4)): al cambiar la contraseña se cierran las demás sesiones; queda la de este equipo
  function cerrarOtrasSesiones(cuentaId) {
    const sesiones = Object.hasOwn(registro.sesiones, cuentaId) ? registro.sesiones[cuentaId] : [];
    registro.sesiones = Object.assign({}, registro.sesiones, { [cuentaId]: sesiones.filter((s) => s.actual) });
  }

  function registrarCambioAjuste(entrada) {
    registro.cambiosAjustes = A.agregarCambio(registro.cambiosAjustes, entrada);
    actualizarAjustes();
    actualizarContexto();
  }

  // ---------- Tablas de referencia (loop_022): lo que ve la lista abierta = hospital + lista ----------
  const obtenerHospitalId = () => obtenerDefinicionLista().hospitalId;
  const obtenerTablasHospital = () => registro.tablasHospital[obtenerHospitalId()];
  // Todo lo que ve la lista abierta (Tablas de referencia, etiquetas de lo viejo); loop_025: las cirugías de todas las
  // especialidades del hospital.
  const obtenerTablasCompletas = (tipo) => T.resolverTabla(tipo, obtenerTablasHospital(), obtenerRegistroLista().tablas);
  // Lo que se OFRECE en la lista abierta (Anotar, ficha, evaluación): las cirugías, solo las de su especialidad (D-75).
  const obtenerTablas = (tipo) => (tipo === 'cirugias'
    ? T.filtrarPorEspecialidad(obtenerTablasCompletas(tipo), obtenerDefinicionLista().especialidadId) : obtenerTablasCompletas(tipo));

  // ---------- Plantillas por cirugía del hospital (loop_025): su tabla y sus cambios ----------
  const obtenerTablaPlantillas = () => ({
    plantillas: registro.plantillasHospital[obtenerHospitalId()] || [], historial: registro.historialPlantillasHospital[obtenerHospitalId()] || [],
  });

  function registrarCambioPlantillas(tabla) {
    registro.plantillasHospital[obtenerHospitalId()] = tabla.plantillas;
    registro.historialPlantillasHospital[obtenerHospitalId()] = tabla.historial;
    guardarRegistro();
    evaluarTodos();
  }
  const listarListasDelHospital = () => listarDefiniciones().filter((l) => l.hospitalId === obtenerHospitalId()).map((l) => registro.listas[l.id]);

  // ---------- loop_035, tanda 2d (§3.4; D-113 (3) y (4), D-114): la cola «Propuesto por las listas» de quien administra ----------
  // Las reglas (con su permiso, B1) viven en catalogo_hospital.js; aquí solo se arma lo que piden y se guarda lo que devuelven.
  function armarEstadoCatalogo() {
    return { catalogos: { HOSPITALES: obtenerHospitales(), LISTAS: listarListasCatalogo(), ESPECIALIDADES: D.ESPECIALIDADES }, listasCreadas: registro.listasCreadas,
      listas: registro.listas, tablasHospital: registro.tablasHospital, hospitales: registro.hospitales, formatosImpresion: registro.formatosImpresion,
      reglas: D.REGLAS_HOSPITAL };
  }

  // Sin nombre ni id de paciente (B2): solo las filas que arma CH.listarPropuestos
  function listarPropuestosDelHospital(tipo) {
    const hospitalId = obtenerHospitalId();
    return CH.listarPropuestos(hospitalId, CH.armarListasDelHospital(armarEstadoCatalogo(), hospitalId, HOY), tipo);
  }

  function aplicarResolucionCatalogo(r) {
    registro.tablasHospital = Object.assign({}, registro.tablasHospital, { [obtenerHospitalId()]: r.tablasHospital });
    Object.entries(r.listas).forEach(([id, lista]) => { registro.listas[id] = lista; });
    registro.hospitales = r.hospitales;
    guardarRegistro();
    evaluarTodos();
  }

  // Lanzan (sin tocar nada) si la persona no administra este hospital o la fila ya no está en la cola
  function aceptarPropuestoCatalogo(clave) {
    const r = CH.aceptarPropuesto(armarEstadoCatalogo(), clave, obtenerPersona(), new Date());
    aplicarResolucionCatalogo(r);
    return r;
  }

  function asignarEquivalenteCatalogo(clave, equivalenteId) {
    const r = CH.asignarEquivalente(armarEstadoCatalogo(), clave, equivalenteId, obtenerPersona(), new Date());
    aplicarResolucionCatalogo(r);
    return r;
  }

  function validarEquivalenteCatalogo(clave, equivalenteId) {
    return CH.validarEquivalente(armarEstadoCatalogo(), clave, equivalenteId);
  }

  // ---------- loop_035, tanda 2e (§4.2 a §5.3; D-120 (3), D-122): «Médicos y listas» de quien administra el hospital ----------
  // Las reglas (con su permiso, B1) viven en medicos_hospital.js; aquí se arma lo que piden, se guarda lo que devuelven y
  // se dice lo que pasó. Cada una lanza sin tocar nada si la persona no administra ese hospital o el paso no vale.
  function armarModos() {
    return Object.fromEntries(listarDefiniciones().map((l) => [l.id, A.resolverAjuste(DEFINICION_MODO, valoresAjustes,
      { listaId: l.id, hospitalId: l.hospitalId, especialidadId: l.especialidadId, personaId: null }).valor]));
  }

  function armarEstadoMedicos() {
    return { catalogos: armarCatalogosAlta(), cuentas: registro.cuentas, hospitales: registro.hospitales, ingresos: registro.ingresos, listasCreadas: registro.listasCreadas,
      listas: registro.listas, cargoListas: registro.cargoListas, pruebas: registro.pruebas, planes: registro.planes, modos: armarModos(), reglas: REGLAS_CUENTA, ajustes: AJ,
      confirmacionesCatalogo: registro.confirmacionesCatalogo };
  }

  // B1: el hospital es el que la persona administra según lo guardado (y la regla lo exige otra vez)
  function armarPantallaMedicos() {
    const persona = obtenerPersona();
    return MH.armarPantallaMedicos(armarEstadoMedicos(), persona.administraHospitalId, persona, HOY);
  }

  // loop_036, tanda 2e (C-18): la marca de una lista del catálogo vuelve en confirmacionesCatalogo (MH.resolverConfirmacion)
  function aplicarMedicos(r) {
    ['ingresos', 'hospitales', 'listasCreadas', 'pruebas', 'cargoListas', 'confirmacionesCatalogo'].forEach((clave) => { if (r[clave] !== undefined) registro[clave] = r[clave]; });
  }

  // El equipo cambiado y su entrada firmada en los movimientos del equipo (nada se borra)
  function aplicarEquipoMedicos(listaId, r) {
    const lista = registro.listas[listaId];
    registro.listas[listaId] = Object.assign({}, lista, { equipo: r.equipo, equipoHistorial: R.agregarAlHistorial(lista.equipoHistorial, r.entradaEquipo),
      ultimaNovedad: r.entradaEquipo.cuando });
  }

  function resolverIngresoHospital(ingresoId, decision) {
    const r = MH.resolverIngreso(armarEstadoMedicos(), ingresoId, decision, obtenerPersona(), new Date());
    aplicarMedicos(r);
    guardarRegistro();
    I.mostrarAvisoBreve(`${r.movimiento.que}.`);
  }

  function validarAltaTratanteHospital(cedula) {
    return MH.validarAltaTratante(armarEstadoMedicos(), obtenerPersona().administraHospitalId, cedula, AJ);
  }

  function darDeAltaTratanteHospital(cedula) {
    const persona = obtenerPersona();
    const r = MH.darDeAltaTratante(armarEstadoMedicos(), persona.administraHospitalId, cedula, persona, new Date());
    aplicarMedicos(r);
    guardarRegistro();
    I.mostrarAvisoBreve(`${r.movimiento.que}.`);
  }

  // Los tipos de tabla que una lista puede tener (los que la cola del hospital revisa)
  const TIPOS_DE_TABLA_LISTA = Object.freeze(Object.keys(T.TABLAS).filter((tipo) => T.TABLAS[tipo].niveles.includes('lista')));

  // « Se unieron N elementos que ya estaban en el catálogo; M quedan propuestos.» (singular con 1; nada si no hubo ninguno)
  function describirUnion(unidos, propuestos) {
    if (unidos + propuestos === 0) return '';
    const u = unidos === 1 ? 'Se unió 1 elemento que ya estaba en el catálogo' : `Se unieron ${unidos} elementos que ya estaban en el catálogo`;
    return ` ${u}; ${propuestos === 1 ? '1 queda propuesto' : `${propuestos} quedan propuestos`}.`;
  }

  // §4.3 y §4.4: confirmar pasa la lista al hospital; lo que su tabla ya tiene en el catálogo se une (CH.unirCoincidentes) y
  // lo demás queda en la cola «Propuesto por <lista>». No confirmar la deja con la prueba o el plan de su titular.
  function resolverConfirmacionLista(listaId, decision) {
    const persona = obtenerPersona();
    const momento = new Date();
    const r = MH.resolverConfirmacion(armarEstadoMedicos(), listaId, decision, persona, HOY, momento);
    aplicarMedicos(r);
    const def = obtenerDefinicionLista(listaId);
    const hospital = obtenerHospitales()[def.hospitalId].nombre;
    if (decision !== 'confirmar') {
      guardarRegistro();
      I.mostrarAvisoBreve(`No confirmó ${def.nombre}: sigue con la prueba o el plan de su titular.`);
      return;
    }
    const firma = { papel: persona.papel, nombre: persona.nombre, cuando: R.convertirMomentoATexto(momento) };
    const union = CH.unirCoincidentes(registro.tablasHospital[def.hospitalId], registro.listas[listaId].tablas, firma, hospital);
    registro.listas[listaId] = Object.assign({}, registro.listas[listaId], { tablas: union.tablasLista });
    guardarRegistro();
    evaluarTodos();
    const listas = CH.armarListasDelHospital(armarEstadoCatalogo(), def.hospitalId, HOY);
    const propuestos = TIPOS_DE_TABLA_LISTA.reduce((n, tipo) => n + CH.listarPropuestos(def.hospitalId, listas, tipo).filter((f) => f.listaId === listaId).length, 0);
    I.mostrarAvisoBreve(`Se confirmó ${def.nombre}: desde hoy la paga ${hospital} y sus tablas las mantiene el hospital.${describirUnion(union.unidos.length, propuestos)}`);
  }

  function darDeBajaHospital(listaId, miembroId) {
    const r = MH.darDeBajaPorAdministrador(armarEstadoMedicos(), listaId, miembroId, obtenerPersona(), HOY, new Date());
    const nombre = registro.listas[listaId].equipo.find((m) => m.id === miembroId).nombre;
    aplicarEquipoMedicos(listaId, r);
    aplicarMedicos(r);
    guardarRegistro();
    evaluarTodos();
    I.mostrarAvisoBreve(`${nombre} ya no tiene acceso a ${obtenerDefinicionLista(listaId).nombre}. En QUIRO real se avisa a los postgradistas de la lista y a usted por correo.`);
  }

  function revertirBajaHospital(listaId, miembroId) {
    const r = MH.revertirBaja(armarEstadoMedicos(), listaId, miembroId, obtenerPersona(), HOY, new Date());
    aplicarEquipoMedicos(listaId, r);
    aplicarMedicos(r);
    guardarRegistro();
    evaluarTodos();
    I.mostrarAvisoBreve(`${r.movimiento.que}.`);
  }

  function validarNombramientoHospital(listaId, tratanteId) {
    return MH.validarNombramiento(armarEstadoMedicos(), listaId, tratanteId);
  }

  function nombrarTratanteHospital(listaId, tratanteId) {
    const r = MH.nombrarTratante(armarEstadoMedicos(), listaId, tratanteId, obtenerPersona(), HOY, new Date());
    aplicarMedicos(r);
    guardarRegistro();
    I.mostrarAvisoBreve(`Se nombró a ${nombreDeCuenta(tratanteId)} a cargo de ${obtenerDefinicionLista(listaId).nombre}. En QUIRO real le llega un correo para aceptarla.`);
  }

  // §5.3 (B5): «Aceptar la lista» del nombrado, con un clic; quien acepta es la persona que mira, nunca lo que diga la vista
  function aceptarCargoLista() {
    const listaId = registro.listaActiva;
    const r = MH.aceptarCargo(armarEstadoMedicos(), listaId, obtenerPersona().cuentaId, HOY, new Date());
    aplicarEquipoMedicos(listaId, r);
    aplicarMedicos(r);
    guardarRegistro();
    repintarTodo();
    cambiarHash('lista');
    irAPantalla('lista', true);
    I.mostrarAvisoBreve('Aceptó la lista: queda a su cargo.');
  }

  // «Mis listas» (§4.2): el ingreso de la persona a cada hospital, y pedirlo
  function describirIngresoPropio(hospitalId, cuentaId) {
    return MH.describirIngreso(registro.hospitales, registro.ingresos, hospitalId, cuentaId);
  }

  // Paso 4b (Q-6, D-035-6): quién sostiene sus listas mientras no entra (la regla del piloto de obtenerCobertura)
  const describirPagoSinIngreso = (hospitalId) => MH.describirPagoSinIngreso(obtenerHospitales()[hospitalId], HOY, D.REGLAS_HOSPITAL);

  function pedirIngresoHospital(hospitalId) {
    const r = MH.pedirIngreso(armarEstadoMedicos(), hospitalId, obtenerPersona().cuentaId, new Date());
    registro.ingresos = r.ingresos;
    guardarRegistro();
    I.mostrarAvisoBreve(`Pidió el ingreso a ${obtenerHospitales()[hospitalId].nombre}: espera que lo apruebe quien administra el hospital.`);
  }

  // ---------- loop_035, tanda 2f (§6.2, §6.3; D-107 (4), D-108 (4)): «Reportes» y el registro de accesos ----------
  // Las reglas (con su permiso, B1) viven en reportes.js; el registro de accesos se asigna SOLO con lo que devuelve la regla (B3).
  const DESDE_MAQUETA = 'Maqueta: este navegador';

  function armarEstadoReportes() {
    return { catalogos: { HOSPITALES: obtenerHospitales(), CUENTAS: D.CUENTAS, LISTAS: listarListasCatalogo(), ESPECIALIDADES: D.ESPECIALIDADES }, cuentas: registro.cuentas,
      listasCreadas: registro.listasCreadas, listas: registro.listas, hospitales: registro.hospitales, cargoListas: registro.cargoListas, aperturas: registro.aperturas,
      reglas: D.REGLAS_HOSPITAL };
  }

  function armarPantallaReportes() {
    const persona = obtenerPersona();
    return RP.armarPantallaReportes(armarEstadoReportes(), persona.administraHospitalId, persona, HOY);
  }

  // Las causas (motivos del hospital) y si esa lista anota el lado (ajuste 1.3 de ESA lista, no de la abierta)
  function armarOpcionesDetalle(listaId) {
    const def = obtenerDefinicionLista(listaId);
    const ajustes = A.armarAjustesQueRigen(D.CATALOGO_AJUSTES, valoresAjustes, { listaId: def.id, hospitalId: def.hospitalId, especialidadId: def.especialidadId, personaId: null },
      D.AJUSTES_DE_PRUEBA);
    return { desde: DESDE_MAQUETA, causas: T.resolverTabla('motivos', registro.tablasHospital[def.hospitalId], registro.listas[def.id].tablas),
      usaLado: ajustes.datosDeLaLista.includes('lado') };
  }

  // Lanza sin registrar nada si la persona no administra ese hospital o la lista no está confirmada
  function abrirDetalleReporte(listaId) {
    const r = RP.abrirDetalle(armarEstadoReportes(), listaId, obtenerPersona(), new Date(), armarOpcionesDetalle(listaId));
    registro.aperturas = r.aperturas;
    guardarRegistro();
    return r.filas;
  }

  function listarAccesosHospital() {
    const persona = obtenerPersona();
    return RP.listarAccesos(armarEstadoReportes(), persona.administraHospitalId, persona, HOY);
  }

  // ---------- loop_035, tanda 2f (§7.1, §7.2; D-108 (1)): «Administración del hospital» y pasar el papel ----------
  // loop_038, tanda 2f (§7): con el historial de los lugares (la regla da solo el del lugar que administra, C2)
  function armarEstadoAdministracion() {
    return { catalogos: { HOSPITALES: obtenerHospitales(), CUENTAS: D.CUENTAS }, cuentas: registro.cuentas, hospitales: registro.hospitales, reglas: D.REGLAS_HOSPITAL, ajustes: AJ,
      historialLugares: registro.historialLugares };
  }

  function armarPantallaAdministracion() {
    const persona = obtenerPersona();
    return HO.armarPantallaAdministracion(armarEstadoAdministracion(), persona.administraHospitalId, persona, HOY);
  }

  function validarPasoDePapelHospital(cedula) {
    const persona = obtenerPersona();
    return HO.validarPasoDePapel(armarEstadoAdministracion(), persona.administraHospitalId, cedula, persona.cuentaId, AJ);
  }

  // B4: la regla revalida y cambia quién administra en un solo paso (o lanza sin tocar nada). «Ver como» sigue en el papel
  // de administrador: desde ahora la persona es quien recibió el papel (obtenerPersonaAdministrador lee lo guardado).
  function pasarPapelHospital(cedula) {
    const persona = obtenerPersona();
    const r = HO.pasarPapel(armarEstadoAdministracion(), persona.administraHospitalId, cedula, persona, new Date());
    registro.hospitales = r.hospitales;
    guardarRegistro();
    repintarTodo();
    const nuevo = nombreDeCuenta(r.hospitales[persona.administraHospitalId].administraId);
    const papel = nombrarEnFrase(nombrarPapelAdministrador(persona.administraHospitalId));
    I.mostrarAvisoBreve(`Pasó el papel a ${nuevo}. Ahora la maqueta muestra a ${nuevo} como ${papel}. En QUIRO real les llega un correo a las dos personas.`);
  }

  // ---------- loop_035, tanda 2f (§3.5; D-107 (2); C-30): el formato de impresión de la hoja del hospital ----------
  const sinHistorial = (f) => ({ titulo: f.titulo, codigo: f.codigo, recuadros: [...f.recuadros], pie: f.pie });

  // El que rige en el hospital de la lista abierta: el guardado o, si no hay, el de fábrica
  function obtenerFormatoHospital() {
    const formatos = registro.formatosImpresion || {};
    const hospitalId = obtenerHospitalId();
    return sinHistorial(Object.hasOwn(formatos, hospitalId) ? formatos[hospitalId] : M.FORMATO_IMPRESION_DE_FABRICA);
  }

  // Lo que pide la hoja impresa: el del hospital solo con la lista bajo el hospital (confirmada); si no, null (el de fábrica)
  function obtenerFormatoImpresion() {
    const def = obtenerDefinicionLista();
    const formatos = registro.formatosImpresion || {};
    if (!MH.derivarCoberturaHospital(def, obtenerHospitales()[def.hospitalId], HOY, D.REGLAS_HOSPITAL).cubiertaPorHospital) return null;
    return Object.hasOwn(formatos, def.hospitalId) ? sinHistorial(formatos[def.hospitalId]) : null;
  }

  // ---------- loop_040, tanda 2e (DISENO_CATALOGO_IDIOMA_REPORTES.md §8.3, §8.6, §8.8; D-151; S7): la hoja impresa con la pieza del hospital ----------
  const TIPO_HOJA_IMPRESA = 'hojaMateriales';

  // Los tipos y las piezas del programa, los lugares vigentes (con su convenio de hoy) y las reglas del piloto y del porqué
  function armarContextoReportes() {
    return { tipos: D.TIPOS_REPORTE, piezas: CATALOGOS_GUARDADO.PIEZAS_REPORTE, lugares: obtenerHospitales(), reglas: Object.assign({}, D.REGLAS_HOSPITAL, D.REGLAS_QUIRO) };
  }

  // La hoja de un paciente de la lista abierta: la pieza asignada al hospital de la lista (la de fábrica si la lista no es del hospital, como el formato),
  // con los datos de ese paciente y de esa lista; registro_reportes.js los recorta y congela antes de dárselos a la pieza (ninguna recibe el estado)
  // loop_043 (§7.2): la pieza recibe la identidad ya dicha, solo la fecha de nacimiento y el documento (sin la edad)
  function armarHojaImpresa(paciente, hoja) {
    const def = obtenerDefinicionLista();
    const listaDelLugar = MH.derivarCoberturaHospital(def, obtenerHospitales()[def.hospitalId], HOY, D.REGLAS_HOSPITAL).cubiertaPorHospital;
    const pieza = RR.buscarPiezaDe(armarContextoReportes(), registro.asignacionesReporte, { hospitalId: def.hospitalId, tipo: TIPO_HOJA_IMPRESA, hoy: HOY, listaDelLugar });
    const conIdentidad = Object.assign({}, paciente, { identidad: IP.describirIdentidadImpresa(paciente, obtenerContextoIdentidad()) });
    return RR.armarReporte(pieza, { paciente: conIdentidad, hoja, contexto: D.CONTEXTO, formato: obtenerFormatoImpresion(), impresoEl: new Date(), ajustes: AJ });
  }

  // ---------- loop_040, tanda 2f (DISENO_CATALOGO_IDIOMA_REPORTES.md §8.6; D-151, D-152; S1, S7, S8, S10): las pantallas de reportes ----------
  // «Ajustes de QUIRO → Reportes» es del equipo de QUIRO (RQ, también para leer); «Reportes de su hospital» es de quien administra el lugar según lo
  // guardado (RT, por armarPantallaReportes): ninguna función recibe el hospital del administrador desde la vista. A la vista no viaja el código de una
  // pieza: su nombre y su versión en palabras llanas (y su id, que solo usa la elección del equipo y nunca se ve). Funciones (no constantes): ctx-G1.
  const TIPO_TOTALES_IMPRESOS = 'totalesHospital';

  function exigirReportesQuiro() {
    HO.exigirPermiso(obtenerPersona(), {}, 'RQ');
  }

  const describirPiezaReporte = (p) => ({ id: p.id, nombre: p.nombre, deFabrica: p.deFabrica, version: Object.assign({}, p.version) });

  // El formato de impresión guardado de un lugar (sin su historial), o null: el ejemplo sale como se imprime en ese lugar
  function buscarFormatoDe(hospitalId) {
    const formatos = registro.formatosImpresion || {};
    return Object.hasOwn(formatos, hospitalId) ? sinHistorial(formatos[hospitalId]) : null;
  }

  // Los lugares con contrato o piloto hoy (sin convenio imprime siempre el de QUIRO: fila 3 de §8.8)
  function listarHospitalesConReportes() {
    exigirReportesQuiro();
    const lugares = obtenerHospitales();
    return Object.keys(lugares).filter((id) => HO.tieneConvenio(HO.describirConvenio(lugares[id], HOY, D.REGLAS_HOSPITAL).tipo))
      .map((id) => ({ id, nombre: lugares[id].nombre }));
  }

  // Qué imprime cada tipo en ese lugar, desde cuándo (la última asignación del tipo) y qué piezas hay; el historial con nombres, lo más nuevo arriba
  function armarReportesDe(hospitalId) {
    exigirReportesQuiro();
    const contexto = armarContextoReportes();
    const asignaciones = registro.asignacionesReporte || [];
    const historial = RR.listarHistorial(contexto, { hospitales: registro.hospitales, asignacionesReporte: asignaciones }, hospitalId, obtenerPersona(), HOY);
    const nombreDe = (lista, id) => lista.find((x) => x.id === id).nombre;
    const filas = D.TIPOS_REPORTE.map((t) => {
      const ultima = historial.find((a) => a.tipo === t.id);
      return { tipo: t.id, nombre: t.nombre, pieza: describirPiezaReporte(RR.buscarPiezaDe(contexto, asignaciones, { hospitalId, tipo: t.id, hoy: HOY })),
        desde: ultima ? ultima.firma.cuando : null, piezas: contexto.piezas.filter((p) => p.tipo === t.id).map(describirPiezaReporte) };
    });
    return { hospital: { id: hospitalId, nombre: contexto.lugares[hospitalId].nombre }, filas,
      historial: historial.map((a) => ({ que: `${nombreDe(D.TIPOS_REPORTE, a.tipo)}: pasó a «${nombreDe(contexto.piezas, a.piezaId)}»`, porque: a.porque, firma: a.firma })) };
  }

  function validarAsignacionReporte(datos) {
    return RR.validarAsignacion(armarContextoReportes(), registro.asignacionesReporte || [], datos, obtenerPersona(), HOY);
  }

  // «Cambiar» y «Volver al de fábrica» (una asignación más, con la pieza de fábrica): se guarda SOLO lo que devuelve la regla (o lanza sin tocar nada)
  function asignarReporte(datos) {
    const r = RR.asignarPieza(armarContextoReportes(), registro.asignacionesReporte || [], datos, obtenerPersona(), new Date());
    registro.asignacionesReporte = r.asignacionesReporte;
    guardarRegistro();
    return r.asignacion;
  }

  // «Ver un ejemplo» del equipo: los datos inventados con la pieza y el formato de ese lugar (nunca un paciente, S10)
  function armarEjemploReporte(hospitalId, tipo) {
    exigirReportesQuiro();
    const contexto = armarContextoReportes();
    const pieza = RR.buscarPiezaDe(contexto, registro.asignacionesReporte || [], { hospitalId, tipo, hoy: HOY });
    return RR.armarEjemplo(pieza, { nombre: contexto.lugares[hospitalId].nombre, formato: buscarFormatoDe(hospitalId) }, D.DATOS_EJEMPLO_REPORTE);
  }

  // La pieza que imprime ese tipo en el lugar que administra la persona (el de armarPantallaReportes: lo guardado manda)
  function buscarPiezaSuya(hospitalId, tipo) {
    return RR.buscarPiezaDe(armarContextoReportes(), registro.asignacionesReporte || [], { hospitalId, tipo, hoy: HOY });
  }

  // «Reportes de su hospital»: qué imprime cada tipo, en palabras llanas (sin ids ni código, D-151); solo los totales se imprimen desde aquí
  function armarReportesSuyos() {
    const p = armarPantallaReportes();
    return { hospital: { nombre: p.hospital.nombre }, filas: D.TIPOS_REPORTE.map((t) => {
      const pieza = buscarPiezaSuya(p.hospital.id, t.id);
      return { tipo: t.id, nombre: t.nombre, pieza: { nombre: pieza.nombre, version: Object.assign({}, pieza.version) }, imprime: t.id === TIPO_TOTALES_IMPRESOS };
    }) };
  }

  function armarEjemploSuyo(tipo) {
    const p = armarPantallaReportes();
    return RR.armarEjemplo(buscarPiezaSuya(p.hospital.id, tipo), { nombre: p.hospital.nombre, formato: buscarFormatoDe(p.hospital.id) }, D.DATOS_EJEMPLO_REPORTE);
  }

  // «Imprimir» los totales: los de su hospital (sin un dato de paciente), con su pieza; registro_reportes.js los recorta y congela (S7)
  function armarTotalesImpresos() {
    const p = armarPantallaReportes();
    return RR.armarReporte(buscarPiezaSuya(p.hospital.id, TIPO_TOTALES_IMPRESOS), { hospital: { nombre: p.hospital.nombre }, filas: p.filas, total: p.total,
      impresoEl: new Date() });
  }

  // La clase se quita en «afterprint», nunca justo después de print(): en algunos navegadores print() no espera (R-6, como «Imprimir hoja»)
  function imprimirConClase(clase) {
    const quitarClase = () => document.body.classList.remove(clase);
    document.body.classList.add(clase);
    globalThis.addEventListener('afterprint', quitarClase, { once: true });
    globalThis.print();
  }

  function validarFormatoImpresionHospital(datos) {
    return M.validarFormatoImpresion(datos, D.REGLAS_HOSPITAL);
  }

  // Lanza sin tocar nada si la persona no administra este hospital o el formato no vale (la regla revalida)
  function guardarFormatoImpresionHospital(datos) {
    const hospitalId = obtenerHospitalId();
    const r = CH.guardarFormatoImpresion(armarEstadoCatalogo(), hospitalId, datos, obtenerPersona(), new Date());
    registro.formatosImpresion = r.formatosImpresion;
    registro.hospitales = r.hospitales;
    guardarRegistro();
    I.mostrarAvisoBreve(`Quedó el formato de impresión de ${obtenerHospitales()[hospitalId].nombre}: las hojas que se impriman desde ahora salen así.`);
  }

  function volverAlFormatoDeFabrica() {
    guardarFormatoImpresionHospital(sinHistorial(M.FORMATO_IMPRESION_DE_FABRICA));
  }

  // ---------- loop_036, tanda 2e (§3, §4; D-107 (1), D-120 (3), D-121 (2) y (5)): lo que hace el equipo de QUIRO con los hospitales ----------
  // Las reglas (con su permiso primero, C3) viven en equipo_quiro.js; aquí se arma el estado vigente, se asigna SOLO lo que
  // devuelven (C6) y se dice lo que pasó. Cada una lanza sin tocar nada si el actor no es el equipo de QUIRO o el paso no vale.
  function armarEstadoEquipoQuiro() {
    return { catalogos: { HOSPITALES: obtenerHospitales(), CUENTAS: D.CUENTAS, ESPECIALIDADES: D.ESPECIALIDADES, LISTAS: listarListasCatalogo() },
      convenios: registro.convenios, hospitalesNuevos: registro.hospitalesNuevos, confirmacionesCatalogo: registro.confirmacionesCatalogo,
      pedidosHospital: registro.pedidosHospital, registroQuiro: registro.registroQuiro, extensionesPrueba: registro.extensionesPrueba, cuentas: registro.cuentas,
      hospitales: registro.hospitales, ingresos: registro.ingresos, cargoListas: registro.cargoListas, pruebas: registro.pruebas, planes: registro.planes,
      listasCreadas: registro.listasCreadas, listas: registro.listas, tablasHospital: registro.tablasHospital, plantillasHospital: registro.plantillasHospital,
      historialPlantillasHospital: registro.historialPlantillasHospital, reglas: Object.assign({}, REGLAS_CUENTA, D.REGLAS_QUIRO), ajustes: AJ,
      tiposLugar: D.TIPOS_LUGAR, historialLugares: registro.historialLugares, datosLugares: registro.datosLugares, extensionesConvenio: registro.extensionesConvenio,
      // loop_039, tanda 2d (§6): los pedidos al equipo (el número es único entre las dos fuentes), sus tipos y el horario de atención
      pedidosQuiro: registro.pedidosQuiro, tiposPedido: D.TIPOS_PEDIDO, horarioAtencion: D.HORARIO_ATENCION,
      // loop_040, tanda 2c (§10.2): el país de los lugares nuevos, el predeterminado del catálogo de fábrica (una sola fuente)
      paisPredeterminado: D.CATALOGO_SUSCRIPCION_DE_FABRICA.paisPredeterminado };
  }

  // loop_038, tanda 2f: el puente C-6 se cerró del todo (las pantallas piden el tipo de lugar; app.js ya no lo pone)

  // Solo se asignan las claves del registro que la regla devuelve (nunca entrada, pedido ni hospitalId). loop_038 (§9): también el
  // historial, los datos corregidos y las extensiones de cada lugar, que la versión 11 guarda. loop_039 (§10): y los pedidos al equipo (la 12).
  const CLAVES_DEL_EQUIPO_QUIRO = Object.freeze(['convenios', 'hospitales', 'listasCreadas', 'confirmacionesCatalogo', 'ingresos', 'registroQuiro', 'hospitalesNuevos',
    'tablasHospital', 'plantillasHospital', 'historialPlantillasHospital', 'pedidosHospital', 'historialLugares', 'datosLugares', 'extensionesConvenio', 'pedidosQuiro']);
  function aplicarEquipoQuiro(r) {
    CLAVES_DEL_EQUIPO_QUIRO.forEach((clave) => { if (r[clave] !== undefined) registro[clave] = r[clave]; });
    guardarRegistro();
  }

  const validarConvenioQuiro = (hospitalId, tipo, cedula) => EQ.validarConvenio(armarEstadoEquipoQuiro(), hospitalId, tipo, cedula, AJ, HOY);

  function abrirPilotoQuiro(hospitalId, cedula) {
    const v = validarConvenioQuiro(hospitalId, 'piloto', cedula);
    const r = EQ.abrirPiloto(armarEstadoEquipoQuiro(), hospitalId, cedula, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    pintarPersona(); // C-4x: el convenio nuevo cambia la barra de «Ver como» (aparece el botón del administrador)
    // P4: empieza hoy; termina el día que dice el convenio vigente (el mismo de la tabla)
    I.mostrarAvisoBreve(`Se abrió el piloto de ${obtenerHospitales()[hospitalId].nombre}: del ${describirFecha(aTexto(HOY))} al ${describirFecha(obtenerConvenio(hospitalId).terminaEl)}. Administra ${v.cuenta.nombre}.`);
  }

  function pasarAContratoQuiro(hospitalId, cedula) {
    const v = validarConvenioQuiro(hospitalId, 'contrato', cedula);
    const r = EQ.pasarAContrato(armarEstadoEquipoQuiro(), hospitalId, v.pideAdministrador ? cedula : null, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    pintarPersona();
    I.mostrarAvisoBreve(`${obtenerHospitales()[hospitalId].nombre} pasó a contrato desde hoy.${v.cuenta ? ` Administra ${v.cuenta.nombre}.` : ''}`);
  }

  const validarAltaHospitalQuiro = (pedidoId, datos) => EQ.validarAltaHospital(armarEstadoEquipoQuiro(), pedidoId, datos);
  const validarRechazoHospitalQuiro = (pedidoId, motivo) => EQ.validarRechazoHospital(armarEstadoEquipoQuiro(), pedidoId, motivo);

  function agregarHospitalQuiro(pedidoId, datos) {
    const r = EQ.agregarHospital(armarEstadoEquipoQuiro(), pedidoId, datos, obtenerPersona(), new Date(), SEMILLA_TABLAS);
    aplicarEquipoQuiro(r);
    I.mostrarAvisoBreve(`${r.hospitalesNuevos[r.hospitalId].nombre} ya está en el catálogo: los médicos pueden elegirlo.`);
  }

  function rechazarHospitalQuiro(pedidoId, motivo) {
    const pedido = registro.pedidosHospital.find((p) => p.id === pedidoId);
    const r = EQ.rechazarHospital(armarEstadoEquipoQuiro(), pedidoId, motivo, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    I.mostrarAvisoBreve(`No se agregó ${pedido.nombre}: quien lo pidió ve el motivo.`);
  }

  // ---------- loop_038, tanda 2f (DISENO_HOSPITALES_Y_CLINICAS.md §4.2 a §6.3; D-138 a D-141): lo que hace el equipo con un lugar ----------
  // Las reglas (con su permiso primero: VN, EC, CD, HQ) viven en equipo_quiro.js y lugares_quiro.js; aquí se arma el estado vigente,
  // se asigna SOLO lo que devuelven y se dice lo que pasó. Funciones (no constantes): el contexto de las vistas las nombra (ctx-G1).
  function describirDiasExtension() {
    const dias = D.REGLAS_QUIRO.diasExtensionConvenio;
    return `${dias.slice(0, -1).join(', ')} o ${dias.at(-1)}`;
  }

  function validarLugarNuevoQuiro(datos) {
    return EQ.validarLugarNuevo(armarEstadoEquipoQuiro(), datos);
  }

  // §4.2 (P10): sin confirmación → el id del lugar nuevo (la vista lleva el foco a su fila)
  function agregarLugarQuiro(datos) {
    const r = EQ.agregarLugar(armarEstadoEquipoQuiro(), datos, obtenerPersona(), new Date(), SEMILLA_TABLAS);
    aplicarEquipoQuiro(r);
    const lugar = r.hospitalesNuevos[r.hospitalId];
    I.mostrarAvisoBreve(`Se agregó ${lugar.nombre} (${lugar.ciudad}): queda sin contrato y los médicos ya pueden elegirlo.`);
    return r.hospitalId;
  }

  // §4.3 (D-139, P1; C4): leído en vivo de la cuenta, solo mientras el pedido espera (null si ya se resolvió); lanza a otro papel
  function describirContactoPedidoQuiro(pedidoId) {
    return EQ.describirContactoPedido(armarEstadoEquipoQuiro(), pedidoId, obtenerPersona());
  }

  // §5.1 (datos undefined: solo si el botón aplica) y §5.3
  function validarExtensionConvenioQuiro(hospitalId, datos) {
    return LQ.validarExtensionConvenio(armarEstadoEquipoQuiro(), hospitalId, datos, HOY);
  }

  // §5.2: { sobre, antes, despues } de la fecha vigente más los días (la confirmación los muestra)
  function calcularExtensionQuiro(hospitalId, dias) {
    const estado = armarEstadoEquipoQuiro();
    return LQ.calcularExtension(estado.catalogos.HOSPITALES[hospitalId], dias, HOY, estado.reglas);
  }

  // ¿funcionó? (D-154): la fecha nueva, dicha como la dice la tabla
  function describirAvisoExtension(extension, nombre) {
    const fecha = describirFecha(extension.despues);
    return extension.sobre === LQ.SOBRE.piloto ? `Se extendió el piloto de ${nombre}: ahora termina el ${fecha}.`
      : `Se extendió la renovación de ${nombre}: ahora se renueva el ${fecha}.`;
  }

  function extenderConvenioQuiro(hospitalId, datos) {
    const r = EQ.extenderConvenio(armarEstadoEquipoQuiro(), hospitalId, datos, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    pintarPersona();
    I.mostrarAvisoBreve(describirAvisoExtension(r.extensionesConvenio[hospitalId].at(-1), obtenerHospitales()[hospitalId].nombre));
  }

  function validarCorreccionLugarQuiro(hospitalId, datos) {
    return LQ.validarCorreccionLugar(armarEstadoEquipoQuiro(), hospitalId, datos);
  }

  // §6.3: todo sigue unido por el id; la barra de «Ver como» ya dice el nombre nuevo
  function corregirLugarQuiro(hospitalId, datos) {
    const r = EQ.corregirLugar(armarEstadoEquipoQuiro(), hospitalId, datos, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    pintarPersona();
    I.mostrarAvisoBreve(`Se corrigieron los datos de ${obtenerHospitales()[hospitalId].nombre}.`);
  }

  // §6.1 (C2): el equipo de QUIRO ve el historial de cualquier lugar; la regla lo exige (HQ)
  function armarHistorialLugarQuiro(hospitalId) {
    return LQ.armarHistorialLugar(armarEstadoEquipoQuiro(), hospitalId, obtenerPersona(), HOY);
  }

  // §4.1: el pedido lo hace un médico desde «Agregar lista»; su papel es el de la tarjeta que eligió (ruta A: tratante, B:
  // postgradista), también si es una cuenta sin lista (C-38). Quien lo pide es la persona que mira, nunca lo que diga la vista.
  // loop_038 (§4.4): con el tipo que eligió (el puente C-6 se cerró)
  const validarPedidoHospital = (datos) => EQ.validarPedidoHospital(armarEstadoEquipoQuiro(), datos);

  // loop_039, tanda 2d (§5, §11; D-142 (2) y (3)): la suscripción de quien pide, calculada de lo guardado (nunca de lo que diga la vista, S4): el
  // convenio de hoy del lugar que administra y la cobertura de cada lista suya (titular vigente, según su cargo, o miembro activo). La regla no
  // conoce el modelo de listas.
  function armarSuscripcion(cuentaId) {
    if (typeof cuentaId !== 'string' || cuentaId === '') throw new Error('Falta saber quién pide: sin cuenta no hay suscripción que calcular');
    const administrado = HO.buscarHospitalAdministrado(registro.hospitales, cuentaId);
    const convenio = administrado ? obtenerConvenio(administrado).tipo : null;
    const esTitular = (d) => AL.obtenerTratanteVigente(d, buscarCargoGuardado(d.id)) === cuentaId;
    const esSuya = (d) => esTitular(d) || ((registro.listas[d.id] || {}).equipo || []).some((m) => m.cuentaId === cuentaId && Q.estaActivo(m, HOY));
    return SQ.decidirSuscripcion({ administra: HO.tieneConvenio(convenio) ? convenio : null, coberturas: listarDefiniciones().filter(esSuya).map((d) => obtenerCobertura(d.id).tipo) });
  }

  // §5: null si la persona que mira puede pedir ese tipo, o el texto S-1 si sus listas están en solo lectura (la excepción de LOPDP sale del tipo)
  function revisarPuedePedir(tipoId) {
    return SQ.revisarPuedePedir(D.TIPOS_PEDIDO.find((t) => t.id === tipoId), armarSuscripcion(obtenerPersona().cuentaId));
  }

  // loop_039, tanda 2d (§6.4 (c), §8.4; D-142 (3) y (4)): con la suscripción de quien pide (la regla la exige, S4); el acuse dice el número y la
  // hora en que le responden (la que quedó guardada al pedir, S11)
  function pedirHospital(datos, ruta) {
    const persona = obtenerPersona();
    const actor = { papel: AL.RUTAS[ruta], cuentaId: persona.cuentaId, nombre: persona.nombre };
    const estado = Object.assign(armarEstadoEquipoQuiro(), { suscripcionDeQuienPide: armarSuscripcion(persona.cuentaId) });
    const r = EQ.pedirHospital(estado, datos, actor, new Date());
    aplicarEquipoQuiro(r);
    const p = r.pedido;
    I.mostrarAvisoBreve(`Recibimos su pedido N.º ${p.numero}: ${p.nombre} (${p.ciudad}). Le respondemos a más tardar el ${RL.describirVencimiento(p.venceEl)}. `
      + `Lo ve en «Mi cuenta», en «${TITULO_SUS_PEDIDOS}». En la maqueta, véalo también con «Ver como → Equipo de QUIRO».`);
  }

  // ---------- loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8; D-142 (2) a (5), D-154; S4, S6, S7, S14): quien pide ----------
  // Las reglas (permiso, suscripción, forma, repetido) viven en soporte_quiro.js; aquí se arma el estado vigente con la suscripción calculada de lo
  // guardado, se asigna SOLO lo que devuelven y se dice lo que pasó con el número y la hora prometida (D-154 «¿funcionó?»). Funciones (no
  // constantes): el contexto de las vistas las nombra antes (ctx-G1).
  const TIPO_DEVOLVER_ACCESO = 'devolverAcceso';
  const TEXTOS_QUIEN_PIDE = Object.freeze({
    acuseAqui: (p) => `Recibimos su pedido N.º ${p.numero}. Le respondemos a más tardar el ${RL.describirVencimiento(p.venceEl)}. Lo ve aquí, en «${TITULO_SUS_PEDIDOS}».`,
    acuseEnCuenta: (p) => `Recibimos su pedido N.º ${p.numero}. Le respondemos a más tardar el ${RL.describirVencimiento(p.venceEl)}. `
      + `Lo ve en «Mi cuenta», en «${TITULO_SUS_PEDIDOS}».`,
  });

  // §8.1 (S6): solo los de la persona que mira (la regla lanza con otra cuenta); lo usan «Mi cuenta» y «Agregar lista» (§8.4)
  function listarSusPedidos(cuentaId) {
    return SQ.listarPedidosDe(armarEstadoEquipoQuiro(), cuentaId, obtenerPersona(), new Date());
  }

  function describirPedidoParaQuienPide(elemento) {
    return SQ.describirParaQuienPide(elemento, new Date());
  }

  // S4: la suscripción de quien pide sale de lo guardado, nunca de lo que diga la vista
  function armarEstadoQuienPide(persona) {
    return Object.assign(armarEstadoEquipoQuiro(), { suscripcionDeQuienPide: armarSuscripcion(persona.cuentaId) });
  }

  function crearPedidoPropio(tipoId, datos) {
    const persona = obtenerPersona();
    const r = SQ.crearPedido(armarEstadoQuienPide(persona), tipoId, datos, persona, new Date());
    aplicarEquipoQuiro(r);
    return r.pedido;
  }

  // §8.2: datos personales (la excepción de LOPDP sale de la fila del tipo); de lo que llega solo se lee el detalle
  function validarPedidoDatos(datos) {
    return SQ.validarPedido(armarEstadoEquipoQuiro(), 'datosPersonales', { detalle: (datos || {}).detalle }, obtenerPersona());
  }

  function pedirSobreDatos(datos) {
    const p = crearPedidoPropio('datosPersonales', { detalle: (datos || {}).detalle });
    I.mostrarAvisoBreve(TEXTOS_QUIEN_PIDE.acuseAqui(p));
    return p.numero;
  }

  // §8.3 (S7): el lugar es el que la persona administra según lo guardado, nunca el que llegue
  const armarDatosCorreccion = (datos) => ({ detalle: (datos || {}).detalle, hospitalId: HO.buscarHospitalAdministrado(registro.hospitales, obtenerPersona().cuentaId) });

  function validarPedidoCorreccion(datos) {
    return SQ.validarPedido(armarEstadoEquipoQuiro(), 'corregirDatos', armarDatosCorreccion(datos), obtenerPersona());
  }

  function pedirCorreccion(datos) {
    const p = crearPedidoPropio('corregirDatos', armarDatosCorreccion(datos));
    I.mostrarAvisoBreve(TEXTOS_QUIEN_PIDE.acuseEnCuenta(p));
    return p.numero;
  }

  // loop_040, tanda 2f (DISENO_CATALOGO_IDIOMA_REPORTES.md §8.7; D-040-5; S8): «Pedir un reporte», desde «Reportes» del administrador. Se arma como
  // «Corregir datos»: de lo que llega solo se lee el detalle y el lugar es el que la persona administra según lo guardado
  const TIPO_PEDIR_REPORTE = 'reporte';

  function validarPedidoReporte(datos) {
    return SQ.validarPedido(armarEstadoEquipoQuiro(), TIPO_PEDIR_REPORTE, armarDatosCorreccion(datos), obtenerPersona());
  }

  function pedirReporte(datos) {
    const p = crearPedidoPropio(TIPO_PEDIR_REPORTE, armarDatosCorreccion(datos));
    I.mostrarAvisoBreve(TEXTOS_QUIEN_PIDE.acuseEnCuenta(p));
    return p.numero;
  }

  // §8.5 (S14; loop_041 lo reusa en «Iniciar sesión»): solo texto, con el correo de soporte vigente y la hora de «Devolver el acceso» si escribe ahora
  function describirNoPuedeEntrar() {
    const tipo = D.TIPOS_PEDIDO.find((t) => t.id === TIPO_DEVOLVER_ACCESO);
    const vence = RL.describirVencimiento(RL.calcularVencimiento(new Date(), tipo.plazoHoras, D.HORARIO_ATENCION));
    return `¿No puede entrar? Escriba a ${obtenerCorreoSoporte()} desde su correo, con su nombre completo. Si escribe ahora, le respondemos a más tardar el ${vence}.`;
  }

  // ---------- loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §7, §9.1, §9.2; D-142 (1) a (4), D-154; S1, S2, S3, S12): «Pedidos» ----------
  // Las reglas (con el permiso del equipo de QUIRO primero, BQ) viven en soporte_quiro.js; aquí se arma el estado vigente, se asigna SOLO
  // lo que devuelven (C6) y se dice lo que pasó (D-154 «¿funcionó?»). Funciones (no constantes): el contexto de las vistas las nombra
  // antes (ctx-G1).
  const TEXTOS_PEDIDOS_QUIRO = Object.freeze({
    seResuelveAqui: 'Ese pedido se resuelve aquí, en «Pedidos».',
    atendido: (numero) => `Usted atiende el pedido N.º ${numero}.`,
    resuelto: (numero) => `El pedido N.º ${numero} quedó resuelto.`,
    anotado: (numero, vence) => `Se anotó el pedido N.º ${numero}: hay que responder a más tardar el ${vence}.`,
  });

  // S1: leer o validar la bandeja también es solo del equipo de QUIRO (las escrituras lo exigen en la regla)
  function exigirBandejaQuiro() {
    HO.exigirPermiso(obtenerPersona(), {}, 'BQ');
  }

  function armarBandejaQuiro() {
    return SQ.armarBandeja(armarEstadoEquipoQuiro(), obtenerPersona(), new Date());
  }

  // El número que lee la persona (el id no se ve nunca, §6.1)
  function buscarNumeroPedido(pedidoId) {
    return [...(registro.pedidosHospital || []), ...(registro.pedidosQuiro || [])].find((p) => p.id === pedidoId).numero;
  }

  function atenderPedidoQuiro(pedidoId) {
    const r = SQ.atenderPedido(armarEstadoEquipoQuiro(), pedidoId, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    I.mostrarAvisoBreve(TEXTOS_PEDIDOS_QUIRO.atendido(buscarNumeroPedido(pedidoId)));
  }

  function validarResolucionQuiro(pedidoId, datos) {
    exigirBandejaQuiro();
    return SQ.validarResolucion(armarEstadoEquipoQuiro(), pedidoId, datos);
  }

  function resolverPedidoQuiro(pedidoId, datos) {
    const r = SQ.resolverPedido(armarEstadoEquipoQuiro(), pedidoId, datos, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    I.mostrarAvisoBreve(TEXTOS_PEDIDOS_QUIRO.resuelto(buscarNumeroPedido(pedidoId)));
  }

  function validarAnotacionQuiro(datos) {
    exigirBandejaQuiro();
    return SQ.validarAnotacion(armarEstadoEquipoQuiro(), datos);
  }

  // §7.5 (P4): la hora de respuesta corre desde que se anota; devuelve el número (la vista lleva el foco a la tarjeta nueva)
  function anotarPedidoQuiro(datos) {
    const r = SQ.anotarPedidoPorCorreo(armarEstadoEquipoQuiro(), datos, obtenerPersona(), new Date());
    aplicarEquipoQuiro(r);
    I.mostrarAvisoBreve(TEXTOS_PEDIDOS_QUIRO.anotado(r.pedido.numero, RL.describirVencimiento(r.pedido.venceEl)));
    return r.pedido.numero;
  }

  // §3.3, §9.1 (S12): el que rige hoy (de fábrica hasta que el equipo lo cambie en «Ajustes de QUIRO»)
  function obtenerCorreoSoporte() {
    return AQ.resolverParametro(buscarParametroQuiro('correoSoporte'), registro.parametrosQuiro, {}, HOY).valor;
  }

  function armarAvisoCorreoQuiro(pedidoId) {
    return SQ.armarAvisoCorreo(armarEstadoEquipoQuiro(), pedidoId, obtenerPersona(), new Date(), obtenerCorreoSoporte());
  }

  // §9.1 (P5): el correo vigente y lo que solo se lee (horario, feriados, plazo de cada tipo), dicho por reloj_atencion.js con los datos
  function describirSoporte() {
    const horario = D.HORARIO_ATENCION;
    return { correo: obtenerCorreoSoporte(), horario: RL.describirHorario(horario), feriados: RL.describirFeriados(horario),
      plazos: D.TIPOS_PEDIDO.map((t) => ({ nombre: t.nombre, plazo: RL.describirPlazo(t.plazoHoras, horario) })) };
  }

  // §9.2 (D-154 «¿cómo vuelvo?»): a la pantalla del tipo, con el foco donde se resuelve; el menú marca esa pantalla y, al volver por él,
  // «Pedidos». Un pedido de lugar va a su título; «Corregir datos», a la fila del lugar; «Devolver el acceso», a la tarjeta de la cuenta.
  function irAResolverPedido(pedidoId) {
    const bandeja = armarBandejaQuiro();
    const pedido = bandeja.porAtender.find((x) => x.id === pedidoId);
    if (!pedido) throw new Error(bandeja.resueltos.some((x) => x.id === pedidoId) ? SQ.TEXTOS.yaResuelto : SQ.TEXTOS.noExiste(pedidoId));
    if (!pedido.sePuede.ir) throw new Error(TEXTOS_PEDIDOS_QUIRO.seResuelveAqui);
    const destino = pedido.tipo.pantalla;
    cambiarHash(destino);
    irAPantalla(destino, false);
    if (destino === 'soporte') return ctx.soporteQuiro.abrirCuenta(pedido.quienPide.cuentaId);
    return pedido.fuente === SQ.FUENTES['ph-'] ? ctx.hospitalesQuiro.enfocarPedido(pedidoId) : ctx.hospitalesQuiro.enfocarLugar(pedido.hospitalId);
  }

  // §7.6: los párrafos de la ayuda «Pedidos»; los tipos, el horario y los plazos salen de los datos
  function armarAyudaPedidos() {
    const horario = D.HORARIO_ATENCION;
    const nombres = D.TIPOS_PEDIDO.map((t) => t.nombre.charAt(0).toLowerCase() + t.nombre.slice(1));
    const tipos = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0];
    const dias = RL.describirHorario(horario);
    const plazos = D.TIPOS_PEDIDO.map((t) => `${t.nombre}: ${RL.describirPlazo(t.plazoHoras, horario)}.`).join(' ');
    return [
      `Aquí llegan todos los pedidos al equipo de QUIRO: ${tipos}.`,
      `Cada pedido tiene una hora límite de respuesta, contada solo en horario de atención: ${dias.charAt(0).toLowerCase()}${dias.slice(1)}, sin feriados. ${plazos}`,
      'Un pedido pasa de Nuevo a En curso cuando alguien lo atiende, y a Resuelto cuando se resuelve. Nunca vuelve atrás, y queda quién lo hizo y cuándo.',
      'Mientras un pedido espera se ven el celular y el correo de quien lo pidió, para escribirle. Al resolverse dejan de verse.',
      'Piden quienes tienen una lista activa (con prueba, plan, piloto o contrato). Recuperar el acceso y lo que tenga que ver con los datos personales de cada uno lo puede pedir cualquiera.',
    ];
  }

  // ---------- loop_036, tanda 2g (§7; D-96, D-108 (2), D-133 (5); C3, C4, C5, C11): «Cuentas y pruebas» ----------
  // Solo el equipo de QUIRO busca y ve cuentas (CQ, regla 0a): las lecturas lo exigen aquí y las escrituras en la regla (EP, DA).
  // Las reglas viven en equipo_quiro.js; aquí se arma el estado vigente con la prueba que rige para ESA cuenta, se asigna SOLO lo
  // que devuelven (C6) y se dice lo que pasó. Funciones (no constantes): el contexto de las vistas las nombra antes (ctx-G1).
  const TEXTOS_BUSCAR_CUENTA = Object.freeze({ vacia: 'Escriba la cédula de la cuenta.', sinCuenta: 'Esa cédula no tiene cuenta en QUIRO.' });

  function exigirEquipoQuiro() {
    HO.exigirPermiso(obtenerPersona(), {}, 'CQ');
  }

  // C-9, C-46: lo que dura la prueba de esa cuenta SIN su extensión (EQ la suma al describirla y la usa de tope al extender, P15)
  function obtenerDiasPruebaSinExtension(cuentaId) {
    const extensiones = registro.extensionesPrueba || {};
    return obtenerDiasPrueba(cuentaId) - (Object.hasOwn(extensiones, cuentaId) ? extensiones[cuentaId].dias : 0);
  }

  function armarEstadoSoporte(cuentaId) {
    return Object.assign(armarEstadoEquipoQuiro(), { auditoriaCuentas: registro.auditoriaCuentas,
      reglas: Object.assign({}, REGLAS_CUENTA, D.REGLAS_QUIRO, { diasPrueba: obtenerDiasPruebaSinExtension(cuentaId) }) });
  }

  // → { error, cuentaId }: vacía, forma (sin cuenta), sin cuenta, o la cuenta
  function buscarCuentaQuiro(cedula) {
    exigirEquipoQuiro();
    const texto = R.limpiarTexto(cedula || '');
    if (texto === '') return { error: TEXTOS_BUSCAR_CUENTA.vacia, cuentaId: null };
    const cuenta = Q.buscarCuentaPorCedula(obtenerCuentas(), texto);
    if (cuenta) return { error: null, cuentaId: cuenta.cuentaId };
    return { error: R.validarCedulaPersona(texto, AJ) || TEXTOS_BUSCAR_CUENTA.sinCuenta, cuentaId: null };
  }

  function describirCuentaQuiro(cuentaId) {
    exigirEquipoQuiro();
    return EQ.describirCuenta(armarEstadoSoporte(cuentaId), cuentaId, HOY);
  }

  function obtenerDiasPruebaQuiro(cuentaId) {
    exigirEquipoQuiro();
    return obtenerDiasPruebaSinExtension(cuentaId);
  }

  function validarExtensionQuiro(cuentaId, datos) {
    exigirEquipoQuiro();
    return EQ.validarExtension(armarEstadoSoporte(cuentaId), cuentaId, datos, HOY);
  }

  // El día en que vence su prueba si se le suman esos días (la confirmación y el aviso lo dicen)
  function calcularVencimientoExtendido(cuentaId, dias) {
    return aTexto(E.sumarDias(leerFecha(registro.pruebas[cuentaId].inicio), obtenerDiasPruebaSinExtension(cuentaId) + dias));
  }

  function extenderPruebaQuiro(cuentaId, datos) {
    const r = EQ.extenderPrueba(armarEstadoSoporte(cuentaId), cuentaId, datos, obtenerPersona(), new Date());
    const vence = calcularVencimientoExtendido(cuentaId, r.extensionesPrueba[cuentaId].dias);
    registro.extensionesPrueba = r.extensionesPrueba;
    registro.registroQuiro = r.registroQuiro;
    guardarRegistro();
    I.mostrarAvisoBreve(`Se extendió la prueba de ${nombreDeCuenta(cuentaId)}: vence el ${describirFecha(vence)}.`);
  }

  function listarConfirmadoresQuiro(cuentaId) {
    exigirEquipoQuiro();
    return EQ.listarConfirmadores(armarEstadoSoporte(cuentaId), cuentaId, HOY);
  }

  function validarDevolucionQuiro(cuentaId, datos) {
    exigirEquipoQuiro();
    return EQ.validarDevolucion(armarEstadoSoporte(cuentaId), cuentaId, datos, HOY);
  }

  // La cuenta va por guardarCuentas (pone al día la copia de cuentas y el nombre en los equipos); la contraseña no se toca (C4)
  function devolverAccesoQuiro(cuentaId, datos) {
    const r = EQ.devolverAcceso(armarEstadoSoporte(cuentaId), cuentaId, datos, obtenerPersona(), new Date());
    registro.auditoriaCuentas = r.auditoriaCuentas;
    registro.registroQuiro = r.registroQuiro;
    guardarCuentas(r.registradas);
    I.mostrarAvisoBreve(`Se cambió el correo de ${nombreDeCuenta(cuentaId)}. En QUIRO real le llega un código al correo nuevo; la contraseña no cambió.`);
  }

  // ---------- loop_035, tanda 2f (R-6, §7.5; B6): la cuenta guardada en el navegador ----------
  // Otra pestaña pudo crear la contraseña después de dibujarse «Crear contraseña»: se vuelve a leer lo guardado y, si allí la
  // cuenta ya tiene contraseña (una huella válida) y aquí no, esa manda: se adopta y nunca se pisa.
  function leerCuentasGuardadas() {
    let texto = null;
    try {
      texto = globalThis.localStorage.getItem(G.CLAVE);
    } catch (error) {
      return null;
    }
    if (texto === null) return null;
    const lectura = abrirGuardadoConIdentidad(texto);
    return lectura.descartado || !lectura.registro ? null : lectura.registro.cuentas || null;
  }

  function releerCuenta(cuentaId) {
    const guardadas = leerCuentasGuardadas();
    const guardada = guardadas && Object.hasOwn(guardadas, cuentaId) ? guardadas[cuentaId] : null;
    if (guardada && Q.esHuellaGuardadaValida(guardada.contrasena) && !obtenerCuentas()[cuentaId].contrasena) {
      registro.cuentas = Object.assign({}, registro.cuentas, { [cuentaId]: guardada });
      cuentasRegistradas = registro.cuentas;
    }
    return obtenerCuentas()[cuentaId];
  }

  // Para lo nuevo, los motivos activos; para validar o describir lo viejo, todos (también los retirados).
  function obtenerMotivos(opciones) {
    const todos = obtenerTablas('motivos');
    return opciones && opciones.todos ? todos : T.listarOfrecibles(todos);
  }

  // Un elemento del hospital se cuenta en todas las listas del hospital y en sus plantillas; uno de la lista, solo en ella.
  function contarUsos(tipo, elemento) {
    const alcance = elemento.nivel === 'hospital'
      ? { listas: listarListasDelHospital(), plantillasHospital: registro.plantillasHospital[obtenerHospitalId()] || [] }
      : { listas: [obtenerRegistroLista()], plantillasHospital: [] };
    return T.contarUsos(tipo, elemento.id, alcance);
  }

  // Choque de nombres al crear, modificar o cargar (§6): en la lista, hospital + lista; en el hospital, + cada lista.
  function obtenerChoques(tipo, nivel) {
    const listas = nivel === 'hospital' ? listarListasDelHospital() : [obtenerRegistroLista()];
    return T.armarChoques(tipo, obtenerTablasHospital(), listas.map((l) => l.tablas));
  }

  function registrarCambioTabla(tipo, nivel, tabla) {
    if (nivel === 'hospital') obtenerTablasHospital()[tipo] = tabla;
    else obtenerRegistroLista().tablas[tipo] = tabla;
    guardarRegistro();
    evaluarTodos();
  }

  // ---------- Evaluación: del registro a lo que se ve ----------
  // visibles: las cirugías y los tipos de examen de la lista abierta, para etiquetar lo retirado en lo viejo.
  function evaluarPaciente(p, visibles) {
    const ex = p.chequeo.examenes || {};
    const chequeo = {
      examenes: ex.tomadosEl || ex.venceEl ? { tomadosEl: leerFecha(ex.tomadosEl), venceEl: leerFecha(ex.venceEl) } : null,
      autorizaciones: p.chequeo.autorizaciones.map((a) => ({
        quien: T.etiquetarRegistro(a.quien, a.tipoId, visibles.tiposExamen), emitidaEl: leerFecha(a.emitidaEl), venceEl: leerFecha(a.venceEl),
      })),
      coberturaVenceEl: leerFecha(p.chequeo.coberturaVenceEl),
    };
    const quirofano = { fecha: leerFecha(p.quirofano.fecha), aprobada: p.quirofano.aprobada };
    const indicadores = {
      chequeo: E.calcularEstadoChequeo(chequeo, HOY, AJ),
      materiales: M.evaluarMateriales(p.materiales, AJ).estado,
      quirofano: E.calcularEstadoQuirofano(quirofano, HOY),
    };
    const ingresoFecha = leerFecha(p.ingresoEl);
    return Object.assign({}, p, {
      // loop_043 (§3, §7.2): la identidad ya dicha para las pantallas (nació el …, edad calculada, documento y nacionalidad)
      identidad: IP.describirIdentidad(p, visibles.contextoIdentidad),
      cirugiaEtiqueta: T.etiquetarRegistro(p.cirugia, p.cirugiaId, visibles.cirugias),
      ingresoFecha,
      ingresoHaceDias: E.calcularDiasEntre(ingresoFecha, HOY),
      indicadores,
      estadoGeneral: E.calcularEstadoPaciente(Object.values(indicadores)),
      // loop_027 (D-83, §3.1): la fecha tentativa o aprobada, de hoy en adelante
      // loop_029 (D-L8): el lado sin anotar en una lista que lo usa, primero
      fechaEnRiesgo: R.calcularFechaEnRiesgo({
        fechaCirugia: quirofano.fecha, partesChequeo: indicadores.chequeo.partes,
        motivoMateriales: M.describirRiesgoMateriales(p.materiales, AJ), cerrado: R.estaCerrado(p),
        ladoSinAnotar: R.faltaAnotarLado(p, AJ),
      }, HOY),
    });
  }

  let vistaPacientes = [];
  function evaluarTodos() {
    const visibles = { cirugias: obtenerTablasCompletas('cirugias'), tiposExamen: obtenerTablas('tiposExamen'), contextoIdentidad: obtenerContextoIdentidad() };
    vistaPacientes = obtenerRegistroLista().pacientes.map((p) => evaluarPaciente(p, visibles));
  }

  function obtenerPaciente(id) {
    const paciente = obtenerRegistroLista().pacientes.find((p) => p.id === id);
    if (!paciente) throw new Error(`No existe el paciente ${id}`);
    return paciente;
  }

  const obtenerVista = (id) => vistaPacientes.find((p) => p.id === id);

  // ---------- Estado de la interfaz ----------
  // editados: campos en los que se escribió; tocados: editados que ya se dejaron. Solo estos (o todo, tras «Guardar») muestran error.
  const crearEstadoFormulario = () => ({ editados: new Set(), tocados: new Set(), enviado: false });

  // loop_041, paso 4b (Q-1; T9, T13; A27): lo elegido vive en el sessionStorage de la pestaña (una pestaña o un navegador nuevos empiezan sin nada
  // elegido; recargar lo conserva). Solo vale un valor conocido. Sin almacén, se lee «nada» y anotar deja la elección en la memoria de la pestaña:
  // al recargar se vuelve a «nada», que es el lado seguro (pide entrar en las pantallas de la cuenta propia).
  // loop_044, CR-8 (U-07; T44-4; matriz 4.4-c): una pestaña nueva sin nada elegido toma la copia del navegador (localStorage, misma clave) solo si vale
  // «salió»: así una pestaña abierta después de «Cerrar sesión» pide entrar. La copia va fuera del guardado 13 (D-159, como A27).
  function leerEleccionPestana() {
    try {
      const valor = globalThis.sessionStorage.getItem(CLAVE_ELECCION_PESTANA);
      if (Object.values(ELECCION_PESTANA).includes(valor)) return valor;
      return globalThis.localStorage.getItem(CLAVE_ELECCION_PESTANA) === ELECCION_PESTANA.salio ? ELECCION_PESTANA.salio : null;
    } catch (error) {
      return null;
    }
  }

  // «salió» deja la copia para las pestañas nuevas; «Ver como» (también el atajo ?papel=) la borra
  function anotarEleccionPestana(eleccion) {
    vista.eleccionPestana = eleccion;
    try {
      globalThis.sessionStorage.setItem(CLAVE_ELECCION_PESTANA, eleccion);
      if (eleccion === ELECCION_PESTANA.salio) globalThis.localStorage.setItem(CLAVE_ELECCION_PESTANA, eleccion);
      else globalThis.localStorage.removeItem(CLAVE_ELECCION_PESTANA);
    } catch (error) {
      // sin almacén rige lo anotado en vista (arriba); nada que avisar: la maqueta sigue igual hasta recargar
    }
  }

  // loop_044, CR-8: abrir una sesión y «Reiniciar maqueta» borran la copia «salió» del navegador
  function borrarSalidaCompartida() {
    try {
      globalThis.localStorage.removeItem(CLAVE_ELECCION_PESTANA);
    } catch (error) {
      // sin almacén no hay copia que borrar
    }
  }

  const vista = {
    // loop_041, paso 4b (Q-1; A27): nada, «Ver como» o «Cerrar sesión», elegido en esta pestaña
    eleccionPestana: leerEleccionPestana(),
    pantalla: 'lista',
    texto: '',
    filtro: 'todos',
    desenlace: 'pendientes',
    listosPrimero: false,
    pacienteAbiertoId: null,
    fichaModo: null,
    ayudaAbierta: null,
    menuFilaId: null,
    mes: { anio: HOY.getFullYear(), mes: HOY.getMonth() },
    diaElegido: aTexto(HOY),
    borradorAnotar: null,
    borradorChequeo: null,
    // loop_027: «Modificar datos» de la ficha (teléfonos, alergia y observaciones)
    borradorDatos: null,
    formularios: { anotar: crearEstadoFormulario(), chequeo: crearEstadoFormulario(), datos: crearEstadoFormulario() },
    // loop_017: hoja de materiales abierta, su propuesta de plantilla y su formulario del pie; tarea «Para hoy» abierta.
    // loop_019: tareaAbierta es «desenlace» (el aviso rojo) o «avisos» (la franja); hojaDeshacer, el renglón recién quitado
    // con el tacho que todavía se puede deshacer (no se guarda: dura 8 segundos).
    hojaPacienteId: null,
    hojaOrigen: 'lista',
    hojaModo: null,
    hojaError: null,
    propuesta: null,
    tareaAbierta: null,
    hojaDeshacer: null,
    // loop_022, paso 4: la hoja que se está editando, en memoria hasta «Guardar borrador» o «Enviar» ({ pacienteId, items }).
    hojaEdicion: null,
  };
  const focoPrevio = { ayuda: null, menu: null };
  // Un cambio de #pantalla hecho por el código no debe mover el foco otra vez cuando llegue su «hashchange».
  let hashIgnorado = null;

  function cambiarHash(nombre) {
    if (globalThis.location.hash === `#${nombre}`) return;
    hashIgnorado = nombre;
    globalThis.location.hash = `#${nombre}`;
  }

  const $ = (id) => document.getElementById(id);
  const nodos = {
    marco: $('marco'),
    grupos: $('grupos'),
    lista: $('lista'),
    vacio: $('vacio'),
    vacioTexto: $('vacio-texto'),
    resultado: $('resultado-busqueda'),
    busqueda: $('busqueda'),
    filtro: $('filtro'),
    ficha: $('ficha'),
    fichaTitulo: $('ficha-titulo'),
    fichaCuerpo: $('ficha-cuerpo'),
    fondoFicha: $('fondo-ficha'),
    ayuda: $('panel-ayuda'),
    ayudaTitulo: $('ayuda-titulo'),
    ayudaCuerpo: $('ayuda-cuerpo'),
    barra: $('barra-lateral'),
    botonMenu: $('boton-menu'),
    fondoMenu: $('fondo-menu'),
    confirmar: $('confirmar'),
    fondoConfirmar: $('fondo-confirmar'),
    zonaAvisos: $('zona-avisos'),
    saltar: document.querySelector('.saltar'),
    barraMovil: document.querySelector('.barra-movil'),
    columna: document.querySelector('.columna-principal'),
  };

  const I = globalThis.QuiroInterfaz.crear({
    R, C: CIE, obtenerAyudaAbierta: () => vista.ayudaAbierta, zonaAvisos: nodos.zonaAvisos, duracionAvisoMs: DURACION_AVISO_BREVE_MS,
    umbralOpcionesBotones: D.UMBRAL_OPCIONES_BOTONES,
  });
  // loop_026: los íconos de línea del HTML fijo (menú, «Menú», búsqueda, botones de index.html), una sola vez al arrancar.
  I.pintarIconosEstaticos(document.body);

  // ---------- Fondo inerte mientras hay un diálogo modal (H3 de loop_015) ----------
  const FONDO_DE_LA_FICHA = () => [nodos.saltar, nodos.marco];
  const FONDO_DEL_MENU = () => [nodos.saltar, nodos.barraMovil, nodos.columna];
  const FONDO_DE_LA_CONFIRMACION = () => [nodos.saltar, nodos.marco, nodos.ficha, nodos.ayuda];

  // Fechas tentativas que aún no pasan, con las cirugías de cada una (proponer, dar y mover una fecha).
  function obtenerFechasTentativasFuturas(excluir) {
    const cuenta = R.contarCirugiasPorDia(obtenerRegistroLista().pacientes);
    return obtenerRegistroLista().fechasTentativas
      .map((f) => f.fecha)
      .filter((f) => f !== excluir && E.calcularDiasEntre(HOY, leerFecha(f)) >= 0)
      .map((f) => ({ fecha: f, total: cuenta[f] ? cuenta[f].total : 0 }));
  }

  // ---------- Contexto compartido con las vistas ----------
  // Las vistas leen el registro y la lista evaluada por estos accesores (cambian al reiniciar y al guardar).
  const ctx = {
    E, R, D, M, MED, A, Q, T, CSV, CIE, AJ, I, HOY, vista, nodos, $, RESUMEN_GENERAL,
    // La lista abierta (lo que ven las pantallas de pacientes) y el registro entero (todas las listas, ajustes, cuentas).
    get registro() { return obtenerRegistroLista(); },
    get registroCompleto() { return registro; },
    get vistaPacientes() { return vistaPacientes; },
    aTexto, leerFecha, describirFecha, describirMomento, crearMomento, pluralizarCirugias, describirCuentaDia,
    obtenerPersona, obtenerPermisos, firmar, anotarNovedadDeLista, describirFirma,
    evaluarTodos, obtenerPaciente, obtenerVista, crearPacienteNuevo, crearEstadoFormulario, obtenerFechasTentativasFuturas,
    // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §3): la identidad del paciente y su contexto
    IP, obtenerContextoIdentidad,
    guardarRegistro, guardarYRepintar, cambiarHash, irAPantalla, pedirConfirmacion, cerrarAyuda,
    mostrarAvisoBreve: I.mostrarAvisoBreve, FONDO_DE_LA_FICHA,
    // loop_018
    obtenerDefinicionLista, obtenerHospital, obtenerLugar, obtenerNombresNivel, obtenerValoresAjustes, obtenerModo, describirAjuste,
    describirModoLista, obtenerQuien, obtenerQuienQuePrepara, obtenerEquipo, obtenerAcceso, firmarEquipo, registrarCambioAjuste, nombreDeCuenta, cambiarDeLista,
    repintarTodo, crearFirmante,
    // loop_022
    obtenerTablas, obtenerTablasHospital, obtenerMotivos, contarUsos, obtenerChoques, registrarCambioTabla,
    // loop_025
    P, obtenerTablasCompletas, obtenerTablaPlantillas, registrarCambioPlantillas,
    // loop_027
    obtenerCuentas, guardarCuentas, anotarCambioDeCuenta,
    // loop_031
    C, AL, armarCatalogosAlta, listarDefiniciones, listarEquipos, obtenerCobertura, describirCoberturaLista, aceptarLista, simularCobertura,
    // loop_036, tanda 2c (D-104); loop_041, tanda 2b: con facturas, lo que paga su plan (describirPrecioDeLaCuenta)
    describirPrecio: describirPrecioDeLaCuenta,
    // loop_040, tanda 2d (DISENO_CATALOGO_IDIOMA_REPORTES.md §7.2, §7.3): «Planes y precios» y «Países e impuestos» de «Ajustes de QUIRO»
    CS, armarPlanesYPrecios, armarPaisesEImpuestos, validarPrecio, cambiarPrecio, validarPaisNuevo, agregarPais, validarCambioPais, cambiarDatosPais,
    validarImpuestoNuevo, agregarImpuesto, validarCambioTasa, cambiarTasa, validarDejarDeCobrar, dejarDeCobrarImpuesto,
    // loop_034: la cuenta. El azar del código sale de crypto.getRandomValues (A3); la huella, de crypto.subtle (§3.6)
    CU, CT, reglasCuenta: REGLAS_CUENTA, cripto: globalThis.crypto, azar: CU.crearAzarSeguro(globalThis.crypto), registrarCuenta,
    anotarAuditoriaCuenta, cerrarOtrasSesiones,
    // loop_034, tanda 2c: «Mis listas», «Agregar lista» y la lista que espera a su titular
    armarEstadoListas, registrarLista, obtenerEspera, reenviarAviso, simularEsperaVencida, describirSinPermisoAnotar,
    // loop_035, tanda 2d: la cola de lo propuesto por las listas (modo administrador)
    listarPropuestosDelHospital, aceptarPropuestoCatalogo, asignarEquivalenteCatalogo, validarEquivalenteCatalogo, cerrarAvisoContrato,
    // loop_035, tanda 2e: «Médicos y listas», el cargo de la lista, el ingreso desde «Mis listas» y el convenio que rige hoy
    armarPantallaMedicos, resolverIngresoHospital, validarAltaTratanteHospital, darDeAltaTratanteHospital, resolverConfirmacionLista, darDeBajaHospital,
    revertirBajaHospital, validarNombramientoHospital, nombrarTratanteHospital, aceptarCargoLista, obtenerCargo, describirIngresoPropio, describirPagoSinIngreso, pedirIngresoHospital,
    obtenerConvenio,
    // loop_035, tanda 2f: «Reportes», «Administración», el formato de impresión y la cuenta guardada (R-6)
    RP, armarPantallaReportes, abrirDetalleReporte, listarAccesosHospital, armarPantallaAdministracion, validarPasoDePapelHospital, pasarPapelHospital,
    reglasHospital: D.REGLAS_HOSPITAL, obtenerFormatoHospital, obtenerFormatoImpresion, armarHojaImpresa, validarFormatoImpresionHospital, guardarFormatoImpresionHospital,
    volverAlFormatoDeFabrica, releerCuenta,
    // loop_036, tanda 2e: los hospitales vigentes (§2.4), «Hospitales y clínicas» (§3) y el pedido de hospital nuevo (§4)
    HO, obtenerHospitales, validarConvenioQuiro, abrirPilotoQuiro, pasarAContratoQuiro, validarAltaHospitalQuiro, agregarHospitalQuiro, validarRechazoHospitalQuiro,
    rechazarHospitalQuiro, validarPedidoHospital, pedirHospital,
    // loop_038, tanda 2f (§4.2 a §6.3): agregar sin pedido, el contacto de quien pide, extender, corregir datos y el historial del lugar
    LQ, validarLugarNuevoQuiro, agregarLugarQuiro, describirContactoPedidoQuiro, validarExtensionConvenioQuiro, calcularExtensionQuiro, extenderConvenioQuiro,
    validarCorreccionLugarQuiro, corregirLugarQuiro, armarHistorialLugarQuiro,
    // loop_036, tanda 2f: «Ajustes de QUIRO» (§5.3), la franja (§6), «Mi plan» e «Invitar» con lo que rige (§5.2, §5.5)
    AQ, validarCambioQuiro, cambiarParametroQuiro, validarRestablecerQuiro, restablecerParametroQuiro, describirFranja, armarReglasPlan, obtenerDiasPrueba,
    describirPuestosPlan, describirPuestosLista, validarIngresoAlEquipo, exigirIngresoAlEquipo,
    // loop_038, tanda 2d: el relevo con el tope (§8.1)
    validarRelevoAlEquipo, exigirRelevoAlEquipo,
    // loop_036, tanda 2g: «Cuentas y pruebas» (§7)
    buscarCuentaQuiro, describirCuentaQuiro, describirPlanYFacturasQuiro, obtenerDiasPruebaQuiro, validarExtensionQuiro, calcularVencimientoExtendido, extenderPruebaQuiro,
    listarConfirmadoresQuiro, validarDevolucionQuiro, devolverAccesoQuiro,
    // loop_039, tanda 2e: «Pedidos» (§7), «Ajustes de QUIRO → Soporte» (§9.1) e «Ir a resolverlo» (§9.2)
    RL, armarBandejaQuiro, atenderPedidoQuiro, validarResolucionQuiro, resolverPedidoQuiro, validarAnotacionQuiro, anotarPedidoQuiro, armarAvisoCorreoQuiro,
    irAResolverPedido, describirSoporte,
    TITULO_SUS_PEDIDOS, // loop_039, tanda 2g: la pista de «Marcar resuelto» nombra la sección con la misma fuente que los acuses (C-31)
    // loop_039, tanda 2f (§8): quien pide (sus pedidos en «Mi cuenta», datos personales, corregir datos del lugar, «Agregar lista», «¿No puede entrar?»)
    revisarPuedePedir, listarSusPedidos, describirPedidoParaQuienPide, validarPedidoDatos, pedirSobreDatos, validarPedidoCorreccion, pedirCorreccion,
    describirNoPuedeEntrar,
    // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §9): entrar, salir, olvidé mi contraseña, el alta por servicio, el buzón y «Planes»
    AC, iniciarSesion, entrarConServicio, pedirRecuperacion, restablecerContrasena, registrarCuentaConServicio, cerrarSesion, enviarCodigoAlCorreo,
    armarPlanesPublicos, obtenerPantallaAnterior,
    obtenerPantallaActual: () => vista.pantalla, // loop_044, CR-6: la franja y el aviso no ofrecen «Ver el plan» en las pantallas del plan
    // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §9): «Mi plan y facturas», pagar (con la pasarela de ejemplo, D-95), cancelar y deshacer, descargar mis datos,
    // «Hablemos» y el buzón de ejemplo
    PC, FA, obtenerPlanCuenta, describirGracia, listarFacturas, armarPago, validarDatosFactura, validarTarjeta, pagarPro, cancelarPlan, deshacerCancelacion,
    descargarMisDatos, armarHablemos, validarHablemos, crearPedidoHablemos, enviarCorreoEjemplo, pasarela: PE.crear(D.TARJETAS_DE_PRUEBA),
    // loop_040, tanda 2f (DISENO_CATALOGO_IDIOMA_REPORTES.md §8.6, §8.7): «Ajustes de QUIRO → Reportes», «Reportes de su hospital» y «Pedir un reporte»
    listarHospitalesConReportes, armarReportesDe, validarAsignacionReporte, asignarReporte, armarEjemploReporte,
    armarReportesSuyos, armarEjemploSuyo, armarTotalesImpresos, imprimirConClase, validarPedidoReporte, pedirReporte,
  };
  // loop_040, tanda 2f (§8.6): el dibujo de un reporte (ejemplo en pantalla e impreso), el mismo para el equipo y para el administrador
  ctx.dibujoReportes = VISTAS.reportesQuiro.crearDibujo(I);
  ctx.lista = VISTAS.lista.crear(ctx);
  ctx.anotar = VISTAS.anotar.crear(ctx);
  ctx.ficha = VISTAS.ficha.crear(ctx);
  ctx.calendario = VISTAS.calendario.crear(ctx);
  ctx.desenlace = VISTAS.desenlace.crear(ctx);
  ctx.llamada = VISTAS.llamada.crear(ctx);
  ctx.materiales = VISTAS.materiales.crear(ctx);
  ctx.medicion = VISTAS.medicion.crear(ctx);
  ctx.seguridad = VISTAS.seguridad.crear(ctx);
  ctx.susPedidos = VISTAS.susPedidos.crear(ctx); // loop_039, tanda 2f (§8.1): antes de «Mi cuenta», que la inserta
  ctx.cuenta = VISTAS.cuenta.crear(ctx);
  ctx.equipo = VISTAS.equipo.crear(ctx);
  ctx.tablas = VISTAS.tablas.crear(ctx);
  ctx.ajustes = VISTAS.ajustes.crear(ctx);
  ctx.alta = VISTAS.alta.crear(ctx);
  ctx.plan = VISTAS.plan.crear(ctx);
  ctx.misListas = VISTAS.misListas.crear(ctx);
  ctx.agregar = VISTAS.agregar.crear(ctx);
  ctx.medicos = VISTAS.medicos.crear(ctx);
  ctx.reportes = VISTAS.reportes.crear(ctx);
  ctx.administracion = VISTAS.administracion.crear(ctx);
  ctx.formatoImpresion = VISTAS.formatoImpresion.crear(ctx);
  ctx.hospitalesQuiro = VISTAS.hospitalesQuiro.crear(ctx);
  ctx.catalogoQuiro = VISTAS.catalogoQuiro.crear(ctx); // loop_040, tanda 2d: antes de «Ajustes de QUIRO», que le cede dos segmentos
  ctx.reportesQuiro = VISTAS.reportesQuiro.crear(ctx); // loop_040, tanda 2f: y el de «Reportes»
  ctx.parametrosQuiro = VISTAS.parametrosQuiro.crear(ctx);
  ctx.soporteQuiro = VISTAS.soporteQuiro.crear(ctx);
  ctx.pedidosQuiro = VISTAS.pedidosQuiro.crear(ctx);
  // loop_041, tanda 2a: la zona pública, la bienvenida y el buzón de ejemplo
  ctx.portada = VISTAS.portada.crear(ctx);
  ctx.entrar = VISTAS.entrar.crear(ctx);
  ctx.bienvenida = VISTAS.bienvenida.crear(ctx);
  ctx.correosEjemplo = VISTAS.correosEjemplo.crear(ctx);
  // loop_041, tanda 2b: «Mi plan y facturas», pagar y cancelar; descargar mis datos; «Hablemos»
  ctx.miPlan = VISTAS.miPlan.crear(ctx);
  ctx.descargarDatos = VISTAS.descargarDatos.crear(ctx);
  ctx.hablemos = VISTAS.hablemos.crear(ctx);

  // ---------- Contexto, persona y aviso de maqueta ----------
  function pintarContexto() {
    document.querySelectorAll('[data-contexto]').forEach((nodo) => {
      nodo.textContent = D.CONTEXTO[nodo.dataset.contexto] || '';
    });
    // El contexto vive una sola vez: en la barra lateral, o en la barra superior cuando está plegada. Con listas
    // en dos hospitales (tres listas desde loop_025), también el hospital (decisión 7 de loop_018).
    // loop_034 (fila 4 de §2.2): sin lista abierta solo queda «Sin lista abierta» (sin separadores sueltos)
    $('contexto-movil').textContent = [D.CONTEXTO.servicio, D.CONTEXTO.tratante, D.CONTEXTO.hospital].filter(Boolean).join(' · ');
    // loop_028: el hospital, en negrita, arriba del contenido de toda pantalla (un tratante trabaja en varios hospitales)
    // loop_035 (§2.4): en el modo administrador no hay lista: «Hospital · Administración del hospital», sin separador suelto
    $('hospital-actual').replaceChildren(...(D.CONTEXTO.hospital
      ? [I.crearElemento('strong', { texto: D.CONTEXTO.hospital }), ...[D.CONTEXTO.servicio, D.CONTEXTO.lista].filter(Boolean).map((t) => ` · ${t}`)]
      : [I.crearElemento('strong', { texto: D.CONTEXTO.servicio })]));
    document.querySelectorAll('[data-icono]').forEach((nodo) => {
      nodo.replaceWith(I.crearIconoEstado(nodo.dataset.icono));
    });
  }

  // loop_035 (§2.4): en el modo administrador se ve el grupo «El hospital»; «La lista» y «Cambiar de lista» se ocultan
  // loop_036, tanda 2e (§2.3): modo = 'lista' | 'administrador' | 'equipoQuiro'; el del equipo ve solo «QUIRO» (sin «Mi cuenta»)
  function pintarModo(modo) {
    $('nav-hospital').hidden = modo !== 'administrador';
    $('nav-quiro').hidden = modo !== 'equipoQuiro';
    $('nav-de-la-lista').hidden = modo !== 'lista';
    $('zona-cambiar-lista').hidden = modo !== 'lista';
    $('enlace-cuenta').hidden = modo === 'equipoQuiro';
    // Hallado en el navegador (C-4x): «Simular» toca la prueba del titular de la lista abierta: no es del equipo de QUIRO (C1, C3)
    $('boton-simular').hidden = modo === 'equipoQuiro';
    if (modo === 'equipoQuiro') $('panel-simular').hidden = true;
    document.documentElement.dataset.modo = modo;
  }

  function pintarPersona() {
    const persona = obtenerPersona();
    let modo = 'lista';
    if (persona.esEquipoQuiro === true) modo = 'equipoQuiro';
    else if (persona.esAdministrador === true) modo = 'administrador';
    $('persona-sesion').textContent = modo === 'lista' ? `${persona.nombre} (${persona.papelVisible.toLowerCase()})` : `${persona.nombre} · ${persona.papelVisible}`;
    // loop_034 (§2.2): con una cuenta en uso ningún papel de «Ver como» está pulsado
    // loop_035 (§2.3): pulsado, el papel que se ve; el administrador solo existe en un hospital con contrato o piloto
    // loop_036, tanda 2e (§2.2): «Equipo de QUIRO» está siempre (el papel no depende del hospital)
    // loop_038, tanda 2f (§3.3, P12): el botón dice el lugar de la lista abierta con su artículo, completo (la barra envuelve)
    const pulsado = obtenerCuentaEnUso() ? null : persona.papel;
    const hospitalId = obtenerDefinicionLista().hospitalId;
    const conConvenio = tieneConvenioHoy(hospitalId);
    document.querySelectorAll('[data-papel]').forEach((boton) => {
      boton.setAttribute('aria-pressed', boton.dataset.papel === pulsado ? 'true' : 'false');
      if (boton.dataset.papel !== PAPEL_ADMINISTRADOR) return;
      boton.hidden = !conConvenio;
      if (conConvenio) boton.textContent = nombrarPapelAdministrador(hospitalId);
    });
    pintarModo(modo);
    // loop_041, tanda 2a (§4.2, fila 34; M4): «Cerrar sesión» solo con una sesión que cerrar (con «Ver como» no hay)
    $('boton-cerrar-sesion').hidden = !obtenerCuentaEnUso();
    pintarSoloMirar();
  }

  // Lista solo para mirar (decisión 4; D-9): aviso fijo arriba en todas las pantallas, con «Pedir el acceso».
  // loop_031 (§6.3): la misma región dice «solo lectura» cuando la causa es la cobertura
  // loop_034 (§2.2, fila 4): sin lista abierta no hay aviso de la lista ni franja de cobertura (D-123)
  // loop_034 (§5.4; D-129): y «cerrada» cuando nadie la aceptó en el plazo; en espera, «Anotar» se ve desactivado con su razón
  const ROTULOS_SOLO_MIRAR = Object.freeze({ [Q.CAUSA_COBERTURA]: 'Lista en solo lectura', [CAUSA_CERRADA]: 'Lista cerrada' });
  // loop_035 (§2.4; D-123): en el modo administrador tampoco: la franja y el aviso son de una lista
  // loop_044, CR-6 (A-2): de qué lado de las pantallas del plan se pintó la franja a la vista (lo lee pintarPantallaActual)
  let franjaPintadaEnElPlan = false;
  function estaEnPantallaDelPlan(pantalla) {
    return VISTAS.plan.PANTALLAS_DEL_PLAN.includes(pantalla);
  }
  function anotarFranjaPintada() {
    franjaPintadaEnElPlan = estaEnPantallaDelPlan(vista.pantalla);
  }
  function pintarSoloMirar() {
    anotarFranjaPintada();
    const persona = obtenerPersona();
    const sinLista = Boolean(persona.sinLista);
    document.documentElement.dataset.sinLista = sinLista ? 'true' : 'false';
    // loop_036, tanda 2e (§2.3; D-123): ni en el del equipo de QUIRO
    if (sinLista || persona.esAdministrador || persona.esEquipoQuiro) {
      document.documentElement.dataset.soloMirar = 'false';
      $('aviso-solo-mirar').replaceChildren();
      $('aviso-solo-mirar').hidden = true;
      $('cobertura-actual').replaceChildren();
      $('cobertura-actual').hidden = true;
      ctx.lista.pintarAnotarEnEspera(null);
      return;
    }
    const acceso = obtenerAcceso();
    document.documentElement.dataset.soloMirar = acceso.soloMirar ? 'true' : 'false';
    const crearContenido = { [Q.CAUSA_COBERTURA]: () => ctx.plan.crearAvisoSoloLectura(acceso), [CAUSA_CERRADA]: () => ctx.plan.crearAvisoCerrada(acceso) }[acceso.causa]
      || (() => ctx.equipo.crearAvisoSoloMirar(acceso));
    $('aviso-solo-mirar').replaceChildren(...(acceso.soloMirar ? crearContenido().filter(Boolean) : []));
    $('aviso-solo-mirar').setAttribute('aria-label', ROTULOS_SOLO_MIRAR[acceso.causa] || 'Lista solo para mirar');
    $('aviso-solo-mirar').hidden = !acceso.soloMirar;
    const def = obtenerDefinicionLista();
    ctx.lista.pintarAnotarEnEspera(acceso.espera.estado === AL.ESTADOS_ESPERA.esperando ? nombreDeCuenta(def.titularId) : null);
    ctx.plan.pintarLineaCobertura();
  }

  function pintarAvisoGuardado() {
    const nodo = $('aviso-guardado');
    let texto = 'Los cambios quedan en este navegador.';
    if (!almacen.disponible) texto = 'Este navegador no deja guardar: los cambios se pierden al cerrar.';
    else if (almacen.versionViejaProtegida) texto = 'Los cambios no se guardan: el guardado anterior quedó intacto y respaldado.';
    nodo.textContent = texto;
    // Si no se puede guardar, el aviso se ve en todo ancho (en uno normal, bajo 1280 px vive en la ayuda «?»)
    nodo.classList.toggle('aviso-maqueta-extra--alerta', !sePuedeEscribir());
  }

  // ---------- Navegación entre pantallas ----------
  // «Anotar paciente» se vuelve a dibujar cada vez que se muestra (y al cambiar de papel estando en ella) con las tablas
  // y el papel de ese momento, sin perder el borrador (H2 y H3 de la revisión de loop_022).
  const PINTORES = Object.freeze({
    anotar: () => ctx.anotar.refrescar(),
    lista: () => ctx.lista.pintar(), calendario: () => ctx.calendario.pintar(), materiales: () => ctx.materiales.pintar(),
    medicion: () => ctx.medicion.pintar(), equipo: () => ctx.equipo.pintar(), ajustes: () => ctx.ajustes.pintar(), cuenta: () => ctx.cuenta.pintar(),
    alta: () => ctx.alta.pintar(), listas: () => { avisarFinDePrueba(); ctx.misListas.pintar(); }, agregar: () => ctx.agregar.pintar(),
    medicos: () => ctx.medicos.pintar(),
    reportes: () => ctx.reportes.pintar(), administracion: () => ctx.administracion.pintar(),
    hospitales: () => ctx.hospitalesQuiro.pintar(),
    parametros: () => ctx.parametrosQuiro.pintar(),
    soporte: () => ctx.soporteQuiro.pintar(),
    pedidos: () => ctx.pedidosQuiro.pintar(),
    // loop_041, tanda 2a
    portada: () => ctx.portada.pintarPortada(), planes: () => ctx.portada.pintarPlanes(), terminos: () => ctx.portada.pintarTerminos(),
    entrar: () => ctx.entrar.pintarEntrar(), recuperar: () => ctx.entrar.pintarRecuperar(), bienvenida: () => ctx.bienvenida.pintar(),
    // loop_041, tanda 2b (D-146, P9): al ver sus listas o su plan, el aviso de fin de prueba llega una vez al buzón de ejemplo
    plan: () => { avisarFinDePrueba(); ctx.miPlan.pintarPlan(); }, pagar: () => ctx.miPlan.pintarPagar(), cancelar: () => ctx.miPlan.pintarCancelar(),
    descargar: () => ctx.descargarDatos.pintar(), hablemos: () => ctx.hablemos.pintar(),
  });
  // loop_044, CR-6 (A-2): la franja y el aviso de la lista se pintan con la lista, no con cada pantalla. Si la que está a la vista se pintó del otro lado de
  // las pantallas del plan, se repinta antes que la pantalla: así «Ver el plan» se quita al entrar al plan y vuelve al salir
  function pintarPantallaActual() {
    if (estaEnPantallaDelPlan(vista.pantalla) !== franjaPintadaEnElPlan) pintarSoloMirar();
    if (Object.hasOwn(PINTORES, vista.pantalla)) PINTORES[vista.pantalla]();
  }

  // loop_041, tanda 2a (§4.1): en la zona pública no hay menú de la aplicación (barra lateral ni barra superior) y arriba va la cabecera
  // pública, con su enlace marcado. La franja del hospital no se oculta (M4 de qa_hospital_visible): queda vacía, no hay lista que nombrar.
  // «Crear cuenta» es pública; «Aceptar la lista» (la misma pantalla en modo aceptar) es de la aplicación.
  function pintarZona(destino) {
    const publica = PANTALLAS_PUBLICAS.includes(destino) && !(destino === 'alta' && ctx.alta.obtenerModo() === 'aceptar');
    document.documentElement.dataset.zona = publica ? 'publica' : 'aplicacion';
    nodos.barra.hidden = publica;
    nodos.barraMovil.hidden = publica;
    $('cabecera-publica').hidden = !publica;
    const conCuenta = Boolean(obtenerCuentaEnUso());
    $('cabecera-entrar').hidden = conCuenta;
    $('cabecera-mis-listas').hidden = !conCuenta;
    document.querySelectorAll('#cabecera-publica [data-pantalla-publica]').forEach((enlace) => {
      if (enlace.dataset.pantallaPublica === destino) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    });
    if (publica) $('hospital-actual').replaceChildren();
    else pintarContexto();
  }

  function irAPantalla(pedida, enfocar) {
    // loop_041, tanda 2b (M4): pagar y cancelar llegan a donde dice el plan de la persona (si no le toca, a «Mi plan»)
    const nombre = pedida === 'pagar' || pedida === 'cancelar' ? decidirPantallaDePago(pedida) : pedida;
    // La hoja de materiales es de un paciente: sin paciente elegido, se vuelve a la lista. En una lista solo para mirar
    // no se anota a nadie (D-9).
    const sinHoja = nombre === 'materiales' && !vista.hojaPacienteId;
    // loop_041, tanda 2a (§4.1, M4): las pantallas públicas no son de una lista ni de un modo
    const publica = PANTALLAS_PUBLICAS.includes(nombre);
    // loop_034 (§2.2, fila 4): sin lista abierta, las pantallas de una lista llevan a «Mis listas»
    const sinLista = Boolean(obtenerPersona().sinLista) && !PANTALLAS_SIN_LISTA.includes(nombre);
    // loop_035 (§2.4; B2): el administrador solo ve sus pantallas (las demás llevan a «Médicos y listas», con aviso); fuera
    // del modo, las del hospital llevan a la lista
    // loop_036, tanda 2e (§2.3; C1): el equipo de QUIRO solo ve las suyas (las demás llevan a su pantalla de inicio, «Pedidos»
    // desde loop_039, con aviso); fuera de su modo, las suyas llevan a la pantalla de inicio de cada modo
    const equipoQuiro = estaEnModoEquipoQuiro();
    const fueraDelEquipo = equipoQuiro && !publica && !PANTALLAS_EQUIPO_QUIRO.includes(nombre);
    const delEquipo = !equipoQuiro && PANTALLAS_DEL_EQUIPO_QUIRO.includes(nombre);
    const administrador = !equipoQuiro && estaEnModoAdministrador();
    const fueraDelModo = administrador && !publica && !PANTALLAS_ADMINISTRADOR.includes(nombre);
    const delHospital = !administrador && PANTALLAS_DEL_HOSPITAL.includes(nombre);
    // loop_041 (M4 fila 1; T12, T13), paso 4b (Q-1 de la QA; A27): sin cuenta en uso, las de la cuenta propia piden entrar salvo que en esta pestaña se
    // haya elegido «Ver como» (fila 4); tras «Cerrar sesión», todas las de la aplicación (que «Atrás» no muestre la cuenta que salió). El administrador
    // y el equipo de QUIRO siguen yendo a su inicio (fila 5)
    const eleccion = vista.eleccionPestana;
    const sinSesion = !publica && !equipoQuiro && !administrador && !obtenerCuentaEnUso()
      && (eleccion === ELECCION_PESTANA.salio || (eleccion !== ELECCION_PESTANA.verComo && PANTALLAS_DE_CUENTA.includes(nombre)));
    const sinPermiso = !sinSesion && !sinLista && !fueraDelModo && !fueraDelEquipo && nombre === 'anotar' && !obtenerPermisos().anotarPaciente;
    let destino = PANTALLAS.includes(nombre) && !sinHoja && !sinPermiso && !delHospital && !delEquipo ? nombre : 'lista';
    if (sinLista) destino = 'listas';
    if (fueraDelModo) destino = 'medicos';
    if (fueraDelEquipo) destino = INICIO_EQUIPO_QUIRO; // loop_039, tanda 2e (§7.1): «Pedidos»
    if (sinSesion) destino = 'entrar';
    if (vista.pantalla !== destino) vista.anterior = vista.pantalla;
    ctx.lista.cerrarMenuFila(false);
    cerrarAyuda(false);
    // loop_035, tanda 2f (§6.2; D-107 (4)): salir de «Reportes» cierra el detalle; volver a verlo lo registra otra vez
    if (vista.pantalla === 'reportes' && destino !== 'reportes') ctx.reportes.reiniciar();
    // loop_041, tanda 2b (T2): salir de «Elegir plan y pagar» vacía las casillas de la tarjeta (no quedan escritas en la pantalla oculta)
    if (vista.pantalla === 'pagar' && destino !== 'pagar') ctx.miPlan.vaciarTarjeta();
    // loop_044, CR-5 (U-08; B-4): «Listo: tiene Pro…» solo al llegar del pago: salir de «Mi plan y facturas» lo olvida (repintar sin salir lo conserva)
    if (vista.pantalla === 'plan' && destino !== 'plan') ctx.miPlan.olvidarAviso();
    // loop_044, CR-7 (U-11; T44-5): llegar a «Olvidé mi contraseña» desde otra pantalla abre el paso 1 (repintarla sin salir conserva el paso)
    if (destino === 'recuperar' && vista.pantalla !== 'recuperar') ctx.entrar.llegarARecuperar();
    vista.pantalla = destino;
    document.querySelectorAll('.pantalla').forEach((seccion) => { seccion.hidden = seccion.dataset.pantalla !== destino; });
    // loop_041 (§4.2, D-154 «¿dónde estoy?»): la bienvenida marca «Mis listas»; las de «Mi plan», «Mi cuenta»
    let marcada = PANTALLAS_DE_CUENTA.includes(destino) ? 'cuenta' : destino;
    if (destino === 'bienvenida') marcada = 'listas';
    document.querySelectorAll('.nav-item[data-pantalla]').forEach((enlace) => {
      if (enlace.dataset.pantalla === marcada) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    });
    let titulo = destino === 'materiales' && !AJ.usaHojaMateriales ? 'Pedido de materiales' : TITULOS_PANTALLA[destino];
    if (administrador && destino === 'ajustes') titulo = TITULO_CATALOGO;
    document.title = `${titulo} · QUIRO (maqueta con datos inventados)`;
    document.documentElement.dataset.pantalla = destino;
    pintarPantallaActual();
    pintarZona(destino);
    if (enfocar) $(`titulo-${destino}`).focus();
    if (sinSesion) I.mostrarAvisoBreve('Inicie sesión para ver esta pantalla.');
    if (sinLista) I.mostrarAvisoBreve('Abra una de sus listas en «Mis listas».');
    if (sinPermiso) I.mostrarAvisoBreve(describirSinPermisoAnotar());
    if (fueraDelModo) I.mostrarAvisoBreve(TEXTO_FUERA_DEL_MODO);
    if (fueraDelEquipo) I.mostrarAvisoBreve(TEXTO_FUERA_DEL_EQUIPO);
  }

  // Por qué «Anotar paciente» no se abre (§5.4; D-9, D-129): la lista espera a su titular, se cerró, está en solo lectura
  // o está solo para mirar
  // loop_035 (§2.4; B2): en el modo administrador, primero eso (no es una lista en espera ni solo para mirar)
  function describirSinPermisoAnotar() {
    if (estaEnModoEquipoQuiro()) return TEXTO_FUERA_DEL_EQUIPO;
    if (estaEnModoAdministrador()) return 'El administrador ve los pacientes solo en Reportes, sin modificar.';
    const def = obtenerDefinicionLista();
    const espera = AL.describirEspera(def, HOY, REGLAS_CUENTA);
    if (espera.estado === AL.ESTADOS_ESPERA.esperando) return `Esta lista espera que ${nombreDeCuenta(def.titularId)} la acepte: todavía no se anotan pacientes.`;
    if (espera.estado === AL.ESTADOS_ESPERA.cerrada) return `Esta lista se cerró el ${R.formatearFechaConDia(R.leerFechaTexto(espera.cierraEl))}: ya no se anotan pacientes.`;
    return obtenerAcceso().causa === Q.CAUSA_COBERTURA ? 'Esta lista está en solo lectura: no se puede anotar a nadie hasta que vuelva a tener cobertura.'
      : 'Esta lista está solo para mirar: no se puede anotar a nadie hasta que alguien la reciba.';
  }

  function guardarYRepintar() {
    guardarRegistro();
    evaluarTodos();
    pintarSoloMirar();
    if (vista.pantalla !== 'materiales') pintarPantallaActual();
    if (vista.pacienteAbiertoId) ctx.ficha.pintar(obtenerVista(vista.pacienteAbiertoId));
  }

  // loop_034 (§2.2, fila 4): «Anotar paciente» es de una lista y pide los permisos del papel en ella; sin lista abierta
  // (la cuenta recién creada) no se pinta. Se pinta al volver a tener lista (repintarTodo, al cambiar de lista o de papel).
  // loop_035 (§2.4): el administrador del hospital no anota: tampoco se le pinta
  function pintarAnotarSiHayLista() {
    const persona = obtenerPersona();
    if (!persona.sinLista && !persona.esAdministrador && !persona.esEquipoQuiro) ctx.anotar.pintar();
  }

  // Tras cambiar de lista, un ajuste o el modo: todo lo que depende de la lista abierta se vuelve a leer y a pintar.
  function repintarTodo() {
    actualizarAjustes();
    actualizarContexto();
    evaluarTodos();
    pintarContexto();
    pintarPersona();
    pintarAnotarSiHayLista();
    if (vista.pacienteAbiertoId) ctx.ficha.pintar(obtenerVista(vista.pacienteAbiertoId));
    pintarPantallaActual();
  }

  // ---------- Cambiar de lista (decisión 7 de loop_018) ----------
  // Un paciente a medio anotar es de la lista abierta: al cambiar de lista se descarta, y se pregunta antes (WCAG 3.3.7).
  // loop_043, tanda 2b (§7.1): la misma regla de «Cancelar» en Anotar; el código del teléfono puesto (+593) no cuenta como escrito
  const hayPacienteAMedias = () => Boolean(vista.borradorAnotar) && ctx.anotar.hayAlgoEscrito(vista.borradorAnotar);

  // H3 de loop_028: cada lista se nombra con su hospital (un tratante trabaja en varios). «Lista de…» → «lista de… (Hospital)».
  function nombrarListaConHospital(lista) {
    return `${lista.nombre.charAt(0).toLowerCase()}${lista.nombre.slice(1)} (${obtenerHospitales()[lista.hospitalId].nombre})`;
  }

  // loop_034 (§2.4): despues (opcional) corre tras abrir la lista, también cuando se pidió confirmar («Mis listas» lleva a la lista)
  function cambiarDeLista(id, origen, despues) {
    if (!obtenerDefinicionLista(id) || id === registro.listaActiva) return;
    const seguir = typeof despues === 'function' ? despues : () => {};
    if (hayPacienteAMedias()) {
      pedirConfirmacion({
        titulo: '¿Cambiar de lista?',
        texto: `Tiene un paciente a medio anotar en la ${nombrarListaConHospital(obtenerDefinicionLista())}. Si pasa a la ${nombrarListaConHospital(obtenerDefinicionLista(id))}, lo escrito se descarta.`,
        accion: 'Cambiar de lista',
        alConfirmar: () => {
          vista.borradorAnotar = null;
          abrirLista(id);
          seguir();
          // Si seguir() cambió de pantalla, el origen quedó oculto: el foco va al título de la pantalla nueva
          return origen && document.contains(origen) && !origen.closest('[hidden]') ? origen : $(`titulo-${vista.pantalla}`);
        },
      });
      return;
    }
    abrirLista(id);
    seguir();
  }

  function abrirLista(id) {
    ctx.ficha.cerrar(false);
    const hojaDescartada = ctx.materiales.descartarEdicion(); // lo no guardado de una hoja es de la lista que se deja
    registro.listaActiva = id;
    Object.assign(vista, { texto: '', filtro: 'todos', desenlace: 'pendientes', fichaModo: null, borradorChequeo: null, borradorDatos: null,
      hojaPacienteId: null, hojaModo: null, hojaError: null, propuesta: null, tareaAbierta: null, diaElegido: aTexto(HOY) });
    nodos.busqueda.value = '';
    if (vista.pantalla === 'materiales' || vista.pantalla === 'anotar') vista.pantalla = 'lista';
    // loop_031 (§5.3): una lista creada sin postgradista se abre con el otro papel, y se dice
    // loop_034 (§2.2): con una cuenta en uso la persona sale de su fila del equipo, no de «Ver como»
    // loop_035 (§2.3): el papel de administrador no es de la lista: sigue (en un hospital sin convenio se ve como postgradista)
    // loop_036, tanda 2e (§2.3): el del equipo de QUIRO tampoco es de la lista
    const papelCambiado = !registro.cuentaEnUso && registro.papel !== PAPEL_ADMINISTRADOR && registro.papel !== PAPEL_EQUIPO_QUIRO && !obtenerPersonasLista()[registro.papel];
    if (papelCambiado) registro.papel = OTRO_PAPEL[registro.papel];
    guardarRegistro();
    ctx.anotar.reiniciar();
    ctx.ajustes.reiniciar(); // loop_032 Q4-1: un formulario abierto de Ajustes es de la lista que se deja
    ctx.tablas.reiniciar();
    ctx.plan.olvidarSimulacion();
    repintarTodo();
    cambiarHash(vista.pantalla);
    irAPantalla(vista.pantalla, false);
    I.mostrarAvisoBreve(`Abrió la ${obtenerDefinicionLista().nombre.charAt(0).toLowerCase()}${obtenerDefinicionLista().nombre.slice(1)}, ${obtenerHospital().nombre}.${hojaDescartada ? ' Se descartaron los cambios sin guardar de la hoja de materiales.' : ''}${papelCambiado ? ` La ve como ${obtenerPersona().nombre}: esta lista todavía no tiene ${D.PERSONAS[OTRO_PAPEL[registro.papel]].papelVisible.toLowerCase()}.` : ''}`);
  }

  // ---------- loop_034 (§2.3; D-127): «Crear mi cuenta» registra solo a la persona ----------
  // CU.registrarCuenta revalida todo y lanza antes de tocar el registro (nunca a medias). La cuenta queda en uso (§2.2),
  // con su sesión y su auditoría, y se va a «Mis listas» (vacía) para agregar la primera.
  // pedido = { datos, codigo, huella } (la huella, nunca el texto de la contraseña: amenaza A1)
  // loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.2, fila 4b): tras crear la cuenta (las dos vías) va a «Le damos la bienvenida»
  function ponerCuentaNueva(r) {
    registro.sesiones = Object.assign({}, registro.sesiones, { [r.cuentaId]: r.sesiones });
    registro.auditoriaCuentas = [...registro.auditoriaCuentas, r.auditoria];
    registro.cuentaEnUso = r.cuentaId;
    guardarCuentas(r.registradas);
    ctx.cuenta.reiniciar();
    repintarTodo();
    cambiarHash('bienvenida');
    irAPantalla('bienvenida', true);
    I.mostrarAvisoBreve('Se creó su cuenta.');
  }

  function registrarCuenta(pedido) {
    ponerCuentaNueva(CU.registrarCuenta(registro.cuentas, obtenerCuentas(), pedido.datos, pedido.codigo, pedido.huella, new Date(), AJ, REGLAS_CUENTA));
  }

  // pedido = { datos, servicio }: el servicio de ejemplo confirmó el correo (D-153); la cuenta nace sin contraseña
  function registrarCuentaConServicio(pedido) {
    ponerCuentaNueva(CU.registrarCuentaConServicio(registro.cuentas, obtenerCuentas(), pedido.datos, pedido.servicio, new Date(), AJ, REGLAS_CUENTA));
  }

  // ---------- loop_041, tanda 2a (§4, §6.1, §9; M2; T1, T5, T13): entrar, salir y «Olvidé mi contraseña» ----------
  // Las reglas viven en acceso.js y cuenta.js; aquí se arma lo que piden, se asigna lo que devuelven y se dice lo que pasó (D-154).
  // T5: los intentos de entrar son de ESTE navegador (no de una cuenta) y viven en la memoria de la pestaña.
  let intentosEntrar = [];

  // §4.6: el código va al buzón «Correos de ejemplo» de la maqueta (en QUIRO real, al correo), nunca a la pantalla (T1)
  function enviarCodigoAlCorreo(codigo) {
    ctx.correosEjemplo.agregar(Object.assign(AC.armarCorreoCodigo(codigo, REGLAS_CUENTA), { cuando: R.convertirMomentoATexto(new Date()) }));
  }

  // Lo mismo que «reiniciar» de vista_anotar.js, sin pintar
  function descartarBorradorAnotar() {
    vista.borradorAnotar = ctx.anotar.crearBorrador();
    vista.formularios.anotar = crearEstadoFormulario();
  }

  // T13: lo que se dejó a medias es de la persona que estaba: al entrar o salir se descarta
  function descartarLoDeLaPersona() {
    ctx.ficha.cerrar(false);
    ctx.materiales.descartarEdicion();
    // loop_044, paso 5b (Q-2): «Anotar paciente» se repinta con los permisos de quien mira, y el equipo de QUIRO no tiene lista (lanzaba y
    // la persona se quedaba en «Iniciar sesión» sin aviso). Para él, lo escrito se descarta igual (A18), sin pintar: se pinta al abrir la cuenta
    if (estaEnModoEquipoQuiro()) descartarBorradorAnotar();
    else ctx.anotar.reiniciar();
    // loop_041, tanda 2b (T2, T13): también «Mi plan» (aviso, «Deshacer», la tarjeta escrita), «Descargar mis datos» y «Hablemos»
    [ctx.alta, ctx.agregar, ctx.cuenta, ctx.equipo, ctx.ajustes, ctx.tablas, ctx.entrar, ctx.miPlan, ctx.descargarDatos, ctx.hablemos].forEach((v) => v.reiniciar());
    ctx.plan.olvidarSimulacion();
  }

  function abrirSesion(cuentaId, aviso) {
    const actuales = Object.hasOwn(registro.sesiones, cuentaId) ? registro.sesiones[cuentaId] : [];
    registro.sesiones = Object.assign({}, registro.sesiones, { [cuentaId]: AC.abrirSesionEnEsteEquipo(actuales, new Date()) });
    // A18: lo dejado a medias es de la persona de antes y se descarta con ella (con la cuenta nueva sin lista, «Anotar» no se puede pintar)
    descartarLoDeLaPersona();
    registro.cuentaEnUso = cuentaId;
    borrarSalidaCompartida(); // loop_044, CR-8: con una sesión abierta, las pestañas nuevas ya no deben pedir entrar
    guardarRegistro();
    repintarTodo();
    cambiarHash('listas');
    irAPantalla('listas', true);
    I.mostrarAvisoBreve(aviso);
  }

  // pedido = { correo, contrasena } (el texto solo viaja a la verificación: nunca se guarda, T4). La espera se mira antes que la cuenta;
  // sin cuenta o sin contraseña se verifica igual, contra la huella ficticia (mismo trabajo, mismo mensaje: T1). → { error } | { entra }
  async function iniciarSesion(pedido) {
    const momento = new Date();
    const espera = AC.revisarEspera(intentosEntrar, momento, REGLAS_CUENTA);
    if (espera) return { error: espera };
    const preparada = AC.prepararEntrada(obtenerCuentas(), pedido.correo, REGLAS_CUENTA);
    const coincide = await CT.verificarContrasena(String(pedido.contrasena), preparada.huella, globalThis.crypto);
    const r = AC.decidirEntrada({ preparada, coincide, intentos: intentosEntrar, momento, reglas: REGLAS_CUENTA });
    intentosEntrar = r.intentos;
    if (!r.entra) return { error: r.error };
    abrirSesion(r.cuentaId, `Entró como ${nombreDeCuenta(r.cuentaId)}.`);
    return { entra: true };
  }

  // D-153: un correo con cuenta entra a esa cuenta; uno nuevo completa sus datos en «Crear cuenta» (paso 2 de 2)
  function entrarConServicio(servicio, correo) {
    const r = AC.decidirEntradaConServicio(obtenerCuentas(), servicio, correo);
    if (r.accion === 'entrar') abrirSesion(r.cuentaId, `Entró como ${nombreDeCuenta(r.cuentaId)} con ${AC.SERVICIOS[servicio]}.`);
    else ctx.alta.completarConServicio(r.servicio, r.correo);
  }

  // T1: el mismo texto exista o no el correo; el código, solo al buzón y solo si hay cuenta. → { mensaje, codigo }
  function pedirRecuperacion(correo) {
    const r = AC.solicitarRecuperacion(obtenerCuentas(), correo, ctx.azar, new Date(), REGLAS_CUENTA);
    if (r.codigo) enviarCodigoAlCorreo(r.codigo);
    return r;
  }

  // pedido = { correo, codigo (confirmado), huella }: guarda la huella, cierra todas sus sesiones (también la de aquí) y vuelve a entrar
  function restablecerContrasena(pedido) {
    const r = CU.restablecerContrasena(registro.cuentas, obtenerCuentas(), pedido.correo, pedido.codigo, pedido.huella, new Date());
    registro.sesiones = Object.assign({}, registro.sesiones, { [r.cuentaId]: r.sesiones });
    anotarAuditoriaCuenta(r.auditoria);
    // loop_041, paso 4b (Q-1; T13): si era la cuenta en uso, su sesión de aquí también se cerró: la pestaña queda como tras «Cerrar sesión»
    if (registro.cuentaEnUso === r.cuentaId) {
      registro.cuentaEnUso = null;
      anotarEleccionPestana(ELECCION_PESTANA.salio);
    }
    guardarCuentas(r.registradas);
    repintarTodo();
    ctx.entrar.abrirEntrar({ correo: pedido.correo, aviso: 'Listo: su contraseña cambió y se cerraron sus otras sesiones. Ya puede entrar.' });
  }

  // §4.2, fila 34 (T13): sale la sesión de este equipo y la cuenta en uso; lo dejado a medias se descarta; vuelve a la portada
  function cerrarSesion() {
    const cuentaId = obtenerCuentaEnUso();
    if (!cuentaId) return;
    // Bajo 1024 px el botón vive en el menú plegado: se cierra sin devolver el foco al botón «Menú» (va al título de la portada)
    cerrarMenu(false);
    const actuales = Object.hasOwn(registro.sesiones, cuentaId) ? registro.sesiones[cuentaId] : [];
    registro.sesiones = Object.assign({}, registro.sesiones, { [cuentaId]: AC.cerrarSesionDeEsteEquipo(actuales) });
    registro.cuentaEnUso = null;
    anotarEleccionPestana(ELECCION_PESTANA.salio); // loop_041, paso 4b (Q-1; T13): «Atrás» y los «#» ya no muestran la cuenta que salió
    descartarLoDeLaPersona();
    guardarRegistro();
    repintarTodo();
    cambiarHash('portada');
    irAPantalla('portada', true);
    I.mostrarAvisoBreve('Cerró su sesión en este navegador.');
  }

  // §4.3 «Planes»: los países vigentes del catálogo, el precio de Pro al mes y al año en el país elegido (con sus impuestos), el ahorro del año, los
  // días de la prueba que rigen y los del aviso. loop_041, tanda 2b (A9 cerrado; D-147): el país inicial es el del idioma del navegador si está vigente
  // (facturacion.js); si no, el predeterminado del catálogo. Lo elegido en la pantalla gana.
  function armarPlanesPublicos(paisId) {
    const catalogo = obtenerCatalogoSuscripcion();
    const paises = [...new Set(catalogo.paises.map((p) => p.paisId))].map((id) => CS.buscarVigente(catalogo.paises, { paisId: id }, HOY)).filter(Boolean);
    const idioma = typeof navigator !== 'undefined' && navigator && typeof navigator.language === 'string' ? navigator.language : '';
    const inicial = FA.elegirPaisInicial(idioma, catalogo, HOY);
    const pais = paises.find((p) => p.paisId === paisId) || paises.find((p) => p.paisId === inicial) || paises[0];
    const impuestos = CS.listarImpuestos(catalogo, pais.paisId, HOY);
    const precios = Object.fromEntries(['mensual', 'anual'].map((periodo) => [periodo, CS.buscarPrecio(catalogo, { planId: PLAN_DEL_TRATANTE, paisId: pais.paisId, periodo, fecha: HOY })]));
    const describir = (periodo) => (precios[periodo].estado === 'conPrecio' ? CS.describirPrecio({ precio: precios[periodo], impuestos, periodo }) : null);
    const conLosDos = precios.mensual.estado === 'conPrecio' && precios.anual.estado === 'conPrecio';
    return { paises: paises.map((p) => ({ valor: p.paisId, texto: p.nombre })), paisId: pais.paisId, nombrePais: pais.nombre, mensual: describir('mensual'),
      anual: describir('anual'), ahorro: conLosDos ? FA.describirAhorroAnual(precios.mensual.centavos, precios.anual.centavos, precios.mensual.moneda) : null,
      diasPrueba: obtenerDiasPrueba(obtenerCuentaEnUso()), diasAviso: D.REGLAS_PLAN.diasAvisoFinPrueba };
  }

  // «Términos» vuelve a donde estaba (la pantalla de antes, si no es ella misma; si no hay, a la portada)
  // loop_044, CR-4 (U-06): «Hablemos» también, con «Planes» como pantalla por defecto (porDefecto es opcional: «Términos» no cambia)
  function obtenerPantallaAnterior(actual, porDefecto = 'portada') {
    return vista.anterior && vista.anterior !== actual ? vista.anterior : porDefecto;
  }

  // ---------- loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §4 a §9): Mi plan, pagar, cancelar, descargar mis datos y Hablemos ----------
  // Las reglas viven en plan_cuenta.js, facturacion.js, pasarela_ejemplo.js (detrás del contrato PasarelaPago: ctx.pasarela), datos_personales.js y
  // soporte_quiro.js; aquí se arma lo que piden, se asigna lo que devuelven, se guarda y se dice lo que pasó (D-154). El monto que se cobra sale siempre
  // del catálogo, nunca de la pantalla (T8); de la tarjeta solo se guardan los 4 últimos números (T2).
  const ROTULOS_PERIODO = Object.freeze({ mensual: 'Al mes', anual: 'Al año' });
  const NOMBRES_PERIODO = Object.freeze({ mensual: 'al mes', anual: 'al año' });
  const PERIODO_INICIAL = 'mensual';
  const PERIODO_CON_AHORRO = 'anual';
  const TIPO_HABLEMOS = 'hablemos';
  const PAPEL_DE_LA_CUENTA = 'cuenta';
  const decirFecha = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
  const decirDiaAnterior = (texto) => decirFecha(aTexto(E.sumarDias(leerFecha(texto), -1)));
  const deLaCuenta = (mapa, cuentaId) => (mapa && Object.hasOwn(mapa, cuentaId) ? mapa[cuentaId] : null);
  const buscarMoneda = (catalogo, codigo) => catalogo.monedas.find((m) => m.codigo === codigo);
  const bajarPrimeraLetra = (texto) => `${texto.charAt(0).toLowerCase()}${texto.slice(1)}`;
  // El aviso de fin de prueba llega una vez por cuenta en esta pestaña (como el buzón de ejemplo, vive en memoria)
  const avisadosFinDePrueba = new Set();

  // M1: quien no es titular de ninguna lista pero está en un equipo, no paga; quien es titular solo de listas que paga el hospital, tampoco
  function obtenerPlanCuenta(cuentaId) {
    const listas = listarDefiniciones();
    const titularDe = listas.filter((l) => l.titularId === cuentaId);
    const enEquipo = listas.some((l) => ((registro.listas[l.id] || {}).equipo || []).some((m) => m.cuentaId === cuentaId));
    return PC.describirPlanCuenta({ esSoloEquipo: titularDe.length === 0 && enEquipo, pagaElHospital: titularDe.length > 0 && titularDe.every((l) => pagaElHospital(l.id)),
      prueba: deLaCuenta(registro.pruebas, cuentaId), plan: deLaCuenta(registro.planes, cuentaId), cobro: deLaCuenta(obtenerCobros(), cuentaId), hoy: aTexto(HOY),
      diasPrueba: obtenerDiasPrueba(cuentaId), diasAvisoFinPrueba: D.REGLAS_PLAN.diasAvisoFinPrueba });
  }

  // pagoFallido (fuera de alcance, loop_037): el texto de gracia de hoy, el de la primera lista que paga su plan
  function describirGracia(cuentaId) {
    const lista = listarDefiniciones().find((l) => l.titularId === cuentaId && !pagaElHospital(l.id));
    return lista ? describirCoberturaLista(lista.id, cuentaId).titulo : '';
  }

  // Las facturas de la cuenta, lo más nuevo arriba, con las tasas que guardó cada una (D-147)
  function listarFacturas(cuentaId) {
    const cobro = deLaCuenta(obtenerCobros(), cuentaId);
    if (!cobro) return [];
    const catalogo = obtenerCatalogoSuscripcion();
    return [...cobro.facturas].reverse().map((f) => {
      const moneda = buscarMoneda(catalogo, f.moneda);
      return { numero: f.numero, fecha: decirFecha(f.emitidaEl.slice(0, 10)), cubre: `${decirFecha(f.cubreDesde)} al ${decirDiaAnterior(f.cubreHasta)}`,
        impuestos: FA.describirImpuestosFactura(f, moneda.decimales), total: CS.describirMonto(f.total, moneda) };
    });
  }

  // Con facturas, lo que paga su plan (el total de la última, con impuestos); sin ellas, null (rige el precio de hoy)
  function describirPrecioDelPlan(cuentaId) {
    const cobro = deLaCuenta(obtenerCobros(), cuentaId);
    const f = cobro && cobro.facturas.length ? cobro.facturas.at(-1) : null;
    return f ? `${CS.describirMonto(f.total, buscarMoneda(obtenerCatalogoSuscripcion(), f.moneda))} ${NOMBRES_PERIODO[f.periodo]}, con impuestos` : null;
  }

  function listarPaisesVigentes(catalogo) {
    return [...new Set(catalogo.paises.map((p) => p.paisId))].map((id) => CS.buscarVigente(catalogo.paises, { paisId: id }, HOY)).filter(Boolean);
  }

  // §4.3 «Elegir plan y pagar»: los dos periodos (el año con su ahorro), el país (el del navegador, cambiable, D-147), el documento de ese país, lo precargado
  // (la cédula solo si el país es el de la cuenta y la cédula vale ahí: A15), el total del catálogo y desde cuándo (en prueba, al terminarla: P5)
  function armarPago(periodo, paisId) {
    const catalogo = obtenerCatalogoSuscripcion();
    const paises = listarPaisesVigentes(catalogo);
    const idioma = typeof navigator !== 'undefined' && navigator && typeof navigator.language === 'string' ? navigator.language : '';
    const pais = paises.find((p) => p.paisId === paisId) || paises.find((p) => p.paisId === FA.elegirPaisInicial(idioma, catalogo, HOY)) || paises[0];
    const elegido = typeof periodo === 'string' && Object.hasOwn(FA.PERIODOS, periodo) ? periodo : PERIODO_INICIAL;
    const cobros = Object.fromEntries(Object.keys(FA.PERIODOS).map((p) => [p, FA.calcularCobroPro({ catalogo, periodo: p, paisId: pais.paisId, fecha: HOY })]));
    const conPrecio = (c) => c.estado === 'conPrecio';
    const todos = Object.values(cobros).every(conPrecio);
    const ahorro = todos ? FA.describirAhorroAnual(cobros[PERIODO_INICIAL].base, cobros[PERIODO_CON_AHORRO].base, buscarMoneda(catalogo, cobros[PERIODO_INICIAL].moneda)) : null;
    const textoPeriodo = (p) => [ROTULOS_PERIODO[p], conPrecio(cobros[p]) ? FA.describirBase(cobros[p], catalogo) : null].filter(Boolean).join(' · ')
      + (p === PERIODO_CON_AHORRO && ahorro ? ` (${ahorro})` : '');
    const cobro = cobros[elegido];
    const cuentaId = obtenerPersona().cuentaId;
    const cuenta = (cuentaId && obtenerCuentas()[cuentaId]) || {};
    const estadoPlan = cuentaId ? obtenerPlanCuenta(cuentaId) : null;
    const empiezaEl = conPrecio(cobro) && estadoPlan && estadoPlan.estado === PC.ESTADOS.prueba ? estadoPlan.venceEl : null;
    const deLaCuentaYValida = pais.paisId === catalogo.paisPredeterminado && cuenta.cedula && !CS.validarDocumento(catalogo, pais.paisId, cuenta.cedula, HOY, AJ);
    return {
      periodo: elegido, periodos: Object.keys(FA.PERIODOS).map((p) => ({ valor: p, texto: textoPeriodo(p) })),
      paisId: pais.paisId, paises: paises.map((p) => ({ valor: p.paisId, texto: p.nombre })), nombrePais: pais.nombre, conPrecio: conPrecio(cobro),
      documento: { rotulo: CS.describirDocumento(catalogo, pais.paisId, HOY), pista: CS.describirPistaDocumento(catalogo, pais.paisId, HOY) },
      precargados: { nombre: cuenta.nombre || '', documento: deLaCuentaYValida ? cuenta.cedula : '', correo: cuenta.correo || '' },
      textoPago: conPrecio(cobro) ? FA.describirPagoHoy(cobro, catalogo) : null, textoTotal: conPrecio(cobro) ? FA.describirTotal(cobro, catalogo) : null,
      empiezaEl, renuevaEl: conPrecio(cobro) ? FA.calcularFinDelPeriodo(empiezaEl || aTexto(HOY), elegido) : null, avisoTarjeta: ctx.pasarela.describirAviso(),
    };
  }

  // Validadores sin efectos (D-126) para la vista: los mismos que usa pagarPro
  function validarDatosFactura(datos) {
    return FA.validarDatosFactura(datos, obtenerCatalogoSuscripcion(), HOY, AJ, REGLAS_CUENTA);
  }
  function validarTarjeta(tarjeta) {
    return ctx.pasarela.validarTarjeta(tarjeta, HOY);
  }

  // pedido = { periodo, datosFactura, tarjeta }. → { error, campo } | { aviso }. Revalida todo (la vista no decide nada), cobra el total del catálogo con la
  // pasarela y, solo si pasa, guarda la factura (con sus tasas y los 4 últimos números) y deja el plan vigente. Q4-8: el aviso no promete cambiar datos si
  // la lista abierta sigue solo para mirar por otra causa.
  async function pagarPro(pedido) {
    const cuentaId = obtenerPersona().cuentaId;
    const estadoPlan = cuentaId ? obtenerPlanCuenta(cuentaId) : null;
    if (!estadoPlan || PC.decidirPantallaPlan('pagar', estadoPlan.estado) !== 'pagar') throw new Error('Este plan no se paga desde aquí: vea «Mi plan y facturas».');
    const catalogo = obtenerCatalogoSuscripcion();
    const errores = validarDatosFactura(pedido.datosFactura);
    const campo = Object.keys(errores)[0];
    if (campo) return { error: errores[campo], campo };
    const paisId = pedido.datosFactura.paisId;
    const cobro = FA.calcularCobroPro({ catalogo, periodo: pedido.periodo, paisId, fecha: HOY });
    if (cobro.estado !== 'conPrecio') return { error: `Todavía no vendemos Pro en ${CS.buscarVigente(catalogo.paises, { paisId }, HOY).nombre}. Escríbanos en «Hablemos».`, campo: 'paisId' };
    const r = await ctx.pasarela.cobrar({ centavos: cobro.total, moneda: cobro.moneda, tarjeta: pedido.tarjeta }, HOY);
    if (!r.aprobado) return { error: r.error, campo: r.campo };
    registro.cobros = FA.emitirFactura({ cobros: obtenerCobros(), cuentaId, periodo: pedido.periodo, cobro, datosFactura: pedido.datosFactura, ultimos4: r.ultimos4,
      momento: new Date(), finPrueba: estadoPlan.estado === PC.ESTADOS.prueba ? estadoPlan.venceEl : null, planVigente: obtenerPlanQueRige(cuentaId) });
    registro.planes = C.contratarPlan(registro.planes, cuentaId, HOY);
    guardarRegistro();
    repintarTodo();
    const f = registro.cobros[cuentaId].facturas.at(-1);
    const moneda = buscarMoneda(catalogo, f.moneda);
    enviarCorreoEjemplo({ para: f.datosFactura.correo, asunto: `Su factura N.º ${f.numero} de QUIRO`,
      texto: `Pro ${NOMBRES_PERIODO[f.periodo]}, del ${decirFecha(f.cubreDesde)} al ${decirDiaAnterior(f.cubreHasta)}. Total: ${CS.describirMonto(f.total, moneda)} (${FA.describirImpuestosFactura(f, moneda.decimales)}). Tarjeta terminada en ${f.ultimos4}. Es un correo de ejemplo: la maqueta no cobra.` });
    const otraCausa = !obtenerPersona().sinLista && obtenerAcceso().soloMirar;
    const aviso = `Listo: tiene Pro ${NOMBRES_PERIODO[f.periodo]}. Se renueva el ${decirFecha(f.cubreHasta)}.${otraCausa ? ' Esta lista sigue solo para mirar por otra causa: lo explica el aviso de arriba.' : ''}`;
    I.mostrarAvisoBreve(aviso);
    return { aviso };
  }

  // P6: sigue hasta el fin de lo pagado (el aviso dice el último día); «Deshacer» antes de esa fecha lo deja como estaba (D-154)
  function cancelarPlan() {
    const cuentaId = obtenerPersona().cuentaId;
    if (!cuentaId || PC.decidirPantallaPlan('cancelar', obtenerPlanCuenta(cuentaId).estado) !== 'cancelar') throw new Error(FA.TEXTOS.sinPlanQueCancelar);
    const r = FA.cancelarPlan(obtenerCobros(), deLaCuenta(registro.planes, cuentaId), cuentaId, aTexto(HOY));
    registro.cobros = r.cobros;
    guardarRegistro();
    repintarTodo();
    return { aviso: `Canceló su plan Pro. Sigue hasta el ${decirDiaAnterior(r.sigueHastaEl)}.` };
  }

  function deshacerCancelacion() {
    const cuentaId = obtenerPersona().cuentaId;
    registro.cobros = FA.deshacerCancelacion(obtenerCobros(), cuentaId, aTexto(HOY), deLaCuenta(registro.planes, cuentaId));
    guardarRegistro();
    repintarTodo();
    return { aviso: 'Listo: sigue con Pro. Nada cambió en su plan.' };
  }

  // M4: pagar solo sin plan que rija, cancelar solo con Pro (si no, «Mi plan»). Sin cuenta, o en el modo del equipo de QUIRO o del administrador, no decide:
  // la guarda de irAPantalla manda a «Iniciar sesión» o a su inicio
  function decidirPantallaDePago(nombre) {
    const cuentaId = obtenerPersona().cuentaId;
    if (!cuentaId || estaEnModoEquipoQuiro() || estaEnModoAdministrador()) return nombre;
    return PC.decidirPantallaPlan(nombre, obtenerPlanCuenta(cuentaId).estado);
  }

  // T10, P7: un JSON con lo de la persona en uso (sin pacientes, huella ni códigos), con el nombre del día; queda en su auditoría
  function descargarMisDatos() {
    const cuentaId = obtenerPersona().cuentaId;
    const momento = new Date();
    const datos = DP.armarMisDatos({ cuentaId, cuentas: obtenerCuentas(), sesiones: registro.sesiones, auditoriaCuentas: registro.auditoriaCuentas,
      pedidosQuiro: registro.pedidosQuiro, planes: registro.planes, pruebas: registro.pruebas, cobros: obtenerCobros(), momento,
      listas: listarDefiniciones().map((l) => ({ nombre: l.nombre, titularId: l.titularId, equipo: (registro.listas[l.id] || {}).equipo || [] })) });
    const nombre = DP.nombrarArchivo(aTexto(HOY));
    descargarArchivo(nombre, JSON.stringify(datos, null, 2));
    anotarAuditoriaCuenta([{ cuentaId, papel: PAPEL_DE_LA_CUENTA, nombre: obtenerCuentas()[cuentaId].nombre, cuando: R.convertirMomentoATexto(momento), que: 'Descargó sus datos.' }]);
    guardarRegistro();
    return nombre;
  }

  // §6.6 «Hablemos»: el plazo y el horario de los datos (para quien no tiene cuenta), lo precargado de la cuenta en uso, validar y crear sin cuenta
  function armarEstadoHablemos() {
    return { pedidosHospital: registro.pedidosHospital, pedidosQuiro: registro.pedidosQuiro, tiposPedido: D.TIPOS_PEDIDO, horarioAtencion: D.HORARIO_ATENCION,
      reglas: Object.assign({}, D.REGLAS_HOSPITAL, D.REGLAS_QUIRO) };
  }
  function armarHablemos() {
    const tipo = D.TIPOS_PEDIDO.find((t) => t.id === TIPO_HABLEMOS);
    // Solo la cuenta en uso (§4.3): la persona de «Ver como» es de la maqueta, no quien escribe
    const cuentaId = obtenerCuentaEnUso();
    const cuenta = cuentaId ? obtenerCuentas()[cuentaId] : null;
    return { plazo: RL.describirPlazo(tipo.plazoHoras, D.HORARIO_ATENCION), horario: bajarPrimeraLetra(RL.describirHorario(D.HORARIO_ATENCION)),
      nombre: cuenta ? cuenta.nombre : '', correo: cuenta && cuenta.correo ? cuenta.correo : '' };
  }
  function validarHablemos(datos) {
    return SQ.validarHablemos(armarEstadoHablemos(), datos);
  }
  // → { numero, correo (enmascarado), antesDel }: lo que dice la pantalla y el acuse al buzón de ejemplo (en QUIRO real, al correo)
  function crearPedidoHablemos(datos) {
    const r = SQ.crearPedidoHablemos(armarEstadoHablemos(), datos, new Date());
    registro.pedidosQuiro = r.pedidosQuiro;
    guardarRegistro();
    const antesDel = RL.describirVencimiento(r.pedido.venceEl);
    enviarCorreoEjemplo({ para: r.pedido.contacto.correo, asunto: `Recibimos su pedido N.º ${r.pedido.numero} en QUIRO`,
      texto: `Gracias por escribirnos. Le escribimos antes del ${antesDel}. Es un correo de ejemplo de la maqueta.` });
    return { numero: r.pedido.numero, correo: CU.enmascararCorreo(r.pedido.contacto.correo), antesDel };
  }

  // §4.6: lo que QUIRO «envía» va al buzón «Correos de ejemplo» (en QUIRO real, al correo)
  function enviarCorreoEjemplo(correo) {
    ctx.correosEjemplo.agregar(Object.assign({}, correo, { cuando: R.convertirMomentoATexto(new Date()) }));
  }

  // D-146, P9: el aviso a la persona cuando faltan los días del aviso (diasAvisoFinPrueba), una vez por cuenta en esta pestaña
  function avisarFinDePrueba() {
    const cuentaId = obtenerPersona().cuentaId;
    if (!cuentaId || avisadosFinDePrueba.has(cuentaId)) return;
    const plan = obtenerPlanCuenta(cuentaId);
    const cuenta = obtenerCuentas()[cuentaId];
    if (plan.estado !== PC.ESTADOS.prueba || !plan.avisar || !cuenta || !cuenta.correo) return;
    avisadosFinDePrueba.add(cuentaId);
    enviarCorreoEjemplo({ para: cuenta.correo, asunto: 'Su prueba de QUIRO termina pronto',
      texto: `Su prueba gratis termina el ${decirFecha(plan.venceEl)}. Si no elige Pro, sus listas quedan en solo lectura; nada se borra. Puede elegir Pro en «Mi cuenta», «Mi plan y facturas».` });
  }
  // ---------- fin de loop_041, tanda 2b ----------

  // El precio que dice «Mi plan y facturas»: con facturas, el de su plan; si no, el de hoy (describirPrecio)
  function describirPrecioDeLaCuenta(cuentaId) {
    return describirPrecioDelPlan(cuentaId) || describirPrecio();
  }

  // loop_044, CR-1 (DISENO_REVISION_NAVEGACION.md §4.2; B-1, T44-1, T44-2): «Plan y facturas» de la cuenta buscada en «Suscripciones». Solo el equipo de
  // QUIRO (lanza fuera de ese papel) y solo { plan, precio, facturas }: la vista nunca recibe el cobro (ni la tarjeta ni los datos de la factura).
  function describirPlanYFacturasQuiro(cuentaId) {
    exigirEquipoQuiro();
    return { plan: obtenerPlanCuenta(cuentaId), precio: describirPrecioDeLaCuenta(cuentaId), facturas: listarFacturas(cuentaId) };
  }

  // Un Blob local y un enlace con «download» (como la plantilla CSV de vista_tablas.js): ningún pedido de red; la URL se libera después
  function descargarArchivo(nombre, texto) {
    const url = globalThis.URL.createObjectURL(new Blob([texto], { type: 'application/json;charset=utf-8' }));
    const enlace = I.crearElemento('a', { href: url, download: nombre, hidden: true });
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 0);
  }

  // ---------- loop_034 (§2.5, §5.4, §5.6): agregar una lista, aceptarla, reenviar el aviso y simular la espera vencida ----------
  // Cada una llama a la función pura (que revalida y lanza antes de escribir: nunca a medias), asigna, guarda y repinta.
  function armarEstadoListas() {
    return { catalogos: armarCatalogosAlta(), cuentas: registro.cuentas, listasCreadas: registro.listasCreadas, pruebas: registro.pruebas, planes: registro.planes,
      cambiosAjustes: registro.cambiosAjustes, equipos: listarEquipos() };
  }

  const nombrarEnFrase = (nombre) => `${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}`;

  // loop_035, tanda 2e (§4.2, C-7): al crear una lista por la ruta A (o al aceptarla, ruta B) en un hospital con contrato o
  // piloto, si su titular (un tratante) no es del hospital ni tiene un pedido, se pide su ingreso en el mismo paso.
  // → lo que suma el aviso ('' si no se pidió nada)
  function pedirIngresoSiFalta(hospitalId, cuentaId) {
    const r = MH.pedirIngresoAutomatico({ catalogos: armarCatalogosAlta(), cuentas: registro.cuentas, hospitales: registro.hospitales, ingresos: registro.ingresos,
      reglas: REGLAS_CUENTA }, hospitalId, cuentaId, new Date());
    registro.ingresos = r.ingresos;
    return r.pedido ? ` Se pidió su ingreso a ${obtenerHospitales()[hospitalId].nombre}.` : '';
  }

  // pedido = { ruta, lista }: quien agrega es la persona (la cuenta en uso, o la de «Ver como»)
  function registrarLista(pedido) {
    const r = AL.registrarLista(armarEstadoListas(), { ruta: pedido.ruta, personaId: obtenerPersona().cuentaId, lista: pedido.lista }, HOY, new Date(), AJ, REGLAS_CUENTA);
    Object.assign(registro, { listasCreadas: r.listasCreadas, pruebas: r.pruebas, cambiosAjustes: r.cambiosAjustes });
    registro.listas[r.listaId] = r.lista;
    const nueva = r.listasCreadas.at(-1);
    const ingreso = pedido.ruta === 'A' ? pedirIngresoSiFalta(nueva.hospitalId, nueva.titularId) : '';
    guardarCuentas(r.cuentas);
    // Sin cuenta en uso (la maqueta vista con «Ver como»), la lista nueva se ve con el papel de quien la abrió
    if (!registro.cuentaEnUso) registro.papel = AL.RUTAS[pedido.ruta];
    abrirLista(r.listaId);
    cambiarHash('lista');
    irAPantalla('lista', true);
    const def = r.listasCreadas.at(-1);
    const creada = `Se creó la ${nombrarEnFrase(def.nombre)}, ${obtenerHospitales()[def.hospitalId].nombre}.`;
    I.mostrarAvisoBreve(pedido.ruta === 'A' ? `${creada}${ingreso}`
      : `${creada} Queda esperando que la acepte: el aviso le llega a su correo (en la maqueta no se envía nada).`);
  }

  // datos = { correo, codigo, huella, registro, declaro } (la huella, nunca el texto: A1). La prueba empieza hoy (D-129).
  // loop_035, R-5 (§7.4): quien acepta es la persona que mira, nunca lo que diga la vista
  function aceptarLista(datos) {
    const def = obtenerDefinicionLista();
    const antes = obtenerCuentas()[def.titularId];
    const falta = AL.describirFaltaAceptar(antes);
    const r = AL.aceptarLista({ catalogos: armarCatalogosAlta(), cuentas: registro.cuentas, listasCreadas: registro.listasCreadas, listas: registro.listas,
      pruebas: registro.pruebas, planes: registro.planes }, def.id, Object.assign({}, datos, { quienAceptaId: obtenerPersona().cuentaId }), HOY, new Date(), REGLAS_CUENTA);
    Object.assign(registro, { listasCreadas: r.listasCreadas, pruebas: r.pruebas });
    registro.listas[def.id] = r.lista;
    // §4.2 (C-7): la cuenta del titular ya tiene su registro profesional (guardarCuentas lo pone en la unión): se pide con ella
    registro.cuentas = r.cuentas;
    const ingreso = pedirIngresoSiFalta(def.hospitalId, def.titularId);
    guardarCuentas(r.cuentas);
    // §4.4 (D-108 (4)): lo que cambió en su cuenta queda en su auditoría
    const firma = { cuentaId: def.titularId, papel: 'cuenta', nombre: antes.nombre, cuando: R.convertirMomentoATexto(new Date()) };
    anotarAuditoriaCuenta([falta.correo ? 'Confirmó su correo.' : null, falta.contrasena ? 'Creó su contraseña.' : null]
      .filter(Boolean).map((que) => Object.assign({ que }, firma)));
    repintarTodo();
    cambiarHash('lista');
    irAPantalla('lista', true);
    I.mostrarAvisoBreve(`Aceptó la lista: queda a su cargo.${r.decision.abre ? ` Hoy empieza su prueba gratis de ${armarReglasPlan(def.id).diasPrueba} días.` : ''}${ingreso}`);
  }

  // loop_035 (§3.2; D-113 (4)): «Entendido» cierra el aviso único «Desde el …, las tablas y ajustes los mantiene …» de la
  // lista abierta (se reemplaza la definición: lo anterior no se edita); no vuelve a salir
  function cerrarAvisoContrato() {
    const id = registro.listaActiva;
    registro.listasCreadas = registro.listasCreadas.map((l) => (l.id === id && l.confirmacion && l.confirmacion.avisoCerradoEl === null
      ? Object.assign({}, l, { confirmacion: Object.assign({}, l.confirmacion, { avisoCerradoEl: aTexto(HOY) }) }) : l));
    guardarRegistro();
    repintarTodo();
  }

  // «Reenviar aviso al tratante» (§5.4): una vez por día; el correo del titular se muestra enmascarado (A7)
  function reenviarAviso() {
    const def = obtenerDefinicionLista();
    registro.listasCreadas = AL.reenviarAviso(registro.listasCreadas, def.id, obtenerPersona().cuentaId, HOY, REGLAS_CUENTA);
    guardarRegistro();
    repintarTodo();
    const titular = obtenerCuentas()[def.titularId];
    I.mostrarAvisoBreve(`Se reenvió el aviso a ${titular.nombre}${titular.correo ? ` (${CU.enmascararCorreo(titular.correo)})` : ''}. En la maqueta no se envía nada.`);
  }

  // Simulador de la maqueta (§5.4): la espera empezó hace el plazo, así la lista abierta se ve cerrada hoy
  function simularEsperaVencida() {
    if (estaEnModoEquipoQuiro()) return;
    registro.listasCreadas = AL.simularEsperaVencida(registro.listasCreadas, registro.listaActiva, HOY, REGLAS_CUENTA);
    guardarRegistro();
    repintarTodo();
    I.mostrarAvisoBreve(`Simulación: ${D.SIMULACION_ESPERA_VENCIDA.rotulo(REGLAS_CUENTA)}. La lista se cerró.`);
  }

  const buscarParametroQuiro = (id) => D.PARAMETROS_QUIRO.find((d) => d.id === id);

  // ---------- loop_040, tanda 2c (DISENO_CATALOGO_IDIOMA_REPORTES.md §4, §5.1, §5.2; P3): el catálogo de suscripción ----------
  // El precio de «Mi plan» es el de Pro al mes, con los impuestos del país que paga un plan. Hoy la maqueta no tiene datos de factura ni país de la
  // cuenta (loop_041, loop_042): rige el predeterminado del catálogo. Es el mismo para toda cuenta (P3: el precio por tratante quedó como historial).
  const PLAN_DEL_TRATANTE = 'pro';
  const PERIODO_DE_MI_PLAN = 'mensual';
  const obtenerCatalogoSuscripcion = () => CS.unirCatalogo(D.CATALOGO_SUSCRIPCION_DE_FABRICA, registro.catalogoSuscripcion, { monedas: D.MONEDAS, planes: D.PLANES });

  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §3): el contexto con el que identidad_paciente.js decide y dice la identidad del paciente
  // (el documento de cada país sale del catálogo; la edad, del hoy de la maqueta)
  function obtenerContextoIdentidad() {
    return { catalogo: obtenerCatalogoSuscripcion(), paises: D.PAISES_IDENTIDAD, hoy: HOY, ajustes: AJ };
  }

  function describirPrecio() {
    const catalogo = obtenerCatalogoSuscripcion();
    const paisId = CS.elegirPaisDeImpuestos({ que: 'plan', datosFactura: null, paisCuenta: null, catalogo, fecha: HOY });
    return CS.describirPrecio({ precio: CS.buscarPrecio(catalogo, { planId: PLAN_DEL_TRATANTE, paisId, periodo: PERIODO_DE_MI_PLAN, fecha: HOY }),
      impuestos: CS.listarImpuestos(catalogo, paisId, HOY), periodo: PERIODO_DE_MI_PLAN });
  }

  // Cambiar algo del catálogo = agregar una versión con la regla de catalogo_suscripcion.js, que pide el permiso del equipo primero (S1) y lanza sin
  // tocar nada; solo si escribe, se guarda.
  function armarContextoCatalogo() {
    return { fabrica: D.CATALOGO_SUSCRIPCION_DE_FABRICA, guardado: registro.catalogoSuscripcion, monedas: D.MONEDAS, planes: D.PLANES, reglas: D.REGLAS_QUIRO };
  }
  function escribirCatalogo(escritura, datos) {
    const r = escritura(armarContextoCatalogo(), datos, obtenerPersona(), new Date());
    registro.catalogoSuscripcion = r.catalogoGuardado;
    guardarRegistro();
    return r;
  }
  // tanda 2d (§7.2, §7.3; §19, C-15): «Planes y precios» y «Países e impuestos» leen, validan sin efectos (D-126) y escriben con la misma regla,
  // que también pide el permiso del equipo al validar. Funciones (no constantes): el contexto de las vistas las nombra antes de llegar aquí (ctx-G1).
  function validarEnCatalogo(validar, datos) {
    return validar(armarContextoCatalogo(), datos, obtenerPersona(), HOY);
  }
  function conPlanDelTratante(datos) {
    return Object.assign({}, datos, { planId: PLAN_DEL_TRATANTE });
  }
  // Cada país con los impuestos que cobra hoy (la fila dice «más IVA»); los días de la prueba son los que rigen para todos
  function armarPlanesYPrecios() {
    const catalogo = obtenerCatalogoSuscripcion();
    const planes = CS.armarPlanesYPrecios(catalogo, HOY, obtenerDiasPrueba());
    const filas = planes.pro.filas.map((f) => Object.assign({}, f, { impuestos: CS.listarImpuestos(catalogo, f.pais.paisId, HOY) }));
    return Object.assign({}, planes, { pro: Object.assign({}, planes.pro, { filas }) });
  }
  function armarPaisesEImpuestos() {
    return CS.armarPaisesEImpuestos(obtenerCatalogoSuscripcion(), HOY);
  }
  function validarPrecio(datos) {
    return validarEnCatalogo(CS.validarVersionPrecio, conPlanDelTratante(datos));
  }
  function cambiarPrecio(datos) {
    return escribirCatalogo(CS.agregarVersionPrecio, conPlanDelTratante(datos));
  }
  function validarPaisNuevo(datos) {
    return validarEnCatalogo(CS.validarPaisNuevo, datos);
  }
  function agregarPais(datos) {
    return escribirCatalogo(CS.agregarPais, datos);
  }
  function validarCambioPais(datos) {
    return validarEnCatalogo(CS.validarCambioPais, datos);
  }
  function cambiarDatosPais(datos) {
    return escribirCatalogo(CS.agregarVersionPais, datos);
  }
  function validarImpuestoNuevo(datos) {
    return validarEnCatalogo(CS.validarImpuestoNuevo, datos);
  }
  function agregarImpuesto(datos) {
    return escribirCatalogo(CS.agregarImpuesto, datos);
  }
  function validarCambioTasa(datos) {
    return validarEnCatalogo(CS.validarCambioTasa, datos);
  }
  function cambiarTasa(datos) {
    return escribirCatalogo(CS.agregarVersionTasa, datos);
  }
  function validarDejarDeCobrar(datos) {
    return validarEnCatalogo(CS.validarDejarDeCobrar, datos);
  }
  function dejarDeCobrarImpuesto(datos) {
    return escribirCatalogo(CS.dejarDeCobrarImpuesto, datos);
  }

  // ---------- loop_036, tanda 2f (§5.2, P3; C-46): los días de la prueba que rigen para un titular ----------
  // Con su prueba ya empezada, los de esa prueba (el valor del día en que empezó, en el hospital de su lista, más la extensión);
  // sin ella, los que rigen hoy para ese titular en ese hospital (sin titular conocido, los del hospital o los de todos).
  function obtenerDiasPrueba(cuentaId, hospitalId) {
    const prueba = typeof cuentaId === 'string' && Object.hasOwn(registro.pruebas, cuentaId) ? registro.pruebas[cuentaId] : null;
    if (prueba) return armarReglasPlan(prueba.listaId).diasPrueba;
    return AQ.resolverParametro(buscarParametroQuiro('prueba'), registro.parametrosQuiro, { cuentaId: cuentaId || undefined, hospitalId }, HOY).valor;
  }

  // ---------- loop_036, tanda 2f (§5.5; D-103 (3), D-102 (2), P2): los puestos del equipo y el ingreso a una lista ----------
  // Cada lista con su titular, su hospital, quién la paga y su equipo (la forma que cuenta AQ.contarPuestos)
  function listarListasDelPlan() {
    return listarDefiniciones().map((l) => ({ id: l.id, titularId: l.titularId, hospitalId: l.hospitalId, pagaElHospital: pagaElHospital(l.id),
      equipo: registro.listas[l.id].equipo }));
  }

  const resolverTope = (titularId, hospitalId) => AQ.resolverParametro(buscarParametroQuiro('tope'), registro.parametrosQuiro, { cuentaId: titularId, hospitalId }, HOY).valor;

  // «Mi plan»: «<hospital>: N de M» por hospital con listas que paga el plan del titular («; » entre hospitales), o «Ninguno»
  function describirPuestosPlan(cuentaId) {
    const listas = listarListasDelPlan();
    const hospitales = [...new Set(listas.filter((l) => l.titularId === cuentaId && !l.pagaElHospital).map((l) => l.hospitalId))];
    if (!hospitales.length) return 'Ninguno';
    return hospitales.map((h) => `${obtenerHospitales()[h].nombre}: ${AQ.contarPuestos(listas, cuentaId, h, HOY)} de ${resolverTope(cuentaId, h)}`).join('; ');
  }

  // «Invitar»: la nota de puestos de la lista abierta, solo si el tope aplica (la paga el plan o la prueba de su titular)
  function describirPuestosLista() {
    const def = obtenerDefinicionLista();
    if (pagaElHospital(def.id)) return null;
    return `Puestos del plan en ${obtenerHospitales()[def.hospitalId].nombre}: ${AQ.contarPuestos(listarListasDelPlan(), def.titularId, def.hospitalId, HOY)} de ${resolverTope(def.titularId, def.hospitalId)}.`;
  }

  // Quien entraría sale de la cédula escrita (una cuenta nueva no tiene cuentaId: suma); el papel, del formulario
  function armarIngresoAlEquipo(datos) {
    const def = obtenerDefinicionLista();
    const cuenta = Q.buscarCuentaPorCedula(obtenerCuentas(), R.limpiarTexto((datos || {}).cedula || ''));
    return { parametros: D.PARAMETROS_QUIRO, cambios: registro.parametrosQuiro, hoy: HOY, listas: listarListasDelPlan(),
      lista: { id: def.id, titularId: def.titularId, hospitalId: def.hospitalId, pagaElHospital: pagaElHospital(def.id) },
      nombreTitular: nombreDeCuenta(def.titularId), nombreHospital: obtenerHospitales()[def.hospitalId].nombre,
      cuentaId: cuenta ? cuenta.cuentaId : undefined, papel: (datos || {}).papel };
  }
  // Funciones (no constantes): el contexto de las vistas las nombra antes de llegar aquí (hallado en el navegador, ctx-G1)
  function validarIngresoAlEquipo(datos) {
    return AQ.validarIngresoAlEquipo(armarIngresoAlEquipo(datos));
  }
  function exigirIngresoAlEquipo(datos) {
    AQ.exigirIngresoAlEquipo(armarIngresoAlEquipo(datos));
  }

  // loop_038, tanda 2d (DISENO_HOSPITALES_Y_CLINICAS.md §8.1; D-036-6): el relevo con el tope. Quien sale es el miembro elegido
  // de la lista abierta, según lo guardado (nunca lo que diga la vista); quien llega, como en «Invitar», sale de la cédula escrita.
  function armarRelevoAlEquipo(datos) {
    const def = obtenerDefinicionLista();
    const sale = (registro.listas[def.id].equipo || []).find((m) => m.id === (datos || {}).saleId);
    return Object.assign(armarIngresoAlEquipo(datos), { saleCuentaId: sale ? sale.cuentaId : undefined, nombreSale: sale ? nombreDeCuenta(sale.cuentaId) : undefined });
  }
  function validarRelevoAlEquipo(datos) {
    return AQ.validarRelevoAlEquipo(armarRelevoAlEquipo(datos));
  }
  function exigirRelevoAlEquipo(datos) {
    AQ.exigirRelevoAlEquipo(armarRelevoAlEquipo(datos));
  }

  // ---------- loop_036, tanda 2f (§6; D-111, D-121 (4)): la franja de una lista, en la voz de quien mira ----------
  // → { texto, avisar } o null (la línea de siempre). Los textos y los días son los que rigen hoy (los cambia el equipo de QUIRO).
  function describirFranja(listaId) {
    const def = obtenerDefinicionLista(listaId);
    const plan = obtenerPlanQueRige(def.titularId); // loop_041, tanda 2b: el que rige (un Pro cancelado y vencido, no)
    // loop_041, paso 3b (R-1): la renovación y la cancelación que dice «Mi plan y facturas» del titular (Pro anual, pago en la prueba)
    const delTitular = plan ? obtenerPlanCuenta(def.titularId) : null;
    const renuevaEl = delTitular && delTitular.estado === PC.ESTADOS.pro ? delTitular.renuevaEl : null;
    return FR.describirFranja({ cobertura: obtenerCobertura(def.id), hospital: obtenerHospitales()[def.hospitalId], reglas: D.REGLAS_HOSPITAL, plan,
      renuevaEl, cancelado: Boolean(delTitular) && delTitular.estado === PC.ESTADOS.proCancelado,
      esTitular: obtenerPersona().cuentaId === def.titularId, nombreTitular: nombreDeCuenta(def.titularId) },
    FR.armarParametros(D.PARAMETROS_QUIRO, registro.parametrosQuiro, HOY), HOY);
  }

  // ---------- loop_036, tanda 2f (§5.3; C3, C6, C8): «Ajustes de QUIRO» ----------
  // Las reglas (con su permiso primero) viven en ajustes_quiro.js; aquí se arma el estado vigente, se asigna SOLO lo que devuelven
  // y se dice lo que pasó. Cada una lanza sin tocar nada si quien mira no es el equipo de QUIRO.
  function armarEstadoParametros() {
    return { catalogos: { PARAMETROS_QUIRO: D.PARAMETROS_QUIRO, HOSPITALES: obtenerHospitales(), CUENTAS: D.CUENTAS, LISTAS: listarListasCatalogo() },
      cuentas: registro.cuentas, hospitales: registro.hospitales, listasCreadas: registro.listasCreadas, cargoListas: registro.cargoListas,
      parametrosQuiro: registro.parametrosQuiro, reglas: D.REGLAS_QUIRO, ajustes: AJ };
  }
  function validarCambioQuiro(parametroId, datos) {
    return AQ.validarCambio(armarEstadoParametros(), parametroId, datos, HOY);
  }
  function validarRestablecerQuiro(parametroId, datos) {
    return AQ.validarRestablecer(armarEstadoParametros(), parametroId, datos, HOY);
  }

  function cambiarParametroQuiro(parametroId, datos) {
    const r = AQ.cambiarParametro(armarEstadoParametros(), parametroId, datos, obtenerPersona(), new Date());
    registro.parametrosQuiro = r.parametrosQuiro;
    guardarRegistro();
    const definicion = buscarParametroQuiro(parametroId);
    const e = r.entrada;
    I.mostrarAvisoBreve(r.aplicado ? `Quedó ${definicion.titulo}: ${AQ.formatearValor(definicion, e.valorNuevo)} ${AQ.describirDonde(e.nivel, e.nivelNombre)}.`
      : `No se aplicó: ${e.motivoFreno} Sigue en ${AQ.formatearValor(definicion, e.valorAnterior)}.`);
  }

  function restablecerParametroQuiro(parametroId, datos) {
    const r = AQ.restablecerParametro(armarEstadoParametros(), parametroId, datos, obtenerPersona(), new Date());
    registro.parametrosQuiro = r.parametrosQuiro;
    guardarRegistro();
    const definicion = buscarParametroQuiro(parametroId);
    const e = r.entrada;
    I.mostrarAvisoBreve(`Se restableció ${definicion.titulo} ${AQ.describirDonde(e.nivel, e.nivelNombre)}: vuelve a ${AQ.formatearValor(definicion, e.valorNuevo)}.`);
  }

  // loop_041, tanda 2b (§9): «Contratar plan» (sin pago) salió: lo reemplaza pagarPro, más abajo, que conserva Q4-8

  function simularCobertura(clave) {
    if (estaEnModoEquipoQuiro()) return;
    const def = obtenerDefinicionLista();
    // loop_036, tanda 2e (§5.2): con la prueba que rige para el titular (el rótulo dice «Prueba, día 29»; la clave sigue siendo pruebaDia14)
    const reglas = armarReglasPlan(def.id);
    const r = C.aplicarSimulacion(clave, registro.pruebas, registro.planes, def.titularId, def.id, HOY, reglas, D.SIMULACIONES);
    Object.assign(registro, { pruebas: r.pruebas, planes: r.planes });
    // loop_041, tanda 2b (§8): `cobros` es de cuentas con plan; si la simulación deja al titular sin plan, sus cobros se van (lo guardado sigue valiendo)
    const cobros = Object.assign({}, obtenerCobros());
    if (!Object.hasOwn(r.planes, def.titularId)) delete cobros[def.titularId];
    registro.cobros = cobros;
    guardarRegistro();
    repintarTodo();
    I.mostrarAvisoBreve(`Simulación: ${D.SIMULACIONES[clave].rotulo(reglas)}. ${describirCoberturaLista(def.id).titulo}.`);
  }

  // ---------- Confirmación (lo que no se deshace) ----------
  const confirmacion = I.crearConfirmacion(
    {
      dialogo: nodos.confirmar, fondo: nodos.fondoConfirmar, titulo: $('confirmar-titulo'), texto: $('confirmar-texto'),
      detalle: $('confirmar-detalle'), botonSi: $('boton-confirmar-si'), botonNo: $('boton-confirmar-no'),
    },
    {
      antesDeAbrir: () => { cerrarAyuda(false); ctx.lista.cerrarMenuFila(false); },
      fondoInerte: FONDO_DE_LA_CONFIRMACION,
      alCerrar: () => {
        if (!nodos.ficha.hidden) I.fijarFondoInerte(FONDO_DE_LA_FICHA(), true);
        if (nodos.barra.dataset.abierta === 'true') I.fijarFondoInerte(FONDO_DEL_MENU(), true);
      },
      destinoPorDefecto: () => (!nodos.ficha.hidden ? nodos.ficha : $(`titulo-${vista.pantalla}`)),
    },
  );

  function pedirConfirmacion(opciones) {
    confirmacion.pedir(opciones);
  }

  // ---------- Reiniciar maqueta (decisión 17 de loop_016) ----------
  function reiniciarMaqueta() {
    pedirConfirmacion({
      titulo: '¿Reiniciar la maqueta?',
      texto: 'Se borran los cambios hechos en este navegador y vuelven los datos inventados del inicio.',
      accion: 'Reiniciar',
      alConfirmar: () => {
        // Pedido explícito: la versión vieja que no se pudo abrir deja de protegerse (su respaldo sigue en su clave).
        const viejaRespaldada = almacen.versionViejaProtegida;
        almacen.versionViejaProtegida = false;
        borrarRegistroGuardado();
        borrarSalidaCompartida(); // loop_044, CR-8: la copia «salió» de las pestañas nuevas tampoco sobrevive al reinicio
        registro = usarRegistro(crearRegistroInicial);
        ctx.ficha.cerrar(false);
        Object.assign(vista, { texto: '', filtro: 'todos', desenlace: 'pendientes', listosPrimero: false, fichaModo: null, borradorChequeo: null, borradorDatos: null,
          mes: { anio: HOY.getFullYear(), mes: HOY.getMonth() }, diaElegido: aTexto(HOY),
          hojaPacienteId: null, hojaModo: null, hojaError: null, propuesta: null, tareaAbierta: null });
        ctx.materiales.descartarEdicion();
        if (vista.pantalla === 'materiales') vista.pantalla = 'lista';
        nodos.busqueda.value = '';
        ctx.anotar.reiniciar();
        ctx.equipo.reiniciar();
        ctx.cuenta.reiniciar();
        ctx.ajustes.reiniciar();
        ctx.tablas.reiniciar();
        ctx.alta.reiniciar();
        ctx.entrar.reiniciar(); // loop_041, tanda 2a: lo escrito en «Iniciar sesión» u «Olvidé mi contraseña»
        ctx.portada.reiniciar();
        // loop_041, paso 3b (R-4): sin avisos viejos («Listo: tiene Pro…», «Recibimos su pedido…») sobre los datos del inicio
        ctx.miPlan.reiniciar();
        ctx.descargarDatos.reiniciar();
        ctx.hablemos.reiniciar();
        ctx.agregar.reiniciar();
        ctx.medicos.reiniciar();
        ctx.reportes.reiniciar();
        ctx.administracion.reiniciar();
        ctx.hospitalesQuiro.reiniciar();
        ctx.parametrosQuiro.reiniciar();
        ctx.soporteQuiro.reiniciar();
        ctx.pedidosQuiro.reiniciar();
        ctx.plan.reiniciar();
        // loop_038, paso 4b (Q38-1, C-32): una pantalla del equipo de QUIRO se deja ANTES de repintar; si no, se pintaría
        // (con el contacto de quien pidió, D-139) para el papel del registro nuevo, que no es el equipo
        const equipoQuiro = estaEnModoEquipoQuiro();
        const delEquipoFuera = PANTALLAS_DEL_EQUIPO_QUIRO.includes(vista.pantalla) && !equipoQuiro;
        // loop_038, paso 4c (Q38-5, C-33): la misma fuga con las pantallas del administrador del lugar (como en irAPantalla)
        const administrador = !equipoQuiro && estaEnModoAdministrador();
        const delHospitalFuera = !administrador && PANTALLAS_DEL_HOSPITAL.includes(vista.pantalla);
        if (vista.pantalla === 'alta' || vista.pantalla === 'agregar' || delEquipoFuera || delHospitalFuera) vista.pantalla = 'lista';
        repintarTodo();
        cambiarHash(vista.pantalla);
        irAPantalla(vista.pantalla, false);
        pintarAvisoGuardado();
        I.mostrarAvisoBreve(`La maqueta volvió a los datos inventados del inicio.${viejaRespaldada ? ' El guardado anterior sigue respaldado en este navegador.' : ''}`);
        return $('boton-reiniciar');
      },
    });
  }

  function cambiarPapel(papel) {
    // loop_034 (§2.2; ML11, K5): «Ver como» siempre quita la cuenta en uso, también con el mismo papel, y lo dice
    const dejaCuenta = Boolean(registro.cuentaEnUso);
    // loop_041, tanda 2a (§4.1): desde la zona pública, el papel ya pulsado también entra a la aplicación
    const desdeFuera = vista.pantalla === 'bienvenida' || PANTALLAS_PUBLICAS.includes(vista.pantalla);
    if (!esPapelVerComoValido(papel) || (papel === registro.papel && !dejaCuenta && !desdeFuera)) return;
    const aAdministrador = papel === PAPEL_ADMINISTRADOR;
    // loop_036, tanda 2e (§2.2; D-108 (3)): «Equipo de QUIRO» vale en cualquier hospital (no es un papel de la lista)
    const aEquipo = papel === PAPEL_EQUIPO_QUIRO;
    const hospitalId = obtenerDefinicionLista().hospitalId;
    // loop_035 (§2.3; B7): un botón de administrador forjado en un hospital sin contrato ni piloto no cambia nada
    if (aAdministrador && (!tieneConvenioHoy(hospitalId) || HO.obtenerAdministrador(registro.hospitales, hospitalId) === null)) {
      I.mostrarAvisoBreve(`${obtenerHospitales()[hospitalId].nombre} no tiene contrato ni piloto con QUIRO: no tiene administrador.`);
      return;
    }
    // loop_035, tanda 2e (§5.3): una lista sin tratante a cargo no se ve como tratante hasta que el hospital nombre a uno
    const sinTratante = MH.describirCargo(registro.cargoListas, obtenerDefinicionLista(), HOY, D.REGLAS_HOSPITAL).estado === AL.ESTADOS_CARGO.sinTratante;
    if (papel === 'tratante' && sinTratante) {
      I.mostrarAvisoBreve(`Esta lista no tiene tratante a cargo: no se ve como tratante hasta que ${obtenerHospitales()[hospitalId].nombre} nombre a uno.`);
      return;
    }
    // loop_031 (§5.3): una lista creada sin postgradista no se ve como postgradista
    if (!aAdministrador && !aEquipo && !obtenerPersonasLista()[papel]) {
      I.mostrarAvisoBreve(`Esta lista todavía no tiene ${D.PERSONAS[papel].papelVisible.toLowerCase()}: invítelo en «Equipo» para verla como él.`);
      return;
    }
    const dejaAdministrador = estaEnModoAdministrador();
    const dejaEquipo = estaEnModoEquipoQuiro();
    registro.cuentaEnUso = null;
    registro.papel = papel;
    anotarEleccionPestana(ELECCION_PESTANA.verComo); // loop_041, paso 4b (M4 fila 4; Q-1): «Ver como» pulsado en esta pestaña
    const cambiaModo = aAdministrador || dejaAdministrador || aEquipo || dejaEquipo;
    if (dejaCuenta || cambiaModo) {
      actualizarContexto();
      pintarContexto();
      pintarAnotarSiHayLista();
    }
    ctx.alta.reiniciar();
    ctx.agregar.reiniciar(); // «Agregar lista» es de la persona que la estaba llenando
    ctx.medicos.reiniciar(); // y «Médicos y listas», de quien administra
    ctx.reportes.reiniciar(); // loop_035, tanda 2f: el detalle de «Reportes» se cierra (volver a verlo lo registra otra vez)
    ctx.administracion.reiniciar();
    ctx.hospitalesQuiro.reiniciar(); // loop_036, tanda 2e: un formulario abierto de «Hospitales y clínicas» es del equipo
    ctx.parametrosQuiro.reiniciar(); // tanda 2f: y uno de «Ajustes de QUIRO»
    ctx.soporteQuiro.reiniciar(); // tanda 2g: y la cuenta buscada en «Cuentas y pruebas»
    ctx.pedidosQuiro.reiniciar(); // loop_039, tanda 2e: y lo abierto en «Pedidos» (el contacto de quien pide es del equipo)
    ctx.plan.olvidarSimulacion();
    // loop_035 (§2.3): al entrar como administrador se va a «Médicos y listas» (sin ficha abierta); al salir, a la lista
    // loop_036, tanda 2e (§2.2): al entrar como equipo de QUIRO, a su pantalla de inicio (sin ficha abierta); al salir, a la lista.
    // loop_039, tanda 2e (§7.1): su inicio es «Pedidos»
    if (aAdministrador || aEquipo) ctx.ficha.cerrar(false);
    let destino = null;
    if (aAdministrador) destino = 'medicos';
    else if (aEquipo) destino = INICIO_EQUIPO_QUIRO;
    // loop_041, tanda 2a (§4.1): desde la zona pública o la bienvenida, «Ver como» entra a la aplicación
    else if (dejaAdministrador || dejaEquipo || vista.pantalla === 'agregar' || vista.pantalla === 'bienvenida' || PANTALLAS_PUBLICAS.includes(vista.pantalla)) destino = 'lista';
    if (destino) {
      vista.pantalla = destino;
      cambiarHash(destino);
      irAPantalla(destino, false);
    }
    guardarRegistro();
    pintarPersona();
    if (vista.fichaModo && vista.fichaModo !== 'chequeo') vista.fichaModo = null;
    if (vista.pacienteAbiertoId) ctx.ficha.pintar(obtenerVista(vista.pacienteAbiertoId));
    if (vista.pantalla === 'materiales') Object.assign(vista, { hojaModo: null, hojaError: null, propuesta: null });
    // Lo no guardado de la hoja se firmaría con otro papel: se descarta y se avisa (§3 de la design note de loop_022).
    const hojaDescartada = ctx.materiales.descartarEdicion();
    ctx.equipo.reiniciar();
    ctx.cuenta.reiniciar();
    ctx.ajustes.reiniciar();
    ctx.tablas.reiniciar(); // y al cambiar de papel
    if (vista.pantalla !== 'lista') pintarPantallaActual();
    else ctx.lista.pintar();
    const persona = obtenerPersona();
    const descartada = hojaDescartada ? ' Se descartaron los cambios sin guardar de la hoja de materiales.' : '';
    if (aEquipo) {
      I.mostrarAvisoBreve(`${TEXTO_ENTRA_EQUIPO_QUIRO(persona.nombre)}${descartada}`);
      return;
    }
    // loop_038 (§3.3, L7): solo la primera letra en minúscula («administrador del Hospital General de Ejemplo»)
    I.mostrarAvisoBreve(dejaCuenta || aAdministrador ? `Ve la maqueta como ${persona.nombre} (${nombrarEnFrase(persona.papelVisible)}).${descartada}`
      : `Ahora ve la maqueta como ${persona.nombre}.${descartada}`);
  }

  // ---------- Panel de ayuda (no modal) ----------
  // loop_025: el título puede ser una función y un tema puede traer «contenido» (nodos), como el formato del CSV elegido.
  function pintarAyuda(tema) {
    const texto = TEXTOS_AYUDA[tema];
    nodos.ayudaTitulo.textContent = typeof texto.titulo === 'function' ? texto.titulo() : texto.titulo;
    const parrafos = typeof texto.parrafos === 'function' ? texto.parrafos() : texto.parrafos;
    const contenido = parrafos.map((p) => I.crearElemento('p', { texto: p }));
    if (texto.estados) {
      contenido.push(I.crearElemento('ul', {}, armarEstadosAyuda().map(([estado, frase]) =>
        I.crearElemento('li', {}, [I.crearIconoEstado(estado), I.crearElemento('span', { texto: frase })]))));
    }
    if (texto.contenido) contenido.push(...texto.contenido());
    nodos.ayudaCuerpo.replaceChildren(...contenido);
  }

  // ---------- O4 (loop_025): con la ayuda abierta, el foco nunca queda detrás del panel (WCAG 2.2, 2.4.11) ----------
  // Las regiones que se desplazan reservan abajo el alto del panel (CSS con --alto-ayuda-abierta) y, si el foco cae
  // debajo del panel, se lo sube lo justo.
  function marcarAyudaAbierta() {
    const alto = nodos.ayuda.getBoundingClientRect().height + parseFloat(globalThis.getComputedStyle(nodos.ayuda).bottom || '0');
    document.body.style.setProperty('--alto-ayuda-abierta', `${Math.ceil(alto)}px`);
    document.body.dataset.ayudaAbierta = 'true';
  }

  function desmarcarAyudaAbierta() {
    document.body.style.removeProperty('--alto-ayuda-abierta');
    delete document.body.dataset.ayudaAbierta;
  }

  function apartarFocoDeLaAyuda(evento) {
    const foco = evento.target;
    if (nodos.ayuda.hidden || !(foco instanceof Element) || nodos.ayuda.contains(foco)) return;
    const panel = nodos.ayuda.getBoundingClientRect();
    if (!I.seSolapan(foco.getBoundingClientRect(), panel)) return;
    foco.scrollIntoView({ block: 'nearest' });
    const sobra = foco.getBoundingClientRect().bottom - panel.top;
    if (sobra <= 0 || !I.seSolapan(foco.getBoundingClientRect(), panel)) return;
    const region = foco.closest('.lista, .region-desplazable, .ficha-cuerpo');
    const margen = parseFloat(globalThis.getComputedStyle(document.documentElement).getPropertyValue('--space-sm')) || 0;
    if (region && region.scrollHeight > region.clientHeight) region.scrollBy({ top: sobra + margen });
    else globalThis.scrollBy({ top: sobra + margen });
  }

  // ---------- H-QA4c-5 (loop_025): al recargar con un «#pantalla» el navegador no salta al ancla ----------
  function restablecerDesplazamientoInicial() {
    globalThis.scrollTo(0, 0);
  }

  function marcarBotonesAyuda() {
    document.querySelectorAll('.ayuda[data-ayuda]').forEach((boton) => {
      boton.setAttribute('aria-expanded', boton.dataset.ayuda === vista.ayudaAbierta ? 'true' : 'false');
    });
  }

  function abrirAyuda(tema, origen) {
    if (!Object.hasOwn(TEXTOS_AYUDA, tema)) throw new Error(`No hay ayuda para «${tema}»`);
    focoPrevio.ayuda = origen;
    vista.ayudaAbierta = tema;
    pintarAyuda(tema);
    nodos.ayuda.hidden = false;
    marcarBotonesAyuda();
    marcarAyudaAbierta();
    nodos.ayuda.focus();
  }

  function cerrarAyuda(devolverFoco) {
    if (nodos.ayuda.hidden) return;
    nodos.ayuda.hidden = true;
    vista.ayudaAbierta = null;
    desmarcarAyudaAbierta();
    marcarBotonesAyuda();
    if (devolverFoco && focoPrevio.ayuda && document.contains(focoPrevio.ayuda)) focoPrevio.ayuda.focus();
  }

  function alternarAyuda(boton) {
    if (vista.ayudaAbierta === boton.dataset.ayuda) {
      cerrarAyuda(false);
      return;
    }
    abrirAyuda(boton.dataset.ayuda, boton);
  }

  // ---------- Menú plegable (menos de 1024 px) ----------
  function abrirMenu() {
    focoPrevio.menu = nodos.botonMenu;
    nodos.barra.dataset.abierta = 'true';
    nodos.barra.setAttribute('role', 'dialog');
    nodos.barra.setAttribute('aria-modal', 'true');
    nodos.fondoMenu.hidden = false;
    nodos.botonMenu.setAttribute('aria-expanded', 'true');
    I.fijarFondoInerte(FONDO_DEL_MENU(), true);
    $('boton-cerrar-menu').focus();
  }

  function cerrarMenu(devolverFoco) {
    if (nodos.barra.dataset.abierta !== 'true') return;
    delete nodos.barra.dataset.abierta;
    nodos.barra.removeAttribute('role');
    nodos.barra.removeAttribute('aria-modal');
    nodos.fondoMenu.hidden = true;
    nodos.botonMenu.setAttribute('aria-expanded', 'false');
    I.fijarFondoInerte(FONDO_DEL_MENU(), false);
    if (devolverFoco !== false) nodos.botonMenu.focus();
  }

  // ---------- Foco dentro del diálogo modal abierto (H2 de loop_015) ----------
  function obtenerModalAbierto() {
    if (!nodos.confirmar.hidden) return nodos.confirmar;
    if (!nodos.ficha.hidden) return nodos.ficha;
    if (nodos.barra.dataset.abierta === 'true') return nodos.barra;
    return null;
  }

  function atenderEscape() {
    if (vista.menuFilaId) ctx.lista.cerrarMenuFila(true);
    else if (!nodos.confirmar.hidden) confirmacion.cerrar(false);
    else if (!nodos.ayuda.hidden) cerrarAyuda(true);
    else if (!nodos.ficha.hidden) ctx.ficha.cerrar();
    else cerrarMenu();
  }

  // ---------- Eventos generales ----------
  function conectarEventosGenerales() {
    // Un botón pulsado recibe el foco antes de su acción (Safari no lo hace al hacer clic): así, al cerrar
    // una confirmación o un panel, el foco vuelve justo a donde estaba la persona.
    document.addEventListener('click', (evento) => {
      const boton = evento.target.closest('button');
      if (boton && !boton.disabled && document.activeElement !== boton) boton.focus({ preventScroll: true });
    }, true);
    document.addEventListener('click', (evento) => {
      const botonAyuda = evento.target.closest('.ayuda[data-ayuda]');
      if (botonAyuda) {
        alternarAyuda(botonAyuda);
        return;
      }
      const abrir = evento.target.closest('[data-abrir-ficha]');
      if (abrir) {
        ctx.ficha.abrir(abrir.dataset.abrirFicha, abrir);
        return;
      }
      const abrirHoja = evento.target.closest('[data-abrir-hoja]');
      if (abrirHoja) {
        ctx.materiales.abrir(abrirHoja.dataset.abrirHoja);
        return;
      }
      const irCampo = evento.target.closest('[data-ir-campo]');
      if (irCampo && !nodos.ficha.contains(irCampo)) {
        evento.preventDefault();
        $(irCampo.dataset.irCampo).focus();
        return;
      }
      if (vista.menuFilaId && !evento.target.closest('.fila-menu-zona')) ctx.lista.cerrarMenuFila(false);
      // loop_044, CR-3 (U-10; C-30 de loop_038): «Cambiar de lista» vive en el menú plegado y también lo cierra, como cualquier ítem
      if (evento.target.closest('.nav-item[data-pantalla], #boton-cambiar-lista')) cerrarMenu(false);
    });
    $('ver-como').addEventListener('click', (evento) => {
      const boton = evento.target.closest('[data-papel]');
      if (boton) cambiarPapel(boton.dataset.papel);
    });
    $('boton-reiniciar').addEventListener('click', reiniciarMaqueta);
    // loop_041, tanda 2a (§4.1, §4.6): «Portada» y «Correos de ejemplo» en el aviso de maqueta; «Cerrar sesión» bajo «Mi cuenta»
    $('boton-portada').addEventListener('click', () => {
      cambiarHash('portada');
      irAPantalla('portada', true);
    });
    $('boton-cerrar-sesion').addEventListener('click', cerrarSesion);
    $('boton-confirmar-no').addEventListener('click', () => confirmacion.cerrar(false));
    $('boton-confirmar-si').addEventListener('click', () => confirmacion.cerrar(true));
    nodos.fondoConfirmar.addEventListener('click', () => confirmacion.cerrar(false));
    $('boton-cerrar-ficha').addEventListener('click', () => ctx.ficha.cerrar());
    nodos.fondoFicha.addEventListener('click', () => ctx.ficha.cerrar());
    $('boton-cerrar-ayuda').addEventListener('click', () => cerrarAyuda(true));
    nodos.botonMenu.addEventListener('click', abrirMenu);
    $('boton-cerrar-menu').addEventListener('click', () => cerrarMenu());
    nodos.fondoMenu.addEventListener('click', () => cerrarMenu());
    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') {
        atenderEscape();
        return;
      }
      const modal = obtenerModalAbierto();
      I.retenerFoco(evento, modal, modal === nodos.confirmar || nodos.ayuda.hidden); // la ayuda es no modal: no se retiene
    });
    document.addEventListener('focusin', apartarFocoDeLaAyuda); // O4
    globalThis.addEventListener('resize', () => { if (!nodos.ayuda.hidden) marcarAyudaAbierta(); });
    globalThis.addEventListener('hashchange', () => {
      const nombre = globalThis.location.hash.slice(1);
      if (nombre === hashIgnorado) {
        hashIgnorado = null;
        return;
      }
      if (PANTALLAS.includes(nombre)) irAPantalla(nombre, true);
    });
    globalThis.matchMedia('(min-width: 1024px)').addEventListener('change', (consulta) => {
      if (consulta.matches) cerrarMenu(false);
    });
  }

  // Atajos para revisar la maqueta sin clics (capturas, revisión y guion de prueba):
  // ?filtro=falta&buscar=rodilla&ficha=p4&ayuda=chequeo&menu=1&papel=tratante&desenlace=operados|salidos&orden=listos
  // &editar=chequeo|proponer|dar|devolver|desenlace|llamada|salida|datos&errores=1 (este último: «Guardar» con el formulario vacío)
  // · ?hoja=p4&editar=pedido|devolver|plantilla · #anotar · #calendario · #medicion
  // loop_018: ?lista=l2 (abre la otra lista; queda guardado) · ?abrir=relevo|invitar|modo#equipo · #cuenta
  // · ?ver=cambios|preguntas&ajuste=8.1#ajustes (abre el formulario de ese ajuste, si el papel lo puede cambiar)
  // loop_022: ?ver=tablas&tabla=materiales|cirugias|tiposExamen|motivos|cie&estado=activos|retirados|todos#ajustes
  // loop_032: ?ver=ajustes|cambios&ajuste=6.1#ajustes (tablas fija su estado primero y el segmento elegido pinta después)
  // loop_035 (§2.3; D-106): ?papel=administrador (en un hospital con contrato o piloto) reemplaza al atajo del interruptor
  // ?papel=… (loop_035, §2.3; B7): vale solo un papel de «Ver como» (cualquier otro valor se ignora: queda el papel
  // guardado); un «administrador» en un hospital sin contrato ni piloto se ve como postgradista. Devuelve la pantalla de
  // inicio cuando la dirección no trae «#»: la del modo.
  // loop_036, tanda 2e (§2.2): ?papel=equipoQuiro, en cualquier hospital; su inicio es «Pedidos» (loop_039, tanda 2e, §7.1)
  function elegirPapelInicial(papel) {
    // loop_041, paso 4b (M4 fila 4; Q-1): el atajo es «Ver como» pulsado desde la dirección
    if (esPapelVerComoValido(papel)) {
      registro.papel = papel;
      anotarEleccionPestana(ELECCION_PESTANA.verComo);
    }
    if (estaEnModoEquipoQuiro()) return INICIO_EQUIPO_QUIRO;
    return estaEnModoAdministrador() ? 'medicos' : 'lista';
  }

  function aplicarEstadoInicial() {
    const parametros = new URLSearchParams(globalThis.location.search);
    const lista = parametros.get('lista');
    if (lista && lista !== registro.listaActiva && listarDefiniciones().some((l) => l.id === lista)) {
      registro.listaActiva = lista;
      guardarRegistro(); // el atajo queda guardado, como «Cambiar de lista» (H7 de la revisión)
      repintarTodo();
    }
    // loop_036, tanda 2e (§2.5; C1, lección Q-1 de loop_035): el modo se decide ANTES de cualquier atajo de pacientes, y en el
    // del equipo de QUIRO ninguno se aplica (no simula, no abre fichas ni hojas, no guarda pacientes, no abre formularios)
    const inicio = elegirPapelInicial(parametros.get('papel'));
    const deLaLista = !estaEnModoEquipoQuiro();
    // loop_031: ?simular=pruebaDia14|pruebaVencida|pagoFallidoGracia|soloLectura (como el botón «Simular»; queda guardado)
    // loop_034 (§5.4): ?simular=esperaVencida, solo con la lista abierta esperando a su titular
    const simulacion = parametros.get('simular');
    if (deLaLista && simulacion && Object.hasOwn(D.SIMULACIONES, simulacion) && !pagaElHospital()) simularCobertura(simulacion);
    if (deLaLista && simulacion === D.SIMULACION_ESPERA_VENCIDA.clave && obtenerEspera().estado === AL.ESTADOS_ESPERA.esperando) simularEsperaVencida();
    const filtro = parametros.get('filtro');
    if (filtro && Object.hasOwn(VISTAS.lista.ETIQUETA_FILTRO, filtro)) vista.filtro = filtro;
    const buscar = parametros.get('buscar');
    if (buscar) {
      vista.texto = buscar;
      nodos.busqueda.value = buscar;
    }
    const desenlace = parametros.get('desenlace');
    if (desenlace === 'operados' || desenlace === 'salidos') vista.desenlace = desenlace;
    if (parametros.get('orden') === 'listos') vista.listosPrimero = true;
    actualizarContexto();
    pintarContexto();
    pintarPersona();
    const hash = globalThis.location.hash.slice(1);
    // loop_041, tanda 2a (§4.1): sin «#» ni atajos en la dirección, la portada (o «Mis listas» con una cuenta en uso); con ellos, como antes
    const sinAtajos = hash === '' && globalThis.location.search === '';
    let alAbrir = inicio;
    if (sinAtajos) alAbrir = obtenerCuentaEnUso() ? 'listas' : 'portada';
    irAPantalla(PANTALLAS.includes(hash) ? hash : alAbrir, false);
    const hoja = parametros.get('hoja');
    if (deLaLista && hoja && vistaPacientes.some((p) => p.id === hoja)) {
      Object.assign(vista, { hojaPacienteId: hoja, hojaOrigen: 'lista' });
      cambiarHash('materiales');
      irAPantalla('materiales', false);
      const editarHoja = parametros.get('editar');
      const estadoHoja = (obtenerPaciente(hoja).materiales.hoja || { estado: 'borrador' }).estado;
      const permisos = obtenerPermisos();
      const destinosHoja = { pedido: '#pedido-fecha', devolver: '#hoja-devolver-motivo', plantilla: '#plantilla-nombre' };
      const listaParaPedir = AJ.usaHojaMateriales ? estadoHoja === 'aprobada' : !(obtenerPaciente(hoja).materiales.hoja || {}).pedido;
      const permitidoHoja = { pedido: listaParaPedir && permisos.marcarPedido, devolver: AJ.usaHojaMateriales && estadoHoja === 'revision' && permisos.devolverHoja, plantilla: permisos.guardarPlantilla };
      if (editarHoja && Object.hasOwn(destinosHoja, editarHoja) && permitidoHoja[editarHoja]) ctx.materiales.entrarEnModo(editarHoja, destinosHoja[editarHoja]);
    }
    if (deLaLista && parametros.get('errores') === '1' && vista.pantalla === 'anotar') ctx.anotar.guardarPaciente();
    // loop_035, paso 4b (Q-1; B2, D-107 (4)): quien administra no abre fichas: los pacientes los ve solo en «Reportes»
    // loop_036, tanda 2e (§2.5; C1): el equipo de QUIRO no los ve por ninguna ruta
    const ficha = parametros.get('ficha');
    if (deLaLista && !hoja && ficha && !estaEnModoAdministrador() && vistaPacientes.some((p) => p.id === ficha)) {
      ctx.ficha.abrir(ficha, nodos.grupos.querySelector(`[data-paciente="${ficha}"]`));
      const editar = parametros.get('editar');
      const permisos = obtenerPermisos();
      const evaluado = obtenerVista(ficha);
      const sigue = !evaluado.operadoEl && !evaluado.salidaEl;
      const destinos = { chequeo: 'chq-ex-tomados', proponer: 'ficha-fecha', dar: 'ficha-fecha', devolver: 'devolver-causa', desenlace: 'desenlace-que-0', llamada: 'llamada-dicho-material', salida: 'salida-motivo-0', datos: R.usaLado(AJ) ? 'dat-lado' : 'dat-telefono' };
      const permitido = {
        chequeo: R.puedeAnotarChequeo(evaluado, permisos),
        datos: R.puedeModificarDatosPaciente(evaluado, permisos), proponer: sigue && permisos.proponerFecha, dar: sigue && permisos.darFecha,
        devolver: sigue && permisos.devolverFecha && Boolean(evaluado.quirofano.fecha) && !evaluado.quirofano.aprobada,
        desenlace: sigue && permisos.anotarDesenlace && evaluado.indicadores.quirofano.estado === 'vencido',
        llamada: sigue && permisos.llamarPaciente && evaluado.quirofano.aprobada && evaluado.indicadores.quirofano.estado !== 'vencido',
        salida: sigue && permisos.sacarDeLaLista && !evaluado.quirofano.fecha,
      };
      if (editar && Object.hasOwn(destinos, editar) && permitido[editar]) ctx.ficha.entrarEnModo(editar, destinos[editar]);
    }
    if (deLaLista && vista.pantalla === 'equipo' && parametros.get('abrir')) ctx.equipo.abrirFormulario(parametros.get('abrir'));
    if (deLaLista && vista.pantalla === 'ajustes' && parametros.get('ver') === 'tablas') {
      ctx.tablas.aplicarAtajo({ tabla: parametros.get('tabla'), filtro: parametros.get('estado') });
    }
    if (deLaLista && vista.pantalla === 'ajustes') ctx.ajustes.aplicarAtajo(parametros.get('ver'), parametros.get('ajuste'));
    if (parametros.get('menu') === '1' && globalThis.matchMedia('(max-width: 1023px)').matches) abrirMenu();
    const ayuda = parametros.get('ayuda');
    if (ayuda && Object.hasOwn(TEXTOS_AYUDA, ayuda)) {
      const ambito = nodos.ficha.hidden ? document : nodos.ficha;
      abrirAyuda(ayuda, ambito.querySelector(`.ayuda[data-ayuda="${ayuda}"]`));
    }
  }

  // Un guardado con la forma correcta pero datos que no se pueden leer tampoco deja la maqueta en blanco.
  try {
    actualizarAjustes();
    actualizarContexto();
    evaluarTodos();
    R.calcularRecordatorio(obtenerRegistroLista().ultimaNovedad, HOY, obtenerRegistroLista().recordatorioCerradoEl, AJ);
  } catch (error) {
    almacen.descartado = true;
    borrarRegistroGuardadoConRespaldo();
    registro = usarRegistro(crearRegistroInicial);
    actualizarAjustes();
    actualizarContexto();
    evaluarTodos();
  }
  vista.borradorAnotar = ctx.anotar.crearBorrador();
  pintarContexto();
  pintarAvisoGuardado();
  pintarAnotarSiHayLista();
  ctx.lista.conectarEventos();
  ctx.anotar.conectarEventos();
  ctx.ficha.conectarEventos();
  ctx.calendario.conectarEventos();
  ctx.materiales.conectarEventos();
  ctx.cuenta.conectarEventos();
  ctx.seguridad.conectarEventos();
  ctx.susPedidos.conectarEventos();
  ctx.equipo.conectarEventos();
  ctx.ajustes.conectarEventos();
  ctx.tablas.conectarEventos();
  ctx.alta.conectarEventos();
  ctx.plan.conectarEventos();
  ctx.misListas.conectarEventos();
  ctx.agregar.conectarEventos();
  ctx.medicos.conectarEventos();
  ctx.reportes.conectarEventos();
  ctx.administracion.conectarEventos();
  ctx.formatoImpresion.conectarEventos();
  ctx.hospitalesQuiro.conectarEventos();
  ctx.parametrosQuiro.conectarEventos();
  ctx.catalogoQuiro.conectarEventos(); // loop_040, tanda 2d: sus clics y envíos, en la misma pantalla
  ctx.reportesQuiro.conectarEventos(); // loop_040, tanda 2f: los de «Reportes», también en «Ajustes de QUIRO»
  ctx.soporteQuiro.conectarEventos();
  ctx.pedidosQuiro.conectarEventos();
  ctx.portada.conectarEventos();
  ctx.entrar.conectarEventos();
  ctx.bienvenida.conectarEventos();
  ctx.correosEjemplo.conectarEventos();
  // loop_041, tanda 2b: sus clics, cambios y envíos
  ctx.miPlan.conectarEventos();
  ctx.descargarDatos.conectarEventos();
  ctx.hablemos.conectarEventos();
  conectarEventosGenerales();
  aplicarEstadoInicial();
  restablecerDesplazamientoInicial();
  globalThis.addEventListener('load', restablecerDesplazamientoInicial);
  if (almacen.versionViejaProtegida) {
    I.mostrarAvisoBreve('El guardado anterior no se pudo abrir: quedó intacto y respaldado en este navegador. Ve los datos inventados y los cambios no se guardan hasta «Reiniciar maqueta».');
  } else if (almacen.reinicioPorIdentidad) {
    // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §6): lo guardado tenía pacientes con cédula y edad
    I.mostrarAvisoBreve(AVISO_REINICIO_POR_IDENTIDAD);
  } else if (almacen.descartado) I.mostrarAvisoBreve('El guardado de este navegador no se pudo leer: volvieron los datos inventados del inicio.');
  document.documentElement.dataset.maqueta = 'lista';
})();
