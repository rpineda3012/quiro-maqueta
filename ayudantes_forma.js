'use strict';
// Los ayudantes de forma de lo escrito y de lo guardado, de loop_038 (DISENO_HOSPITALES_Y_CLINICAS.md §8.3; R-4 de la
// revisión de loop_036; P8): los que equipo_quiro.js y ajustes_quiro.js repetían, unidos aquí con el mismo comportamiento
// (amenaza C12). Qué caracteres no se ven, contar letras, cuántos sobran, si un texto es un momento, exigir una regla
// numérica y lanzar el primer error de un mapa de errores por campo.
// Depende solo de reglas.js. Funciones puras (sin DOM ni reloj).
// Navegador: globalThis.QuiroAyudantesForma; Node: module.exports.

(function iniciarModuloAyudantesForma(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!R) throw new Error('ayudantes_forma.js necesita reglas.js cargado antes');

  // Lo que se ve y lo que no (U+200B a U+200F, U+202A a U+202E, U+2066 a U+2069, U+FEFF y los de control): «Quite…»
  const CARACTERES_QUE_NO_SE_VEN = /[\u{0}-\u{1f}\u{7f}\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}\u{FEFF}]/u;
  const TEXTO_NO_SE_VEN = 'Quite los caracteres que no se ven.';

  // Por punto de código y sin los espacios de los bordes: un emoji cuenta uno; una tilde descompuesta, aparte
  const contarLetras = (v) => [...R.limpiarTexto(v)].length;
  const describirSobran = (maximo, largo) => `Hasta ${maximo} caracteres: sobran ${largo - maximo}.`;
  const esMomento = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Boolean(R.leerMomentoTexto(v));

  function exigirNumero(reglas, clave) {
    if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  // El primer error de un mapa de errores por campo (el orden de las claves es el de la pantalla)
  function lanzarPrimerError(errores) {
    const primero = Object.values(errores)[0];
    if (primero) throw new Error(primero);
  }

  const api = Object.freeze({
    CARACTERES_QUE_NO_SE_VEN,
    TEXTO_NO_SE_VEN,
    contarLetras,
    describirSobran,
    esMomento,
    exigirNumero,
    lanzarPrimerError,
  });

  raiz.QuiroAyudantesForma = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
