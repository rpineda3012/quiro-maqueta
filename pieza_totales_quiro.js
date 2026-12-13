'use strict';
// La pieza de fábrica de «Totales por lista» (loop_040, DISENO_CATALOGO_IDIOMA_REPORTES.md §8.2; D-151): la tabla de «Reportes» del administrador,
// para imprimir: una fila por lista confirmada con sus cifras, el total del hospital y el pie con la hora. Las columnas y «X de cada 100» salen de
// reportes.js (una sola fuente con la pantalla, RP-I1). Recibe solo los totales de un hospital (sin un dato de paciente), recortados y congelados
// por registro_reportes.js (S7). Lo impreso sale en español (D-157).
// Navegador: se suma a globalThis.QuiroPiezasReporte (antes de registro_reportes.js); Node: module.exports.

(function iniciarPiezaTotalesQuiro(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const RP = enNode ? require('./reportes.js') : raiz.QuiroReportes;
  if (!R || !RP) throw new Error('pieza_totales_quiro.js necesita reglas.js y reportes.js cargados antes');

  const SIN_TRATANTE = 'sin tratante a cargo';
  const FILA_TOTAL = 'Todo el hospital';
  // Las cifras en el orden de RP.COLUMNAS_TOTALES (después de «Lista»), como las dibuja la pantalla
  const cifras = (enEspera, m1) => [enEspera, m1.total, m1.operadas, m1.perdidas, RP.describirEvitables(m1), m1.porConfirmar].map(String);

  // datos = { hospital: { nombre }, filas: [{ nombre, servicio, titular, enEspera, m1 }], total: { enEspera, m1 }, impresoEl }
  function armar(datos) {
    const nombre = datos.hospital.nombre;
    return {
      titulo: `Totales por lista · ${nombre}`,
      encabezado: [['Hospital o clínica', nombre], ['Listas confirmadas', String(datos.filas.length)]],
      columnas: [...RP.COLUMNAS_TOTALES],
      renglones: datos.filas.map((f) => [`${f.servicio} · ${f.titular || SIN_TRATANTE}`, ...cifras(f.enEspera, f.m1)]),
      total: [FILA_TOTAL, ...cifras(datos.total.enEspera, datos.total.m1)],
      pie: `QUIRO · maqueta con datos inventados · impreso el ${R.formatearFechaHora(datos.impresoEl)}`,
    };
  }

  const pieza = Object.freeze({
    id: 'totalesQuiro',
    nombre: 'Totales por lista de QUIRO',
    tipo: 'totalesHospital',
    deFabrica: true,
    version: Object.freeze({ numero: 1, probadaEl: '2026-12-01', aprobadaPor: 'Equipo de QUIRO de Ejemplo' }),
    armar,
  });

  if (enNode) module.exports = pieza;
  else (raiz.QuiroPiezasReporte = raiz.QuiroPiezasReporte || []).push(pieza);
})(typeof globalThis !== 'undefined' ? globalThis : this);
