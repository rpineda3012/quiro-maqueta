'use strict';
// Qué estado de plan tiene una persona, de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §5.1 y matriz M1; D-145, D-146, P5, P6, P9): no paga
// (solo equipo, o sus listas las paga el hospital), sin empezar, prueba (con el aviso de diasAvisoFinPrueba), Gratis, Pro, Pro cancelado
// (sigue hasta el fin de lo pagado) o pago fallido; el plan que rige para la cobertura (un Pro cancelado y vencido ya no rige: la lista cae a
// solo lectura igual que con la prueba vencida) y a qué pantalla de pago puede ir cada estado (M4).
// Fechas como texto AAAA-MM-DD. venceEl y sigueHastaEl son el PRIMER día sin cobertura (como cobertura.js); ultimoDia y ultimoDiaPagado, el
// último día cubierto: es el que dicen las pantallas («hasta el …»), para que ninguna fecha tenga dos lecturas (D-144).
// Funciones puras (sin DOM ni reloj): hoy y las reglas entran por parámetro.
// Navegador: globalThis.QuiroPlanCuenta (después de facturacion.js); Node: module.exports.

(function iniciarModuloPlanCuenta(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const FA = enNode ? require('./facturacion.js') : raiz.QuiroFacturacion;
  if (!R || !E || !FA) throw new Error('plan_cuenta.js necesita reglas.js, estado.js y facturacion.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const ESTADOS = crearMapa({ noPaga: 'noPaga', sinEmpezar: 'sinEmpezar', prueba: 'prueba', gratis: 'gratis', pro: 'pro', proCancelado: 'proCancelado',
    pagoFallido: 'pagoFallido' });
  const MOTIVOS_NO_PAGA = crearMapa({ equipo: 'equipo', hospital: 'hospital' });
  const ESTADOS_PLAN = crearMapa({ vigente: 'vigente', pagoFallido: 'pagoFallido' });
  // M4: a qué pantalla de pago llega cada estado (las demás vuelven a «Mi plan»). Un estado nuevo = una fila.
  const PANTALLAS_POR_ESTADO = crearMapa({
    pagar: Object.freeze([ESTADOS.sinEmpezar, ESTADOS.prueba, ESTADOS.gratis]),
    cancelar: Object.freeze([ESTADOS.pro]),
  });
  const PANTALLA_PLAN = 'plan';

  function exigirHoy(hoy) {
    if (typeof hoy !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(hoy) || !R.leerFechaTexto(hoy)) throw new Error('El estado del plan necesita la fecha de hoy (AAAA-MM-DD)');
    return hoy;
  }
  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }
  function exigirPlan(plan) {
    if (plan && !Object.hasOwn(ESTADOS_PLAN, plan.estado)) throw new Error(`El estado de plan «${plan.estado}» no existe`);
    return plan;
  }

  const sumarDias = (texto, dias) => R.convertirFechaATexto(E.sumarDias(R.leerFechaTexto(texto), dias));
  const diasEntre = (desde, hasta) => E.calcularDiasEntre(R.leerFechaTexto(desde), R.leerFechaTexto(hasta));
  const estaCancelado = (cobro) => Boolean(cobro && cobro.canceladoEl);
  const tieneFacturas = (cobro) => Boolean(cobro && Array.isArray(cobro.facturas) && cobro.facturas.length);

  // ---------- M1, fila 4: el plan que rige para la cobertura ----------
  function derivarPlanVigente(plan, cobro, hoy) {
    exigirHoy(hoy);
    if (!exigirPlan(plan)) return null;
    if (plan.estado !== ESTADOS_PLAN.vigente || !estaCancelado(cobro)) return plan;
    return hoy < FA.calcularSigueHasta(cobro, plan, hoy) ? plan : null;
  }

  const armar = (estado, extra) => Object.freeze(Object.assign({ estado, motivo: null, venceEl: null, ultimoDia: null, diasQuedan: null, avisar: false, periodo: null,
    renuevaEl: null, sigueHastaEl: null, ultimoDiaPagado: null }, extra));

  function describirSinPlan(e, hoy) {
    if (!e.prueba) return armar(ESTADOS.sinEmpezar); // 6
    const venceEl = sumarDias(e.prueba.inicio, exigirNumero(e, 'diasPrueba'));
    const ultimoDia = sumarDias(venceEl, -1);
    if (hoy >= venceEl) return armar(ESTADOS.gratis, { venceEl, ultimoDia }); // 8
    const diasQuedan = diasEntre(hoy, venceEl);
    return armar(ESTADOS.prueba, { venceEl, ultimoDia, diasQuedan, avisar: diasQuedan <= exigirNumero(e, 'diasAvisoFinPrueba') }); // 7
  }

  // entrada = { esSoloEquipo, pagaElHospital, prueba, plan, cobro, hoy, diasPrueba, diasAvisoFinPrueba } → { estado, motivo, venceEl, ultimoDia,
  // diasQuedan, avisar, periodo, renuevaEl, sigueHastaEl, ultimoDiaPagado }. Gana la primera fila de M1 que aplica.
  function describirPlanCuenta(entrada) {
    const e = entrada || {};
    const hoy = exigirHoy(e.hoy);
    exigirNumero(e, 'diasPrueba');
    exigirNumero(e, 'diasAvisoFinPrueba');
    const plan = exigirPlan(e.plan || null);
    const cobro = e.cobro || null;
    if (!e.prueba && !plan && (e.esSoloEquipo === true || e.pagaElHospital === true)) {
      return armar(ESTADOS.noPaga, { motivo: e.esSoloEquipo === true ? MOTIVOS_NO_PAGA.equipo : MOTIVOS_NO_PAGA.hospital }); // 1
    }
    if (plan && plan.estado === ESTADOS_PLAN.pagoFallido) return armar(ESTADOS.pagoFallido); // 2
    if (plan && estaCancelado(cobro)) {
      const sigueHastaEl = FA.calcularSigueHasta(cobro, plan, hoy);
      if (hoy < sigueHastaEl) return armar(ESTADOS.proCancelado, { periodo: cobro.periodo, sigueHastaEl, ultimoDiaPagado: sumarDias(sigueHastaEl, -1) }); // 3
      return describirSinPlan(e, hoy); // 4
    }
    if (plan) {
      const renuevaEl = tieneFacturas(cobro) ? cobro.facturas.at(-1).cubreHasta : FA.calcularFinPeriodoEnCurso(plan.desde, (cobro && cobro.periodo) || 'mensual', hoy);
      // ultimoDiaPagado: lo que diría «Cancelar el plan» (sigue hasta el día antes de renovar)
      return armar(ESTADOS.pro, { periodo: tieneFacturas(cobro) ? cobro.periodo : null, renuevaEl, ultimoDiaPagado: sumarDias(renuevaEl, -1) }); // 5
    }
    return describirSinPlan(e, hoy); // 6 a 8
  }

  // ---------- loop_044, CR-1 (DISENO_REVISION_NAVEGACION.md §4.2, matriz 4.4 a y b): el nombre y la fecha de cada estado ----------
  // Una sola fuente para «Mi plan y facturas» y «Suscripciones» (U-02: un nombre por estado). Un estado nuevo = una fila. Falla cerrado.
  const PERIODOS = crearMapa({ mensual: 'al mes', anual: 'al año' });
  const NOMBRES_NO_PAGA = crearMapa({ [MOTIVOS_NO_PAGA.equipo]: 'No paga (lo paga su tratante)', [MOTIVOS_NO_PAGA.hospital]: 'No paga (sus listas las paga el hospital o la clínica)' });
  function nombrarPro(plan) {
    if (plan.periodo === null || plan.periodo === undefined) return 'Pro';
    if (!Object.hasOwn(PERIODOS, plan.periodo)) throw new Error(`El periodo «${plan.periodo}» no existe`);
    return `Pro ${PERIODOS[plan.periodo]}`;
  }
  function nombrarNoPaga(plan) {
    if (!Object.hasOwn(NOMBRES_NO_PAGA, plan.motivo)) throw new Error(`El motivo «${plan.motivo}» no existe`);
    return NOMBRES_NO_PAGA[plan.motivo];
  }
  const NOMBRES_PLAN = crearMapa({
    [ESTADOS.noPaga]: nombrarNoPaga,
    [ESTADOS.sinEmpezar]: () => 'Prueba gratis (sus días todavía no empiezan)',
    [ESTADOS.prueba]: () => 'Prueba gratis',
    [ESTADOS.gratis]: () => 'Gratis (solo lectura)',
    [ESTADOS.pro]: nombrarPro,
    [ESTADOS.proCancelado]: () => 'Pro (cancelado)',
    [ESTADOS.pagoFallido]: () => 'Pro (el pago falló)',
  });
  // Solo dos estados tienen fecha (las demás filas de «Mi plan» no la muestran); fechas en AAAA-MM-DD: la vista las dice legibles
  const FECHAS_PLAN = crearMapa({
    [ESTADOS.pro]: (plan) => (plan.renuevaEl ? { rotulo: 'Se renueva el', fecha: plan.renuevaEl } : null),
    [ESTADOS.proCancelado]: (plan) => (plan.ultimoDiaPagado ? { rotulo: 'Sigue hasta el', fecha: plan.ultimoDiaPagado } : null),
  });
  function exigirEstado(plan) {
    if (!plan || typeof plan.estado !== 'string' || !Object.hasOwn(ESTADOS, plan.estado)) throw new Error(`El estado «${plan && plan.estado}» no existe`);
    return plan.estado;
  }
  const nombrarPlan = (plan) => NOMBRES_PLAN[exigirEstado(plan)](plan);
  function elegirFechaPlan(plan) {
    const estado = exigirEstado(plan);
    return Object.hasOwn(FECHAS_PLAN, estado) ? FECHAS_PLAN[estado](plan) : null;
  }

  // ---------- M4: pagar solo sin plan que rija; cancelar solo con Pro ----------
  function decidirPantallaPlan(pantalla, estado) {
    if (typeof estado !== 'string' || !Object.hasOwn(ESTADOS, estado)) throw new Error(`El estado «${estado}» no existe`);
    if (!Object.hasOwn(PANTALLAS_POR_ESTADO, pantalla)) return PANTALLA_PLAN;
    return PANTALLAS_POR_ESTADO[pantalla].includes(estado) ? pantalla : PANTALLA_PLAN;
  }

  const api = Object.freeze({
    ESTADOS,
    MOTIVOS_NO_PAGA,
    describirPlanCuenta,
    derivarPlanVigente,
    decidirPantallaPlan,
    nombrarPlan,
    elegirFechaPlan,
  });

  raiz.QuiroPlanCuenta = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
