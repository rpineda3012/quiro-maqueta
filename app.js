'use strict';
// Arranque de la maqueta: registro (datos inventados y guardado en el navegador), estado de la interfaz,
// persona y firma, navegación entre pantallas, ayuda, menú plegable, confirmación y atajos de URL.
// Piezas comunes: interfaz.js · pantallas: vista_*.js · reglas: estado.js, reglas.js, materiales.js,
// medicion.js, ajustes.js, equipo.js, tablas_referencia.js, plantillas_hospital.js, lector_csv.js y buscador_cie.js ·
// guardado: guardado.js (versión 7 desde loop_031, que abre la 6, la 5 y la 4 sin pérdida) · datos: datos.js.
// loop_031: alta por dos rutas (alta.js, vista_alta.js) y cobertura de cada lista (cobertura.js, vista_plan.js).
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
  };
  if (!E || !R || !D || !M || !MED || !A || !Q || !T || !P || !G || !CSV || !CIE || !C || !AL || !globalThis.QuiroInterfaz || !globalThis.QuiroVistaPlantillas || Object.values(VISTAS).some((v) => !v)) {
    throw new Error('La maqueta necesita estado.js, reglas.js, materiales.js, medicion.js, ajustes.js, equipo.js, buscador_cie.js, tablas_referencia.js, plantillas_hospital.js, lector_csv.js, guardado.js, datos.js, interfaz.js y las vistas cargados antes de app.js');
  }

  // Ajustes que rigen en la lista abierta (decisión 9 de loop_018). Es SIEMPRE el mismo objeto: las vistas lo reciben
  // una vez y leen sus valores al pintar; al cambiar de lista o un ajuste se rellena de nuevo (actualizarAjustes).
  const AJ = Object.assign({}, D.AJUSTES_DE_PRUEBA);
  // Guardado (loop_022, decisión 1): la versión, la clave y los validadores viven en guardado.js. La semilla de las tablas
  // de referencia sale de los datos de fábrica (T.armarSemilla); los catálogos validan lo leído del navegador.
  // loop_025: las cirugías de fábrica de cada especialidad, con su especialidad.
  const SEMILLA_TABLAS = T.armarSemilla({ materialesPorCirugia: D.MATERIALES_POR_CIRUGIA, tiposCirugia: T.armarCirugiasSemilla(D.CIRUGIAS_POR_ESPECIALIDAD),
    tiposExamen: D.AUTORIZACIONES_BASE, causas: R.CAUSAS });
  const CATALOGOS_GUARDADO = Object.freeze({ CUENTAS: D.CUENTAS, LISTAS: D.LISTAS, HOSPITALES: D.HOSPITALES, CATALOGO_AJUSTES: D.CATALOGO_AJUSTES, PERSONAS: D.PERSONAS,
    ESPECIALIDADES: D.ESPECIALIDADES });
  const DURACION_AVISO_BREVE_MS = 4000;
  const PANTALLAS = Object.freeze(['lista', 'anotar', 'calendario', 'materiales', 'medicion', 'equipo', 'ajustes', 'cuenta', 'alta']);
  const TITULOS_PANTALLA = Object.freeze({
    lista: 'Lista de espera', anotar: 'Anotar paciente', calendario: 'Calendario del quirófano', materiales: 'Hoja de materiales', medicion: 'Medición',
    equipo: 'Equipo de la lista', ajustes: 'Ajustes', cuenta: 'Mi cuenta', alta: 'Crear cuenta',
  });
  // loop_031 (§2.5): los catálogos con los que alta.js valida y arma una lista nueva
  const CATALOGOS_ALTA = Object.freeze({ CUENTAS: D.CUENTAS, LISTAS: D.LISTAS, HOSPITALES: D.HOSPITALES, ESPECIALIDADES: D.ESPECIALIDADES, CATALOGO_AJUSTES: D.CATALOGO_AJUSTES });
  const PAPELES_FIRMA = Object.freeze({ administrador: 'Administra QUIRO por el hospital', maqueta: 'Maqueta' });
  // loop_031 (§6.1): la causa de «solo para mirar» de D-9 (nadie a cargo); la otra es Q.CAUSA_COBERTURA
  const CAUSA_EQUIPO = 'equipo';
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
        'Es una ayuda de la maqueta, no de QUIRO: le deja probar la lista abierta con el papel de postgradista o con el de tratante.',
        `La lista abierta es ${describirModoLista()}: ${obtenerModo() === 'dirigida'
          ? 'el postgradista propone las fechas y arma la hoja de materiales; el tratante autoriza las fechas, aprueba o devuelve la hoja y aprueba la organización del mes.'
          : 'el postgradista elige y da las fechas; el tratante ve y puede revisar cada elección.'}`,
        'Cada cambio queda firmado con el nombre del papel que esté viendo.',
        'Los cambios quedan guardados solo en este navegador. «Reiniciar maqueta» borra los cambios y vuelve a los datos inventados del inicio.',
      ],
    },
    cedula: {
      titulo: 'Cédula',
      parrafos: [
        `En esta maqueta la cédula lleva ${AJ.digitosCedula} números, sin guiones. Es un valor de prueba: todavía no se decide la regla de ningún país.`,
        'Si la cédula ya está en la lista, QUIRO no anota al paciente dos veces: le dice quién es y le ofrece abrir su ficha.',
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
    cambiarLista: {
      titulo: 'Sus listas',
      parrafos: [
        'La persona de ejemplo está en tres listas: dos en el Hospital General de Ejemplo (Traumatología y Cirugía general) y una en el Hospital Docente de Ejemplo, todos inventados. «Cambiar de lista» abre otra; todo lo que se ve (pacientes, equipo, ajustes) es de la lista abierta.',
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
    equipo: {
      titulo: 'Equipo de la lista',
      parrafos: () => [
        'Todos los del equipo ven a todos: nombre, papel, desde y hasta cuándo, y las bajas con su fecha.',
        `Cada persona entra con su propia cuenta: QUIRO no usa cuentas compartidas, porque así cada anotación queda firmada por quien la hizo. Para un postgradista, el fin se propone a ${AJ.mesesRotacionPropuesta} meses de su inicio y se puede cambiar.`,
        'Dar de baja cierra el acceso de esa persona; no borra nada de lo que anotó.',
        'Quién ve esta lista: solo las personas de «En el equipo». Al dar de baja a alguien, o al terminar su rotación, deja de verla; lo que anotó se queda.',
        'Al invitar a un postgradista se escriben su cédula, su nombre, su teléfono y hasta cuándo rota. Si ya tiene cuenta en QUIRO, se usa la suya: una persona, una sola cuenta. El tratante titular, o quien lleva la lista, puede corregir el nombre y el teléfono de un postgradista; cada uno corrige los suyos en «Mi cuenta».',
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
        '«Compartir el acceso con quien llega» lo hace el tratante titular o quien sale, en un paso: se escribe la cédula de quien llega (con su propia cuenta) y hasta cuándo, y se confirma.',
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
        'En un hospital que adoptó QUIRO, con «Gestionar como el hospital» se cambian y restablecen los ajustes del hospital: antes de guardar, QUIRO dice a qué listas afecta.',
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
    gestionHospital: {
      titulo: 'Gestionar como el hospital',
      parrafos: () => [
        'Es una ayuda de la maqueta, no de QUIRO: en un hospital que adoptó QUIRO, lo del hospital lo cambia quien lo administra. Este interruptor le deja probar esa vista sin salir de su lista.',
        `Encendido, edita las tablas del hospital y cambia o restablece los ajustes del hospital; cada cambio queda firmado por quien administra QUIRO en ${obtenerHospital().nombre}. Lo de la lista se mira, no se cambia. No se guarda: se apaga al cambiar de lista o de papel.`,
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
        'Cada hospital usa una versión. Hoy, CIE-10; la CIE-11 llega con el producto.',
      ],
    },
    cuenta: {
      titulo: 'Mi cuenta',
      parrafos: [
        'Cada persona tiene su cuenta, ligada a su teléfono e identificada por su cédula; el registro profesional es opcional.',
        'Se ve una sesión por tipo de equipo (computador, tablet, teléfono) y se puede cerrar cualquiera. Si se entra desde un equipo nuevo, QUIRO lo avisa. No hay bloqueo automático.',
        'En «Mis acciones» está todo lo que usted firmó, como en el historial de cada paciente.',
      ],
    },
    // ---------- loop_031 (D-95, D-96) ----------
    soloLectura: {
      titulo: 'Lista en solo lectura',
      parrafos: () => [
        'Una lista la cubre el hospital con contrato, el plan de su tratante titular o la prueba gratis del titular. Cuando nada la cubre (terminó la prueba, o pasaron los días de gracia de un pago fallido), queda en solo lectura.',
        `En solo lectura se ve todo y nada se borra: los pacientes no pierden su lugar. No se anota ni se cambia nada hasta que el titular contrate el plan o el hospital la cubra con un contrato. Tras un pago fallido hay ${D.REGLAS_PLAN.diasGracia} días de gracia.`,
        'Pregunta para la prueba: ¿qué esperaría que pase con su lista cuando termina la prueba?',
      ],
    },
    miPlan: {
      titulo: 'Mi plan',
      parrafos: () => [
        `La prueba gratis dura ${D.REGLAS_PLAN.diasPrueba} días y es una sola por tratante titular. La paga el profesional o el hospital, nunca el paciente.`,
        'El plan del tratante cubre todas sus listas de hospitales sin contrato, e incluye puestos para su equipo. La maqueta no cobra ni pide datos de pago; el precio está por definir.',
        'Pregunta para la prueba: en su servicio, ¿quién crearía la lista: el tratante o la postgradista?',
      ],
    },
  });

  const armarEstadosAyuda = () => [
    ['listo', 'Listo: está vigente o ya está resuelto.'],
    ['caduca', `Caduca pronto: vence en los próximos ${AJ.diasAvisoCaduca} días.`],
    ['falta', 'Vencido o Falta: ya venció, no está anotado, no se ha hecho o espera un paso (material pedido que no llega, fecha sin aprobar).'],
  ];

  // ---------- Fechas ----------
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
      cedula: crudo.cedula,
      edad: crudo.edad,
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
  function crearPlantillasHospital() {
    return Object.fromEntries(Object.keys(D.HOSPITALES).map((hid) => [hid, D.PLANTILLAS_HOSPITAL[hid].map((p, i) => ({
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

  // Un registro nuevo y uno migrado siguen el mismo camino: el nuevo de la 5 se pasa a la 6 con él mismo como base, y a la 7.
  function crearRegistroInicial() {
    const v5 = crearRegistroNuevoV5();
    return G.migrarDe6a7(G.migrarDe5a6(v5, v5, CATALOGOS_GUARDADO), crearCoberturaInicial(), CATALOGOS_GUARDADO);
  }

  // ---------- Guardado en el navegador (decisión 17 de loop_016; decisión 1 de loop_022; loop_025) ----------
  // migrado: se abrió un guardado de la versión 4, 5 o 6 y se pasó a la 7 (sin aviso de pérdida: no se pierde nada).
  // versionViejaProtegida: lo leído era de la versión 4, 5 o 6 y no se pudo abrir; quedó respaldado y su clave no se pisa: se
  // trabaja con los datos inventados solo en memoria hasta que la persona pida «Reiniciar maqueta» (H1 de loop_022).
  const almacen = { disponible: true, descartado: false, migrado: false, versionViejaProtegida: false };

  // Un papel viene de la URL o de lo guardado: solo vale si es una clave PROPIA de D.PERSONAS
  // («constructor», «toString» o «__proto__» no lo son; H2 de la revisión de loop_016).
  const esPapelValido = (papel) => typeof papel === 'string' && Object.hasOwn(D.PERSONAS, papel);

  // Antes de cualquier escritura de la versión 7 se guarda aparte el texto de la 4, la 5 o la 6 (revertir = volver a leerlo).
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

  // Lee y valida con guardado.js (abrirGuardado): la 7 válida se usa; la 6, la 5 o la 4 válidas se respaldan y se pasan a
  // la 7; una 4, 5 o 6 que no se puede abrir se respalda y no se pisa (versionViejaProtegida); lo demás (ilegible, una 7
  // inválida o de otra versión) se descarta con el aviso de siempre y vuelven los datos inventados.
  function leerRegistroGuardado() {
    let texto = null;
    try {
      texto = globalThis.localStorage.getItem(G.CLAVE);
    } catch (error) {
      almacen.disponible = false;
      return null;
    }
    const lectura = G.abrirGuardado(texto, SEMILLA_TABLAS, CATALOGOS_GUARDADO, crearRegistroNuevoV5, crearCoberturaInicial);
    const respaldos = [[G.CLAVE_RESPALDO_V4, lectura.respaldoV4], [G.CLAVE_RESPALDO_V5, lectura.respaldoV5], [G.CLAVE_RESPALDO_V6, lectura.respaldoV6]]
      .filter(([, t]) => t !== null);
    const respaldada = respaldos.length > 0 && respaldos.every(([clave, t]) => guardarRespaldo(clave, t));
    // H-QA4-5: lo descartado que no es una 4 o una 5 se guarda aparte antes de la primera escritura; si no se puede,
    // guardarRespaldo apaga el guardado y nada se pisa.
    if (lectura.respaldoDescartado !== null) guardarRespaldo(G.CLAVE_RESPALDO_DESCARTADO, lectura.respaldoDescartado);
    if (lectura.descartado) {
      almacen.descartado = true; // se avisa al pintar: vuelven los datos inventados
      almacen.versionViejaProtegida = respaldos.length > 0;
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
  const listarDefiniciones = () => [...D.LISTAS, ...registro.listasCreadas];
  // Se lee sola (sin listarDefiniciones): las pruebas de loop_028 la aíslan con un registro de prueba sin listas creadas
  const obtenerDefinicionLista = (id) => [...D.LISTAS, ...(registro.listasCreadas || [])].find((l) => l.id === (id || registro.listaActiva));
  const obtenerHospital = () => D.HOSPITALES[obtenerDefinicionLista().hospitalId];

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

  function actualizarContexto() {
    const l = obtenerDefinicionLista();
    Object.assign(D.CONTEXTO, {
      hospital: obtenerHospital().nombre, servicio: D.ESPECIALIDADES[l.especialidadId], lista: l.nombre, tratante: nombreDeCuenta(l.titularId), modo: obtenerModo(),
    });
  }

  // ---------- Persona, permisos y firma ----------
  // loop_031 (§5.3): las personas de «Ver como» de una lista creada se derivan de su equipo; si el papel pedido no tiene a
  // nadie (lista sin postgradista), se ve con el otro papel: nunca una persona sin cuenta.
  const obtenerPersonasLista = (id) => AL.derivarPersonas(obtenerDefinicionLista(id), registro.listas[id || registro.listaActiva].equipo, HOY);
  const OTRO_PAPEL = Object.freeze({ postgradista: 'tratante', tratante: 'postgradista' });

  function obtenerPersona() {
    const pedido = esPapelValido(registro.papel) ? registro.papel : 'postgradista';
    const personas = obtenerPersonasLista();
    const papel = personas[pedido] ? pedido : OTRO_PAPEL[pedido];
    return crearFirmante(personas[papel], papel);
  }

  const obtenerEquipo = () => obtenerRegistroLista().equipo;
  // loop_031 (P-9): los equipos de todas las listas dicen quién es postgradista (no puede ser titular en la ruta B)
  const listarEquipos = () => Object.values(registro.listas).map((l) => l.equipo);

  // ---------- loop_031 (§4, §6.1): cobertura de una lista y acceso efectivo (equipo o cobertura) ----------
  function obtenerCobertura(listaId) {
    const def = obtenerDefinicionLista(listaId);
    const delTitular = (mapa) => (Object.hasOwn(mapa, def.titularId) ? mapa[def.titularId] : null);
    return C.calcularCobertura({ hospital: D.HOSPITALES[def.hospitalId], prueba: delTitular(registro.pruebas), plan: delTitular(registro.planes) }, HOY, D.REGLAS_PLAN);
  }

  // Las palabras de la cobertura, en la voz de quien mira (el titular o los demás)
  function describirCoberturaLista(listaId, cuentaId) {
    const def = obtenerDefinicionLista(listaId);
    const mira = cuentaId || obtenerPersona().cuentaId;
    return C.describirCobertura(obtenerCobertura(def.id), { nombreHospital: D.HOSPITALES[def.hospitalId].nombre, nombreTitular: nombreDeCuenta(def.titularId),
      esTitular: mira === def.titularId, reglas: D.REGLAS_PLAN });
  }

  // Si las dos causas están, gana la cobertura: que alguien reciba la lista no la saca de solo lectura (la salida es el plan).
  function obtenerAcceso() {
    const equipo = Q.calcularAccesoLista(obtenerEquipo(), obtenerModo(), HOY);
    const cobertura = obtenerCobertura(registro.listaActiva);
    let causa = null;
    if (cobertura.soloLectura) causa = Q.CAUSA_COBERTURA;
    else if (equipo.soloMirar) causa = CAUSA_EQUIPO;
    return Object.assign({}, equipo, { soloMirar: causa !== null, causa, cobertura });
  }

  // Quién está mirando, para las reglas de ajustes y de equipo.
  function obtenerQuien() {
    const persona = obtenerPersona();
    const acceso = obtenerAcceso();
    return {
      cuentaId: persona.cuentaId, papel: persona.papel, nombre: persona.nombre,
      esTitular: persona.cuentaId === obtenerDefinicionLista().titularId,
      esResponsable: Boolean(acceso.responsable && acceso.responsable.cuentaId === persona.cuentaId),
      hospitalAdopto: obtenerHospital().adoptoQuiro,
      soloMirar: acceso.soloMirar,
      causaSoloMirar: acceso.causa,
      motivoSoloMirar: acceso.causa === Q.CAUSA_COBERTURA ? C.TEXTO_SOLO_LECTURA : null,
      cobertura: acceso.cobertura,
      miembro: obtenerEquipo().find((m) => m.cuentaId === persona.cuentaId && Q.estaActivo(m, HOY)) || null,
    };
  }

  // Una lista solo para mirar no deja anotar ni cambiar nada (D-9): todos los permisos en falso.
  function obtenerPermisos() {
    const permisos = R.obtenerPermisos(registro.papel, obtenerModo());
    if (!obtenerAcceso().soloMirar) return permisos;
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
    const visibles = { cirugias: obtenerTablasCompletas('cirugias'), tiposExamen: obtenerTablas('tiposExamen') };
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

  const vista = {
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
    guardarRegistro, guardarYRepintar, cambiarHash, irAPantalla, pedirConfirmacion, cerrarAyuda,
    mostrarAvisoBreve: I.mostrarAvisoBreve, FONDO_DE_LA_FICHA,
    // loop_018
    obtenerDefinicionLista, obtenerHospital, obtenerLugar, obtenerNombresNivel, obtenerValoresAjustes, obtenerModo, describirAjuste,
    describirModoLista, obtenerQuien, obtenerEquipo, obtenerAcceso, firmarEquipo, registrarCambioAjuste, nombreDeCuenta, cambiarDeLista,
    repintarTodo, crearFirmante,
    // loop_022
    obtenerTablas, obtenerTablasHospital, obtenerMotivos, contarUsos, obtenerChoques, registrarCambioTabla,
    // loop_025
    P, obtenerTablasCompletas, obtenerTablaPlantillas, registrarCambioPlantillas,
    // loop_027
    obtenerCuentas, guardarCuentas, anotarCambioDeCuenta,
    // loop_031
    C, AL, catalogosAlta: CATALOGOS_ALTA, listarDefiniciones, listarEquipos, obtenerCobertura, describirCoberturaLista, registrarAlta, aceptarLista, contratarPlan, simularCobertura,
  };
  ctx.lista = VISTAS.lista.crear(ctx);
  ctx.anotar = VISTAS.anotar.crear(ctx);
  ctx.ficha = VISTAS.ficha.crear(ctx);
  ctx.calendario = VISTAS.calendario.crear(ctx);
  ctx.desenlace = VISTAS.desenlace.crear(ctx);
  ctx.llamada = VISTAS.llamada.crear(ctx);
  ctx.materiales = VISTAS.materiales.crear(ctx);
  ctx.medicion = VISTAS.medicion.crear(ctx);
  ctx.cuenta = VISTAS.cuenta.crear(ctx);
  ctx.equipo = VISTAS.equipo.crear(ctx);
  ctx.tablas = VISTAS.tablas.crear(ctx);
  ctx.ajustes = VISTAS.ajustes.crear(ctx);
  ctx.alta = VISTAS.alta.crear(ctx);
  ctx.plan = VISTAS.plan.crear(ctx);

  // ---------- Contexto, persona y aviso de maqueta ----------
  function pintarContexto() {
    document.querySelectorAll('[data-contexto]').forEach((nodo) => {
      nodo.textContent = D.CONTEXTO[nodo.dataset.contexto] || '';
    });
    // El contexto vive una sola vez: en la barra lateral, o en la barra superior cuando está plegada. Con listas
    // en dos hospitales (tres listas desde loop_025), también el hospital (decisión 7 de loop_018).
    $('contexto-movil').textContent = `${D.CONTEXTO.servicio} · ${D.CONTEXTO.tratante} · ${D.CONTEXTO.hospital}`;
    // loop_028: el hospital, en negrita, arriba del contenido de toda pantalla (un tratante trabaja en varios hospitales)
    $('hospital-actual').replaceChildren(I.crearElemento('strong', { texto: D.CONTEXTO.hospital }),
      ` · ${D.CONTEXTO.servicio} · ${D.CONTEXTO.lista}`);
    document.querySelectorAll('[data-icono]').forEach((nodo) => {
      nodo.replaceWith(I.crearIconoEstado(nodo.dataset.icono));
    });
    ctx.cuenta.pintarSelectorLista();
  }

  function pintarPersona() {
    const persona = obtenerPersona();
    $('persona-sesion').textContent = `${persona.nombre} (${persona.papelVisible.toLowerCase()})`;
    document.querySelectorAll('[data-papel]').forEach((boton) => {
      boton.setAttribute('aria-pressed', boton.dataset.papel === registro.papel ? 'true' : 'false');
    });
    pintarSoloMirar();
  }

  // Lista solo para mirar (decisión 4; D-9): aviso fijo arriba en todas las pantallas, con «Pedir el acceso».
  // loop_031 (§6.3): la misma región dice «solo lectura» cuando la causa es la cobertura
  function pintarSoloMirar() {
    const acceso = obtenerAcceso();
    const porCobertura = acceso.causa === Q.CAUSA_COBERTURA;
    document.documentElement.dataset.soloMirar = acceso.soloMirar ? 'true' : 'false';
    const contenido = porCobertura ? ctx.plan.crearAvisoSoloLectura(acceso) : ctx.equipo.crearAvisoSoloMirar(acceso);
    $('aviso-solo-mirar').replaceChildren(...(acceso.soloMirar ? contenido.filter(Boolean) : []));
    $('aviso-solo-mirar').setAttribute('aria-label', porCobertura ? 'Lista en solo lectura' : 'Lista solo para mirar');
    $('aviso-solo-mirar').hidden = !acceso.soloMirar;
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
    alta: () => ctx.alta.pintar(),
  });
  const pintarPantallaActual = () => { if (Object.hasOwn(PINTORES, vista.pantalla)) PINTORES[vista.pantalla](); };

  function irAPantalla(nombre, enfocar) {
    // La hoja de materiales es de un paciente: sin paciente elegido, se vuelve a la lista. En una lista solo para mirar
    // no se anota a nadie (D-9).
    const sinHoja = nombre === 'materiales' && !vista.hojaPacienteId;
    const sinPermiso = nombre === 'anotar' && !obtenerPermisos().anotarPaciente;
    const destino = PANTALLAS.includes(nombre) && !sinHoja && !sinPermiso ? nombre : 'lista';
    ctx.lista.cerrarMenuFila(false);
    cerrarAyuda(false);
    vista.pantalla = destino;
    document.querySelectorAll('.pantalla').forEach((seccion) => { seccion.hidden = seccion.dataset.pantalla !== destino; });
    document.querySelectorAll('.nav-item[data-pantalla]').forEach((enlace) => {
      if (enlace.dataset.pantalla === destino) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    });
    const titulo = destino === 'materiales' && !AJ.usaHojaMateriales ? 'Pedido de materiales' : TITULOS_PANTALLA[destino];
    document.title = `${titulo} · QUIRO (maqueta con datos inventados)`;
    document.documentElement.dataset.pantalla = destino;
    pintarPantallaActual();
    if (enfocar) $(`titulo-${destino}`).focus();
    if (sinPermiso) {
      I.mostrarAvisoBreve(obtenerAcceso().causa === Q.CAUSA_COBERTURA ? 'Esta lista está en solo lectura: no se puede anotar a nadie hasta que vuelva a tener cobertura.'
        : 'Esta lista está solo para mirar: no se puede anotar a nadie hasta que alguien la reciba.');
    }
  }

  function guardarYRepintar() {
    guardarRegistro();
    evaluarTodos();
    pintarSoloMirar();
    if (vista.pantalla !== 'materiales') pintarPantallaActual();
    if (vista.pacienteAbiertoId) ctx.ficha.pintar(obtenerVista(vista.pacienteAbiertoId));
  }

  // Tras cambiar de lista, un ajuste o el modo: todo lo que depende de la lista abierta se vuelve a leer y a pintar.
  function repintarTodo() {
    actualizarAjustes();
    actualizarContexto();
    evaluarTodos();
    pintarContexto();
    pintarPersona();
    ctx.anotar.pintar();
    if (vista.pacienteAbiertoId) ctx.ficha.pintar(obtenerVista(vista.pacienteAbiertoId));
    pintarPantallaActual();
  }

  // ---------- Cambiar de lista (decisión 7 de loop_018) ----------
  // Un paciente a medio anotar es de la lista abierta: al cambiar de lista se descarta, y se pregunta antes (WCAG 3.3.7).
  const hayPacienteAMedias = () => Object.values(vista.borradorAnotar || {}).some((v) => typeof v === 'string' && v.trim() !== '');

  // H3 de loop_028: cada lista se nombra con su hospital (un tratante trabaja en varios). «Lista de…» → «lista de… (Hospital)».
  function nombrarListaConHospital(lista) {
    return `${lista.nombre.charAt(0).toLowerCase()}${lista.nombre.slice(1)} (${D.HOSPITALES[lista.hospitalId].nombre})`;
  }

  function cambiarDeLista(id, origen) {
    if (!obtenerDefinicionLista(id) || id === registro.listaActiva) return;
    if (hayPacienteAMedias()) {
      pedirConfirmacion({
        titulo: '¿Cambiar de lista?',
        texto: `Tiene un paciente a medio anotar en la ${nombrarListaConHospital(obtenerDefinicionLista())}. Si pasa a la ${nombrarListaConHospital(obtenerDefinicionLista(id))}, lo escrito se descarta.`,
        accion: 'Cambiar de lista',
        alConfirmar: () => {
          vista.borradorAnotar = null;
          abrirLista(id);
          return origen && document.contains(origen) ? origen : $(`titulo-${vista.pantalla}`);
        },
      });
      return;
    }
    abrirLista(id);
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
    const papelCambiado = !obtenerPersonasLista()[registro.papel];
    if (papelCambiado) registro.papel = OTRO_PAPEL[registro.papel];
    guardarRegistro();
    ctx.anotar.reiniciar();
    ctx.ajustes.reiniciar(); // loop_032 Q4-1: un formulario abierto de Ajustes es de la lista que se deja
    ctx.tablas.reiniciar(); // «Gestionar como el hospital» se apaga al cambiar de lista
    ctx.plan.olvidarSimulacion();
    repintarTodo();
    cambiarHash(vista.pantalla);
    irAPantalla(vista.pantalla, false);
    I.mostrarAvisoBreve(`Abrió la ${obtenerDefinicionLista().nombre.charAt(0).toLowerCase()}${obtenerDefinicionLista().nombre.slice(1)}, ${obtenerHospital().nombre}.${hojaDescartada ? ' Se descartaron los cambios sin guardar de la hoja de materiales.' : ''}${papelCambiado ? ` La ve como ${obtenerPersona().nombre}: esta lista todavía no tiene ${D.PERSONAS[OTRO_PAPEL[registro.papel]].papelVisible.toLowerCase()}.` : ''}`);
  }

  // ---------- loop_031: alta, aceptar la lista, contratar el plan y simular (§5.4, punto 6) ----------
  // Cada una llama a la función pura, asigna el resultado al registro, guarda y repinta.
  function registrarAlta(datos) {
    const r = AL.registrarAlta({ catalogos: CATALOGOS_ALTA, cuentas: registro.cuentas, listasCreadas: registro.listasCreadas, pruebas: registro.pruebas,
      planes: registro.planes, cambiosAjustes: registro.cambiosAjustes, sesiones: registro.sesiones, equipos: listarEquipos() }, datos, HOY, new Date(), AJ, D.REGLAS_PLAN);
    Object.assign(registro, { listasCreadas: r.listasCreadas, pruebas: r.pruebas, cambiosAjustes: r.cambiosAjustes, sesiones: r.sesiones });
    registro.listas[r.listaId] = r.lista;
    guardarCuentas(r.cuentas);
    registro.papel = r.papel;
    abrirLista(r.listaId);
    cambiarHash('lista');
    irAPantalla('lista', true);
    I.mostrarAvisoBreve(`Se creó su cuenta y la ${r.listasCreadas.at(-1).nombre.charAt(0).toLowerCase()}${r.listasCreadas.at(-1).nombre.slice(1)}, ${obtenerHospital().nombre}.`);
  }

  function aceptarLista(datos) {
    const r = AL.aceptarLista({ catalogos: CATALOGOS_ALTA, cuentas: registro.cuentas, listasCreadas: registro.listasCreadas, listas: registro.listas },
      registro.listaActiva, datos, HOY, new Date(), D.REGLAS_PLAN);
    registro.listasCreadas = r.listasCreadas;
    registro.listas[registro.listaActiva] = r.lista;
    guardarCuentas(r.cuentas);
    repintarTodo();
    cambiarHash('lista');
    irAPantalla('lista', true);
    I.mostrarAvisoBreve('Aceptó la lista: queda a su cargo.');
  }

  function contratarPlan() {
    registro.planes = C.contratarPlan(registro.planes, obtenerPersona().cuentaId, HOY);
    guardarRegistro();
    repintarTodo();
    // Q4-8: si la lista abierta sigue bloqueada por otra causa (su equipo, D-9), el aviso no promete que ya se puede cambiar
    I.mostrarAvisoBreve(obtenerAcceso().soloMirar
      ? 'Su plan quedó vigente. Esta lista sigue solo para mirar por otra causa: lo explica el aviso de arriba.'
      : 'Su plan quedó vigente: sus listas vuelven a cambiar datos.');
  }

  function simularCobertura(clave) {
    const def = obtenerDefinicionLista();
    const r = C.aplicarSimulacion(clave, registro.pruebas, registro.planes, def.titularId, def.id, HOY, D.REGLAS_PLAN, D.SIMULACIONES);
    Object.assign(registro, { pruebas: r.pruebas, planes: r.planes });
    guardarRegistro();
    repintarTodo();
    I.mostrarAvisoBreve(`Simulación: ${D.SIMULACIONES[clave].rotulo(D.REGLAS_PLAN)}. ${describirCoberturaLista(def.id).titulo}.`);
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
        ctx.plan.reiniciar();
        if (vista.pantalla === 'alta') vista.pantalla = 'lista';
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
    if (!esPapelValido(papel) || papel === registro.papel) return;
    // loop_031 (§5.3): una lista creada sin postgradista no se ve como postgradista
    if (!obtenerPersonasLista()[papel]) {
      I.mostrarAvisoBreve(`Esta lista todavía no tiene ${D.PERSONAS[papel].papelVisible.toLowerCase()}: invítelo en «Equipo» para verla como él.`);
      return;
    }
    registro.papel = papel;
    ctx.alta.reiniciar();
    ctx.plan.olvidarSimulacion();
    if (vista.pantalla === 'alta') {
      vista.pantalla = 'lista';
      cambiarHash('lista');
      irAPantalla('lista', false);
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
    I.mostrarAvisoBreve(`Ahora ve la maqueta como ${obtenerPersona().nombre}.${hojaDescartada ? ' Se descartaron los cambios sin guardar de la hoja de materiales.' : ''}`);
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
    else if (ctx.cuenta.cerrarSelectorLista(true)) return;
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
      if (evento.target.closest('.nav-item[data-pantalla]')) cerrarMenu(false);
    });
    ctx.cuenta.conectarSelectorLista();
    $('ver-como').addEventListener('click', (evento) => {
      const boton = evento.target.closest('[data-papel]');
      if (boton) cambiarPapel(boton.dataset.papel);
    });
    $('boton-reiniciar').addEventListener('click', reiniciarMaqueta);
    $('boton-crear-cuenta').addEventListener('click', () => ctx.alta.abrir('alta')); // loop_031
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
  // loop_022: ?ver=tablas&tabla=materiales|cirugias|tiposExamen|motivos|cie&estado=activos|retirados|todos&gestion=1#ajustes
  // loop_032: ?ver=ajustes|cambios&gestion=1&ajuste=6.1#ajustes (enciende «Gestionar como el hospital» antes de elegir el
  // segmento y abrir el formulario; tablas fija su estado primero y el segmento elegido pinta después: ?ver=tablas da lo mismo)
  function aplicarEstadoInicial() {
    const parametros = new URLSearchParams(globalThis.location.search);
    const lista = parametros.get('lista');
    if (lista && lista !== registro.listaActiva && listarDefiniciones().some((l) => l.id === lista)) {
      registro.listaActiva = lista;
      guardarRegistro(); // el atajo queda guardado, como «Cambiar de lista» (H7 de la revisión)
      repintarTodo();
    }
    // loop_031: ?simular=pruebaDia14|pruebaVencida|pagoFallidoGracia|soloLectura (como el botón «Simular»; queda guardado)
    const simulacion = parametros.get('simular');
    if (simulacion && Object.hasOwn(D.SIMULACIONES, simulacion) && !obtenerHospital().adoptoQuiro) simularCobertura(simulacion);
    const filtro = parametros.get('filtro');
    if (filtro && Object.hasOwn(VISTAS.lista.ETIQUETA_FILTRO, filtro)) vista.filtro = filtro;
    const buscar = parametros.get('buscar');
    if (buscar) {
      vista.texto = buscar;
      nodos.busqueda.value = buscar;
    }
    const papel = parametros.get('papel');
    if (esPapelValido(papel)) registro.papel = papel; // cualquier otro valor se ignora: queda el papel guardado
    const desenlace = parametros.get('desenlace');
    if (desenlace === 'operados' || desenlace === 'salidos') vista.desenlace = desenlace;
    if (parametros.get('orden') === 'listos') vista.listosPrimero = true;
    pintarPersona();
    const hash = globalThis.location.hash.slice(1);
    irAPantalla(PANTALLAS.includes(hash) ? hash : 'lista', false);
    const hoja = parametros.get('hoja');
    if (hoja && vistaPacientes.some((p) => p.id === hoja)) {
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
    if (parametros.get('errores') === '1' && vista.pantalla === 'anotar') ctx.anotar.guardarPaciente();
    const ficha = parametros.get('ficha');
    if (!hoja && ficha && vistaPacientes.some((p) => p.id === ficha)) {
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
    if (vista.pantalla === 'equipo' && parametros.get('abrir')) ctx.equipo.abrirFormulario(parametros.get('abrir'));
    if (vista.pantalla === 'ajustes' && (parametros.get('ver') === 'tablas' || parametros.get('gestion') === '1')) {
      ctx.tablas.aplicarAtajo({ tabla: parametros.get('tabla'), filtro: parametros.get('estado'), gestion: parametros.get('gestion') === '1' });
    }
    if (vista.pantalla === 'ajustes') ctx.ajustes.aplicarAtajo(parametros.get('ver'), parametros.get('ajuste'));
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
    borrarRegistroGuardado();
    registro = usarRegistro(crearRegistroInicial);
    actualizarAjustes();
    actualizarContexto();
    evaluarTodos();
  }
  vista.borradorAnotar = ctx.anotar.crearBorrador();
  pintarContexto();
  pintarAvisoGuardado();
  ctx.anotar.pintar();
  ctx.lista.conectarEventos();
  ctx.anotar.conectarEventos();
  ctx.ficha.conectarEventos();
  ctx.calendario.conectarEventos();
  ctx.materiales.conectarEventos();
  ctx.cuenta.conectarEventos();
  ctx.equipo.conectarEventos();
  ctx.ajustes.conectarEventos();
  ctx.tablas.conectarEventos();
  ctx.alta.conectarEventos();
  ctx.plan.conectarEventos();
  conectarEventosGenerales();
  aplicarEstadoInicial();
  restablecerDesplazamientoInicial();
  globalThis.addEventListener('load', restablecerDesplazamientoInicial);
  if (almacen.versionViejaProtegida) {
    I.mostrarAvisoBreve('El guardado anterior no se pudo abrir: quedó intacto y respaldado en este navegador. Ve los datos inventados y los cambios no se guardan hasta «Reiniciar maqueta».');
  } else if (almacen.descartado) I.mostrarAvisoBreve('El guardado de este navegador no se pudo leer: volvieron los datos inventados del inicio.');
  document.documentElement.dataset.maqueta = 'lista';
})();
