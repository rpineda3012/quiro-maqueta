'use strict';
// Reglas nuevas de loop_016: validación del formulario, tope de la autorización, repetido por
// cédula, orden con «puestos primero», pendientes y operados, calendario, permisos por papel,
// historial firmado y recordatorio de lista sin novedades. Desde loop_017: permisos de la hoja,
// salidos de la lista, catálogo de causas con su marca, motivo y desenlace de cada fecha, fechas sin
// desenlace, antiagregante, a quién llamar y el resultado de la llamada.
// Funciones puras (sin DOM ni reloj): reciben «hoy» y los ajustes como datos.
// Usa las fechas de estado.js. Se carga en el navegador (globalThis.QuiroReglas) y en Node.

(function iniciarModuloReglas(raiz) {
  const E = typeof module !== 'undefined' && module.exports ? require('./estado.js') : raiz.QuiroEstado;
  if (!E) throw new Error('reglas.js necesita estado.js cargado antes');

  const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const ORDEN_ESTADO = Object.freeze({ listo: 0, caduca: 1, falta: 2 });
  const PAPELES = Object.freeze(['postgradista', 'tratante']);
  const MODOS = Object.freeze(['dirigida', 'autogestionada']);
  // Mapas sin prototipo para las listas cerradas que se leen con valores guardados en el navegador:
  // una clave como «constructor» no encuentra nada heredado (H2 de loop_016; H4 de loop_015).
  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));

  // ---------- Ajustes ----------
  function exigirAjuste(ajustes, clave, tipo) {
    const valor = ajustes ? ajustes[clave] : undefined;
    const ok = tipo === 'lista' ? Array.isArray(valor) : typeof valor === 'number';
    if (!ok) throw new Error(`Falta el ajuste «${clave}»`);
    return valor;
  }

  // ---------- Fechas como texto ----------
  const dosCifras = (n) => String(n).padStart(2, '0');

  function convertirFechaATexto(fecha) {
    if (!fecha) return '';
    return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
  }

  function leerFechaTexto(texto) {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texto || '').trim());
    if (!partes) return null;
    const [anio, mes, dia] = partes.slice(1).map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    const esReal = fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia;
    return esReal ? fecha : null;
  }

  function convertirMomentoATexto(momento) {
    return `${convertirFechaATexto(momento)}T${dosCifras(momento.getHours())}:${dosCifras(momento.getMinutes())}:${dosCifras(momento.getSeconds())}`;
  }

  function leerMomentoTexto(texto) {
    const fecha = leerFechaTexto(String(texto || '').slice(0, 10));
    if (!fecha) return null;
    const hora = /T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(texto);
    if (hora) fecha.setHours(Number(hora[1]), Number(hora[2]), Number(hora[3] || 0));
    return fecha;
  }

  function formatearFechaHora(momento) {
    return `${E.formatearFecha(momento)}, ${dosCifras(momento.getHours())}:${dosCifras(momento.getMinutes())}`;
  }

  function formatearFechaConDia(fecha) {
    return `${DIAS_CORTOS[fecha.getDay()]} ${E.formatearFecha(fecha)}`;
  }

  // ---------- Texto ----------
  function normalizarTexto(texto) {
    return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  const estaVacio = (valor) => String(valor === undefined || valor === null ? '' : valor).trim() === '';

  // ---------- Formulario «Anotar paciente» (decisiones 3, 5, 6 y 7) ----------
  function validarCedula(texto, ajustes) {
    const digitos = exigirAjuste(ajustes, 'digitosCedula');
    const limpio = String(texto || '').trim();
    if (limpio === '') return 'Escriba la cédula.';
    if (!/^\d+$/.test(limpio)) return 'La cédula lleva solo números, sin guiones ni espacios.';
    if (limpio.length !== digitos) return `La cédula lleva ${digitos} números; tiene ${limpio.length}.`;
    return null;
  }

  // loop_031 (DISENO_ALTA_Y_PLAN.md §3.4; D-031-2): la cédula ecuatoriana de una persona, con su dígito verificador
  // (módulo 10). Solo para la cédula que CREA una cuenta: la del paciente y las ya guardadas siguen con validarCedula.
  const PROVINCIA_MINIMA = 1;
  const PROVINCIA_MAXIMA = 24;
  const PROVINCIA_EXTERIOR = 30;
  const TERCER_NUMERO_MAXIMO_PERSONA = 5;
  const COEFICIENTES_CEDULA = Object.freeze([2, 1, 2, 1, 2, 1, 2, 1, 2]);
  const BASE_MODULO = 10;

  function calcularVerificadorCedula(primeros) {
    const suma = COEFICIENTES_CEDULA.reduce((total, coeficiente, i) => {
      const producto = Number(primeros[i]) * coeficiente;
      return total + (producto > BASE_MODULO - 1 ? producto - (BASE_MODULO - 1) : producto);
    }, 0);
    return (BASE_MODULO - (suma % BASE_MODULO)) % BASE_MODULO;
  }

  function validarCedulaPersona(texto, ajustes) {
    const forma = validarCedula(texto, ajustes);
    if (forma) return forma;
    const limpio = String(texto).trim();
    const provincia = Number(limpio.slice(0, 2));
    if (!(provincia >= PROVINCIA_MINIMA && provincia <= PROVINCIA_MAXIMA) && provincia !== PROVINCIA_EXTERIOR) {
      return `Los dos primeros números de la cédula son la provincia (0${PROVINCIA_MINIMA} a ${PROVINCIA_MAXIMA}, o ${PROVINCIA_EXTERIOR}): revise la cédula.`;
    }
    if (Number(limpio[2]) > TERCER_NUMERO_MAXIMO_PERSONA) {
      return `El tercer número de la cédula de una persona va de 0 a ${TERCER_NUMERO_MAXIMO_PERSONA}: revise la cédula.`;
    }
    if (calcularVerificadorCedula(limpio) !== Number(limpio[COEFICIENTES_CEDULA.length])) {
      return 'La cédula no es válida: el último número no corresponde a los anteriores. Revise que esté bien escrita.';
    }
    return null;
  }

  // Un validador por campo obligatorio; los campos «de esta lista» (lado, observaciones) son opcionales.
  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §3): la fecha de nacimiento, el documento y la nacionalidad los valida
  // identidad_paciente.js; aquí quedan el nombre, el diagnóstico y la cirugía.
  const VALIDADORES_PACIENTE = Object.freeze({
    nombre: (v) => (estaVacio(v) ? 'Escriba los nombres y apellidos.' : null),
    diagnostico: (v) => (estaVacio(v) ? 'Escriba el diagnóstico.' : null),
    cirugia: (v) => (estaVacio(v) ? 'Elija la cirugía de la lista.' : null),
  });

  function validarCampoPaciente(campo, valor, ajustes) {
    const validar = Object.hasOwn(VALIDADORES_PACIENTE, campo) ? VALIDADORES_PACIENTE[campo] : null;
    return validar ? validar(valor, ajustes) : null;
  }

  function validarPaciente(datos, ajustes) {
    const errores = {};
    Object.keys(VALIDADORES_PACIENTE).forEach((campo) => {
      const mensaje = validarCampoPaciente(campo, datos ? datos[campo] : '', ajustes);
      if (mensaje) errores[campo] = mensaje;
    });
    return errores;
  }

  function validarTipoLocal(nombre, existentes) {
    if (estaVacio(nombre)) return 'Escriba el nombre del tipo de cirugía.';
    const buscado = normalizarTexto(nombre);
    const igual = existentes.find((tipo) => normalizarTexto(tipo) === buscado);
    return igual ? `Ese tipo ya está en la lista: «${igual}».` : null;
  }

  // ---------- Chequeo (decisiones 8 y 9) ----------
  function validarAutorizacion(autorizacion, hoy, ajustes) {
    const meses = exigirAjuste(ajustes, 'mesesMaximoAutorizacion');
    const { emitidaEl, venceEl } = autorizacion || {};
    if (!emitidaEl) return { emitidaEl: 'Escriba la fecha de emisión del papel.' };
    if (E.calcularDiasEntre(hoy, emitidaEl) > 0) return { emitidaEl: 'La fecha de emisión no puede ser posterior a hoy.' };
    if (!venceEl) return {};
    if (venceEl < emitidaEl) return { venceEl: '«Vale hasta» no puede ser anterior a la fecha de emisión.' };
    const tope = E.sumarMeses(emitidaEl, meses);
    if (venceEl > tope) {
      return { venceEl: `Una autorización no vale más de ${meses} meses: como máximo hasta el ${E.formatearFecha(tope)}.` };
    }
    return {};
  }

  function sugerirVenceExamenes(tomadosEl, ajustes) {
    const meses = exigirAjuste(ajustes, 'mesesVigenciaExamenes');
    return tomadosEl ? E.sumarMeses(tomadosEl, meses) : null;
  }

  function validarExamenes(examenes, hoy) {
    const { tomadosEl, venceEl } = examenes || {};
    if (tomadosEl && E.calcularDiasEntre(hoy, tomadosEl) > 0) {
      return { tomadosEl: 'La fecha de toma no puede ser posterior a hoy.' };
    }
    if (tomadosEl && venceEl && venceEl < tomadosEl) {
      return { venceEl: '«Valen hasta» no puede ser anterior a la fecha de toma.' };
    }
    return {};
  }

  // Qué cambió en el chequeo, en frases para el historial (decisión 15, C.8; H1 de la revisión):
  // todo cambio queda firmado, también vaciar un campo. Fechas como texto AAAA-MM-DD; null y '' valen lo mismo.
  const igualTexto = (a, b) => (a || '') === (b || '');
  const describirFechaTexto = (texto) => formatearFechaConDia(leerFechaTexto(texto));

  function describirCambiosChequeo(antes, despues, ajustes) {
    const cambios = [];
    const exAntes = antes.examenes || {};
    const exDespues = despues.examenes || {};
    if (!igualTexto(exAntes.tomadosEl, exDespues.tomadosEl) || !igualTexto(exAntes.venceEl, exDespues.venceEl)) {
      if (!exDespues.tomadosEl && !exDespues.venceEl) {
        cambios.push('Chequeo: exámenes de sangre, sin fecha anotada');
      } else {
        const partes = [exDespues.tomadosEl ? `tomados el ${describirFechaTexto(exDespues.tomadosEl)}` : 'sin fecha de toma',
          exDespues.venceEl ? `valen hasta el ${describirFechaTexto(exDespues.venceEl)}` : 'vigencia sugerida'];
        cambios.push(`Chequeo: exámenes de sangre, ${partes.join(', ')}`);
      }
    }
    despues.autorizaciones.forEach((a, i) => {
      const previa = antes.autorizaciones[i];
      if (!previa) cambios.push(`Chequeo: su médico pide la autorización de ${a.quien}`);
      const cambio = !previa || !igualTexto(previa.emitidaEl, a.emitidaEl) || !igualTexto(previa.venceEl, a.venceEl);
      if (!cambio) return;
      if (a.emitidaEl) {
        const vence = E.calcularVenceAutorizacion({ emitidaEl: leerFechaTexto(a.emitidaEl), venceEl: leerFechaTexto(a.venceEl) }, ajustes);
        cambios.push(`Chequeo: autorización de ${a.quien} emitida el ${describirFechaTexto(a.emitidaEl)}, vale hasta el ${formatearFechaConDia(vence)}`);
      } else if (previa) {
        cambios.push(`Chequeo: autorización de ${a.quien}, sin fecha anotada`);
      }
    });
    if (!igualTexto(antes.coberturaVenceEl, despues.coberturaVenceEl)) {
      cambios.push(despues.coberturaVenceEl
        ? `Chequeo: cobertura del seguro vence el ${describirFechaTexto(despues.coberturaVenceEl)}`
        : 'Chequeo: sin cobertura del seguro anotada');
    }
    return cambios;
  }

  // ---------- Orden y desenlace (decisiones 11 y 12) ----------
  const porAntiguedad = (a, b) => b.ingresoHaceDias - a.ingresoHaceDias;

  function ordenarLista(pacientes, opciones) {
    const listosPrimero = Boolean(opciones && opciones.listosPrimero);
    const puestos = pacientes.filter((p) => p.puestoPrimero)
      .sort((a, b) => String(a.puestoPrimero.cuando).localeCompare(String(b.puestoPrimero.cuando)));
    const resto = pacientes.filter((p) => !p.puestoPrimero).sort((a, b) => {
      if (listosPrimero) {
        const diferencia = ORDEN_ESTADO[a.estadoGeneral] - ORDEN_ESTADO[b.estadoGeneral];
        if (diferencia !== 0) return diferencia;
      }
      return porAntiguedad(a, b);
    });
    return { puestos, resto };
  }

  // Un paciente que salió de la lista (no desea, se operó en otro lugar, derivado; loop_017) no es pendiente.
  function separarPorDesenlace(pacientes) {
    const operados = pacientes.filter((p) => p.operadoEl)
      .sort((a, b) => String(b.operadoEl).localeCompare(String(a.operadoEl)));
    return { pendientes: pacientes.filter((p) => !p.operadoEl && !p.salidaEl), operados };
  }

  function listarSalidos(pacientes) {
    return pacientes.filter((p) => p.salidaEl && !p.operadoEl)
      .sort((a, b) => String(b.salidaEl).localeCompare(String(a.salidaEl)));
  }

  // ---------- Calendario (decisión 14; catálogo 4.1 y 4.3) ----------
  // sentido 1: al siguiente día con quirófano; -1: al anterior (para fechas que ya pasaron).
  function ajustarADiaHabil(fecha, diasSemana, sentido) {
    if (!Array.isArray(diasSemana) || diasSemana.length === 0) {
      throw new Error('No hay días de quirófano en la semana');
    }
    const paso = sentido === -1 ? -1 : 1;
    let dia = fecha;
    while (!diasSemana.includes(dia.getDay())) dia = E.sumarDias(dia, paso);
    return dia;
  }

  // Columnas: los días de la semana con quirófano, de lunes a domingo; null = día fuera del mes.
  function armarSemanasDelMes(anio, mes, diasSemana) {
    const columnas = [1, 2, 3, 4, 5, 6, 0].filter((d) => diasSemana.includes(d));
    const semanas = [];
    let columnaPrevia = Infinity;
    const ultimo = new Date(anio, mes + 1, 0).getDate();
    for (let dia = 1; dia <= ultimo; dia += 1) {
      const fecha = new Date(anio, mes, dia);
      const columna = columnas.indexOf(fecha.getDay());
      if (columna === -1) continue;
      // Una columna igual o anterior a la previa quiere decir que empezó otra semana.
      if (columna <= columnaPrevia) semanas.push(columnas.map(() => null));
      semanas.at(-1)[columna] = fecha;
      columnaPrevia = columna;
    }
    return semanas;
  }

  function contarCirugiasPorDia(pacientes) {
    const cuenta = {};
    pacientes.forEach((p) => {
      if (p.operadoEl || !p.quirofano || !p.quirofano.fecha) return;
      const dia = p.quirofano.fecha;
      cuenta[dia] = cuenta[dia] || { total: 0, sinAprobar: 0 };
      cuenta[dia].total += 1;
      if (!p.quirofano.aprobada) cuenta[dia].sinAprobar += 1;
    });
    return cuenta;
  }

  const NOMBRES_DIA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  function describirDiasSemana(diasSemana) {
    const orden = [1, 2, 3, 4, 5, 6, 0].filter((d) => diasSemana.includes(d));
    const seguidos = orden.every((d, i) => i === 0 || d === orden[i - 1] + 1);
    if (seguidos && orden.length > 2) return `de ${NOMBRES_DIA_LARGO[orden[0]]} a ${NOMBRES_DIA_LARGO[orden.at(-1)]}`;
    return orden.map((d) => NOMBRES_DIA_LARGO[d]).join(', ');
  }

  function validarFechaTentativa(fecha, hoy, diasSemana, existentes) {
    if (!fecha) return 'Elija un día.';
    if (E.calcularDiasEntre(hoy, fecha) < 0) return 'Ese día ya pasó.';
    if (!diasSemana.includes(fecha.getDay())) {
      return `Ese día no tiene quirófano: en esta maqueta, ${describirDiasSemana(diasSemana)} (valor de prueba).`;
    }
    if (existentes.includes(convertirFechaATexto(fecha))) return 'Ese día ya es fecha tentativa.';
    return null;
  }

  function calcularEstadoMes(pacientes, anio, mes, aprobacion) {
    const prefijo = `${anio}-${dosCifras(mes + 1)}-`;
    const delMes = pacientes.filter((p) => !p.operadoEl && p.quirofano && String(p.quirofano.fecha || '').startsWith(prefijo));
    const sinAprobar = delMes.filter((p) => !p.quirofano.aprobada).length;
    return {
      conFecha: delMes.length,
      sinAprobar,
      aprobacion: aprobacion || null,
      aprobado: Boolean(aprobacion) && sinAprobar === 0,
    };
  }

  // ---------- Permisos por papel y modo de la lista (decisiones 10 y 13; C.1, D-8) ----------
  function obtenerPermisos(papel, modo) {
    if (!PAPELES.includes(papel)) throw new Error(`El papel «${papel}» no existe`);
    if (!MODOS.includes(modo)) throw new Error(`El modo «${modo}» no existe`);
    const decide = papel === 'tratante' || modo === 'autogestionada';
    return Object.freeze({
      anotarPaciente: true,
      anotarChequeo: true,
      ponerPrimero: true,
      colocarEnCalendario: true,
      proponerFecha: !decide,
      darFecha: decide,
      autorizarFecha: decide,
      devolverFecha: decide,
      aprobarMes: decide,
      // loop_017 (decisión 2; catálogo 5.1): el postgradista arma y envía la hoja; quien decide la aprueba o la devuelve.
      armarHoja: true,
      enviarHoja: true,
      aprobarHoja: decide,
      devolverHoja: decide,
      guardarPlantilla: true,
      marcarPedido: true,
      marcarLlegada: true,
      llamarPaciente: true,
      anotarDesenlace: true,
      sacarDeLaLista: true,
    });
  }

  // ---------- Catálogo de causas (catálogo 9.1; diagnóstico (b) filas 1 a 12, más «otra») ----------
  // Un solo catálogo para todos (un hospital no agrega ni quita causas: caso no claro 15). Marca con la
  // definición del diagnóstico; las que el diagnóstico deja abiertas (filas 4, 9 y 11) van «por confirmar».
  const MARCAS = crearMapa({ evitable: 'evitable', noEvitable: 'no evitable', porConfirmar: 'por confirmar' });
  const CAUSAS = Object.freeze([
    { id: 'material', fila: 1, marca: 'evitable', nombre: 'Falta de material o implante' },
    { id: 'noContesta', fila: 2, marca: 'evitable', nombre: 'El paciente no contesta o no acude' },
    { id: 'chequeo', fila: 3, marca: 'evitable', nombre: 'Chequeo o autorización vencido o incompleto' },
    { id: 'examenAlterado', fila: 4, marca: 'porConfirmar', nombre: 'Examen prequirúrgico alterado' },
    { id: 'cobertura', fila: 5, marca: 'evitable', nombre: 'Cobertura del seguro vencida' },
    { id: 'antiagreganteSinAviso', fila: 6, marca: 'evitable', nombre: 'Antiagregante sin dejar: no se le avisó' },
    { id: 'antiagreganteNoLoDejo', fila: 6, marca: 'noEvitable', nombre: 'Antiagregante sin dejar: se le avisó y no lo dejó' },
    { id: 'horasQuirofano', fila: 7, marca: 'evitable', nombre: 'Faltaron horas de quirófano (se alargó o se programó de más)' },
    { id: 'emergencia', fila: 8, marca: 'noEvitable', nombre: 'El quirófano lo ocupó una emergencia' },
    { id: 'personal', fila: 9, marca: 'porConfirmar', nombre: 'Falta de personal (anestesia, enfermería)' },
    { id: 'enfermedadAguda', fila: 10, marca: 'noEvitable', nombre: 'Gripe u otra enfermedad aguda del paciente' },
    { id: 'obras', fila: 11, marca: 'porConfirmar', nombre: 'Quirófano cerrado por obras' },
    { id: 'pacienteDesiste', fila: 12, marca: 'noEvitable', nombre: 'El paciente ya no desea, se operó en otro lugar o aplaza' },
    { id: 'otra', fila: null, marca: 'porConfirmar', nombre: 'Otra (escriba cuál)' },
  ].map((c) => Object.freeze(c)));

  // loop_022: el catálogo de motivos llega como último parámetro opcional (los motivos de la tabla del hospital, misma
  // forma { id, nombre, marca }). Sin él, CAUSAS: los llamadores de hoy no cambian. Lo que no es lista (p. ej. el índice
  // que pasa every) también usa CAUSAS.
  const elegirCausas = (causas) => (Array.isArray(causas) ? causas : CAUSAS);
  const buscarCausa = (id, causas) => elegirCausas(causas).find((c) => c.id === id) || null;
  const SUPO = crearMapa({ dia: 'se supo el día de la cirugía', antes: 'se supo antes de la fecha' });

  function calcularMarcaCausa(causaId, supo, causas) {
    const causa = buscarCausa(causaId, causas);
    if (!causa) throw new Error(`La causa «${causaId}» no está en el catálogo`);
    // Diagnóstico (b) fila 4: el examen alterado que aparece el día de la cirugía es no evitable.
    if (causa.id === 'examenAlterado' && supo === 'dia') return 'noEvitable';
    return causa.marca;
  }

  function validarMotivo(motivo, causas) {
    const m = motivo || {};
    if (!buscarCausa(m.causa, causas)) return { causa: 'Elija el motivo de la lista.' };
    if (m.causa === 'otra' && estaVacio(m.otraTexto)) return { otraTexto: 'Escriba cuál fue el motivo.' };
    if (m.causa === 'examenAlterado' && !Object.hasOwn(SUPO, m.supo || '')) return { supo: 'Diga si se supo el día de la cirugía o antes.' };
    return {};
  }

  function describirMotivo(motivo, causas) {
    const causa = buscarCausa(motivo.causa, causas);
    if (!causa) throw new Error(`La causa «${motivo.causa}» no está en el catálogo`);
    const marca = MARCAS[calcularMarcaCausa(causa.id, motivo.supo, causas)];
    if (causa.id === 'otra') return `Otra: ${String(motivo.otraTexto).trim()} (${marca})`;
    if (causa.id === 'examenAlterado') return `${causa.nombre}, ${SUPO[motivo.supo]} (${marca})`;
    return `${causa.nombre} (${marca})`;
  }

  // ---------- Desenlace de cada fecha (decisión 10; «Primero, registrar»; catálogo 9.2) ----------
  const DESENLACES = crearMapa({ operada: 'Operada', suspendida: 'Suspendida', movida: 'Movida' });
  const DESTINOS = crearMapa({ otraFecha: 'a otra fecha', derivada: 'derivada a otro prestador' });
  const QUIENES_AVISAN = crearMapa({
    postgradista: 'Postgradista', residente: 'Médico residente', tratante: 'Tratante', jefe: 'Jefe a cargo de los postgradistas', otro: 'Otra persona del equipo',
  });

  function validarDesenlace(datos, hoy, causas) {
    const d = datos || {};
    if (!Object.hasOwn(DESENLACES, d.desenlace || '')) return { desenlace: 'Elija qué pasó con esta fecha.' };
    if (d.desenlace === 'operada') return {};
    const errores = Object.assign({}, validarMotivo(d, causas));
    if (!Object.hasOwn(QUIENES_AVISAN, d.quienAviso || '')) errores.quienAviso = 'Diga quién le avisó al paciente.';
    if (d.desenlace === 'movida') {
      if (!Object.hasOwn(DESTINOS, d.destino || '')) errores.destino = 'Diga si se movió a otra fecha o se derivó.';
      else if (d.destino === 'otraFecha') {
        const nueva = leerFechaTexto(d.nuevaFecha);
        if (!nueva) errores.nuevaFecha = 'Elija la nueva fecha.';
        else if (E.calcularDiasEntre(hoy, nueva) < 0) errores.nuevaFecha = 'La nueva fecha no puede haber pasado.';
      }
    }
    return errores;
  }

  // Una fecha cerrada leída del guardado del navegador solo vale si cada clave es PROPIA de su catálogo
  // (H2 de la revisión de loop_017; misma clase que H2 de loop_016): si no, el guardado se descarta.
  const esClavePropia = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const esTextoOVacio = (valor) => valor === undefined || valor === null || typeof valor === 'string';

  function esFechaCerradaValida(f, causas) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return false;
    if (!leerFechaTexto(f.fecha) || typeof f.aprobada !== 'boolean') return false;
    if (!esClavePropia(DESENLACES, f.desenlace)) return false;
    if (![f.otraTexto, f.supo, f.quienAviso, f.destino, f.nuevaFecha].every(esTextoOVacio)) return false;
    if (f.supo && !esClavePropia(SUPO, f.supo)) return false;
    if (f.quienAviso && !esClavePropia(QUIENES_AVISAN, f.quienAviso)) return false;
    if (f.desenlace === 'operada') return f.causa === null || f.causa === undefined;
    if (!buscarCausa(f.causa, causas) || !esClavePropia(MARCAS, f.marca)) return false;
    return f.desenlace !== 'movida' || esClavePropia(DESTINOS, f.destino);
  }

  // Mover una fecha dada pide lo mismo que cerrarla como «movida» desde «Anotar qué pasó» (O2 de la revisión).
  function validarMovimiento(datos, causas) {
    const d = datos || {};
    const errores = Object.assign({}, validarMotivo(d, causas));
    if (!esClavePropia(QUIENES_AVISAN, d.quienAviso)) errores.quienAviso = 'Diga quién le avisó al paciente.';
    return errores;
  }

  // Salida de la lista de un paciente SIN fecha (O3 de la revisión; «Primero, registrar» punto 4). Quien tiene
  // fecha sale desde la llamada o anotando qué pasó con su fecha: así esa fecha queda cerrada y cuenta en M1.
  const MOTIVOS_SALIDA = crearMapa({ noDesea: 'Ya no desea operarse', otroLugar: 'Se operó en otro lugar' });

  function validarSalidaSinFecha(datos, paciente) {
    if (!paciente || paciente.operadoEl || paciente.salidaEl) throw new Error('Este paciente ya no está en la lista');
    if (paciente.quirofano && paciente.quirofano.fecha) throw new Error('Un paciente con fecha sale anotando qué pasó con su fecha');
    return esClavePropia(MOTIVOS_SALIDA, (datos || {}).motivo) ? {} : { motivo: 'Elija por qué sale de la lista.' };
  }

  const sigueEnLista = (p) => !p.operadoEl && !p.salidaEl;

  function listarFechasSinDesenlace(pacientes, hoy) {
    const hoyTexto = convertirFechaATexto(hoy);
    return pacientes.filter((p) => sigueEnLista(p) && p.quirofano && p.quirofano.fecha && p.quirofano.fecha < hoyTexto)
      .sort((a, b) => a.quirofano.fecha.localeCompare(b.quirofano.fecha));
  }

  // ---------- Antiagregante (decisión 9; catálogo 8.2): no se apaga ----------
  // Se le dice que lo deje el MAYOR entre sus días anotados y el piso (7): nunca menos (H1 de la revisión de
  // loop_017, decisión del Director). El aviso al equipo llega con esos mismos días. Si no se sabe si toma, el
  // recordatorio pide preguntarlo. `diasAnotados` guarda lo que anotó, para decirlo en el guion.
  function calcularIndicacionAntiagregante(antiagregante, fechaCirugia, ajustes) {
    const piso = exigirAjuste(ajustes, 'diasAntiagreganteSinDato');
    const a = antiagregante || { toma: null };
    if (a.toma === false) return { aplica: false };
    const anotados = Number.isInteger(a.dias) && a.dias > 0;
    const dias = Math.max(anotados ? a.dias : piso, piso);
    const fecha = leerFechaTexto(fechaCirugia);
    return {
      aplica: true,
      preguntar: a.toma !== true,
      nombre: a.nombre || '',
      dias,
      anotados,
      diasAnotados: anotados ? a.dias : null,
      diasAviso: dias,
      dejarDesde: fecha ? E.sumarDias(fecha, -dias) : null,
    };
  }

  function validarDiasAntiagregante(texto) {
    const limpio = String(texto === undefined || texto === null ? '' : texto).trim();
    if (limpio === '') return null;
    const dias = Number(limpio);
    return /^\d+$/.test(limpio) && dias >= 1 && dias <= 30 ? null : 'Los días van de 1 a 30, en números enteros.';
  }

  // ---------- A quién llamar (decisión 9; catálogo 8.1) ----------
  function listarPorLlamar(pacientes, hoy, ajustes) {
    const anticipacion = exigirAjuste(ajustes, 'diasAnticipacionLlamada');
    return pacientes
      .filter((p) => sigueEnLista(p) && p.quirofano && p.quirofano.fecha && p.quirofano.aprobada)
      .map((p) => {
        const fecha = p.quirofano.fecha;
        const llamadas = (p.llamadas || []).filter((l) => l.fecha === fecha);
        const antiagregante = calcularIndicacionAntiagregante(p.antiagregante, fecha, ajustes);
        const ventana = Math.max(anticipacion, antiagregante.aplica ? antiagregante.diasAviso : 0);
        const intentos = llamadas.filter((l) => l.resultado === 'noContesta');
        return {
          id: p.id, nombre: p.nombre, fecha, ventana,
          dias: E.calcularDiasEntre(hoy, leerFechaTexto(fecha)),
          confirmada: llamadas.some((l) => l.resultado === 'confirmo'),
          intentos: intentos.length,
          ultimoIntento: intentos.length ? intentos.map((l) => l.cuando).sort().at(-1) : null,
        };
      })
      .filter((x) => !x.confirmada && x.dias >= 0 && x.dias <= x.ventana)
      .map(({ id, nombre, fecha, dias, intentos, ultimoIntento }) => ({ id, nombre, fecha, dias, intentos, ultimoIntento }))
      .sort((a, b) => a.dias - b.dias || a.id.localeCompare(b.id));
  }

  // ---------- Guion y resultado de la llamada (decisión 9; catálogos 5.4, 8.2 y 2.7) ----------
  // Lo que se le dice: lo que ya venció y lo que vence antes de la fecha de la cirugía.
  function listarLoQueVenceAntesDe(partes, fechaCirugia) {
    const fecha = leerFechaTexto(fechaCirugia);
    if (!fecha) return [];
    return partes.filter((p) => p.venceEl && p.venceEl < fecha).sort((a, b) => a.venceEl - b.venceEl);
  }

  const RESULTADOS_LLAMADA = crearMapa({
    confirmo: 'Confirmó', noContesta: 'No contesta', noDesea: 'Ya no desea operarse', otroLugar: 'Se operó en otro lugar',
  });
  const sacaDeLaLista = (resultado) => resultado === 'noDesea' || resultado === 'otroLugar';

  function validarResultadoLlamada(datos) {
    const d = datos || {};
    if (!Object.hasOwn(RESULTADOS_LLAMADA, d.resultado || '')) return { resultado: 'Elija qué pasó en la llamada.' };
    if (d.resultado === 'confirmo' && d.antiagreganteAplica && !d.antiagreganteDicho) {
      return { antiagregante: 'Marque que le dijo lo del antiagregante antes de anotar que confirmó.' };
    }
    return {};
  }

  // ---------- Historial firmado (decisión 15; C.8) ----------
  function crearEntradaHistorial(que, persona, momento) {
    if (estaVacio(que)) throw new Error('Una entrada del historial necesita qué pasó');
    if (!persona || estaVacio(persona.nombre) || estaVacio(persona.papel)) {
      throw new Error('Una entrada del historial necesita la firma: papel y nombre');
    }
    return { que, papel: persona.papel, nombre: persona.nombre, cuando: convertirMomentoATexto(momento) };
  }

  function agregarAlHistorial(historial, entrada) {
    return [...(historial || []), entrada];
  }

  // Una sola regla de firma y de claves peligrosas para lo que se guarda (M3 de la revisión de loop_022): la usan
  // materiales.js, tablas_referencia.js (que además pide la hora) y guardado.js.
  const esTextoConContenido = (v) => typeof v === 'string' && !estaVacio(v);
  const esFirmaValida = (f) => Boolean(f) && typeof f === 'object' && !Array.isArray(f)
    && esTextoConContenido(f.papel) && esTextoConContenido(f.nombre)
    && typeof f.cuando === 'string' && Boolean(leerMomentoTexto(f.cuando));

  // H2 de loop_016: ninguna clave que pueda tocar el prototipo. Mira solo las claves propias de ese objeto.
  const CLAVES_PELIGROSAS = Object.freeze(['__proto__', 'constructor', 'prototype']);
  const tieneClavePeligrosa = (o) => Boolean(o) && typeof o === 'object' && !Array.isArray(o)
    && CLAVES_PELIGROSAS.some((c) => Object.hasOwn(o, c));

  // ---------- loop_027: alerta «Fecha en riesgo» (DISENO_ALERTA_FICHA_EQUIPO.md §3) ----------
  // Lee las partes del chequeo que ya armó estado.js (no recalcula vigencias) y recibe el motivo de materiales ya
  // calculado por materiales.js: reglas.js no carga materiales.js (la dependencia va materiales → reglas → estado).
  const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

  function describirMotivoParte(parte, hoy, fechaCirugia) {
    const nombre = capitalizar(parte.nombre);
    if (!parte.venceEl) return capitalizar(parte.textoFalta);
    if (parte.venceEl < hoy) return `${nombre}: ${parte.detalle}`;
    // Lo que vence el mismo día de la cirugía vale ese día (D-2; mismo criterio que listarLoQueVenceAntesDe).
    if (parte.venceEl >= fechaCirugia) return null;
    const antes = E.calcularDiasEntre(parte.venceEl, fechaCirugia);
    const cuando = antes === 1 ? 'el día antes de la cirugía' : `${antes} días antes de la cirugía`;
    return `${nombre}: vence el ${E.formatearFecha(parte.venceEl)}, ${cuando}`;
  }

  // loop_029: ladoSinAnotar es opcional (ausente = false) y, si viene, va primero (D-L8): es el único motivo que puede
  // terminar en operar del lado equivocado, y la fila de la lista muestra solo el primero.
  function calcularFechaEnRiesgo(datos, hoy) {
    if (!(hoy instanceof Date)) throw new Error('calcularFechaEnRiesgo necesita la fecha de hoy');
    const { fechaCirugia, partesChequeo, motivoMateriales, cerrado, ladoSinAnotar } = datos || {};
    if (!Array.isArray(partesChequeo)) throw new Error('calcularFechaEnRiesgo necesita las partes del chequeo en una lista');
    if (ladoSinAnotar !== undefined && typeof ladoSinAnotar !== 'boolean') throw new Error('calcularFechaEnRiesgo necesita ladoSinAnotar como sí o no');
    if (cerrado || !fechaCirugia || E.calcularDiasEntre(hoy, fechaCirugia) < 0) return { enRiesgo: false, motivos: [] };
    const motivos = partesChequeo.map((parte) => describirMotivoParte(parte, hoy, fechaCirugia)).filter(Boolean);
    if (motivoMateriales) motivos.push(motivoMateriales);
    if (ladoSinAnotar) motivos.unshift(MOTIVO_LADO_SIN_ANOTAR);
    return { enRiesgo: motivos.length > 0, motivos };
  }

  // Paso 3b (H-QA4-1): operado o que salió de la lista. No lleva alerta ni se modifican sus datos.
  const estaCerrado = (paciente) => Boolean(paciente.operadoEl || paciente.salidaEl);

  function puedeModificarDatosPaciente(paciente, permisos) {
    if (!permisos || typeof permisos !== 'object') throw new Error('puedeModificarDatosPaciente necesita los permisos de la lista');
    return !estaCerrado(paciente) && permisos.anotarPaciente === true;
  }

  // Paso 3d (nota de H3c-1): el mismo criterio para el chequeo.
  function puedeAnotarChequeo(paciente, permisos) {
    if (!permisos || typeof permisos !== 'object') throw new Error('puedeAnotarChequeo necesita los permisos de la lista');
    return !estaCerrado(paciente) && permisos.anotarChequeo === true;
  }

  // Paso 3d (H3c-1): al abrir la ficha, un borrador de este paciente se retoma solo si todavía se puede editar; si no,
  // se descarta. Los borradores de otro paciente no se tocan. El del chequeo tiene prioridad.
  function elegirBorradorAlAbrir(paciente, permisos, borradores) {
    if (!borradores || typeof borradores !== 'object') throw new Error('elegirBorradorAlAbrir necesita los borradores de la ficha');
    const esDeEste = (borrador) => Boolean(borrador) && borrador.pacienteId === paciente.id;
    const conservar = (borrador, permitido) => (esDeEste(borrador) && !permitido ? null : borrador || null);
    const chequeo = conservar(borradores.chequeo, puedeAnotarChequeo(paciente, permisos));
    const datos = conservar(borradores.datos, puedeModificarDatosPaciente(paciente, permisos));
    let modo = null;
    if (esDeEste(chequeo)) modo = 'chequeo';
    else if (esDeEste(datos)) modo = 'datos';
    return { modo, chequeo, datos };
  }

  // Paso 3d (H3c-1): defensa en la regla; un paciente cerrado o una lista sin permiso no cambian sus datos.
  function aplicarDatosPaciente(paciente, borrador, permisos, formatear) {
    if (!puedeModificarDatosPaciente(paciente, permisos)) throw new Error('Los datos de este paciente no se pueden modificar');
    const nuevos = Object.fromEntries(Object.keys(CAMPOS_DATOS_PACIENTE).map((campo) => [campo, limpiarTexto(borrador[campo])]));
    const cambios = describirCambiosDatosPaciente(paciente, nuevos, formatear);
    Object.assign(paciente, nuevos);
    return cambios;
  }

  // Solo para pintar la lista: el lugar por antigüedad (ordenarLista) no cambia.
  function separarPorRiesgo(pacientes) {
    const estaEnRiesgo = (p) => Boolean(p.fechaEnRiesgo && p.fechaEnRiesgo.enRiesgo);
    return { enRiesgo: pacientes.filter(estaEnRiesgo), sinRiesgo: pacientes.filter((p) => !estaEnRiesgo(p)) };
  }

  // Paso 3b (H-QA4-1): los grupos de «Pendientes» que vista_lista.js solo dibuja. «Fecha en riesgo» primero (con los
  // puestos primero que están en riesgo arriba, en el orden elegido), luego «Puestos primero» y el resto; sin ninguno de
  // los dos primeros, un solo grupo sin título. Cada paciente aparece una sola vez y cantidad = filas del grupo.
  function agruparPendientes(pacientes, opciones) {
    if (!Array.isArray(pacientes)) throw new Error('agruparPendientes necesita los pacientes en una lista');
    if (pacientes.length === 0) return [];
    const { enRiesgo, sinRiesgo } = separarPorRiesgo(pacientes);
    const deRiesgo = ordenarLista(enRiesgo, opciones);
    const { puestos, resto } = ordenarLista(sinRiesgo, opciones);
    const grupos = [];
    const agregar = (id, lista) => grupos.push({ id, cantidad: lista.length, pacientes: lista });
    if (enRiesgo.length > 0) agregar('grupo-riesgo', [...deRiesgo.puestos, ...deRiesgo.resto]);
    if (puestos.length > 0) agregar('grupo-puestos', puestos);
    if (grupos.length === 0) agregar('grupo-todos', resto);
    else if (resto.length > 0) agregar('grupo-resto', resto);
    return grupos;
  }

  // ---------- loop_027: teléfonos y alergias del paciente (§4.1) ----------
  const MAXIMO_LETRAS_TELEFONO = 20;
  const MAXIMO_LETRAS_ALERGIAS = 200;
  const CAMPOS_DATOS_PACIENTE = Object.freeze({
    telefono: 'Teléfono del paciente', telefonoFamiliar: 'Teléfono de un familiar', alergias: 'Alérgico a', observaciones: 'Observaciones',
  });
  const limpiarTexto = (valor) => String(valor === undefined || valor === null ? '' : valor).trim();

  // loop_043, tanda 2b (DISENO_IDENTIDAD_PACIENTE.md §10): el teléfono del paciente y del familiar lleva el código del país y su
  // regla vive en identidad_paciente.js (validarTelefonoPaciente); validarTelefono y validarDatosContacto se retiraron.

  // loop_033 (DISENO_DEFECTOS_Y_TEXTOS.md §5.3; D-131 (1), D-133 (2)): el celular de una CUENTA es un celular de Ecuador
  // (Plan Técnico Fundamental de Numeración, ARCOTEL; UIT 2008: 09 + 8 cifras; E.164: +593 sin el 0). Residuo K1: confirmar
  // contra la tabla de ARCOTEL antes de datos reales.
  const CELULAR_CIFRAS = 10;
  const CELULAR_PREFIJO = '09';
  const CELULAR_CODIGO_PAIS = '593';
  const CELULAR_CIFRAS_TRAS_CODIGO = 9;
  const CELULAR_INICIO_TRAS_CODIGO = '9';

  // Paso 3b (Q4-2; Unicode UAX #9): lo que no se ve no cuenta. Se quitan las marcas de dirección (U+200E, U+200F,
  // U+202A a U+202E, U+2066 a U+2069), las de ancho cero (U+200B a U+200D) y U+FEFF, que trae un número copiado de
  // contactos o de WhatsApp; el espacio duro (U+00A0) y el tabulador valen como espacio. Esto es lo que se guarda (P5:
  // «como se escribió» vale para lo visible).
  const INVISIBLES_CELULAR = /[\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}\u{FEFF}]/gu;
  const ESPACIOS_COMO_ESPACIO = /[\u{00A0}\t]/gu;
  const limpiarCelular = (texto) => limpiarTexto(String(texto === undefined || texto === null ? '' : texto)
    .replace(INVISIBLES_CELULAR, '').replace(ESPACIOS_COMO_ESPACIO, ' '));

  function validarCelularCuenta(texto) {
    const limpio = limpiarCelular(texto);
    if (limpio === '') return null;
    // Separadores visibles: espacio, guion, punto y paréntesis (otro espacio raro, un salto de renglón o letras, no)
    if (!/^\+?[\d \-.()]+$/.test(limpio)) return 'El celular lleva solo números; puede llevar espacios o guiones, y +593 al inicio.';
    const numeros = limpio.replace(/\D/g, '');
    if (limpio.startsWith('+')) {
      if (!numeros.startsWith(CELULAR_CODIGO_PAIS)) return `Solo se acepta un celular de Ecuador: empieza con ${CELULAR_PREFIJO} o con +${CELULAR_CODIGO_PAIS}.`;
      const resto = numeros.slice(CELULAR_CODIGO_PAIS.length);
      if (resto.length !== CELULAR_CIFRAS_TRAS_CODIGO) return `Después de +${CELULAR_CODIGO_PAIS} van ${CELULAR_CIFRAS_TRAS_CODIGO} números; tiene ${resto.length}.`;
      if (!resto.startsWith(CELULAR_INICIO_TRAS_CODIGO)) {
        return `Después de +${CELULAR_CODIGO_PAIS}, el celular empieza con ${CELULAR_INICIO_TRAS_CODIGO}; este empieza con ${resto[0]}.`;
      }
      return null;
    }
    if (numeros.length !== CELULAR_CIFRAS) return `El celular lleva ${CELULAR_CIFRAS} números; tiene ${numeros.length}.`;
    if (!numeros.startsWith(CELULAR_PREFIJO)) return `El celular de Ecuador empieza con ${CELULAR_PREFIJO}; este empieza con ${numeros.slice(0, CELULAR_PREFIJO.length)}.`;
    return null;
  }

  // loop_034 (DISENO_CAMBIOS_DE_FLUJO.md §4.6; UIT-T E.164): un solo formato al guardar y al comparar, «+5939XXXXXXXX».
  // null = no cumple la regla de la cuenta (o vacío): quien llama compara entonces lo limpio, y guarda como está.
  const E164_ECUADOR = new RegExp(`^\\+${CELULAR_CODIGO_PAIS}(${CELULAR_INICIO_TRAS_CODIGO}\\d{${CELULAR_CIFRAS_TRAS_CODIGO - 1}})$`);
  function normalizarCelular(texto) {
    const limpio = limpiarCelular(texto);
    if (limpio === '' || validarCelularCuenta(limpio)) return null;
    const numeros = limpio.replace(/\D/g, '');
    return `+${CELULAR_CODIGO_PAIS}${numeros.slice(-CELULAR_CIFRAS_TRAS_CODIGO)}`;
  }

  // loop_034 (§3.1, §4.7): la forma del correo y del registro profesional viven aquí, con la del celular y la cédula, para
  // que equipo.js, alta.js y cuenta.js usen una sola regla sin depender unos de otros (cuenta.js las re-exporta, C-2).
  const CORREO_MAXIMO = 254;
  const CORREO_LOCAL_MAXIMO = 64;
  const normalizarCorreo = (texto) => limpiarTexto(texto).toLowerCase();

  // → null (vale, o vacío: el vacío lo decide quien llama) o el texto de la primera fila de §3.1 que aplica.
  function validarCorreo(texto) {
    const limpio = limpiarTexto(texto);
    if (limpio === '') return null;
    const largo = [...limpio].length;
    if (largo > CORREO_MAXIMO) return `El correo lleva hasta ${CORREO_MAXIMO} caracteres; tiene ${largo}.`;
    const partes = limpio.split('@');
    if (/\s/u.test(limpio) || partes.length !== 2) return 'El correo lleva una sola @ y no lleva espacios.';
    const [local, dominio] = partes;
    if (local === '' || [...local].length > CORREO_LOCAL_MAXIMO) return `Antes de la @ va su nombre de correo (hasta ${CORREO_LOCAL_MAXIMO} caracteres).`;
    if (!dominio.includes('.') || dominio.startsWith('.') || dominio.endsWith('.') || dominio.includes('..')) {
      return 'Después de la @ va el dominio con su punto, por ejemplo .ec o .com.';
    }
    return null;
  }

  // Para comparar registros (D-134 (2): único en QUIRO): «rp 0000 02» = «RP-0000-02». Se guarda como se escribió.
  const normalizarRegistro = (texto) => limpiarTexto(texto).toUpperCase().replace(/[\s\-./]/gu, '');

  // La forma del registro profesional (D-134), una sola regla para «Crear mi cuenta», «Mis datos» y «Aceptar la lista».
  // maximo: maximoLetrasRegistro (REGLAS_PLAN); quien llama lo exige antes.
  function validarRegistroProfesional(texto, maximo) {
    const limpio = limpiarTexto(texto);
    if (limpio === '') return 'Escriba su número de registro profesional.';
    if (limpio.length > maximo) return `El registro profesional lleva hasta ${maximo} caracteres; tiene ${limpio.length}.`;
    return null;
  }

  // Como se dicta en el país: «0XX XXX XXXX». Un celular viejo (sin la forma E.164) se ve tal cual (D-033-3).
  function formatearCelular(texto) {
    const valor = String(texto === undefined || texto === null ? '' : texto);
    const encontrado = E164_ECUADOR.exec(valor);
    if (!encontrado) return valor;
    const nacional = `0${encontrado[1]}`;
    return `${nacional.slice(0, 3)} ${nacional.slice(3, 6)} ${nacional.slice(6)}`;
  }

  function describirAlergias(paciente) {
    const alergias = limpiarTexto(paciente && paciente.alergias);
    return alergias ? `Alérgico a: ${alergias}` : null;
  }

  // formatear (opcional, loop_043 tanda 2b): { campo: (valor) => cómo se lee }; el teléfono se guarda en E.164 y el historial lo
  // dice como se lee («+593 99 123 4567»). Lo que no trae formatear, tal cual.
  function describirCambiosDatosPaciente(antes, despues, formatear = {}) {
    return Object.keys(CAMPOS_DATOS_PACIENTE).flatMap((campo) => {
      const anterior = limpiarTexto((antes || {})[campo]);
      const nuevo = limpiarTexto((despues || {})[campo]);
      if (anterior === nuevo) return [];
      const rotulo = CAMPOS_DATOS_PACIENTE[campo];
      const decir = Object.hasOwn(formatear, campo) ? formatear[campo] : (valor) => valor;
      return [nuevo ? `Datos del paciente: ${rotulo}, «${decir(nuevo)}»` : `Datos del paciente: ${rotulo}, se borró (decía «${decir(anterior)}»)`];
    });
  }

  // ---------- loop_029: el lado de la cirugía (DISENO_LADO_CIRUGIA.md §3) ----------
  // Lista cerrada (D-L2): la validan la regla y el guardado. Se guarda tal cual, escrita completa (nunca una letra).
  const LADOS = Object.freeze(['Derecho', 'Izquierdo', 'Bilateral', 'No aplica']);
  const LADO_NO_APLICA = 'No aplica';
  const MOTIVO_LADO_SIN_ANOTAR = 'Falta anotar el lado de la cirugía';
  const MAXIMO_LETRAS_MOTIVO_LADO = 200;
  const MENSAJE_ELEGIR_LADO = 'Elija el lado de la cirugía. Si no tiene lado, elija «No aplica».';
  const MENSAJE_CIRUGIA_CON_LADO = 'Escriba la cirugía sin el lado: el lado se elige aparte, en «Lado».';
  const ROTULO_SIN_ANOTAR = 'Lado: sin anotar';
  // Sobre el texto normalizado (sin tildes, en minúsculas). Paso 3b (Q4-1): también lo abreviado, que se lee mal (lista
  // «Do Not Use»): izq, izq., der., dcha, dcho, izda, izdo, bilat y una «d» o «i» sueltas como palabra.
  const PALABRAS_DE_LADO = /\b(derech|izquierd|bilat|izq\b|der\.|dch[ao]\b|izd[ao]\b|[di]\b)/;

  // Si la lista usa el lado lo dice el ajuste 1.3 que rige (D-L3), no una constante.
  const usaLado = (ajustes) => exigirAjuste(ajustes, 'datosDeLaLista', 'lista').includes('lado');
  const esLadoValido = (lado) => LADOS.includes(lado);
  const faltaAnotarLado = (paciente, ajustes) => usaLado(ajustes) && !esLadoValido((paciente || {}).lado);

  // La ÚNICA fuente del texto «cirugía + lado» (A1): toda vista y todo papel la usan. Un valor ajeno cuenta como sin
  // anotar: no es un lado y no se muestra (A6).
  function describirCirugiaConLado({ cirugia, lado } = {}, ajustes) {
    if (typeof cirugia !== 'string') throw new Error('describirCirugiaConLado necesita la cirugía como texto');
    let rotulo = null;
    if (usaLado(ajustes) && lado !== LADO_NO_APLICA) rotulo = esLadoValido(lado) ? `Lado: ${lado}` : ROTULO_SIN_ANOTAR;
    return { texto: rotulo ? `${cirugia} · ${rotulo}` : cirugia, cirugia, lado: rotulo, sinAnotar: rotulo === ROTULO_SIN_ANOTAR };
  }

  const validarLado = (lado, ajustes) => (usaLado(ajustes) && !esLadoValido(lado) ? MENSAJE_ELEGIR_LADO : null);

  // La cirugía escrita a mano no trae el lado si la lista lo usa (D-L6, A5); sin el campo, el lado solo cabe en el texto.
  const validarCirugiaSinLado = (texto, ajustes) => (usaLado(ajustes) && PALABRAS_DE_LADO.test(normalizarTexto(texto)) ? MENSAJE_CIRUGIA_CON_LADO : null);

  // «Modificar datos» (M5): pasar de sin anotar a un lado también es un cambio y pide motivo (D-L4).
  function validarCambioLado({ anterior, nuevo, motivo } = {}, ajustes) {
    if (!usaLado(ajustes) || limpiarTexto(anterior) === limpiarTexto(nuevo)) return {};
    if (!esLadoValido(nuevo)) return { lado: MENSAJE_ELEGIR_LADO };
    const escrito = limpiarTexto(motivo);
    if (escrito === '') return { motivoLado: 'Escriba por qué cambia el lado.' };
    if (escrito.length > MAXIMO_LETRAS_MOTIVO_LADO) {
      return { motivoLado: `El motivo lleva hasta ${MAXIMO_LETRAS_MOTIVO_LADO} letras; tiene ${escrito.length}.` };
    }
    return {};
  }

  // No muta: devuelve lo que la vista escribe y firma. Defensa en la regla, como aplicarDatosPaciente (A7).
  function prepararCambioLado(paciente, borrador, permisos, ajustes) {
    if (!puedeModificarDatosPaciente(paciente, permisos)) throw new Error('Los datos de este paciente no se pueden modificar');
    if (!usaLado(ajustes)) return null;
    // Un valor ajeno guardado antes cuenta como sin anotar (el guardado ya lo descarta: esto es solo defensa).
    const anterior = esLadoValido(paciente.lado) ? paciente.lado : '';
    const nuevo = limpiarTexto((borrador || {}).lado);
    if (anterior === nuevo) return null;
    const motivo = limpiarTexto((borrador || {}).motivoLado);
    if (Object.keys(validarCambioLado({ anterior, nuevo, motivo }, ajustes)).length > 0) throw new Error('El cambio de lado no es válido');
    const que = anterior
      ? `Lado de la cirugía corregido: ${anterior} → ${nuevo}. Motivo: ${motivo}`
      : `Lado de la cirugía anotado: ${nuevo} (antes sin anotar). Motivo: ${motivo}`;
    return { anterior, nuevo, motivo, que };
  }

  // Lo que dicen los diálogos de las fechas y de «qué pasó» (§4, filas 7c a 8c). loop_043 (§3): los dos identificadores son el
  // nombre y la fecha de nacimiento; se lee directo (sin usar identidad_paciente.js, que usa este módulo).
  function describirPacienteParaConfirmar(paciente, ajustes) {
    const nacio = leerFechaTexto(paciente.fechaNacimiento);
    if (!nacio) throw new Error('El paciente no tiene una fecha de nacimiento legible');
    const { texto } = describirCirugiaConLado({ cirugia: paciente.cirugia, lado: paciente.lado }, ajustes);
    return `${paciente.nombre} · nació el ${E.formatearFecha(nacio)} · ${texto}`;
  }

  // Los textos alrededor de la cirugía en la llamada (M11): el paciente participa en verificar el sitio (OMS 2009).
  function describirConfirmacionLadoLlamada(partes) {
    if (partes && partes.sinAnotar) return { antes: 'Pregúntele al paciente el lado de la cirugía: ', despues: '. Anótelo en «Modificar datos».' };
    if (partes && partes.lado) return { antes: 'Confirme con el paciente la cirugía y el lado: ', despues: '.' };
    return { antes: 'Confirme con el paciente la cirugía: ', despues: '.' };
  }

  // ---------- Recordatorio de lista sin novedades (decisión 16; catálogo 1.4) ----------
  function calcularRecordatorio(ultimaNovedad, hoy, cerradoEl, ajustes) {
    const umbral = exigirAjuste(ajustes, 'diasRecordatorioSinNovedades');
    const desde = leerMomentoTexto(ultimaNovedad);
    if (!desde) throw new Error('Falta la fecha de la última novedad de la lista');
    const dias = E.calcularDiasEntre(desde, hoy);
    const cerradoHoy = cerradoEl === convertirFechaATexto(hoy);
    return { mostrar: dias >= umbral && !cerradoHoy, dias };
  }

  const api = Object.freeze({
    convertirFechaATexto,
    leerFechaTexto,
    convertirMomentoATexto,
    leerMomentoTexto,
    formatearFechaHora,
    formatearFechaConDia,
    normalizarTexto,
    validarCedula,
    validarCedulaPersona,
    validarCampoPaciente,
    validarPaciente,
    validarTipoLocal,
    validarAutorizacion,
    sugerirVenceExamenes,
    validarExamenes,
    describirCambiosChequeo,
    ordenarLista,
    separarPorDesenlace,
    listarSalidos,
    ajustarADiaHabil,
    armarSemanasDelMes,
    contarCirugiasPorDia,
    describirDiasSemana,
    validarFechaTentativa,
    calcularEstadoMes,
    obtenerPermisos,
    crearEntradaHistorial,
    agregarAlHistorial,
    esFirmaValida,
    CLAVES_PELIGROSAS,
    tieneClavePeligrosa,
    calcularRecordatorio,
    MARCAS,
    CAUSAS,
    SUPO,
    buscarCausa,
    calcularMarcaCausa,
    validarMotivo,
    describirMotivo,
    DESENLACES,
    DESTINOS,
    QUIENES_AVISAN,
    validarDesenlace,
    esFechaCerradaValida,
    validarMovimiento,
    MOTIVOS_SALIDA,
    validarSalidaSinFecha,
    listarFechasSinDesenlace,
    calcularIndicacionAntiagregante,
    validarDiasAntiagregante,
    listarPorLlamar,
    listarLoQueVenceAntesDe,
    RESULTADOS_LLAMADA,
    sacaDeLaLista,
    validarResultadoLlamada,
    calcularFechaEnRiesgo,
    separarPorRiesgo,
    MAXIMO_LETRAS_TELEFONO,
    MAXIMO_LETRAS_ALERGIAS,
    CAMPOS_DATOS_PACIENTE,
    validarCelularCuenta,
    limpiarCelular,
    normalizarCelular,
    formatearCelular,
    validarCorreo,
    normalizarCorreo,
    normalizarRegistro,
    validarRegistroProfesional,
    describirAlergias,
    describirCambiosDatosPaciente,
    agruparPendientes,
    estaCerrado,
    puedeModificarDatosPaciente,
    puedeAnotarChequeo,
    elegirBorradorAlAbrir,
    aplicarDatosPaciente,
    limpiarTexto,
    capitalizar,
    LADOS,
    LADO_NO_APLICA,
    MOTIVO_LADO_SIN_ANOTAR,
    MAXIMO_LETRAS_MOTIVO_LADO,
    usaLado,
    esLadoValido,
    faltaAnotarLado,
    describirCirugiaConLado,
    validarLado,
    validarCirugiaSinLado,
    validarCambioLado,
    prepararCambioLado,
    describirPacienteParaConfirmar,
    describirConfirmacionLadoLlamada,
  });

  raiz.QuiroReglas = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
