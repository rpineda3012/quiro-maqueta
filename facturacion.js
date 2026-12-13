'use strict';
// Cómo se cobra y se factura Pro, de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §6.3, matriz M3, §8; D-143, D-146, D-147, P3, P5, P6, P11;
// amenazas T2, T8, T9): el país inicial (el del navegador, cambiable), el cobro de Pro con el precio y los impuestos del país de la factura
// (el monto nunca sale de la pantalla), el ahorro del año, los datos de la factura según el país, el fin de cada periodo, la factura que guarda
// las tasas que usó, cancelar (sigue hasta el fin de lo pagado) y deshacer, los textos del pago y el validador de la clave `cobros` del
// guardado 13 (sin versión nueva). Fechas como texto AAAA-MM-DD; el dinero en enteros (centavos), como en catalogo_suscripcion.js.
// Funciones puras (sin DOM ni reloj): catálogo, fecha, momento, ajustes y reglas entran por parámetro; devuelven copias.
// Navegador: globalThis.QuiroFacturacion (después de catalogo_suscripcion.js, antes de guardado.js); Node: module.exports.

(function iniciarModuloFacturacion(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  const CS = enNode ? require('./catalogo_suscripcion.js') : raiz.QuiroCatalogoSuscripcion;
  if (!R || !AF || !CS) throw new Error('facturacion.js necesita reglas.js, ayudantes_forma.js y catalogo_suscripcion.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const copiar = (v) => JSON.parse(JSON.stringify(v));

  // Cuántos meses cubre cada periodo (es la regla del periodo, no un precio: el precio vive en el catálogo). Un periodo nuevo = una fila.
  const PERIODOS = crearMapa({ mensual: Object.freeze({ meses: 1 }), anual: Object.freeze({ meses: 12 }) });
  const MESES_POR_ANIO = 12;
  const ESTADO_CON_PRECIO = 'conPrecio';
  const PLAN_VIGENTE = 'vigente';
  const PAIS_ID = /^[A-Z]{2}$/;
  const MONEDA_ID = /^[A-Z]{3}$/;
  const ULTIMOS_4 = /^\d{4}$/;
  // La forma que dejan las dos validaciones de documento del catálogo (cédula de 10 números; de 5 a 20 letras o números)
  const DOCUMENTO_GUARDADO = /^[A-Za-z0-9]{5,20}$/;
  // T2: de 13 a 19 cifras seguidas (con espacios o guiones entre ellas) es un número de tarjeta: no va en ningún texto guardado
  const NUMERO_DE_TARJETA = /(?:\d[ -]?){12,18}\d/;
  const MOMENTO_GUARDADO = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
  const CLAVES_COBRO = Object.freeze(['periodo', 'datosFactura', 'ultimos4', 'canceladoEl', 'facturas']);
  const CLAVES_DATOS_FACTURA = Object.freeze(['paisId', 'nombre', 'documento', 'direccion', 'correo']);
  const CLAVES_FACTURA = Object.freeze(['numero', 'emitidaEl', 'periodo', 'cubreDesde', 'cubreHasta', 'paisId', 'moneda', 'base', 'impuestos', 'total', 'ultimos4',
    'datosFactura']);
  const CLAVES_IMPUESTO = Object.freeze(['impuestoId', 'nombre', 'tasa', 'centavos']);
  const CLAVES_PELIGROSAS = Object.freeze(['__proto__', 'constructor', 'prototype']);

  const TEXTOS = Object.freeze({
    fecha: 'Esa fecha no es válida.',
    periodo: 'Ese periodo no existe.',
    sinPlanConPrecio: 'El catálogo no tiene un plan con precio.',
    sinPrecio: 'No hay precio que cobrar en ese país.',
    noSuma: 'El total del cobro no suma la base y sus impuestos.',
    planQueRige: 'Ya tiene un plan que rige: no se cobra otro.',
    ultimos4: 'Se guardan solo los 4 últimos números de la tarjeta.',
    momento: 'Falta el momento.',
    cuenta: 'Falta la cuenta.',
    sinPlanQueCancelar: 'No hay un plan Pro que cancelar.',
    yaCancelado: 'El plan ya está cancelado.',
    noCancelado: 'El plan no está cancelado: no hay nada que deshacer.',
    yaTermino: 'Lo pagado ya terminó: para volver a Pro, pague otra vez.',
    paisLista: 'Elija un país de la lista.',
    nombreVacio: 'Escriba el nombre o la razón social.',
    documentoVacio: 'Escriba el número del documento.',
    direccionVacia: 'Escriba la dirección.',
    correoVacio: 'Escriba el correo para la factura.',
    tarjeta: 'No escriba números de tarjeta aquí.',
    sinImpuestos: 'Sin impuestos',
  });

  // ---------- Fechas como texto ----------
  function leerFecha(texto) {
    const fecha = typeof texto === 'string' ? R.leerFechaTexto(texto) : null;
    if (!fecha) throw new Error(TEXTOS.fecha);
    return fecha;
  }
  const esFechaTexto = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Boolean(R.leerFechaTexto(v));

  function exigirPeriodo(periodo) {
    if (typeof periodo !== 'string' || !Object.hasOwn(PERIODOS, periodo)) throw new Error(TEXTOS.periodo);
    return PERIODOS[periodo];
  }

  // El mismo día k meses después; si ese mes no tiene el día (31, 29 de febrero), su último día
  function sumarMeses(fecha, meses) {
    const destino = new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
    const ultimo = new Date(destino.getFullYear(), destino.getMonth() + 1, 0).getDate();
    return new Date(destino.getFullYear(), destino.getMonth(), Math.min(fecha.getDate(), ultimo));
  }

  // M3: el primer día que ya no cubre lo pagado desde «desde»
  function calcularFinDelPeriodo(desde, periodo) {
    const { meses } = exigirPeriodo(periodo);
    return R.convertirFechaATexto(sumarMeses(leerFecha(desde), meses));
  }

  // El fin del periodo en curso a «hoy», contado siempre desde el día en que empezó (sin correrse: 31 → 28 → 31)
  function calcularFinPeriodoEnCurso(desde, periodo, hoy) {
    const { meses } = exigirPeriodo(periodo);
    const inicio = leerFecha(desde);
    const dia = leerFecha(hoy);
    let k = 1;
    while (sumarMeses(inicio, k * meses) <= dia) k += 1;
    return R.convertirFechaATexto(sumarMeses(inicio, k * meses));
  }

  // ---------- D-147: el país inicial, el del navegador si está vigente (cambiable) ----------
  function elegirPaisInicial(idioma, catalogo, fecha) {
    const partes = typeof idioma === 'string' ? idioma.split('-') : [];
    const region = partes.length > 1 && /^[A-Za-z]{2}$/.test(partes[1]) ? partes[1].toUpperCase() : null;
    return region && CS.buscarVigente(catalogo.paises, { paisId: region }, fecha) ? region : catalogo.paisPredeterminado;
  }

  // ---------- T8: el cobro sale del catálogo (precio e impuestos del país de la factura, D-147) ----------
  function buscarPlanConPrecio(catalogo) {
    const plan = (catalogo.planes || []).find((p) => p.conPrecio === true);
    if (!plan) throw new Error(TEXTOS.sinPlanConPrecio);
    return plan;
  }

  // → { estado: 'conPrecio', paisId, moneda, base, impuestos: [{ impuestoId, nombre, tasa, centavos }], total } | { estado, paisId }
  function calcularCobroPro(entrada) {
    const { catalogo, periodo, paisId, fecha } = entrada || {};
    exigirPeriodo(periodo);
    const precio = CS.buscarPrecio(catalogo, { planId: buscarPlanConPrecio(catalogo).id, paisId, periodo, fecha });
    if (precio.estado !== ESTADO_CON_PRECIO) return { estado: precio.estado, paisId };
    const t = CS.calcularTotal(precio.centavos, CS.listarImpuestos(catalogo, paisId, fecha));
    return { estado: ESTADO_CON_PRECIO, paisId, moneda: precio.moneda.codigo, base: t.base, impuestos: t.impuestos, total: t.total };
  }

  const sumarImpuestos = (impuestos) => impuestos.reduce((suma, i) => suma + i.centavos, 0);

  function exigirConPrecio(cobro) {
    if (!cobro || cobro.estado !== ESTADO_CON_PRECIO) throw new Error(TEXTOS.sinPrecio);
    if (!Array.isArray(cobro.impuestos) || cobro.base + sumarImpuestos(cobro.impuestos) !== cobro.total) throw new Error(TEXTOS.noSuma);
    return cobro;
  }

  // ---------- Cómo se dice (D-144: sin separador de miles, «1.500» tiene dos lecturas) ----------
  function formatearCifra(centavos, decimales) {
    const divisor = 10 ** decimales;
    const menor = centavos % divisor;
    const entero = Math.floor(centavos / divisor);
    return menor === 0 ? String(entero) : `${entero},${String(menor).padStart(decimales, '0')}`;
  }
  function buscarMoneda(catalogo, codigo) {
    const moneda = (catalogo.monedas || []).find((m) => m.codigo === codigo);
    if (!moneda) throw new Error(`La moneda ${codigo} no está en QUIRO`);
    return moneda;
  }
  const unirConY = (partes) => (partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`);

  // «15 dólares más IVA» (lo que se paga antes de impuestos y cuáles se suman)
  function describirBase(cobro, catalogo) {
    exigirConPrecio(cobro);
    const base = CS.describirMonto(cobro.base, buscarMoneda(catalogo, cobro.moneda));
    if (cobro.impuestos.length === 0) return `${base}, sin impuestos`;
    return `${base} más ${cobro.impuestos.length === 1 ? cobro.impuestos[0].nombre : 'impuestos'}`;
  }

  // «Paga hoy 17,25 dólares (15 dólares más IVA del 15 %: 2,25).»
  function describirPagoHoy(cobro, catalogo) {
    exigirConPrecio(cobro);
    const moneda = buscarMoneda(catalogo, cobro.moneda);
    const total = CS.describirMonto(cobro.total, moneda);
    if (cobro.impuestos.length === 0) return `Paga hoy ${total}, sin impuestos.`;
    const partes = cobro.impuestos.map((i) => `${i.nombre} del ${CS.formatearTasa(i.tasa)} %: ${formatearCifra(i.centavos, moneda.decimales)}`);
    return `Paga hoy ${total} (${CS.describirMonto(cobro.base, moneda)} más ${unirConY(partes)}).`;
  }

  const describirTotal = (cobro, catalogo) => CS.describirMonto(exigirConPrecio(cobro).total, buscarMoneda(catalogo, cobro.moneda));

  // «IVA 15 %: 2,25» (la columna «Impuestos» de la tabla de facturas: con las tasas que guardó la factura)
  function describirImpuestosFactura(factura, decimales = 2) {
    if (!factura.impuestos.length) return TEXTOS.sinImpuestos;
    return factura.impuestos.map((i) => `${i.nombre} ${CS.formatearTasa(i.tasa)} %: ${formatearCifra(i.centavos, decimales)}`).join('; ');
  }

  // D-146: «2 meses gratis» si ahorra meses exactos; si no, cuánto ahorra; si no ahorra, null (no se dice nada)
  function describirAhorroAnual(mensual, anual, moneda) {
    const ahorro = MESES_POR_ANIO * mensual - anual;
    if (!(ahorro > 0)) return null;
    if (ahorro % mensual === 0) {
      const meses = ahorro / mensual;
      return `${meses} ${meses === 1 ? 'mes' : 'meses'} gratis`;
    }
    return `ahorra ${CS.describirMonto(ahorro, moneda)}`;
  }

  // ---------- P11: los datos de la factura según el país ----------
  // → null o el primer problema del texto: vacío, caracteres que no se ven, un número de tarjeta (T2), más del tope
  function revisarTexto(valor, vacio, maximo) {
    if (estaVacio(valor)) return vacio;
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(String(valor))) return AF.TEXTO_NO_SE_VEN;
    if (NUMERO_DE_TARJETA.test(String(valor))) return TEXTOS.tarjeta;
    const largo = AF.contarLetras(valor);
    return largo > maximo ? AF.describirSobran(maximo, largo) : null;
  }

  function revisarCorreo(valor) {
    if (estaVacio(valor)) return TEXTOS.correoVacio;
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(String(valor))) return AF.TEXTO_NO_SE_VEN;
    return R.validarCorreo(valor);
  }

  // → { paisId?, nombre?, documento?, direccion?, correo? } (el orden de la pantalla). reglas: maximoNombreFactura, maximoDireccionFactura.
  function validarDatosFactura(datos, catalogo, fecha, ajustes, reglas) {
    const d = datos || {};
    const paisId = limpiar(d.paisId);
    if (!PAIS_ID.test(paisId) || !CS.buscarVigente(catalogo.paises, { paisId }, fecha)) return { paisId: TEXTOS.paisLista };
    const errores = {};
    const poner = (campo, error) => { if (error) errores[campo] = error; };
    poner('nombre', revisarTexto(d.nombre, TEXTOS.nombreVacio, AF.exigirNumero(reglas, 'maximoNombreFactura')));
    const documento = estaVacio(d.documento) ? TEXTOS.documentoVacio : null;
    poner('documento', documento || (NUMERO_DE_TARJETA.test(String(d.documento)) ? TEXTOS.tarjeta : CS.validarDocumento(catalogo, paisId, d.documento, fecha, ajustes)));
    poner('direccion', revisarTexto(d.direccion, TEXTOS.direccionVacia, AF.exigirNumero(reglas, 'maximoDireccionFactura')));
    poner('correo', revisarCorreo(d.correo));
    return errores;
  }

  // Lo que se guarda de los datos de la factura (ya validados): limpios, el correo normalizado
  const armarDatosFactura = (d) => ({ paisId: limpiar(d.paisId), nombre: limpiar(d.nombre), documento: limpiar(d.documento), direccion: limpiar(d.direccion),
    correo: R.normalizarCorreo(d.correo) });

  // ---------- D-147: la factura guarda las tasas que usó ----------
  const listarFacturas = (cobros) => Object.values(esObjetoPlano(cobros) ? cobros : {}).flatMap((c) => (esObjetoPlano(c) && Array.isArray(c.facturas) ? c.facturas : []));
  const crearSiguienteNumero = (cobros) => Math.max(0, ...listarFacturas(cobros).map((f) => f.numero)) + 1;

  // entrada = { cobros, cuentaId, periodo, cobro, datosFactura, ultimos4, momento, finPrueba (o null), planVigente (el que rige, o null) } → cobros nuevo
  function emitirFactura(entrada) {
    const e = entrada || {};
    exigirPeriodo(e.periodo);
    const cobro = exigirConPrecio(e.cobro);
    if (typeof e.cuentaId !== 'string' || e.cuentaId === '') throw new Error(TEXTOS.cuenta);
    if (e.planVigente && e.planVigente.estado === PLAN_VIGENTE) throw new Error(TEXTOS.planQueRige);
    if (typeof e.ultimos4 !== 'string' || !ULTIMOS_4.test(e.ultimos4)) throw new Error(TEXTOS.ultimos4);
    if (!(e.momento instanceof Date) || Number.isNaN(e.momento.getTime())) throw new Error(TEXTOS.momento);
    const hoy = R.convertirFechaATexto(e.momento);
    const cubreDesde = esFechaTexto(e.finPrueba) && e.finPrueba > hoy ? e.finPrueba : hoy;
    const datosFactura = armarDatosFactura(e.datosFactura || {});
    const factura = {
      numero: crearSiguienteNumero(e.cobros), emitidaEl: R.convertirMomentoATexto(e.momento), periodo: e.periodo, cubreDesde,
      cubreHasta: calcularFinDelPeriodo(cubreDesde, e.periodo), paisId: cobro.paisId, moneda: cobro.moneda, base: cobro.base,
      impuestos: cobro.impuestos.map((i) => ({ impuestoId: i.impuestoId, nombre: i.nombre, tasa: i.tasa, centavos: i.centavos })), total: cobro.total,
      ultimos4: e.ultimos4, datosFactura: Object.assign({}, datosFactura),
    };
    const nuevos = copiar(esObjetoPlano(e.cobros) ? e.cobros : {});
    const antes = Object.hasOwn(nuevos, e.cuentaId) ? nuevos[e.cuentaId].facturas : [];
    nuevos[e.cuentaId] = { periodo: e.periodo, datosFactura, ultimos4: e.ultimos4, canceladoEl: null, facturas: [...antes, factura] };
    return nuevos;
  }

  // ---------- P6: cancelar sigue hasta el fin de lo pagado; deshacer antes de esa fecha ----------
  // El fin de lo pagado: el de la última factura; sin facturas (un Pro de antes), el fin del mes en curso desde que empezó, contado al cancelar
  function calcularSigueHasta(cobro, plan, hoy) {
    const facturas = cobro && Array.isArray(cobro.facturas) ? cobro.facturas : [];
    if (facturas.length) return facturas.at(-1).cubreHasta;
    if (!plan || !esFechaTexto(plan.desde)) throw new Error(TEXTOS.sinPlanQueCancelar);
    return calcularFinPeriodoEnCurso(plan.desde, (cobro && cobro.periodo) || 'mensual', (cobro && cobro.canceladoEl) || hoy);
  }

  // → { cobros, sigueHastaEl }
  function cancelarPlan(cobros, plan, cuentaId, hoy) {
    leerFecha(hoy);
    if (!plan || plan.estado !== PLAN_VIGENTE) throw new Error(TEXTOS.sinPlanQueCancelar);
    const nuevos = copiar(esObjetoPlano(cobros) ? cobros : {});
    const cobro = Object.hasOwn(nuevos, cuentaId) ? nuevos[cuentaId] : { periodo: 'mensual', datosFactura: null, ultimos4: null, canceladoEl: null, facturas: [] };
    if (cobro.canceladoEl) throw new Error(TEXTOS.yaCancelado);
    cobro.canceladoEl = hoy;
    nuevos[cuentaId] = cobro;
    return { cobros: nuevos, sigueHastaEl: calcularSigueHasta(cobro, plan, hoy) };
  }

  // → cobros nuevo. Un Pro de antes sin facturas vuelve a no tener entrada (como antes de cancelar).
  function deshacerCancelacion(cobros, cuentaId, hoy, plan) {
    leerFecha(hoy);
    const nuevos = copiar(esObjetoPlano(cobros) ? cobros : {});
    const cobro = Object.hasOwn(nuevos, cuentaId) ? nuevos[cuentaId] : null;
    if (!cobro || !cobro.canceladoEl) throw new Error(TEXTOS.noCancelado);
    if (hoy >= calcularSigueHasta(cobro, plan, hoy)) throw new Error(TEXTOS.yaTermino);
    if (cobro.facturas.length === 0) delete nuevos[cuentaId];
    else cobro.canceladoEl = null;
    return nuevos;
  }

  // ---------- §8 (T2, T9): el validador de `cobros` del guardado 13 ----------
  function tieneClavesPeligrosas(valor) {
    if (Array.isArray(valor)) return valor.some(tieneClavesPeligrosas);
    if (!esObjetoPlano(valor)) return false;
    return CLAVES_PELIGROSAS.some((c) => Object.hasOwn(valor, c)) || Object.values(valor).some(tieneClavesPeligrosas);
  }
  const esEntero = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
  const esTextoGuardado = (v, maximo) => typeof v === 'string' && v === limpiar(v) && revisarTexto(v, 'vacío', maximo) === null;

  function esDatosFacturaValidos(d, reglas) {
    if (d === null) return true;
    return tieneLasClaves(d, CLAVES_DATOS_FACTURA) && typeof d.paisId === 'string' && PAIS_ID.test(d.paisId)
      && esTextoGuardado(d.nombre, AF.exigirNumero(reglas, 'maximoNombreFactura')) && typeof d.documento === 'string' && DOCUMENTO_GUARDADO.test(d.documento)
      && !NUMERO_DE_TARJETA.test(d.documento) && esTextoGuardado(d.direccion, AF.exigirNumero(reglas, 'maximoDireccionFactura'))
      && typeof d.correo === 'string' && d.correo === R.normalizarCorreo(d.correo) && revisarCorreo(d.correo) === null;
  }

  function esImpuestoValido(i, reglas) {
    return tieneLasClaves(i, CLAVES_IMPUESTO) && typeof i.impuestoId === 'string' && i.impuestoId !== '' && esTextoGuardado(i.nombre, AF.exigirNumero(reglas, 'maximoNombreImpuesto'))
      && esEntero(i.tasa, 0, AF.exigirNumero(reglas, 'tasaMaxima')) && esEntero(i.centavos, 0);
  }

  function esFacturaValida(f, reglas) {
    if (!tieneLasClaves(f, CLAVES_FACTURA) || !esEntero(f.numero, 1) || typeof f.emitidaEl !== 'string' || !MOMENTO_GUARDADO.test(f.emitidaEl)) return false;
    if (!R.leerMomentoTexto(f.emitidaEl) || typeof f.periodo !== 'string' || !Object.hasOwn(PERIODOS, f.periodo)) return false;
    if (!esFechaTexto(f.cubreDesde) || !esFechaTexto(f.cubreHasta) || f.cubreDesde >= f.cubreHasta) return false;
    if (typeof f.paisId !== 'string' || !PAIS_ID.test(f.paisId) || typeof f.moneda !== 'string' || !MONEDA_ID.test(f.moneda) || !esEntero(f.base, 0)) return false;
    if (!Array.isArray(f.impuestos) || !f.impuestos.every((i) => esImpuestoValido(i, reglas))) return false;
    return f.total === f.base + sumarImpuestos(f.impuestos) && typeof f.ultimos4 === 'string' && ULTIMOS_4.test(f.ultimos4) && esDatosFacturaValidos(f.datosFactura, reglas);
  }

  function esCobroValido(c, reglas) {
    if (!tieneLasClaves(c, CLAVES_COBRO) || typeof c.periodo !== 'string' || !Object.hasOwn(PERIODOS, c.periodo)) return false;
    if (!esDatosFacturaValidos(c.datosFactura, reglas)) return false;
    if (c.ultimos4 !== null && !(typeof c.ultimos4 === 'string' && ULTIMOS_4.test(c.ultimos4))) return false;
    if (c.canceladoEl !== null && !esFechaTexto(c.canceladoEl)) return false;
    return Array.isArray(c.facturas) && c.facturas.every((f) => esFacturaValida(f, reglas));
  }

  // contexto = { cuentas (la unión), planes, reglas (maximoNombreFactura, maximoDireccionFactura, maximoNombreImpuesto, tasaMaxima) }
  function esCobrosValidos(cobros, contexto) {
    const c = contexto || {};
    if (!esObjetoPlano(cobros) || tieneClavesPeligrosas(cobros) || !esObjetoPlano(c.cuentas) || !esObjetoPlano(c.planes)) return false;
    const entradas = Object.entries(cobros);
    if (!entradas.every(([cuentaId, cobro]) => Object.hasOwn(c.cuentas, cuentaId) && Object.hasOwn(c.planes, cuentaId) && esCobroValido(cobro, c.reglas))) return false;
    const numeros = listarFacturas(cobros).map((f) => f.numero);
    return new Set(numeros).size === numeros.length;
  }

  const api = Object.freeze({
    PERIODOS,
    TEXTOS,
    elegirPaisInicial,
    calcularCobroPro,
    describirBase,
    describirPagoHoy,
    describirTotal,
    describirImpuestosFactura,
    describirAhorroAnual,
    validarDatosFactura,
    calcularFinDelPeriodo,
    calcularFinPeriodoEnCurso,
    emitirFactura,
    calcularSigueHasta,
    cancelarPlan,
    deshacerCancelacion,
    esCobrosValidos,
  });

  raiz.QuiroFacturacion = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
