'use strict';
// El reloj de atención de loop_039 (DISENO_SOPORTE_QUIRO.md §3.2 y §4; D-142 (3); amenaza S11): la hora límite de un pedido
// contada solo en horario de atención (los días de atención, de «desde» a «hasta», sin feriados), subida a la media hora
// siguiente (P2); cuánto lleva esperando (tiempo de reloj); y cómo se dicen la hora límite, el plazo, el horario y los feriados.
// La maqueta toma la hora de pared como hora de Ecuador (L8): cada instante se arma con new Date(año, mes, día, hora, minuto),
// nunca sumando milisegundos, para no depender del horario de verano del computador (K3). Toda entrada inválida lanza.
// Funciones puras (sin DOM ni reloj): el momento, el plazo y el horario entran por parámetro.
// Navegador: globalThis.QuiroRelojAtencion; Node: module.exports.

(function iniciarModuloRelojAtencion(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!R) throw new Error('reloj_atencion.js necesita estado.js y reglas.js cargados antes');

  const MINUTOS_POR_HORA = 60;
  const MINUTOS_POR_DIA = 24 * MINUTOS_POR_HORA;
  const MS_POR_MINUTO = 60 * 1000;
  // Más vueltas que días de un año: un horario cuyos días de atención nunca llegan corta aquí (falla cerrado, sin lazo infinito)
  const MAXIMO_VUELTAS = 400;
  const DIAS_LARGOS = Object.freeze(['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']);
  const LUNES_A_VIERNES = Object.freeze([1, 2, 3, 4, 5]);
  const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

  const TEXTOS = Object.freeze({
    horario: 'El horario de atención no es válido',
    plazo: 'El plazo de un pedido es un número entero de horas',
    momento: 'El momento del pedido no es válido',
    sinDias: 'El horario de atención no tiene días de atención',
  });

  const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
  const leerMinutos = (hora) => {
    const partes = HORA.exec(typeof hora === 'string' ? hora : '');
    return partes ? Number(partes[1]) * MINUTOS_POR_HORA + Number(partes[2]) : null;
  };
  const decirHora = (minutos) => `${Math.floor(minutos / MINUTOS_POR_HORA)}:${String(minutos % MINUTOS_POR_HORA).padStart(2, '0')}`;
  const sinRepetidos = (lista) => new Set(lista).size === lista.length;

  // ---------- §3.2: el horario ----------
  const sonDiasValidos = (dias) => Array.isArray(dias) && dias.length > 0 && dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) && sinRepetidos(dias);
  const sonFeriadosValidos = (feriados) => Array.isArray(feriados) && feriados.every((f) => typeof f === 'string' && R.leerFechaTexto(f) !== null) && sinRepetidos(feriados);

  // desde < hasta, y los dos múltiplos del redondeo: así la hora prometida redondeada nunca pasa del cierre (RL18)
  function esHorarioValido(horario) {
    if (!horario || typeof horario !== 'object' || Array.isArray(horario)) return false;
    const desde = leerMinutos(horario.desde);
    const hasta = leerMinutos(horario.hasta);
    const redondeo = horario.redondeoMinutos;
    if (desde === null || hasta === null || desde >= hasta || !Number.isInteger(redondeo) || redondeo <= 0) return false;
    if (desde % redondeo !== 0 || hasta % redondeo !== 0) return false;
    return sonDiasValidos(horario.dias) && sonFeriadosValidos(horario.feriados) && typeof horario.zona === 'string' && R.limpiarTexto(horario.zona) !== '';
  }

  function exigirHorario(horario) {
    if (!esHorarioValido(horario)) throw new Error(TEXTOS.horario);
    return horario;
  }

  function exigirPlazo(plazoHoras) {
    if (!Number.isInteger(plazoHoras) || plazoHoras <= 0) throw new Error(TEXTOS.plazo);
    return plazoHoras;
  }

  // Un Date válido o un momento guardado como texto (AAAA-MM-DDTHH:MM[:SS], R.convertirMomentoATexto)
  function leerMomento(valor) {
    const fecha = valor instanceof Date ? valor : (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(valor) ? R.leerMomentoTexto(valor) : null);
    if (!fecha || Number.isNaN(fecha.getTime())) throw new Error(TEXTOS.momento);
    return fecha;
  }

  // ---------- §4.1: la hora límite ----------
  const esDiaDeAtencion = (dia, horario) => horario.dias.includes(dia.getDay()) && !horario.feriados.includes(R.convertirFechaATexto(dia));
  const crearDia = (fecha) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const crearDiaSiguiente = (dia) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + 1);
  const crearInstante = (dia, minutos) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), Math.floor(minutos / MINUTOS_POR_HORA), minutos % MINUTOS_POR_HORA);
  const tieneSegundos = (fecha) => fecha.getSeconds() !== 0 || fecha.getMilliseconds() !== 0;
  const subirAlMinuto = (fecha) => (tieneSegundos(fecha) ? crearInstante(crearDia(fecha), fecha.getHours() * MINUTOS_POR_HORA + fecha.getMinutes() + 1) : fecha);
  const redondearArriba = (minutos, redondeo) => Math.ceil(minutos / redondeo) * redondeo;

  // → Date: la hora límite de un pedido que llega en «desde» con «plazoHoras» horas de atención (matriz de §4.2)
  function calcularVencimiento(desde, plazoHoras, horario) {
    exigirHorario(horario);
    exigirPlazo(plazoHoras);
    const abre = leerMinutos(horario.desde);
    const cierra = leerMinutos(horario.hasta);
    let restante = plazoHoras * MINUTOS_POR_HORA;
    let cursor = subirAlMinuto(leerMomento(desde));
    for (let vuelta = 0; vuelta < MAXIMO_VUELTAS; vuelta += 1) {
      const dia = crearDia(cursor);
      const minutos = Math.max(cursor.getHours() * MINUTOS_POR_HORA + cursor.getMinutes(), abre);
      if (esDiaDeAtencion(dia, horario) && minutos < cierra) {
        const disponible = cierra - minutos;
        if (restante <= disponible) return crearInstante(dia, redondearArriba(minutos + restante, horario.redondeoMinutos));
        restante -= disponible;
      }
      cursor = crearDiaSiguiente(dia);
    }
    throw new Error(TEXTOS.sinDias);
  }

  // ---------- §4.3: cuánto lleva esperando (tiempo de reloj, no de atención) ----------
  function describirEspera(desde, ahora) {
    const minutos = Math.floor((leerMomento(ahora).getTime() - leerMomento(desde).getTime()) / MS_POR_MINUTO);
    if (minutos < 1) return 'menos de 1 min';
    if (minutos < MINUTOS_POR_HORA) return `${minutos} min`;
    if (minutos < MINUTOS_POR_DIA) return `${Math.floor(minutos / MINUTOS_POR_HORA)} h`;
    return contar(Math.floor(minutos / MINUTOS_POR_DIA), 'día', 'días');
  }

  // ---------- §4.4: «lun 14 dic a las 12:00» (sin año: literal de D-142) ----------
  function describirVencimiento(fecha) {
    const f = leerMomento(fecha);
    return `${R.formatearFechaConDia(f).replace(/ \d{4}$/, '')} a las ${decirHora(f.getHours() * MINUTOS_POR_HORA + f.getMinutes())}`;
  }

  // ---------- §4.5: el plazo, el horario y los feriados ----------
  function describirPlazo(plazoHoras, horario) {
    exigirHorario(horario);
    exigirPlazo(plazoHoras);
    const minutosDelDia = leerMinutos(horario.hasta) - leerMinutos(horario.desde);
    const minutos = plazoHoras * MINUTOS_POR_HORA;
    // loop_044, CR-11: «hábil» (en «Hablemos», «atención» se leía como atención médica); una sola fuente para toda la app
    if (minutos % minutosDelDia === 0) return contar(minutos / minutosDelDia, 'día hábil', 'días hábiles');
    return contar(plazoHoras, 'hora hábil', 'horas hábiles');
  }

  const ordenarDias = (dias) => [...dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // lunes primero
  const unirConY = (partes) => (partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`);
  const ponerMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

  function describirDias(dias) {
    const ordenados = ordenarDias(dias);
    if (ordenados.length === LUNES_A_VIERNES.length && ordenados.every((d, i) => d === LUNES_A_VIERNES[i])) return 'De lunes a viernes';
    return ponerMayuscula(unirConY(ordenados.map((d) => DIAS_LARGOS[d])));
  }

  function describirHorario(horario) {
    exigirHorario(horario);
    return `${describirDias(horario.dias)}, de ${decirHora(leerMinutos(horario.desde))} a ${decirHora(leerMinutos(horario.hasta))} (${horario.zona})`;
  }

  // Con año: es una lista de fechas fijas
  function describirFeriados(horario) {
    exigirHorario(horario);
    if (horario.feriados.length === 0) return 'Ninguno';
    return horario.feriados.map((f) => R.formatearFechaConDia(R.leerFechaTexto(f))).join(' · ');
  }

  const api = Object.freeze({
    esHorarioValido,
    calcularVencimiento,
    describirEspera,
    describirVencimiento,
    describirPlazo,
    describirHorario,
    describirFeriados,
  });

  raiz.QuiroRelojAtencion = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
