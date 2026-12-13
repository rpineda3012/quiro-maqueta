'use strict';
// La pieza de fábrica de la hoja de materiales (loop_040, DISENO_CATALOGO_IDIOMA_REPORTES.md §8.2; D-151): la hoja de hoy, tal cual la arma
// materiales.js (M.armarHojaImpresa). Interfaz común de las piezas: { id, tipo, deFabrica, version, armar(datos) }; armar es pura (sin DOM,
// red ni reloj) y recibe solo los datos de un hospital, ya recortados y congelados por registro_reportes.js (S7). Lo impreso sale en español
// (D-157; Q3 del Director; §19).
// Navegador: se suma a globalThis.QuiroPiezasReporte (antes de registro_reportes.js); Node: module.exports.

(function iniciarPiezaHojaMaterialesQuiro(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const M = enNode ? require('./materiales.js') : raiz.QuiroMateriales;
  if (!M) throw new Error('pieza_hoja_materiales_quiro.js necesita materiales.js cargado antes');

  // datos = { paciente, hoja, contexto, formato, impresoEl, ajustes }
  const armar = (datos) => M.armarHojaImpresa(datos, datos.ajustes);

  const pieza = Object.freeze({
    id: 'hojaMaterialesQuiro',
    nombre: 'Hoja de materiales de QUIRO',
    tipo: 'hojaMateriales',
    deFabrica: true,
    version: Object.freeze({ numero: 1, probadaEl: '2026-12-01', aprobadaPor: 'Equipo de QUIRO de Ejemplo' }),
    armar,
  });

  if (enNode) module.exports = pieza;
  else (raiz.QuiroPiezasReporte = raiz.QuiroPiezasReporte || []).push(pieza);
})(typeof globalThis !== 'undefined' ? globalThis : this);
