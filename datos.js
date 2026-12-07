'use strict';
// Datos INVENTADOS de la maqueta (D-5, D-20). Ningún nombre, hospital ni dato es real.
// Las fechas se guardan como días respecto de hoy, para que la maqueta muestre siempre los
// tres estados sin importar el día en que se abra. La conversión a fechas la hace app.js.

(function iniciarDatos(raiz) {
  // Valores de prueba que NO son ajustes (loop_018: los que son ajustes viven en CATALOGO_AJUSTES, más abajo, y se
  // leen del ajuste que rige en la lista abierta; ver ajustes.js):
  // - mesesVigenciaExamenes: 2.4 es «no se sabe»; se prueba sugerir 6 meses.
  // - digitosCedula: decisión 6 de loop_016, solo forma; los datos inventados usan 10 (no se decide el país).
  // - edadMaxima: tope de forma del campo «edad» (decisión 7 de loop_016).
  // - diasSemanaQuirofano: catálogo 4.1 y 4.3, lunes a viernes. Es ajuste, pero la maqueta no lo lee del ajuste:
  //   cambiarlo movería fechas ya dadas (decisión 9 de loop_018; se lista como no cableado). 0 = domingo.
  // - mesesStockViejo: catálogo 6.2, «no se sabe»; se prueba «cada mes» [R].
  // - cantidadMaximaMaterial: tope de forma del campo «cantidad» de la hoja.
  // loop_018:
  // - mesesRotacionPropuesta: C.6, fin por defecto de un postgradista, unos 4 meses desde su inicio (D-59; V5 16).
  // - diasAvisoFinRotacion: C.4, «no se sabe»; se prueba con 7 días antes (D-9).
  // El aviso de «Caduca pronto» (2.7, «no se sabe») sigue a la anticipación de la llamada (8.1): ver ajustes.js.
  const AJUSTES_DE_PRUEBA = Object.freeze({
    mesesVigenciaExamenes: 6,
    digitosCedula: 10,
    edadMaxima: 120,
    diasSemanaQuirofano: Object.freeze([1, 2, 3, 4, 5]),
    mesesStockViejo: 1,
    cantidadMaximaMaterial: 99,
    mesesRotacionPropuesta: 4,
    diasAvisoFinRotacion: 7,
  });

  // Contexto de la LISTA ABIERTA: app.js lo pone al día al cambiar de lista (decisión 7 de loop_018), así las
  // pantallas que lo leen (calendario, anotar) dicen siempre la lista, el hospital y el tratante correctos.
  const CONTEXTO = {
    hospital: 'Hospital General de Ejemplo',
    servicio: 'Traumatología',
    lista: 'Lista de la Dra. Tratante de Ejemplo',
    tratante: 'Dra. Tratante de Ejemplo',
    // Modo de gestión de la lista (C.1, D-56): la de ejemplo la dirige el tratante (decisión 10 de loop_016).
    modo: 'dirigida',
  };

  // Personas inventadas para «Ver como» (decisión 10 de loop_016) y para firmar el historial (C.8).
  const PERSONAS = Object.freeze({
    postgradista: Object.freeze({ papel: 'postgradista', nombre: 'Postgradista de Ejemplo', papelVisible: 'Postgradista' }),
    tratante: Object.freeze({ papel: 'tratante', nombre: 'Dra. Tratante de Ejemplo', papelVisible: 'Tratante' }),
  });

  // Lista base de tipos de cirugía de la especialidad (catálogo 1.5, D-56): inventada y genérica de
  // traumatología. Una lista solo AGREGA tipos locales; estos no se borran ni se renombran.
  const TIPOS_CIRUGIA_BASE = Object.freeze([
    'Artrodesis de tobillo',
    'Artroplastia parcial de cadera',
    'Artroplastia total de cadera',
    'Artroplastia total de rodilla',
    'Artroscopia de hombro',
    'Artroscopia de rodilla',
    'Corrección de hallux valgus',
    'Enclavado endomedular de fémur',
    'Liberación de dedo en gatillo',
    'Liberación de túnel carpiano',
    'Osteosíntesis de clavícula',
    'Osteosíntesis de meseta tibial',
    'Osteosíntesis de radio distal',
    'Osteosíntesis de tobillo',
    'Osteotomía tibial alta',
    'Reconstrucción de ligamento cruzado anterior',
    'Reparación de manguito rotador',
    'Reparación de tendón de Aquiles',
    'Retiro de material de osteosíntesis',
  ]);

  // Autorizaciones que puede pedir el médico (catálogo 2.1: dato del paciente, sin regla automática).
  const AUTORIZACIONES_BASE = Object.freeze(['Medicina Interna', 'Cardiología', 'Geriatría', 'Neumología', 'Anestesiología']);

  // Fechas tentativas de quirófano que dio quien reparte (QUIRO no reparte), en días desde hoy;
  // se suman a las fechas que ya tienen los pacientes. Un sábado o domingo pasa al lunes siguiente.
  const FECHAS_TENTATIVAS_EN_DIAS = Object.freeze([1, 3, 8, 10, 15, 17, 22, 24, 29, 31]);

  // La lista de ejemplo no tiene novedades desde hace 9 días: así se ve el recordatorio (1.4).
  const ULTIMA_NOVEDAD_HACE_DIAS = 9;

  // m = materiales: [estado de la hoja, pedido hace N días, llegada]. Estado: null (sin hoja), 'borrador',
  //     'revision', 'devuelta' o 'aprobada'. Llegada: null (no llegó), N (llegó todo hace N días) o
  //     { parcial: N } (llegó solo el primer material, hace N días).
  // q = quirófano: en N días (negativo = ya pasó), aprobada o tentativa.
  // ex = exámenes de sangre tomados hace N días; au = autorizaciones emitidas hace N días.
  function crearPaciente(n, edad, cirugia, diagnostico, ingresoHaceDias, ex, au, coberturaVenceEnDias, m, q) {
    return {
      id: `p${n}`,
      nombre: `Paciente de ejemplo ${n}`,
      cedula: String(n).padStart(10, '0'),
      edad,
      cirugia,
      diagnostico,
      ingresoHaceDias,
      chequeo: {
        examenesTomadosHaceDias: ex,
        autorizaciones: au.map(([quien, emitidaHaceDias]) => ({ quien, emitidaHaceDias })),
        coberturaVenceEnDias,
      },
      materiales: { estado: m[0], pedidoHaceDias: m[1], llegada: m[2] },
      quirofano: { enDias: q[0], aprobada: q[1] },
    };
  }

  const MI = 'Medicina Interna';
  const A = 'aprobada';

  const PACIENTES = Object.freeze([
    crearPaciente(1, 67, 'Artroplastia total de rodilla', 'Gonartrosis derecha grado IV', 310, 40, [[MI, 30]], null, [A, 3, 1], [6, true]),
    crearPaciente(2, 24, 'Reconstrucción de ligamento cruzado anterior', 'Rotura de ligamento cruzado anterior izquierdo', 145, 20, [], null, [A, 2, 1], [3, true]),
    crearPaciente(3, 52, 'Osteosíntesis de radio distal', 'Fractura de radio distal derecho', 12, 10, [], null, [A, 1, null], [2, true]),
    crearPaciente(4, 71, 'Artroplastia total de cadera', 'Coxartrosis izquierda', 260, 178, [[MI, 50], ['Cardiología', 60]], null, ['revision', null, null], [null, false]),
    crearPaciente(5, 38, 'Artroscopia de rodilla', 'Lesión de menisco medial derecho', 95, 179, [], null, [A, 4, 2], [9, true]),
    crearPaciente(6, 45, 'Retiro de material de osteosíntesis', 'Material de osteosíntesis en tibia izquierda', 400, 200, [], null, [null, null, null], [null, false]),
    crearPaciente(7, 58, 'Reparación de manguito rotador', 'Rotura del manguito rotador derecho', 180, 30, [[MI, 86]], null, [A, 2, 1], [5, true]),
    crearPaciente(8, 33, 'Osteosíntesis de tobillo', 'Fractura bimaleolar de tobillo izquierdo', 9, 5, [], null, [A, 1, 0], [1, true]),
    crearPaciente(9, 49, 'Liberación de túnel carpiano', 'Síndrome de túnel carpiano derecho', 220, 120, [], null, [A, 5, 3], [null, false]),
    crearPaciente(10, 62, 'Corrección de hallux valgus', 'Hallux valgus bilateral', 330, 150, [[MI, 100]], null, [null, null, null], [null, false]),
    crearPaciente(11, 74, 'Artroplastia total de rodilla', 'Gonartrosis izquierda grado IV', 450, 50, [[MI, 20], ['Geriatría', 25]], null, [A, 2, 1], [8, true]),
    crearPaciente(12, 29, 'Osteosíntesis de clavícula', 'Fractura de clavícula izquierda', 6, null, [], null, ['borrador', null, null], [4, false]),
    crearPaciente(13, 81, 'Artroplastia parcial de cadera', 'Fractura de cuello de fémur derecho', 4, 3, [[MI, 2], ['Geriatría', null]], null, [A, 1, { parcial: 0 }], [3, false]),
    crearPaciente(14, 19, 'Reconstrucción de ligamento cruzado anterior', 'Rotura de ligamento cruzado anterior derecho', 60, 90, [], null, [A, 1, null], [3, false]),
    crearPaciente(15, 27, 'Artroscopia de hombro', 'Inestabilidad de hombro derecho', 120, 170, [], 5, [A, 3, 2], [10, true]),
    crearPaciente(16, 41, 'Enclavado endomedular de fémur', 'Fractura de diáfisis de fémur izquierdo', 3, 2, [], null, [A, 0, null], [2, true]),
    crearPaciente(17, 55, 'Artrodesis de tobillo', 'Artrosis postraumática de tobillo derecho', 280, 180, [[MI, 88]], null, ['devuelta', null, null], [null, false]),
    crearPaciente(18, 50, 'Osteotomía tibial alta', 'Genu varo con artrosis medial izquierda', 190, 45, [[MI, 40]], null, [A, 3, 1], [-2, true]),
    crearPaciente(19, 69, 'Artroplastia total de rodilla', 'Gonartrosis bilateral, rodilla derecha', 520, 30, [[MI, 35], ['Cardiología', 15]], null, [A, 2, 2], [12, true]),
    // loop_027 (D-13): hoja devuelta, para tener un ejemplo estable con «Fecha en riesgo» solo por materiales
    crearPaciente(20, 60, 'Liberación de dedo en gatillo', 'Dedo en gatillo, tercer dedo derecho', 75, 100, [], null, ['devuelta', null, null], [14, false]),
    crearPaciente(21, 47, 'Osteosíntesis de meseta tibial', 'Fractura de meseta tibial izquierda', 7, 6, [[MI, 5]], null, [A, null, null], [1, true]),
    crearPaciente(22, 36, 'Reparación de tendón de Aquiles', 'Rotura de tendón de Aquiles derecho', 15, 14, [[MI, 87]], null, [A, 2, 1], [7, true]),
    crearPaciente(23, 66, 'Artroplastia total de cadera', 'Coxartrosis derecha', 365, 177, [[MI, 60]], null, [A, 2, 1], [4, true]),
    crearPaciente(24, 22, 'Retiro de material de osteosíntesis', 'Material de osteosíntesis en antebrazo derecho', 140, 25, [], null, [A, 3, 2], [11, true]),
  ]);

  // Operados (decisión 12 de loop_016): van aparte, con su fecha de cirugía. o = operado hace N días.
  function crearOperado(n, edad, cirugia, diagnostico, ingresoHaceDias, operadoHaceDias) {
    return Object.assign(crearPaciente(n, edad, cirugia, diagnostico, ingresoHaceDias, operadoHaceDias + 20,
      [[MI, operadoHaceDias + 15]], null, [A, operadoHaceDias + 4, operadoHaceDias + 1], [-operadoHaceDias, true]),
    { operadoHaceDias });
  }

  const OPERADOS = Object.freeze([
    crearOperado(25, 63, 'Artroplastia total de rodilla', 'Gonartrosis derecha grado III', 400, 3),
    crearOperado(26, 31, 'Osteosíntesis de clavícula', 'Fractura de clavícula derecha', 20, 6),
    crearOperado(27, 57, 'Reparación de manguito rotador', 'Rotura del manguito rotador izquierdo', 210, 13),
    crearOperado(28, 44, 'Artroscopia de rodilla', 'Lesión de menisco lateral izquierdo', 160, 20),
    crearOperado(29, 70, 'Artroplastia total de cadera', 'Coxartrosis derecha', 380, 27),
  ]);

  // ---------- loop_017: pasos 5 a 9 ----------
  // Salieron de la lista (decisión 9): con su fecha autorizada, que se cerró con desenlace y motivo.
  // s = salió hace N días; la fecha era ese día (derivado) o unos días después (ya no desea).
  function crearSalido(n, edad, cirugia, diagnostico, ingresoHaceDias, salioHaceDias, fechaEnDias, causa, desenlace) {
    return Object.assign(crearPaciente(n, edad, cirugia, diagnostico, ingresoHaceDias, salioHaceDias + 30, [], null,
      [A, null, null], [fechaEnDias, true]), { salida: { haceDias: salioHaceDias, causa, desenlace } });
  }

  const SALIDOS = Object.freeze([
    crearSalido(30, 53, 'Osteosíntesis de radio distal', 'Fractura de radio distal izquierdo', 40, 12, -12, 'obras', { desenlace: 'movida', destino: 'derivada', quienAviso: 'jefe' }),
    crearSalido(31, 72, 'Artroplastia total de rodilla', 'Gonartrosis izquierda grado III', 600, 6, -4, 'pacienteDesiste', { desenlace: 'suspendida', quienAviso: 'postgradista', porLlamada: 'noDesea' }),
  ]);

  // Materiales con nombres genéricos (D-5, D-20): sin marcas ni casas comerciales. [qué, quién lo pone, cantidad, nota].
  // Quién lo pone: 'casa' (casa comercial), 'hospital' o 'paciente' (orígenes fijos [P23]).
  const MATERIALES_POR_CIRUGIA = Object.freeze({
    'Artroplastia total de rodilla': [['Componente femoral de rodilla', 'casa', 1], ['Componente tibial de rodilla', 'casa', 1], ['Inserto de polietileno', 'casa', 1], ['Cemento óseo', 'hospital', 2], ['Vendas elásticas', 'paciente', 4, 'de 15 cm']],
    'Reconstrucción de ligamento cruzado anterior': [['Tornillo interferencial', 'casa', 2], ['Sistema de fijación cortical', 'casa', 1], ['Inmovilizador de rodilla', 'paciente', 1]],
    'Osteosíntesis de radio distal': [['Placa de bloqueo de radio distal', 'casa', 1], ['Tornillos de bloqueo', 'casa', 6], ['Férula de antebrazo', 'paciente', 1]],
    'Artroplastia total de cadera': [['Componente acetabular', 'casa', 1], ['Vástago femoral', 'casa', 1], ['Cabeza femoral', 'casa', 1], ['Cemento óseo', 'hospital', 1], ['Medias de compresión', 'paciente', 1, 'un par']],
    'Artroscopia de rodilla': [['Hojas de afeitadora artroscópica', 'casa', 1], ['Equipo de artroscopia', 'hospital', 1], ['Vendas elásticas', 'paciente', 2]],
    'Retiro de material de osteosíntesis': [['Caja de extracción de tornillos', 'hospital', 1], ['Vendas', 'paciente', 2]],
    'Reparación de manguito rotador': [['Anclajes de sutura', 'casa', 3], ['Cabestrillo', 'paciente', 1]],
    'Osteosíntesis de tobillo': [['Placa de bloqueo de peroné', 'casa', 1], ['Tornillos corticales', 'casa', 8], ['Tornillos canulados', 'casa', 2], ['Vendas', 'paciente', 3]],
    'Liberación de túnel carpiano': [['Vendas', 'paciente', 2]],
    'Osteosíntesis de clavícula': [['Placa de bloqueo de clavícula', 'casa', 1], ['Tornillos corticales', 'casa', 6], ['Cabestrillo', 'paciente', 1]],
    'Artroplastia parcial de cadera': [['Prótesis parcial de cadera', 'casa', 1], ['Cemento óseo', 'hospital', 1], ['Medias de compresión', 'paciente', 1, 'un par']],
    'Artroscopia de hombro': [['Anclajes de sutura', 'casa', 2], ['Cabestrillo', 'paciente', 1]],
    'Enclavado endomedular de fémur': [['Clavo endomedular de fémur', 'casa', 1], ['Tornillos de bloqueo', 'casa', 4]],
    'Artrodesis de tobillo': [['Tornillos canulados', 'casa', 3], ['Bota ortopédica', 'paciente', 1]],
    'Osteotomía tibial alta': [['Placa de osteotomía', 'casa', 1], ['Tornillos de bloqueo', 'casa', 6], ['Injerto óseo', 'casa', 1], ['Muletas', 'paciente', 1, 'un par']],
    'Liberación de dedo en gatillo': [['Vendas', 'paciente', 1]],
    'Osteosíntesis de meseta tibial': [['Placa de bloqueo de tibia proximal', 'casa', 1], ['Tornillos de bloqueo', 'casa', 8], ['Tornillos corticales', 'casa', 4], ['Muletas', 'paciente', 1, 'un par']],
    'Reparación de tendón de Aquiles': [['Sutura de alta resistencia', 'hospital', 2], ['Bota ortopédica', 'paciente', 1]],
    // loop_025: cirugía general (segunda especialidad, lista l3). Van al final: los materiales de antes conservan su id.
    'Colecistectomía laparoscópica': [['Trocar de 10 mm', 'casa', 2], ['Trocar de 5 mm', 'casa', 2], ['Clips de ligadura', 'hospital', 6], ['Bolsa de extracción', 'casa', 1]],
    'Hernioplastia inguinal': [['Malla de polipropileno', 'casa', 1, 'de 15 × 15 cm'], ['Sutura no absorbible', 'hospital', 2], ['Faja abdominal', 'paciente', 1]],
    'Hernioplastia umbilical': [['Malla de polipropileno', 'casa', 1, 'de 6 × 6 cm'], ['Sutura no absorbible', 'hospital', 1], ['Faja abdominal', 'paciente', 1]],
    'Apendicectomía laparoscópica': [['Trocar de 10 mm', 'casa', 1], ['Trocar de 5 mm', 'casa', 2], ['Lazo de ligadura preformado', 'casa', 2], ['Bolsa de extracción', 'casa', 1]],
  });

  // Motivo de la hoja devuelta (pacientes 17 y 20) y medio de cada pedido (el resto, por chat).
  const MOTIVO_HOJA_DEVUELTA = Object.freeze({ p17: 'Agregar el injerto óseo y confirmar cuántos tornillos canulados.', p20: 'Confirmar la medida de las vendas.' });

  // Teléfonos y alergias inventados (loop_027). Quien no aparece: en blanco (no tiene / no se anotó).
  const DATOS_CONTACTO = Object.freeze({
    p1: Object.freeze({ telefono: '000 100 0001', telefonoFamiliar: '000 200 0001', alergias: 'Penicilina' }),
    p5: Object.freeze({ telefono: '000 100 0005', telefonoFamiliar: '', alergias: 'Látex' }),
    p12: Object.freeze({ telefono: '000 100 0012', telefonoFamiliar: '000 200 0012', alergias: '' }),
    p15: Object.freeze({ telefono: '000 100 0015', telefonoFamiliar: '', alergias: 'Yodo (medio de contraste)' }),
    p20: Object.freeze({ telefono: '', telefonoFamiliar: '000 200 0020', alergias: '' }),
    p103: Object.freeze({ telefono: '000 100 0103', telefonoFamiliar: '', alergias: 'Penicilina' }),
    p201: Object.freeze({ telefono: '000 100 0201', telefonoFamiliar: '', alergias: 'Látex' }),
  });
  const PEDIDOS_POR_TELEFONO = Object.freeze(['p3', 'p9', 'p19']);

  // Lado de cada paciente inventado de la lista l1 (loop_029), el que dice su diagnóstico. Quien no aparece: en blanco
  // (sin anotar). p13 queda sin anotar a propósito: muestra «Lado: sin anotar» y el motivo nuevo de «Fecha en riesgo».
  // La lista cerrada de valores vive en reglas.js (R.LADOS).
  const LADOS_INVENTADOS = Object.freeze({
    p1: 'Derecho', p2: 'Izquierdo', p3: 'Derecho', p4: 'Izquierdo', p5: 'Derecho', p6: 'Izquierdo', p7: 'Derecho',
    p8: 'Izquierdo', p9: 'Derecho', p10: 'Bilateral', p11: 'Izquierdo', p12: 'Izquierdo', p14: 'Derecho', p15: 'Derecho',
    p16: 'Izquierdo', p17: 'Derecho', p18: 'Izquierdo', p19: 'Derecho', p20: 'Derecho', p21: 'Izquierdo', p22: 'Derecho',
    p23: 'Derecho', p24: 'Derecho',
    p25: 'Derecho', p26: 'Derecho', p27: 'Izquierdo', p28: 'Izquierdo', p29: 'Derecho', // operados
    p30: 'Izquierdo', p31: 'Izquierdo', // salieron
  });

  // Plantillas de la lista (decisión 3), armadas por el postgradista; las del hospital van a loop_018.
  const PLANTILLAS = Object.freeze([
    { nombre: 'Prótesis total de rodilla', cirugia: 'Artroplastia total de rodilla', hechaHaceDias: 60 },
    { nombre: 'Fractura de tobillo con placa', cirugia: 'Osteosíntesis de tobillo', hechaHaceDias: 35 },
  ]);

  // El último listado de stock lo informó un tratante hace 40 días: así se ve el aviso de stock viejo (6.2).
  const STOCK_INFORMADO_HACE_DIAS = 40;

  // Antiagregante (catálogo 8.2): toma, cuál y sus días anotados (null = no tiene días anotados).
  // Quien no aparece aquí: «no se sabe» (la llamada pide preguntarlo).
  const ANTIAGREGANTES = Object.freeze({
    p1: { toma: true, nombre: 'ácido acetilsalicílico', dias: 7 },
    p11: { toma: true, nombre: 'clopidogrel', dias: 5 },
    p19: { toma: true, nombre: 'ácido acetilsalicílico', dias: null },
    p2: { toma: false }, p8: { toma: false }, p23: { toma: false }, p25: { toma: false }, p26: { toma: false },
    // Lista del Docente (loop_018): sin antiagregante, así «Llamar para confirmar» muestra el efecto del ajuste 8.1.
    p101: { toma: false }, p102: { toma: false }, p103: { toma: false },
  });

  // Llamadas de confirmación (decisión 9): [paciente, hace N días, resultado, hora]. La fecha es la vigente.
  const LLAMADAS = Object.freeze([
    ['p8', 8, 'confirmo', 10], ['p2', 5, 'confirmo', 11], ['p3', 1, 'confirmo', 12], ['p23', 4, 'confirmo', 9],
    ['p7', 1, 'noContesta', 9], ['p7', 1, 'noContesta', 16],
  ]);
  // Operados: llamada N días antes de su cirugía (null = no se confirmó).
  const LLAMADAS_OPERADOS = Object.freeze({ p25: 8, p26: 9, p27: 2, p28: 7, p29: null });

  // Fechas anteriores con su desenlace (decisión 10): [paciente, hace N días, desenlace, causa, extra].
  // El paciente volvió a la lista con su antigüedad (suspendida) o tiene otra fecha (movida a otra fecha).
  const FECHAS_PASADAS = Object.freeze([
    ['p4', 40, 'suspendida', 'material', { quienAviso: 'postgradista' }],
    ['p1', 25, 'suspendida', 'antiagreganteSinAviso', { quienAviso: 'postgradista' }],
    ['p5', 30, 'movida', 'horasQuirofano', { destino: 'otraFecha', quienAviso: 'residente' }],
    ['p10', 20, 'suspendida', 'enfermedadAguda', { quienAviso: 'postgradista' }],
    ['p17', 50, 'suspendida', 'examenAlterado', { supo: 'antes', quienAviso: 'tratante' }],
    ['p9', 15, 'suspendida', 'emergencia', { quienAviso: 'jefe' }],
  ]);

  // ---------- loop_018: cuenta, equipo, dos hospitales y ajustes ----------
  const congelarTodo = (lista) => Object.freeze(lista.map((x) => Object.freeze(x)));

  // Cuentas inventadas (cada persona con la suya: D-10, D-59). La cédula identifica (C.9, D-19); el registro
  // profesional es opcional. Nada de esto es real. Las tres últimas no están en ninguna lista: sirven para probar
  // «Invitar» y «Compartir el acceso con quien llega» (CEDULAS_PARA_PROBAR).
  // loop_031 (§3.1): las cuentas del catálogo entraron con su teléfono: llegan con el celular confirmado.
  const confirmarTelefonos = (cuentas) => Object.freeze(Object.fromEntries(Object.entries(cuentas)
    .map(([id, c]) => [id, Object.freeze(Object.assign({}, c, { telefonoConfirmado: true }))])));
  const CUENTAS = confirmarTelefonos({
    'pg-ejemplo': Object.freeze({ nombre: 'Postgradista de Ejemplo', cedula: '9990000001', registroProfesional: '', telefono: '000 000 0001' }),
    'tr-ejemplo': Object.freeze({ nombre: 'Dra. Tratante de Ejemplo', cedula: '9990000002', registroProfesional: 'RP-0000-02', telefono: '000 000 0002' }),
    'tr-otro': Object.freeze({ nombre: 'Dr. Otro Tratante de Ejemplo', cedula: '9990000003', registroProfesional: 'RP-0000-03', telefono: '000 000 0003' }),
    'pg-dos': Object.freeze({ nombre: 'Postgradista Dos de Ejemplo', cedula: '9990000004', registroProfesional: '', telefono: '000 000 0004' }),
    'pg-tres': Object.freeze({ nombre: 'Postgradista Tres de Ejemplo', cedula: '9990000005', registroProfesional: '', telefono: '000 000 0005' }),
    'pg-cinco': Object.freeze({ nombre: 'Postgradista Cinco de Ejemplo', cedula: '9990000007', registroProfesional: '', telefono: '000 000 0007' }),
    'adm-general': Object.freeze({ nombre: 'Administradora de Ejemplo', cedula: '9990000009', registroProfesional: '', telefono: '000 000 0009' }),
    'pg-cuatro': Object.freeze({ nombre: 'Postgradista Cuatro de Ejemplo', cedula: '9990000006', registroProfesional: '', telefono: '000 000 0006' }),
    'pg-seis': Object.freeze({ nombre: 'Postgradista Seis de Ejemplo', cedula: '9990000008', registroProfesional: '', telefono: '000 000 0008' }),
    'tr-tercero': Object.freeze({ nombre: 'Dr. Tercer Tratante de Ejemplo', cedula: '9990000010', registroProfesional: 'RP-0000-10', telefono: '000 000 0010' }),
    // loop_025: titular de la lista de cirugía general (l3)
    'tr-general': Object.freeze({ nombre: 'Dra. Cirujana General de Ejemplo', cedula: '9990000011', registroProfesional: 'RP-0000-11', telefono: '000 000 0011' }),
  });
  const CEDULAS_PARA_PROBAR = Object.freeze(['9990000006', '9990000008', '9990000010']);

  // ---------- loop_031 (D-95, D-96, D-031-*; DISENO_ALTA_Y_PLAN.md §3.1): el plan y la prueba ----------
  // Todos los números del plan viven aquí; ninguna otra pieza escribe un número suelto.
  // - diasAvisoFinCobertura: valor de prueba («no se sabe»): desde cuántos días antes la línea pasa a ámbar.
  // - cifrasCodigo: el código de confirmación del celular (D-031-2). maximoLetrasRegistro: tope de forma (D-031-3).
  const REGLAS_PLAN = Object.freeze({ diasPrueba: 15, diasGracia: 7, diasAvisoFinCobertura: 3, cifrasCodigo: 6, maximoLetrasRegistro: 40 });
  const TEXTO_PRECIO = 'Precio por definir'; // D-031-6
  // Cobertura inicial (relativa a hoy): la lista del Docente (l2) existe hace 125 días con su titular: usó su prueba hace
  // mucho y paga su plan. Las del General las cubre el hospital: no necesitan nada.
  const PRUEBAS_INICIALES = Object.freeze({ 'tr-otro': Object.freeze({ inicioHaceDias: 125, listaId: 'l2' }) });
  const PLANES_INICIALES = Object.freeze({ 'tr-otro': Object.freeze({ estado: 'vigente', desdeHaceDias: 110 }) });
  // Simulador (D-031-1): cada estado expresado CONTRA las reglas, sin días sueltos. prueba: hace cuántos días empezó la
  // prueba; plan.pagoFallidoHace: hace cuántos días falló el pago (en gracia quedan diasAvisoFinCobertura: se ve en ámbar).
  const SIMULACIONES = Object.freeze({
    pruebaDia14: Object.freeze({ rotulo: (r) => `Prueba, día ${r.diasPrueba - 1}`, prueba: (r) => r.diasPrueba - 1, plan: null }),
    pruebaVencida: Object.freeze({ rotulo: () => 'Prueba vencida', prueba: (r) => r.diasPrueba, plan: null }),
    pagoFallidoGracia: Object.freeze({ rotulo: () => 'Pago fallido (en gracia)', prueba: (r) => r.diasPrueba * 3,
      plan: Object.freeze({ pagoFallidoHace: (r) => r.diasGracia - r.diasAvisoFinCobertura }) }),
    soloLectura: Object.freeze({ rotulo: () => 'Solo lectura', prueba: (r) => r.diasPrueba * 3, plan: Object.freeze({ pagoFallidoHace: (r) => r.diasGracia }) }),
  });
  // Cédulas inventadas que pasan el módulo 10, para probar el alta (P-6): números de patrón repetido, sin nombre real al
  // lado; cualquier número válido puede estar asignado a alguien, por eso se marcan como inventadas (D-20).
  const CEDULAS_VALIDAS_PARA_PROBAR = Object.freeze(['1717171712', '0919191916', '0101010106', '2424242424']);

  // Dos hospitales inventados (decisión 7): el General adoptó QUIRO y lo administra una persona; el Docente no, así que
  // lo del hospital se cambia en la lista (D-56, caso no claro 5).
  const HOSPITALES = Object.freeze({
    h1: Object.freeze({ nombre: 'Hospital General de Ejemplo', adoptoQuiro: true, administraId: 'adm-general' }),
    h2: Object.freeze({ nombre: 'Hospital Docente de Ejemplo', adoptoQuiro: false, administraId: null }),
  });
  // loop_025 (D-75): una segunda especialidad, para ver los filtros por especialidad. Una especialidad nueva = una entrada
  // aquí y en CIRUGIAS_POR_ESPECIALIDAD: filtros, oferta y píldoras salen de los datos.
  const ESPECIALIDADES = Object.freeze({ traumatologia: 'Traumatología', cirugiaGeneral: 'Cirugía general' });
  // Cirugías de fábrica de cada especialidad (inventadas y genéricas). Traumatología primero: sus ids no cambian.
  const CIRUGIAS_POR_ESPECIALIDAD = Object.freeze({
    traumatologia: TIPOS_CIRUGIA_BASE,
    cirugiaGeneral: Object.freeze(['Apendicectomía laparoscópica', 'Colecistectomía laparoscópica', 'Hernioplastia inguinal', 'Hernioplastia umbilical']),
  });

  // Las listas de la persona de ejemplo (decisión 7; l3 desde loop_025). «personas»: quién es cada papel de «Ver como» en
  // esa lista. «firmanDatosInventados»: quién firmó el historial inventado (en la del Docente, quien la llevaba antes).
  const LISTAS = congelarTodo([
    { id: 'l1', nombre: 'Lista de la Dra. Tratante de Ejemplo', hospitalId: 'h1', especialidadId: 'traumatologia', titularId: 'tr-ejemplo',
      personas: Object.freeze({ postgradista: 'pg-ejemplo', tratante: 'tr-ejemplo' }), firmanDatosInventados: Object.freeze({ postgradista: 'pg-ejemplo', tratante: 'tr-ejemplo' }) },
    { id: 'l2', nombre: 'Lista del Dr. Otro Tratante de Ejemplo', hospitalId: 'h2', especialidadId: 'traumatologia', titularId: 'tr-otro',
      personas: Object.freeze({ postgradista: 'pg-ejemplo', tratante: 'tr-otro' }), firmanDatosInventados: Object.freeze({ postgradista: 'pg-cinco', tratante: 'tr-otro' }) },
    // loop_025: cirugía general en el Hospital General (allí está quien administra y se ve el filtro por especialidad)
    { id: 'l3', nombre: 'Lista de la Dra. Cirujana General de Ejemplo', hospitalId: 'h1', especialidadId: 'cirugiaGeneral', titularId: 'tr-general',
      personas: Object.freeze({ postgradista: 'pg-ejemplo', tratante: 'tr-general' }), firmanDatosInventados: Object.freeze({ postgradista: 'pg-ejemplo', tratante: 'tr-general' }) },
  ]);

  // Equipo de cada lista (C.6, C.7). hasta: 'propuesto' (4 meses desde el inicio, D-59), null (sin fecha de fin) o
  // { haceDias: N }. En la lista del General, la persona de ejemplo termina su rotación en pocos días (aviso de
  // rotación); en la del Docente, quien la llevaba terminó hace 3 días sin dejar a nadie a cargo: queda solo para
  // mirar hasta que alguien la reciba (D-9).
  const EQUIPOS = Object.freeze({
    l1: congelarTodo([
      { cuentaId: 'tr-ejemplo', papel: 'tratante', titular: true, responsable: false, desdeHaceDias: 400, hasta: null, ultimaEntradaHaceDias: 1, confirmoSigueHaceDias: 31 },
      { cuentaId: 'pg-tres', papel: 'postgradista', titular: false, responsable: false, desdeHaceDias: 237, hasta: Object.freeze({ haceDias: 117 }), bajaHaceDias: 117, ultimaEntradaHaceDias: 117, relevoA: 'pg-ejemplo' },
      { cuentaId: 'pg-ejemplo', papel: 'postgradista', titular: false, responsable: false, desdeHaceDias: 117, hasta: 'propuesto', ultimaEntradaHaceDias: 0 },
      { cuentaId: 'pg-dos', papel: 'postgradista', titular: false, responsable: false, desdeHaceDias: 40, hasta: 'propuesto', ultimaEntradaHaceDias: 34 },
    ]),
    l2: congelarTodo([
      { cuentaId: 'tr-otro', papel: 'tratante', titular: true, responsable: false, desdeHaceDias: 125, hasta: null, ultimaEntradaHaceDias: 12, confirmoSigueHaceDias: 10 },
      { cuentaId: 'pg-cinco', papel: 'postgradista', titular: false, responsable: true, desdeHaceDias: 125, hasta: Object.freeze({ haceDias: 3 }), ultimaEntradaHaceDias: 4 },
      { cuentaId: 'pg-ejemplo', papel: 'postgradista', titular: false, responsable: false, desdeHaceDias: 2, hasta: 'propuesto', ultimaEntradaHaceDias: 0 },
    ]),
    l3: congelarTodo([
      { cuentaId: 'tr-general', papel: 'tratante', titular: true, responsable: false, desdeHaceDias: 300, hasta: null, ultimaEntradaHaceDias: 2, confirmoSigueHaceDias: 5 },
      { cuentaId: 'pg-ejemplo', papel: 'postgradista', titular: false, responsable: false, desdeHaceDias: 30, hasta: 'propuesto', ultimaEntradaHaceDias: 0 },
    ]),
  });

  // Sesiones abiertas de cada cuenta (C.8: una por tipo de equipo; aviso de equipo nuevo). «actual»: este equipo.
  const SESIONES = Object.freeze({
    'pg-ejemplo': congelarTodo([
      { tipo: 'computador', haceDias: 0, hora: 8, actual: true, equipoNuevo: false, reconocida: true },
      { tipo: 'tablet', haceDias: 2, hora: 21, actual: false, equipoNuevo: true, reconocida: false },
    ]),
    'tr-ejemplo': congelarTodo([{ tipo: 'computador', haceDias: 1, hora: 9, actual: true, equipoNuevo: false, reconocida: true }]),
    'tr-otro': congelarTodo([
      { tipo: 'computador', haceDias: 0, hora: 7, actual: true, equipoNuevo: false, reconocida: true },
      { tipo: 'telefono', haceDias: 12, hora: 19, actual: false, equipoNuevo: false, reconocida: true },
    ]),
  });

  // Catálogo de ajustes (docs/descubrimiento/catalogo_ajustes.md): los 22 casos «se debe» y «se puede», agrupados por
  // paso (decisión 8). «fabrica»: el valor por defecto propuesto. «clave»: el ajuste que la maqueta YA usa y que se lee
  // del valor que rige (decisión 9); sin clave, la maqueta solo lo muestra. Las opciones de un conjunto van en el orden
  // en que se muestran.
  const PASOS_AJUSTES = Object.freeze({
    1: 'Paso 1. Anotar al paciente en la lista', 2: 'Paso 2. Chequeo antes de la cirugía', 3: 'Paso 3. Elegir qué paciente se opera',
    4: 'Paso 4. Día de quirófano', 5: 'Paso 5. Hoja de materiales', 6: 'Paso 6. Pedir el material', 7: 'Paso 7. Llegada del material',
    8: 'Paso 8. Confirmar con el paciente', C: 'Cuenta y equipo',
  });
  const SE_PUEDE = 'se puede';
  const SE_DEBE = 'se debe';
  const DIAS_SEMANA = Object.freeze({ lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes', sab: 'Sábado', dom: 'Domingo' });
  const congelarDef = (d) => Object.assign(d, { niveles: Object.freeze(d.niveles), fabrica: Array.isArray(d.fabrica) ? Object.freeze(d.fabrica) : d.fabrica });

  const CATALOGO_AJUSTES = congelarTodo([
    { id: '1.1', paso: '1', marca: SE_DEBE, titulo: 'Cómo se agrupa la lista', niveles: ['hospital', 'lista'], tipo: 'opcion', fabrica: 'porTratante',
      opciones: Object.freeze({ porTratante: 'Una lista por tratante titular, sin grupos', porDoctor: 'Una sola lista con pestañas por doctor o por grupo', porCirugia: 'Pestañas por tipo de cirugía' }) },
    { id: '1.2', paso: '1', marca: SE_PUEDE, titulo: 'El tratante puede escribir en su lista (no solo mirarla)', niveles: ['lista'], tipo: 'siNo', fabrica: true },
    { id: '1.3', paso: '1', marca: SE_DEBE, titulo: 'Datos que lleva la lista además de los básicos', niveles: ['especialidad', 'hospital', 'lista'], tipo: 'conjunto',
      fabrica: ['vigencias', 'desenlace', 'historia', 'telefonos', 'observaciones', 'mesCirugia'],
      opciones: Object.freeze({ vigencias: 'Vigencias del chequeo', desenlace: 'Desenlace y motivo de cada fecha', historia: 'Historia clínica', telefonos: 'Teléfonos del paciente y de familiares',
        lado: 'Lado', observaciones: 'Novedades u observaciones', mesCirugia: 'Fecha o mes de la cirugía' }),
      nota: 'Los básicos van siempre: nombres, cédula, edad, diagnóstico y cirugía.',
      // loop_029 (D-L3): la maqueta ya decide con este ajuste si la lista usa el lado.
      clave: 'datosDeLaLista',
      seUsaEn: 'solo «Lado»: si la lista lo usa, se anota junto a la cirugía, es obligatorio y se ve donde se nombra la cirugía; los demás datos de este ajuste se siguen pidiendo siempre',
      limite: Object.freeze({ requeridos: Object.freeze(['vigencias', 'desenlace']), texto: 'No se quitan los datos que usan las reglas fijas (vigencias, 2.6; desenlace y motivo, 9.2).' }) },
    { id: '1.4', paso: '1', marca: SE_PUEDE, titulo: 'Recordatorio para poner al día la lista', niveles: ['lista'], tipo: 'dias', fabrica: 7, clave: 'diasRecordatorioSinNovedades',
      nota: 'Avisa si nadie anota nada en ese tiempo.', seUsaEn: 'el recordatorio «Sin novedades hace N días» de la lista de espera' },
    { id: '2.1', paso: '2', marca: SE_PUEDE, titulo: 'Autorizaciones que pide el hospital por protocolo', niveles: ['hospital'], tipo: 'conjunto', fabrica: [],
      opciones: Object.freeze({ medicinaInterna: 'Medicina Interna', cardiologia: 'Cardiología', geriatria: 'Geriatría', neumologia: 'Neumología', anestesiologia: 'Anestesiología' }),
      nota: 'Sin regla automática: cada paciente lleva las autorizaciones que anota su médico.',
      limite: Object.freeze({ texto: 'Nunca quita una autorización que el médico anotó para un paciente.' }) },
    { id: '2.3', paso: '2', marca: SE_PUEDE, titulo: 'Cuánto vale la autorización prequirúrgica', niveles: ['especialidad', 'hospital'], tipo: 'meses', fabrica: 3, clave: 'mesesMaximoAutorizacion',
      seUsaEn: 'el chequeo: hasta cuándo vale cada autorización',
      limite: Object.freeze({ max: 3, porLista: false, porPersona: false, texto: 'No puede pasar de 3 meses (el máximo que dan las dos fuentes); no se cambia por lista ni por persona.' }) },
    { id: '3.1', paso: '3', marca: SE_DEBE, titulo: 'Quién autoriza qué paciente se opera', niveles: ['hospital', 'lista'], tipo: 'opcion', fabrica: 'tratante',
      opciones: Object.freeze({ tratante: 'Los postgradistas proponen; autoriza el tratante titular', jefe: 'Autoriza el jefe de servicio', postgradista: 'Elige el postgradista que lleva la lista' }),
      nota: 'Se relaciona con el modo de gestión (C.1), que es el que decide los permisos en la maqueta.' },
    { id: '3.3', paso: '3', marca: SE_DEBE, titulo: 'Qué lugar ocupa el paciente tras una suspensión', niveles: ['hospital', 'lista'], tipo: 'opcion', fabrica: 'conserva',
      opciones: Object.freeze({ conserva: 'Conserva su antigüedad', final: 'Vuelve al final de la lista' }),
      nota: 'Si el tratante decide otro lugar para un paciente, es dato de ese paciente y queda en su historial.' },
    { id: '4.1', paso: '4', marca: SE_DEBE, titulo: 'Qué días tiene quirófano la lista', niveles: ['hospital', 'lista'], tipo: 'conjunto', fabrica: ['lun', 'mar', 'mie', 'jue', 'vie'],
      opciones: DIAS_SEMANA, alMenosUno: true, nota: 'Cirugías por día: sin tope; el calendario muestra cuántas lleva cada día.' },
    { id: '4.2', paso: '4', marca: SE_DEBE, titulo: 'Con cuánta anticipación se programa', niveles: ['hospital'], tipo: 'dias', fabrica: 7,
      nota: 'Para los pacientes de la consulta externa.' },
    { id: '4.3', paso: '4', marca: SE_PUEDE, titulo: 'Hay quirófano los fines de semana y feriados', niveles: ['hospital'], tipo: 'siNo', fabrica: false },
    { id: '5.1', paso: '5', marca: SE_DEBE, titulo: 'Se arma una hoja de materiales que revisa el tratante', niveles: ['hospital', 'lista'], tipo: 'siNo', fabrica: true, clave: 'usaHojaMateriales',
      nota: 'Si no: solo se anota qué se pide, cuándo y si llegó, sin revisión.', seUsaEn: 'la hoja de materiales de cada paciente y «Pedir antes de las …»' },
    { id: '5.2', paso: '5', marca: SE_PUEDE, titulo: 'Código CIE-10 del diagnóstico', niveles: ['especialidad', 'hospital'], tipo: 'opcion', fabrica: 'opcional',
      opciones: Object.freeze({ opcional: 'Se puede anotar; no es obligatorio', obligatorio: 'Obligatorio' }), nota: 'El catálogo CIE-10 es fijo.' },
    { id: '5.4', paso: '5', marca: SE_DEBE, titulo: 'Cuándo se le dice al paciente qué material traer', niveles: ['hospital', 'lista'], tipo: 'opcion', fabrica: 'llamada',
      opciones: Object.freeze({ llamada: 'En la llamada de confirmación (8.1)', ingreso: 'El día en que se interna para operarse', diaAntes: 'Un día antes de la cirugía' }),
      limite: Object.freeze({ texto: 'Si QUIRO se lo dijera directo al paciente: en espera de revisión legal (D-50).' }) },
    { id: '6.1', paso: '6', marca: SE_DEBE, titulo: 'Hora límite para pedir el material', niveles: ['hospital'], tipo: 'hora', fabrica: 10, clave: 'horaLimitePedido',
      nota: 'El día de quirófano anterior a la cirugía, antes de esa hora.', seUsaEn: '«Pedir antes de las …» de la lista y la hoja de materiales' },
    { id: '7.1', paso: '7', marca: SE_DEBE, titulo: 'Hay que marcar que el material llegó antes de dar al paciente por listo', niveles: ['hospital', 'lista'], tipo: 'siNo', fabrica: true },
    { id: '7.2', paso: '7', marca: SE_PUEDE, titulo: 'Se anota la constancia de llegada', niveles: ['hospital'], tipo: 'siNo', fabrica: false, clave: 'constanciaLlegada',
      nota: 'Hoja de recepción, hoja de ruta o guía.', seUsaEn: '«Marcar que llegó» en la hoja de materiales' },
    { id: '8.1', paso: '8', marca: SE_DEBE, titulo: 'Con cuánta anticipación se recuerda llamar al paciente', niveles: ['hospital', 'lista'], tipo: 'dias', fabrica: 7, clave: 'diasAnticipacionLlamada',
      seUsaEn: '«Llamar para confirmar», la llamada de la ficha, «Caduca pronto» (2.7) y la medición M2',
      // min 1: en la maqueta el aviso de lo que vence (2.7) usa esta anticipación, y ese aviso no se apaga (catálogo 2.7).
      limite: Object.freeze({ min: 1, texto: 'No baja de 1 día: el aviso de lo que vence (2.7) usa esta anticipación y no se apaga. La llamada la hace una persona del equipo; si QUIRO le escribiera al paciente: en espera de revisión legal (D-50).' }) },
    { id: '8.2', paso: '8', marca: SE_DEBE, titulo: 'Recordatorio del antiagregante', niveles: ['especialidad', 'hospital'], tipo: 'dias', fabrica: 7, clave: 'diasAntiagreganteSinDato',
      nota: 'Días antes de la cirugía en que debe dejarlo, si el paciente no tiene los suyos anotados.', seUsaEn: 'la llamada de confirmación y «Llamar para confirmar»',
      limite: Object.freeze({ min: 7, porLista: false, porPersona: false, texto: 'No se apaga ni baja de 7 días, y nunca de los días anotados para el paciente; no se cambia por lista ni por persona.' }) },
    { id: 'C.1', paso: 'C', marca: SE_DEBE, titulo: 'Modo de gestión de la lista', niveles: ['lista'], tipo: 'opcion', fabrica: 'autogestionada', restablece: false, cambiaEn: 'equipo',
      opciones: Object.freeze({ dirigida: 'Dirigida por el tratante', autogestionada: 'Autogestionada' }),
      nota: 'Nace autogestionada si la abre un postgradista y dirigida si la abre el tratante (D-56).', seUsaEn: 'quién propone, autoriza y aprueba en toda la maqueta',
      limite: Object.freeze({ texto: 'Toda lista tiene siempre un responsable con nombre; no se restablece (D-56).' }) },
    { id: 'C.2', paso: 'C', marca: SE_PUEDE, titulo: 'Cada cuánto confirma «sigo en este servicio» quien no tiene fecha de fin', niveles: ['hospital', 'lista'], tipo: 'dias', fabrica: 30,
      clave: 'diasConfirmarSigue', seUsaEn: 'el aviso «¿Sigue en este servicio?» de «Equipo»',
      limite: Object.freeze({ min: 1, porPersona: false, texto: 'No se apaga ni se cambia por persona.' }) },
    { id: 'C.3', paso: 'C', marca: SE_PUEDE, titulo: 'Tras cuántos días sin entrar se avisa al tratante', niveles: ['hospital', 'lista'], tipo: 'dias', fabrica: 30,
      clave: 'diasInactividad', seUsaEn: 'el aviso de inactividad de «Equipo»',
      limite: Object.freeze({ min: 1, porPersona: false, texto: 'No se apaga ni se cambia por persona.' }) },
  ].map(congelarDef));

  // Cambios de ajustes inventados (registro que no se borra, decisión 10). Muestran un valor de hospital que se hereda
  // (4.2 en el General), los cambios en una lista de un hospital que no adoptó QUIRO (D-56 caso 5), un restablecimiento
  // y un intento frenado por un límite de seguridad.
  const CAMBIOS_AJUSTES = congelarTodo([
    { ajusteId: 'C.1', nivel: 'lista', nivelId: 'l1', valorAnterior: 'autogestionada', valorNuevo: 'dirigida', tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'tr-ejemplo', papel: 'tratante', haceDias: 400, hora: 9, porque: 'La lista la abrió la tratante: nace dirigida por ella (D-56).' },
    { ajusteId: '1.3', nivel: 'lista', nivelId: 'l1', valorAnterior: ['vigencias', 'desenlace', 'historia', 'telefonos', 'observaciones', 'mesCirugia'],
      valorNuevo: ['vigencias', 'desenlace', 'lado', 'observaciones'], tipo: 'cambio', resultado: 'aplicado', cuentaId: 'tr-ejemplo', papel: 'tratante', haceDias: 399, hora: 10,
      porque: 'Esta lista usa el lado y las observaciones.' },
    { ajusteId: '4.2', nivel: 'hospital', nivelId: 'h1', valorAnterior: 7, valorNuevo: 3, tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'adm-general', papel: 'administrador', haceDias: 300, hora: 11, porque: 'Protocolo del hospital: se programa con 2 a 3 días.' },
    { ajusteId: '1.4', nivel: 'lista', nivelId: 'l1', valorAnterior: 7, valorNuevo: 5, tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'tr-ejemplo', papel: 'tratante', haceDias: 100, hora: 12, porque: '' },
    { ajusteId: '1.4', nivel: 'lista', nivelId: 'l1', valorAnterior: 5, valorNuevo: 7, tipo: 'restablecimiento', resultado: 'aplicado',
      cuentaId: 'tr-ejemplo', papel: 'tratante', haceDias: 80, hora: 12, porque: 'Cada semana es suficiente.' },
    { ajusteId: '5.1', nivel: 'lista', nivelId: 'l2', valorAnterior: true, valorNuevo: false, tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'pg-cinco', papel: 'postgradista', haceDias: 120, hora: 10, porque: 'En este hospital el material se pide por chat, sin hoja.' },
    { ajusteId: '6.1', nivel: 'lista', nivelId: 'l2', valorAnterior: 10, valorNuevo: 11, tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'pg-cinco', papel: 'postgradista', haceDias: 120, hora: 10, porque: 'Aquí se pide hasta las 11.' },
    { ajusteId: '7.2', nivel: 'lista', nivelId: 'l2', valorAnterior: false, valorNuevo: true, tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'pg-cinco', papel: 'postgradista', haceDias: 120, hora: 10, porque: 'La bodega entrega una guía con cada material.' },
    { ajusteId: '8.1', nivel: 'lista', nivelId: 'l2', valorAnterior: 7, valorNuevo: 3, tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'pg-cinco', papel: 'postgradista', haceDias: 60, hora: 9, porque: 'Aquí se llama 3 días antes.' },
    { ajusteId: 'C.3', nivel: 'lista', nivelId: 'l2', valorAnterior: 30, valorNuevo: 0, tipo: 'cambio', resultado: 'frenado', motivoFreno: 'No se apaga ni se cambia por persona.',
      cuentaId: 'pg-cinco', papel: 'postgradista', haceDias: 50, hora: 17, porque: '' },
    // loop_025: la lista de cirugía general la abrió su titular: nace dirigida (D-56), como la l1
    { ajusteId: 'C.1', nivel: 'lista', nivelId: 'l3', valorAnterior: 'autogestionada', valorNuevo: 'dirigida', tipo: 'cambio', resultado: 'aplicado',
      cuentaId: 'tr-general', papel: 'tratante', haceDias: 300, hora: 9, porque: 'La lista la abrió la tratante: nace dirigida por ella (D-56).' },
  ]);

  // Lo que no se sabe NO es ajuste: va a la maqueta como pregunta, con su valor de prueba (D-33; decisión 11). Las
  // preguntas son las exactas del catálogo («Casos que no están claros»). «valorDe»: el valor de prueba que usa la
  // maqueta, para mostrarlo tal cual.
  const PREGUNTAS_PARA_LA_PRUEBA = Object.freeze({
    noSeSabe: congelarTodo([
      { id: '2.2', caso: 8, titulo: 'Edad desde la que siempre hace falta Medicina Interna', valorPrueba: 'Ninguna: cada paciente lleva las autorizaciones que anota su médico.',
        pregunta: '¿En tu hospital hay una edad desde la que siempre hace falta la autorización de Medicina Interna?' },
      { id: '2.4', caso: 9, titulo: 'Cuánto valen los exámenes de sangre', valorPrueba: 'Se sugiere desde la toma; la fecha «valen hasta» se anota por paciente.', valorDe: 'mesesVigenciaExamenes', unidad: 'meses',
        pregunta: '¿Cuánto tiempo valen los exámenes de sangre en tu hospital? ¿Es igual para todos los pacientes?' },
      { id: '2.5', caso: 18, titulo: 'Si la lista lleva el vencimiento de la cobertura del seguro', valorPrueba: 'Es dato del paciente y puede quedar vacío.',
        pregunta: '¿En tu hospital todos los pacientes tienen una cobertura con fecha de vencimiento, o solo algunos?',
        respuesta: 'Ya respondida en la validación del paso 5: solo algunos pacientes la tienen (V5 25).' },
      { id: '2.7', caso: 10, titulo: 'Con cuánta anticipación se avisa que algo vence', valorPrueba: 'La misma que la llamada al paciente (ajuste 8.1).', valorDe: 'diasAvisoCaduca', unidad: 'días',
        pregunta: '¿Con cuántos días de anticipación quieres saber que a un paciente se le vence el chequeo, la autorización o el seguro?' },
      { id: '3.2', caso: 14, titulo: 'Con qué criterios y en qué orden se elige', valorPrueba: 'Se muestran como ayuda (antigüedad, horas de quirófano, material y autorización); QUIRO no ordena por su cuenta.',
        pregunta: 'Cuando eliges a quién operar, ¿siempre miras en este orden: antigüedad, horas de quirófano, material y autorización?' },
      { id: '5.3', caso: 21, titulo: 'Forma de la hoja de materiales en cada hospital', valorPrueba: 'La forma de las hojas vistas en un hospital.',
        pregunta: 'En los hospitales donde has rotado, ¿la hoja de materiales lleva los mismos datos que esta, o cada hospital tiene la suya?' },
      { id: '6.2', caso: 22, titulo: 'Cada cuánto llega un listado de stock nuevo', valorPrueba: 'Si pasa más de ese tiempo, la hoja avisa que el stock puede estar viejo.', valorDe: 'mesesStockViejo', unidad: 'meses',
        pregunta: '¿Cada cuánto llega el listado de stock? ¿Cambia de un hospital a otro?' },
      { id: 'C.4', caso: 17, titulo: 'Con cuánta anticipación se avisa que termina una rotación', valorPrueba: 'Antes del fin de la rotación.', valorDe: 'diasAvisoFinRotacion', unidad: 'días',
        pregunta: '¿Cuánto dura normalmente una rotación? ¿Cada cuánto te parecería bien confirmar que sigues en el servicio? ¿Tras cuántos días sin entrar te parece bien que QUIRO avise? ¿Avisar siete días antes del fin de la rotación es suficiente?',
        respuesta: 'La primera pregunta ya la respondió la primera postgradista: «generalmente 4 meses» (V5 16).' },
    ]),
    casosAbiertos: congelarTodo([
      { caso: 3, titulo: 'Listas de un grupo (rodilla, cadera)', pregunta: 'En un hospital donde la lista es de un grupo (rodilla, cadera), ¿quién es el titular de la lista?',
        respuesta: 'Respondida en parte: «el jefe del grupo de rodilla, el postgradista con más experiencia» (V5 27). Falta confirmar si el titular es ese postgradista.' },
      { caso: 4, titulo: 'Otros papeles: trabajadora social, jefe de servicio, médico residente', pregunta: '¿Estas personas usarían QUIRO? Si sí, ¿solo para mirar o también para anotar?',
        respuesta: 'Respondida: sí, y también para anotar (V5 28). En la maqueta los usuarios siguen siendo tratantes y postgradistas: qué papel tendrían se decide después de la prueba.' },
      { caso: 7, titulo: 'Vigencia de la autorización', pregunta: '¿El papel de la autorización trae escrita la fecha hasta la que vale, o la calculas tú contando los meses? ¿Has visto alguna que valga más de 3 meses?',
        respuesta: 'Por confirmar: pudo leer «autorización» como la de su rotación (V5 23, 24).' },
      { caso: 11, titulo: 'Fecha sin vigencia anotada', pregunta: 'Si un paciente no tiene anotado hasta cuándo valen sus exámenes, ¿debería poder recibir fecha de cirugía?' },
      { caso: 12, titulo: 'Hoja de materiales donde se pide por chat', pregunta: 'En un hospital donde el material se pide por chat, ¿sirve una hoja, o basta con anotar qué se pidió y si llegó?',
        respuesta: 'Para verlo: la lista del Hospital Docente de Ejemplo no usa hoja (ajuste 5.1).' },
      { caso: 15, titulo: 'Causas propias de un hospital', pregunta: '¿Te ha pasado una suspensión cuyo motivo no esté en esta lista de causas?' },
      { caso: 19, titulo: 'Ajustes de cada persona', pregunta: '¿Hay algo de la lista que quieras ajustar solo para ti, sin cambiarlo para el resto del equipo?',
        respuesta: 'Por eso esta maqueta no tiene ajustes por persona: ninguna fuente nombra uno.' },
    ]),
  });

  // Plantillas del hospital (decisión 13; decisión 3 de loop_017): las ven todas las listas del hospital y se usan igual
  // que las de la lista (proponen, no deciden). Las mantiene quien administra QUIRO por el hospital; en el Docente, que
  // no adoptó QUIRO, el titular desde la lista (loop_025: cada una dice quién la firmó). Sus materiales salen de
  // MATERIALES_POR_CIRUGIA de su cirugía.
  const PLANTILLAS_HOSPITAL = Object.freeze({
    h1: congelarTodo([
      { nombre: 'Clavo de fémur (protocolo del hospital)', cirugia: 'Enclavado endomedular de fémur', hechaHaceDias: 200, cuentaId: 'adm-general', papel: 'administrador' },
      { nombre: 'Prótesis de cadera (protocolo del hospital)', cirugia: 'Artroplastia total de cadera', hechaHaceDias: 180, cuentaId: 'adm-general', papel: 'administrador' },
      { nombre: 'Colecistectomía laparoscópica (protocolo del hospital)', cirugia: 'Colecistectomía laparoscópica', hechaHaceDias: 90, cuentaId: 'adm-general', papel: 'administrador' },
      { nombre: 'Hernioplastia inguinal con malla (protocolo del hospital)', cirugia: 'Hernioplastia inguinal', hechaHaceDias: 70, cuentaId: 'adm-general', papel: 'administrador' },
    ]),
    h2: congelarTodo([
      { nombre: 'Prótesis total de rodilla (protocolo del Docente)', cirugia: 'Artroplastia total de rodilla', hechaHaceDias: 120, cuentaId: 'tr-otro', papel: 'tratante' },
      { nombre: 'Fractura de tobillo con placa (protocolo del Docente)', cirugia: 'Osteosíntesis de tobillo', hechaHaceDias: 45, cuentaId: 'tr-otro', papel: 'tratante' },
    ]),
  });

  // Pacientes de la lista del Docente (en un hospital que no usa hoja: solo se anota qué se pide). Números 101 en
  // adelante, para que nunca se crucen con los de la otra lista. Con la llamada 3 días antes (8.1 de esa lista), el
  // 102 ya toca llamarlo y el 103 todavía no.
  const PACIENTES_LISTA_2 = Object.freeze([
    crearPaciente(101, 58, 'Osteosíntesis de radio distal', 'Fractura de radio distal izquierdo', 20, 15, [], null, ['borrador', null, null], [9, true]),
    crearPaciente(102, 44, 'Artroscopia de rodilla', 'Lesión de menisco medial izquierdo', 80, 30, [], null, ['borrador', 2, null], [1, true]),
    crearPaciente(103, 66, 'Artroplastia total de rodilla', 'Gonartrosis izquierda grado IV', 300, 40, [[MI, 70]], null, ['borrador', 4, 1], [6, true]),
    crearPaciente(104, 35, 'Reparación de tendón de Aquiles', 'Rotura de tendón de Aquiles izquierdo', 10, 8, [], null, [null, null, null], [null, false]),
    crearPaciente(105, 71, 'Artroplastia parcial de cadera', 'Fractura de cuello de fémur izquierdo', 5, 4, [[MI, 3]], null, ['borrador', null, null], [2, false]),
    crearPaciente(106, 29, 'Osteosíntesis de tobillo', 'Fractura de tobillo derecho', 14, 12, [], null, [null, null, null], [null, false]),
  ]);
  const FECHAS_TENTATIVAS_LISTA_2 = Object.freeze([2, 3, 6, 9, 13, 16, 20, 23]);

  // loop_025: pacientes de la lista de cirugía general (l3). Números 201 en adelante.
  const PACIENTES_LISTA_3 = Object.freeze([
    crearPaciente(201, 48, 'Colecistectomía laparoscópica', 'Colelitiasis sintomática', 90, 20, [], null, ['borrador', null, null], [5, true]),
    crearPaciente(202, 57, 'Hernioplastia inguinal', 'Hernia inguinal derecha', 150, 40, [[MI, 30]], null, [null, null, null], [null, false]),
    crearPaciente(203, 39, 'Hernioplastia umbilical', 'Hernia umbilical', 60, 25, [], null, [null, null, null], [12, true]),
  ]);
  const FECHAS_TENTATIVAS_LISTA_3 = Object.freeze([2, 5, 9, 12]);

  // «Acerca de QUIRO» en «Mi cuenta» (decisión 2 de loop_018; D-66, ISO/IEC 42001 A.8.2): las MISMAS palabras que la
  // sección «Papel de la IA» del README de la maqueta. Si una cambia, cambia la otra.
  const ACERCA_DE_QUIRO = Object.freeze({
    puntos: congelarTodo([
      { titulo: 'Quién hizo la maqueta.', texto: 'La construyeron agentes de IA, con supervisión humana: el dueño decide, y en cada loop un rol distinto del autor revisa el trabajo antes de cerrarlo.' },
      { titulo: 'QUIRO no decide con IA.', texto: 'La maqueta no usa IA, y la primera versión de QUIRO sale con automatización por reglas fijas y sin IA en operación (D-67). Las plantillas de materiales proponen por reglas fijas y no deciden: la persona edita y confirma, y el tratante aprueba la hoja. La lista no ordena a los pacientes ni elige por nadie.' },
      { titulo: 'Si QUIRO incorpora IA.', texto: 'El primer candidato es el asistente de consulta de D-68, que solo lee y responde. Antes de diseñarlo se hace una evaluación de impacto y, antes de publicarlo, pruebas de calidad del modelo (D-66, D-67, D-68). No entra en esta maqueta.' },
    ]),
    reglasClinicas: 'Las reglas clínicas que un agente escribió aquí (por ejemplo, los días sin antiagregante) se listan y las valida una persona clínica en la prueba de la maqueta (loop_019, D-66).',
  });

  // ---------- loop_022: muestra CIE-10 (decisión 6) ----------
  // Muestra pequeña de códigos CIE-10 de traumatología para el buscador de la maqueta: NO es la tabla completa ni la
  // oficial. Contenido clínico escrito por un agente (D-66): la pantalla la muestra siempre con este rótulo, y una
  // persona clínica la valida en la prueba de la maqueta. La tabla CIE es de solo lectura (la mantiene QUIRO).
  const ROTULO_MUESTRA_CIE10 = 'Muestra de la maqueta, por validar clínicamente';
  const MUESTRA_CIE10 = congelarTodo([
    { codigo: 'G56.0', descripcion: 'Síndrome del túnel carpiano' },
    { codigo: 'M16.0', descripcion: 'Coxartrosis primaria, bilateral' },
    { codigo: 'M16.1', descripcion: 'Otras coxartrosis primarias' },
    { codigo: 'M16.5', descripcion: 'Otras coxartrosis postraumáticas' },
    { codigo: 'M17.0', descripcion: 'Gonartrosis primaria, bilateral' },
    { codigo: 'M17.1', descripcion: 'Otras gonartrosis primarias' },
    { codigo: 'M17.3', descripcion: 'Otras gonartrosis postraumáticas' },
    { codigo: 'M19.1', descripcion: 'Artrosis postraumática de otras articulaciones' },
    { codigo: 'M20.1', descripcion: 'Hallux valgus (adquirido)' },
    { codigo: 'M21.1', descripcion: 'Deformidad en varo, no clasificada en otra parte' },
    { codigo: 'M23.2', descripcion: 'Trastorno de menisco debido a desgarro o lesión antigua' },
    { codigo: 'M24.4', descripcion: 'Luxación y subluxación recidivante de articulación' },
    { codigo: 'M65.3', descripcion: 'Dedo en gatillo' },
    { codigo: 'M75.1', descripcion: 'Síndrome del manguito rotatorio' },
    { codigo: 'M75.4', descripcion: 'Síndrome de abducción dolorosa del hombro' },
    { codigo: 'M84.1', descripcion: 'Falta de consolidación de fractura (seudoartrosis)' },
    { codigo: 'M87.0', descripcion: 'Necrosis aséptica idiopática del hueso' },
    { codigo: 'S42.0', descripcion: 'Fractura de la clavícula' },
    { codigo: 'S42.2', descripcion: 'Fractura de la epífisis superior del húmero' },
    { codigo: 'S42.3', descripcion: 'Fractura de la diáfisis del húmero' },
    { codigo: 'S43.0', descripcion: 'Luxación de la articulación del hombro' },
    { codigo: 'S46.0', descripcion: 'Traumatismo de tendón del manguito rotatorio del hombro' },
    { codigo: 'S52.5', descripcion: 'Fractura de la epífisis inferior del radio' },
    { codigo: 'S52.6', descripcion: 'Fractura de la epífisis inferior del cúbito y del radio' },
    { codigo: 'S62.0', descripcion: 'Fractura del hueso escafoides de la mano' },
    { codigo: 'S72.0', descripcion: 'Fractura del cuello del fémur' },
    { codigo: 'S72.1', descripcion: 'Fractura pertrocantérea del fémur' },
    { codigo: 'S72.3', descripcion: 'Fractura de la diáfisis del fémur' },
    { codigo: 'S72.4', descripcion: 'Fractura de la epífisis inferior del fémur' },
    { codigo: 'S82.0', descripcion: 'Fractura de la rótula' },
    { codigo: 'S82.1', descripcion: 'Fractura de la epífisis superior de la tibia (meseta tibial)' },
    { codigo: 'S82.2', descripcion: 'Fractura de la diáfisis de la tibia' },
    { codigo: 'S82.5', descripcion: 'Fractura del maléolo interno' },
    { codigo: 'S82.6', descripcion: 'Fractura del maléolo externo' },
    { codigo: 'S82.8', descripcion: 'Fractura de otras partes de la pierna (bimaleolar, trimaleolar)' },
    { codigo: 'S83.2', descripcion: 'Desgarro de meniscos, presente' },
    { codigo: 'S83.5', descripcion: 'Esguince y torcedura del ligamento cruzado de la rodilla' },
    { codigo: 'S86.0', descripcion: 'Traumatismo del tendón de Aquiles' },
    { codigo: 'S92.0', descripcion: 'Fractura del calcáneo' },
    { codigo: 'S93.4', descripcion: 'Esguince y torcedura del tobillo' },
    { codigo: 'T84.0', descripcion: 'Complicación mecánica de prótesis articular interna' },
    { codigo: 'T84.1', descripcion: 'Complicación mecánica de dispositivo de fijación interna de huesos de un miembro' },
    { codigo: 'Z47.0', descripcion: 'Cuidados posteriores al retiro de placa u otro dispositivo de fijación interna' },
  ]);

  // De dónde sale el registro inicial de cada lista (lo arma app.js con los datos inventados de arriba).
  const DATOS_INVENTADOS_POR_LISTA = Object.freeze({
    l1: Object.freeze({ pacientes: Object.freeze([...PACIENTES, ...OPERADOS, ...SALIDOS]), fechasTentativasEnDias: FECHAS_TENTATIVAS_EN_DIAS, plantillas: PLANTILLAS,
      stockHaceDias: STOCK_INFORMADO_HACE_DIAS, ultimaNovedadHaceDias: ULTIMA_NOVEDAD_HACE_DIAS }),
    l2: Object.freeze({ pacientes: PACIENTES_LISTA_2, fechasTentativasEnDias: FECHAS_TENTATIVAS_LISTA_2, plantillas: Object.freeze([]),
      stockHaceDias: 10, ultimaNovedadHaceDias: 3 }),
    l3: Object.freeze({ pacientes: PACIENTES_LISTA_3, fechasTentativasEnDias: FECHAS_TENTATIVAS_LISTA_3, plantillas: Object.freeze([]),
      stockHaceDias: 15, ultimaNovedadHaceDias: 2 }),
  });

  raiz.QuiroDatos = Object.freeze({
    AJUSTES_DE_PRUEBA, CONTEXTO, PERSONAS, PACIENTES, OPERADOS, TIPOS_CIRUGIA_BASE, CIRUGIAS_POR_ESPECIALIDAD, AUTORIZACIONES_BASE,
    FECHAS_TENTATIVAS_EN_DIAS, ULTIMA_NOVEDAD_HACE_DIAS,
    SALIDOS, MATERIALES_POR_CIRUGIA, MOTIVO_HOJA_DEVUELTA, DATOS_CONTACTO, PEDIDOS_POR_TELEFONO, LADOS_INVENTADOS, PLANTILLAS, STOCK_INFORMADO_HACE_DIAS,
    ANTIAGREGANTES, LLAMADAS, LLAMADAS_OPERADOS, FECHAS_PASADAS,
    CUENTAS, CEDULAS_PARA_PROBAR, REGLAS_PLAN, TEXTO_PRECIO, PRUEBAS_INICIALES, PLANES_INICIALES, SIMULACIONES, CEDULAS_VALIDAS_PARA_PROBAR, HOSPITALES, ESPECIALIDADES, LISTAS, EQUIPOS, SESIONES, PASOS_AJUSTES, CATALOGO_AJUSTES, CAMBIOS_AJUSTES,
    PREGUNTAS_PARA_LA_PRUEBA, PLANTILLAS_HOSPITAL, DATOS_INVENTADOS_POR_LISTA, ACERCA_DE_QUIRO,
    ROTULO_MUESTRA_CIE10, MUESTRA_CIE10,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
