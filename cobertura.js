'use strict';
// Cobertura de cada lista de loop_031 (D-95, D-96; DISENO_ALTA_Y_PLAN.md §4): una sola regla de acceso. Una lista la
// cubre un hospital con contrato, un plan vigente de su tratante titular (o su gracia tras un pago fallido) o la prueba
// gratis del titular; si nada la cubre queda en solo lectura: se ve todo, no se cambia nada y nunca se borra.
// También: los textos de la cobertura (un solo lugar para todas las palabras), contratar el plan sin datos de pago, el
// simulador de la maqueta (D-031-1), los puestos usados del equipo y los validadores de lo guardado (pruebas y planes).
// Funciones puras (sin DOM ni reloj): hoy y las reglas (REGLAS_PLAN de datos.js) entran por parámetro.
// Navegador: globalThis.QuiroCobertura; Node: module.exports.

(function iniciarModuloCobertura(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  if (!E || !R || !Q) throw new Error('cobertura.js necesita estado.js, reglas.js y equipo.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  // loop_034 (§5.5; D-129): «espera», la lista que espera a su tratante titular (no es solo lectura: se preparan tablas y equipo)
  // loop_035 (§4.3; D-121 (3)): «porConfirmar», la lista de un hospital en piloto que espera la confirmación de quien lo
  // administra (no es solo lectura y no gasta la prueba de nadie)
  const TIPOS_COBERTURA = crearMapa({ hospital: 'hospital', porConfirmar: 'porConfirmar', plan: 'plan', gracia: 'gracia', prueba: 'prueba', espera: 'espera',
    soloLectura: 'soloLectura' });
  const MOTIVOS_SOLO_LECTURA = crearMapa({ graciaVencida: 'graciaVencida', pruebaVencida: 'pruebaVencida', sinPrueba: 'sinPrueba' });
  const ESTADOS_PLAN = crearMapa({ vigente: 'vigente', pagoFallido: 'pagoFallido' });

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date)) throw new Error('La cobertura necesita la fecha de hoy');
    return hoy;
  }

  const aTexto = (fecha) => R.convertirFechaATexto(fecha);
  const sumarATexto = (texto, dias) => aTexto(E.sumarDias(R.leerFechaTexto(texto), dias));
  const diasHasta = (hoy, texto) => E.calcularDiasEntre(hoy, R.leerFechaTexto(texto));

  function leerFechaObligatoria(texto, que) {
    if (!R.leerFechaTexto(texto)) throw new Error(`La fecha ${que} «${texto}» no se puede leer`);
    return texto;
  }

  // ---------- §4.1 y §4.2: la matriz cerrada (gana la primera fila que aplica) ----------
  // venceEl: primer día SIN cobertura; terminoEl: el día en que terminó (solo lectura por prueba o gracia vencidas).
  function armar(tipo, extra) {
    return Object.freeze(Object.assign({ tipo, soloLectura: tipo === TIPOS_COBERTURA.soloLectura, motivo: null, venceEl: null, diasQuedan: null, avisar: false,
      terminoEl: null, pagoFallidoEl: null }, extra));
  }

  function armarConFecha(tipo, venceEl, hoy, avisoDesde, extra) {
    const diasQuedan = diasHasta(hoy, venceEl);
    return armar(tipo, Object.assign({ venceEl, diasQuedan, avisar: diasQuedan <= avisoDesde }, extra));
  }

  function calcularCoberturaPlan(plan, hoy, diasGracia, avisoDesde) {
    if (!esClave(ESTADOS_PLAN, plan.estado)) throw new Error(`El estado de plan «${plan.estado}» no existe`);
    if (plan.estado === ESTADOS_PLAN.vigente) return armar(TIPOS_COBERTURA.plan);
    const pagoFallidoEl = leerFechaObligatoria(plan.pagoFallidoEl, 'del pago fallido');
    const finGracia = sumarATexto(pagoFallidoEl, diasGracia);
    if (diasHasta(hoy, finGracia) > 0) return armarConFecha(TIPOS_COBERTURA.gracia, finGracia, hoy, avisoDesde, { pagoFallidoEl });
    return armar(TIPOS_COBERTURA.soloLectura, { motivo: MOTIVOS_SOLO_LECTURA.graciaVencida, terminoEl: finGracia, pagoFallidoEl });
  }

  // entrada = { hospital: { nombre }, prueba: { inicio } | null, plan: { estado, desde, pagoFallidoEl } | null,
  //   esperando?: la lista espera que su titular la acepte (loop_034, §5.5),
  //   cubiertaPorHospital?: convenio y lista confirmada; porConfirmarPiloto?: piloto y lista por confirmar (loop_035, §4.3:
  //   las calcula app.js; la cobertura no conoce el modelo del hospital) }
  function calcularCobertura(entrada, hoy, reglas) {
    exigirHoy(hoy);
    const diasPrueba = exigirNumero(reglas, 'diasPrueba');
    const diasGracia = exigirNumero(reglas, 'diasGracia');
    const avisoDesde = exigirNumero(reglas, 'diasAvisoFinCobertura');
    const e = entrada || {};
    if (!e.hospital || typeof e.hospital !== 'object') throw new Error('La cobertura necesita el hospital de la lista');
    if (e.cubiertaPorHospital === true) return armar(TIPOS_COBERTURA.hospital); // 1
    if (e.porConfirmarPiloto === true) return armar(TIPOS_COBERTURA.porConfirmar); // loop_035: antes de la 2
    if (e.plan) return calcularCoberturaPlan(e.plan, hoy, diasGracia, avisoDesde); // 2 a 4
    if (!e.prueba && e.esperando === true) return armar(TIPOS_COBERTURA.espera); // loop_034: antes de la 7
    if (!e.prueba) return armar(TIPOS_COBERTURA.soloLectura, { motivo: MOTIVOS_SOLO_LECTURA.sinPrueba }); // 7
    const inicio = leerFechaObligatoria(e.prueba.inicio, 'de inicio de la prueba');
    // Q4-3: una prueba que «empieza» en el futuro solo sale de un guardado tocado: cuenta como usada (falla cerrado, sin fecha)
    if (diasHasta(hoy, inicio) > 0) return armar(TIPOS_COBERTURA.soloLectura, { motivo: MOTIVOS_SOLO_LECTURA.pruebaVencida }); // 6
    const finPrueba = sumarATexto(inicio, diasPrueba);
    if (diasHasta(hoy, finPrueba) > 0) return armarConFecha(TIPOS_COBERTURA.prueba, finPrueba, hoy, avisoDesde); // 5
    return armar(TIPOS_COBERTURA.soloLectura, { motivo: MOTIVOS_SOLO_LECTURA.pruebaVencida, terminoEl: finPrueba }); // 6
  }

  // ---------- §4.4: los textos (un solo lugar para todas las palabras) ----------
  const fechaLegible = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
  const contarDias = (n) => (n === 1 ? '1 día' : `${n} días`);
  const quedan = (n) => (n === 1 ? 'queda 1 día' : `quedan ${n} días`);
  const DETALLE_HOSPITAL = 'Lo confirma quien administra QUIRO en el hospital.';
  // §6.1: el motivo que dicen los ajustes, las tablas y el equipo cuando la lista está en solo lectura por su cobertura
  const TEXTO_SOLO_LECTURA = 'La lista está en solo lectura: su cobertura terminó. Se ve todo; no se cambia nada.';
  const TEXTO_ESPERA = 'Esperando que el tratante acepte'; // D-129, literal
  // loop_035 (§4.3; D-121 (4)): los médicos nunca ven la cuenta regresiva del piloto
  const DETALLE_POR_CONFIRMAR = 'Mientras dure el piloto, la lista funciona sin gastar la prueba de nadie.';

  // Q4-6: el nombre va entre paréntesis tras «quien es titular»: así ningún texto arma artículo ni género («Dr.»/«Dra.»)
  const quienEsTitular = (nombre) => `quien es titular (${nombre})`;

  // R3-2 (objetivo 4): una prueba vencida se lee «ya se usó», con la fecha en que terminó si se conoce
  function describirSoloLectura(c, titular, esTitular, diasGracia) {
    // loop_041, paso 3b (R-2; D-154): las mismas palabras que la pantalla y el botón «Elegir Pro»
    const comoVolver = esTitular ? 'elija Pro, o que el hospital la cubra con un contrato'
      : `que elija Pro ${quienEsTitular(titular)}, o que el hospital la cubra con un contrato`;
    const yaSeUso = esTitular ? 'Su prueba ya se usó' : `La prueba de ${quienEsTitular(titular)} ya se usó`;
    const titulos = {
      [MOTIVOS_SOLO_LECTURA.pruebaVencida]: () => (c.terminoEl ? `${yaSeUso}: terminó el ${fechaLegible(c.terminoEl)}` : yaSeUso),
      [MOTIVOS_SOLO_LECTURA.graciaVencida]: () => `El pago falló el ${fechaLegible(c.pagoFallidoEl)} y pasaron los ${contarDias(diasGracia)} de gracia`,
      [MOTIVOS_SOLO_LECTURA.sinPrueba]: () => yaSeUso,
    };
    if (!Object.hasOwn(titulos, c.motivo)) throw new Error(`El motivo de solo lectura «${c.motivo}» no existe`);
    return { corto: 'Solo lectura', titulo: titulos[c.motivo](), detalle: null, comoVolver };
  }

  // contexto = { nombreHospital, nombreTitular, esTitular, reglas } → { corto, titulo, detalle, comoVolver }
  function describirCobertura(cobertura, contexto) {
    const c = cobertura || {};
    const x = contexto || {};
    const diasGracia = exigirNumero(x.reglas, 'diasGracia');
    const titular = x.nombreTitular;
    const avisele = `Avísele a ${quienEsTitular(titular)}`;
    switch (c.tipo) {
      case TIPOS_COBERTURA.hospital:
        return { corto: 'Cubierta por el hospital', titulo: `Cubierta por ${x.nombreHospital}`, detalle: DETALLE_HOSPITAL, comoVolver: null };
      case TIPOS_COBERTURA.porConfirmar:
        return { corto: `Por confirmar por ${x.nombreHospital}`, titulo: `Por confirmar por ${x.nombreHospital}`, detalle: DETALLE_POR_CONFIRMAR, comoVolver: null };
      case TIPOS_COBERTURA.plan:
        return { corto: 'Plan vigente', titulo: x.esTitular ? 'Plan vigente' : `Plan vigente de ${quienEsTitular(titular)}`, detalle: null, comoVolver: null };
      case TIPOS_COBERTURA.gracia:
        return { corto: `Pago fallido: ${quedan(c.diasQuedan)}`, titulo: `El pago del plan falló el ${fechaLegible(c.pagoFallidoEl)}: ${quedan(c.diasQuedan)} de gracia`,
          detalle: null, comoVolver: x.esTitular ? 'Elija Pro de nuevo' : avisele };
      case TIPOS_COBERTURA.prueba: {
        const titulo = x.esTitular ? `Prueba gratis: ${quedan(c.diasQuedan)}` : `Prueba del tratante ${titular}: ${quedan(c.diasQuedan)}`;
        const comoVolver = c.avisar ? (x.esTitular ? `Elija Pro antes del ${fechaLegible(c.venceEl)}` : avisele) : null;
        return { corto: `Prueba: ${quedan(c.diasQuedan)}`, titulo, detalle: null, comoVolver };
      }
      case TIPOS_COBERTURA.espera:
        return { corto: TEXTO_ESPERA, titulo: TEXTO_ESPERA, detalle: `La prueba gratis de ${contarDias(exigirNumero(x.reglas, 'diasPrueba'))} empieza cuando la acepte`, comoVolver: null };
      case TIPOS_COBERTURA.soloLectura:
        return describirSoloLectura(c, titular, x.esTitular, diasGracia);
      default:
        throw new Error(`El tipo de cobertura «${c.tipo}» no existe`);
    }
  }

  // ---------- §4.6: contratar el plan (sin datos de pago: PCI DSS v4.0.1, requisito 3) ----------
  function contratarPlan(planes, titularId, hoy) {
    exigirHoy(hoy);
    if (typeof titularId !== 'string' || titularId === '') throw new Error('Contratar el plan necesita al tratante titular');
    return Object.assign({}, planes, { [titularId]: { estado: ESTADOS_PLAN.vigente, desde: aTexto(hoy), pagoFallidoEl: null } });
  }

  // ---------- D-031-1: el simulador pone la prueba y el plan del titular en el estado pedido ----------
  function aplicarSimulacion(clave, pruebas, planes, titularId, listaId, hoy, reglas, simulaciones) {
    exigirHoy(hoy);
    if (!simulaciones || typeof clave !== 'string' || !Object.hasOwn(simulaciones, clave)) throw new Error(`La simulación «${clave}» no existe`);
    const diasPrueba = exigirNumero(reglas, 'diasPrueba');
    const s = simulaciones[clave];
    const inicio = E.sumarDias(hoy, -s.prueba(reglas));
    const nuevasPruebas = Object.assign({}, pruebas, { [titularId]: { inicio: aTexto(inicio), listaId } });
    const nuevosPlanes = Object.assign({}, planes);
    delete nuevosPlanes[titularId];
    if (s.plan) {
      nuevosPlanes[titularId] = { estado: ESTADOS_PLAN.pagoFallido, desde: aTexto(E.sumarDias(inicio, diasPrueba)), pagoFallidoEl: aTexto(E.sumarDias(hoy, -s.plan.pagoFallidoHace(reglas))) };
    }
    return { pruebas: nuevasPruebas, planes: nuevosPlanes };
  }

  // ---------- §4.6: puestos usados del equipo (cuentas distintas, activas, sin el titular, en sus listas sin contrato) ----------
  // listas = [{ titularId, conContrato, equipo }]
  function contarPuestosUsados(listas, titularId, hoy) {
    exigirHoy(hoy);
    const cuentas = new Set();
    (listas || []).filter((l) => l.titularId === titularId && !l.conContrato).forEach((l) => {
      l.equipo.filter((m) => m.cuentaId !== titularId && Q.estaActivo(m, hoy)).forEach((m) => cuentas.add(m.cuentaId));
    });
    return cuentas.size;
  }

  // ---------- §7: lo que se lee del guardado (pruebas y planes de la versión 7) ----------
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const esFecha = (v) => typeof v === 'string' && Boolean(R.leerFechaTexto(v));

  function esPruebasValidas(pruebas, cuentas, idsListas) {
    if (!esObjetoPlano(pruebas)) return false;
    return Object.keys(pruebas).every((id) => Object.hasOwn(cuentas, id) && esObjetoPlano(pruebas[id])
      && esFecha(pruebas[id].inicio) && idsListas.includes(pruebas[id].listaId));
  }

  function esPlanesValidos(planes, cuentas) {
    if (!esObjetoPlano(planes)) return false;
    return Object.keys(planes).every((id) => {
      const p = planes[id];
      if (!Object.hasOwn(cuentas, id) || !esObjetoPlano(p) || !esClave(ESTADOS_PLAN, p.estado) || !esFecha(p.desde)) return false;
      return p.estado === ESTADOS_PLAN.pagoFallido ? esFecha(p.pagoFallidoEl) : p.pagoFallidoEl === null;
    });
  }

  const api = Object.freeze({
    TIPOS_COBERTURA,
    MOTIVOS_SOLO_LECTURA,
    ESTADOS_PLAN,
    TEXTO_SOLO_LECTURA,
    calcularCobertura,
    describirCobertura,
    contratarPlan,
    aplicarSimulacion,
    contarPuestosUsados,
    esPruebasValidas,
    esPlanesValidos,
  });

  raiz.QuiroCobertura = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
