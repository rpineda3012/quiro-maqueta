'use strict';
// Medición de loop_017 (decisión 12; diagnóstico (e) M1 a M3; «Primero, registrar»): se calcula SOLO desde
// los registros (fechas cerradas con su desenlace y su motivo, llamadas, vencimientos del chequeo).
// Con datos inventados comprueba que la medición se puede hacer, no la cifra real (D-26).
// Funciones puras: reciben «hoy» y los ajustes como datos. Navegador: globalThis.QuiroMedicion; Node: module.exports.

(function iniciarModuloMedicion(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!E || !R) throw new Error('medicion.js necesita estado.js y reglas.js cargados antes');

  const DESENLACES = Object.freeze(['operada', 'suspendida', 'movida']);
  const MARCAS = Object.freeze(['evitable', 'noEvitable', 'porConfirmar']);

  function exigirAjuste(ajustes, clave) {
    if (!ajustes || typeof ajustes[clave] !== 'number') throw new Error(`Falta el ajuste «${clave}»`);
    return ajustes[clave];
  }

  // De cada 100, con un decimal. Sin fechas no hay cifra: null, nunca un 0 que aparente una medición.
  const calcularPorCien = (cantidad, total) => (total === 0 ? null : Math.round((cantidad * 1000) / total) / 10);

  const esPerdida = (fecha) => fecha.desenlace === 'suspendida' || fecha.desenlace === 'movida';

  function revisarFecha(fecha) {
    if (!DESENLACES.includes(fecha.desenlace)) throw new Error(`El desenlace «${fecha.desenlace}» no existe`);
    if (esPerdida(fecha) && !MARCAS.includes(fecha.marca)) throw new Error(`La marca «${fecha.marca}» no existe`);
  }

  // M1: de cada 100 fechas de cirugía DADAS (autorizadas), cuántas se perdieron por una causa evitable.
  // Las de causa por confirmar se cuentan aparte: no se suman a las evitables ni a las no evitables.
  function calcularM1(fechasCerradas) {
    const dadas = fechasCerradas.filter((f) => f.aprobada === true);
    dadas.forEach(revisarFecha);
    const perdidas = dadas.filter(esPerdida);
    const contar = (marca) => perdidas.filter((f) => f.marca === marca).length;
    const evitables = contar('evitable');
    const porConfirmar = contar('porConfirmar');
    return {
      total: dadas.length,
      operadas: dadas.length - perdidas.length,
      perdidas: perdidas.length,
      evitables,
      noEvitables: contar('noEvitable'),
      porConfirmar,
      porCien: calcularPorCien(evitables, dadas.length),
      porCienPorConfirmar: calcularPorCien(porConfirmar, dadas.length),
    };
  }

  // M2: de las fechas autorizadas cuya llamada ya tocaba, cuántas se confirmaron con la anticipación de la
  // lista (8.1): la confirmación llegó esos días o más antes de la fecha.
  function calcularM2(fechas, hoy, ajustes) {
    const anticipacion = exigirAjuste(ajustes, 'diasAnticipacionLlamada');
    const tocaba = fechas.filter((f) => f.aprobada && E.calcularDiasEntre(hoy, R.leerFechaTexto(f.fecha)) <= anticipacion);
    const confirmadas = tocaba.filter((f) => f.confirmadaCuando);
    const aTiempo = confirmadas.filter((f) => E.calcularDiasEntre(R.leerMomentoTexto(f.confirmadaCuando), R.leerFechaTexto(f.fecha)) >= anticipacion).length;
    return {
      total: tocaba.length,
      aTiempo,
      tarde: confirmadas.length - aTiempo,
      sinConfirmar: tocaba.length - confirmadas.length,
      porCien: calcularPorCien(aTiempo, tocaba.length),
    };
  }

  // M3: de cada 100 pacientes que esperan (o esperaron), cuántos vieron vencer algo de su chequeo antes de
  // operarse. «hasta»: el día en que dejó de esperar (operado o salió); si sigue esperando, hoy.
  function calcularM3(pacientes, hoy) {
    const conVencido = pacientes.filter((p) => {
      const hasta = p.hasta || hoy;
      return p.vencimientos.some((vence) => vence && E.calcularDiasEntre(vence, hasta) > 0);
    }).length;
    return { total: pacientes.length, conVencido, porCien: calcularPorCien(conVencido, pacientes.length) };
  }

  function contarPorCausa(fechasCerradas, causas) {
    const perdidas = fechasCerradas.filter((f) => f.aprobada === true && esPerdida(f));
    return causas
      .map((c) => ({ id: c.id, nombre: c.nombre, marca: c.marca, cantidad: perdidas.filter((f) => f.causa === c.id).length }))
      .filter((c) => c.cantidad > 0)
      .sort((a, b) => b.cantidad - a.cantidad);
  }

  function armarFechasCerradas(pacientes) {
    return pacientes.flatMap((p) => (p.fechasCerradas || []).map((f) => Object.assign({ pacienteId: p.id }, f)));
  }

  // Cada fecha (cerrada o la vigente) con el primer «confirmó» de su llamada: lo que necesita M2.
  function armarFechasConConfirmacion(pacientes) {
    return pacientes.flatMap((p) => {
      const fechas = (p.fechasCerradas || []).map((f) => ({ fecha: f.fecha, aprobada: f.aprobada }));
      if (p.quirofano && p.quirofano.fecha && !fechas.some((f) => f.fecha === p.quirofano.fecha)) {
        fechas.push({ fecha: p.quirofano.fecha, aprobada: p.quirofano.aprobada });
      }
      return fechas.map((f) => {
        const confirmo = (p.llamadas || []).filter((l) => l.fecha === f.fecha && l.resultado === 'confirmo')
          .sort((a, b) => a.cuando.localeCompare(b.cuando))[0];
        return { pacienteId: p.id, fecha: f.fecha, aprobada: f.aprobada, confirmadaCuando: confirmo ? confirmo.cuando : null };
      });
    });
  }

  // ---------- loop_019 (decisión 6): barra horizontal partida en tramos ----------
  // Meta declarada solo para M1 (D-54; diagnóstico (e)): menos de 2 de cada 100 por causa evitable. M2 y M3 no
  // tienen meta propia hasta la primera medición: no se les dibuja marca.
  const METAS = Object.freeze({ m1: 2 });

  // loop_019, iteración 1 (hallazgo 3): la barra respeta siempre la proporción; un tramo lleva su cifra dentro solo si
  // su ancho (de cada 100 de la barra) llega a este umbral. La barra más angosta de la maqueta mide ~268 px (columna
  // mínima de 300 px menos el relleno de la tarjeta): el 15 % son ~40 px, lo que ocupa una cifra de tres dígitos en
  // 16 px negrita con 4 px de relleno a cada lado. Lo que no cabe se lee en la leyenda, que nombra todos los tramos.
  const ANCHO_MINIMO_CIFRA_DENTRO = 15;

  function decidirCifraDentro(ancho) {
    if (typeof ancho !== 'number' || Number.isNaN(ancho) || ancho < 0 || ancho > 100) throw new Error('El ancho de un tramo va de 0 a 100');
    return ancho >= ANCHO_MINIMO_CIFRA_DENTRO;
  }

  // partes: [{ clave, etiqueta, cantidad, tono }]. Cada tramo lleva su cifra, su «de cada 100» (un decimal, como el
  // texto) y su ancho exacto. Un tramo en cero no se dibuja, pero se nombra (enCero). Sin datos no hay tramos.
  function armarTramos(partes, meta) {
    if (!Array.isArray(partes)) throw new Error('Las partes de la barra tienen que ser una lista');
    partes.forEach((p) => {
      if (!Number.isInteger(p.cantidad) || p.cantidad < 0) throw new Error(`La cantidad de «${p.etiqueta}» tiene que ser un entero desde 0`);
    });
    if (meta !== null && (typeof meta !== 'number' || meta < 0 || meta > 100)) throw new Error('La meta va de 0 a 100');
    const total = partes.reduce((suma, p) => suma + p.cantidad, 0);
    const tramos = total === 0 ? [] : partes.filter((p) => p.cantidad > 0).map((p) => ({
      clave: p.clave, etiqueta: p.etiqueta, tono: p.tono, cantidad: p.cantidad,
      porCien: calcularPorCien(p.cantidad, total), ancho: (p.cantidad * 100) / total,
      cifraDentro: decidirCifraDentro((p.cantidad * 100) / total),
    }));
    return {
      total,
      tramos,
      enCero: partes.filter((p) => p.cantidad === 0).map((p) => p.etiqueta),
      meta: meta === null ? null : { porCien: meta, posicion: meta },
    };
  }

  function armarTramosDeMedida(medida, partes, meta) {
    const r = armarTramos(partes, meta);
    if (r.total !== medida.total) throw new Error(`Las partes de la barra suman ${r.total} y la medida dice ${medida.total}`);
    return r;
  }

  // M1: lo evitable va primero, junto a la marca de la meta; lo por confirmar, aparte y a su lado.
  const armarTramosM1 = (m1) => armarTramosDeMedida(m1, [
    { clave: 'evitable', etiqueta: 'evitables', cantidad: m1.evitables, tono: 'falta' },
    { clave: 'porConfirmar', etiqueta: 'por confirmar', cantidad: m1.porConfirmar, tono: 'caduca' },
    { clave: 'noEvitable', etiqueta: 'no evitables', cantidad: m1.noEvitables, tono: 'neutro' },
    { clave: 'operada', etiqueta: 'operadas en su fecha', cantidad: m1.operadas, tono: 'listo' },
  ], METAS.m1);

  const armarTramosM2 = (m2) => armarTramosDeMedida(m2, [
    { clave: 'aTiempo', etiqueta: 'a tiempo', cantidad: m2.aTiempo, tono: 'listo' },
    { clave: 'tarde', etiqueta: 'tarde', cantidad: m2.tarde, tono: 'caduca' },
    { clave: 'sinConfirmar', etiqueta: 'sin confirmar', cantidad: m2.sinConfirmar, tono: 'falta' },
  ], null);

  const armarTramosM3 = (m3) => armarTramosDeMedida(m3, [
    { clave: 'conVencido', etiqueta: 'con algo vencido', cantidad: m3.conVencido, tono: 'falta' },
    { clave: 'sinVencido', etiqueta: 'sin vencimientos', cantidad: m3.total - m3.conVencido, tono: 'listo' },
  ], null);

  const api = Object.freeze({
    METAS,
    ANCHO_MINIMO_CIFRA_DENTRO,
    decidirCifraDentro,
    armarTramos,
    armarTramosM1,
    armarTramosM2,
    armarTramosM3,
    calcularPorCien,
    calcularM1,
    calcularM2,
    calcularM3,
    contarPorCausa,
    armarFechasCerradas,
    armarFechasConConfirmacion,
  });

  raiz.QuiroMedicion = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
