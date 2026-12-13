'use strict';
// La franja de cobertura de loop_036 (DISENO_EQUIPO_QUIRO.md §6; D-111, D-121 (4)): lo que dice la línea de cobertura de una
// lista que paga un hospital con contrato o el plan vigente de su titular, con cuántos días faltan para renovar y cuándo pasa
// a ámbar. Textos y días son parámetros que cambia solo el equipo de QUIRO (ajustes_quiro.js). En el piloto dice «Pagada por
// el hospital», sin días (la cuenta regresiva no la ven los médicos, P7). Las demás coberturas devuelven null: la línea de
// siempre (cobertura.js no cambia, y «Mis listas» y «Mi plan» siguen con sus palabras).
// Amenaza C9: los textos se rellenan como texto plano (AQ.rellenar); la vista los pone con textContent.
// Funciones puras (sin DOM ni reloj). Navegador: globalThis.QuiroFranja; Node: module.exports.

(function iniciarModuloFranja(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const AQ = enNode ? require('./ajustes_quiro.js') : raiz.QuiroAjustesQuiro;
  if (!E || !R || !HO || !AQ) throw new Error('franja_cobertura.js necesita estado.js, reglas.js, hospital.js y ajustes_quiro.js cargados antes');

  const GRUPO_FRANJA = 'franja';
  const TEXTO_PILOTO = 'Pagada por el hospital'; // D-121 (4), literal
  const MESES_PLAN = 1;

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date) || Number.isNaN(hoy.getTime())) throw new Error('La franja necesita la fecha de hoy');
    return hoy;
  }

  // → { renuevaEl, diasQuedan }: el primer aniversario mensual de `desde` posterior a hoy. Cada aniversario sale del día de
  // inicio (sumarMeses desde él): un plan del 31 se renueva el 30 en un mes de 30 días y el 31 en el siguiente.
  function calcularRenovacionPlan(desde, hoy) {
    exigirHoy(hoy);
    const inicio = typeof desde === 'string' ? R.leerFechaTexto(desde) : null;
    if (!inicio) throw new Error(`La fecha de inicio del plan «${desde}» no se puede leer`);
    let veces = 1;
    while (E.sumarMeses(inicio, veces * MESES_PLAN) <= hoy) veces += 1;
    const renueva = E.sumarMeses(inicio, veces * MESES_PLAN);
    return { renuevaEl: R.convertirFechaATexto(renueva), diasQuedan: E.calcularDiasEntre(hoy, renueva) };
  }

  // Los textos y los días de la franja que rigen hoy (solo tienen nivel «para todos»): { franjaHospital, …, diasAmbarPrueba }
  function armarParametros(definiciones, cambios, hoy) {
    exigirHoy(hoy);
    return Object.fromEntries((definiciones || []).filter((d) => d.grupo === GRUPO_FRANJA).map((d) => [d.id, AQ.resolverParametro(d, cambios, {}, hoy).valor]));
  }

  function elegir(parametros, clave, claveFinal, dias, ambar, valores) {
    const avisar = dias <= parametros[ambar];
    return { texto: AQ.rellenar(parametros[avisar ? claveFinal : clave], Object.assign({ dias }, valores)), avisar };
  }

  function describirHospital(entrada, parametros, hoy) {
    const tipo = HO.describirConvenio(entrada.hospital, hoy, entrada.reglas).tipo;
    if (tipo === HO.CONVENIOS.piloto) return { texto: TEXTO_PILOTO, avisar: false };
    if (tipo !== HO.CONVENIOS.contrato) return null;
    const { diasQuedan } = HO.describirRenovacionContrato(entrada.hospital, hoy, entrada.reglas);
    return elegir(parametros, 'franjaHospital', 'franjaHospitalFinal', diasQuedan, 'diasAmbarContrato', { hospital: entrada.hospital.nombre });
  }

  // loop_041, paso 3b (R-1): los días hasta la renovación que dice «Mi plan y facturas» (renuevaEl, el fin de la última factura) si viene;
  // sin ella, el aniversario mensual de plan.desde. → número de días, o null si esa renovación ya llegó (la maqueta no renueva sola).
  function contarDiasHastaRenovar(entrada, hoy) {
    if (entrada.renuevaEl === undefined || entrada.renuevaEl === null) return calcularRenovacionPlan(entrada.plan.desde, hoy).diasQuedan;
    const renueva = typeof entrada.renuevaEl === 'string' ? R.leerFechaTexto(entrada.renuevaEl) : null;
    if (!renueva) throw new Error(`La fecha de renovación del plan «${entrada.renuevaEl}» no se puede leer`);
    const dias = E.calcularDiasEntre(hoy, renueva);
    return dias > 0 ? dias : null;
  }

  function describirPlan(entrada, parametros, hoy) {
    if (!entrada.plan || typeof entrada.plan.desde !== 'string') throw new Error('La franja de un plan vigente necesita el plan con su fecha de inicio');
    if (entrada.cancelado === true) return null; // un Pro cancelado no se renueva: queda «Plan vigente», cierto hasta que termine lo pagado
    const diasQuedan = contarDiasHastaRenovar(entrada, hoy);
    if (diasQuedan === null) return null;
    if (entrada.esTitular) return elegir(parametros, 'franjaPlan', 'franjaPlanFinal', diasQuedan, 'diasAmbarPlan', {});
    return elegir(parametros, 'franjaPostgradista', 'franjaPostgradistaFinal', diasQuedan, 'diasAmbarPlan', { tratante: entrada.nombreTitular });
  }

  // entrada = { cobertura (de C.calcularCobertura), hospital (el vigente), reglas (REGLAS_HOSPITAL), plan (el del titular) | null,
  //   renuevaEl (texto AAAA-MM-DD de «Mi plan y facturas») | null, cancelado (Pro cancelado), esTitular, nombreTitular }; parametros = armarParametros(…). → { texto, avisar } o null (la línea de siempre).
  function describirFranja(entrada, parametros, hoy) {
    exigirHoy(hoy);
    const e = entrada || {};
    const tipo = (e.cobertura || {}).tipo;
    if (tipo === 'hospital') return describirHospital(e, parametros, hoy);
    if (tipo === 'plan') return describirPlan(e, parametros, hoy);
    return null;
  }

  const api = Object.freeze({
    TEXTO_PILOTO,
    rellenar: AQ.rellenar,
    calcularRenovacionPlan,
    armarParametros,
    describirFranja,
  });

  raiz.QuiroFranja = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
