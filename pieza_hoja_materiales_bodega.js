'use strict';
// Una pieza de la hoja de materiales escrita para un hospital (loop_040, DISENO_CATALOGO_IDIOMA_REPORTES.md §8.2; D-151): la hoja de QUIRO más
// una columna «Recibido en bodega» con una casilla vacía por material y el recuadro «Bodega» antes de los del hospital. Lo que QUIRO exige
// imprimir no cambia (lo comprueba registro_reportes.js). Misma interfaz que las demás piezas; armar es pura y recibe solo los datos de un
// hospital, recortados y congelados (S7). Lo impreso sale en español (D-157).
// Navegador: se suma a globalThis.QuiroPiezasReporte (antes de registro_reportes.js); Node: module.exports.

(function iniciarPiezaHojaMaterialesBodega(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const M = enNode ? require('./materiales.js') : raiz.QuiroMateriales;
  if (!M) throw new Error('pieza_hoja_materiales_bodega.js necesita materiales.js cargado antes');

  const COLUMNA_BODEGA = 'Recibido en bodega';
  const RECUADRO_BODEGA = 'Bodega';

  // casillas: las columnas que se imprimen vacías, para marcar a mano (la vista dibuja una celda vacía por renglón)
  function armar(datos) {
    const hoja = M.armarHojaImpresa(datos, datos.ajustes);
    return Object.assign(hoja, { columnas: [...hoja.columnas, COLUMNA_BODEGA], casillas: [COLUMNA_BODEGA], recuadros: [RECUADRO_BODEGA, ...hoja.recuadros] });
  }

  const pieza = Object.freeze({
    id: 'hojaMaterialesBodega',
    nombre: 'Hoja de materiales con columna de bodega',
    tipo: 'hojaMateriales',
    deFabrica: false,
    version: Object.freeze({ numero: 1, probadaEl: '2026-12-10', aprobadaPor: 'Equipo de QUIRO de Ejemplo' }),
    armar,
  });

  if (enNode) module.exports = pieza;
  else (raiz.QuiroPiezasReporte = raiz.QuiroPiezasReporte || []).push(pieza);
})(typeof globalThis !== 'undefined' ? globalThis : this);
