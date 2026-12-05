'use strict';
// Lector de CSV de loop_022 (decisión 5; §6 de DISENO_TABLAS_REFERENCIA.md), propio y sin librería (D-65): UTF-8 con
// o sin BOM, separador coma o punto y coma (se detecta en la fila de títulos), campos entre comillas (RFC 4180),
// saltos CRLF, LF o CR. Es genérico: no sabe de tablas; quien lo llama dice qué columnas espera.
// No interpreta nada: lo leído es texto literal (nunca HTML ni fórmula). Los renglones se numeran como en la
// planilla: la fila 1 son los títulos.
// Funciones puras (sin DOM). Navegador: globalThis.QuiroCsv; Node: module.exports.

(function iniciarModuloCsv(raiz) {
  const TOPE_RENGLONES = 500;
  const TOPE_BYTES = 1048576;
  const BOM = '﻿';
  const CARACTER_REEMPLAZO = '�';
  const COMILLA = '"';
  const SEPARADORES = Object.freeze([',', ';']);
  const EXTENSION = /\.csv$/i;
  const DIACRITICOS = /[̀-ͯ]/g;

  const ERRORES = Object.freeze({
    extension: 'Solo se cargan archivos CSV.',
    tamano: 'El archivo pasa de 1 MB.',
    codificacion: 'El archivo no está en UTF-8. Guárdelo como "CSV UTF-8" y vuelva a cargarlo.',
    vacio: 'El archivo no tiene renglones para cargar.',
  });

  function validarArchivo(archivo) {
    if (!archivo || typeof archivo !== 'object') throw new Error('Falta el archivo que se quiere cargar');
    if (!EXTENSION.test(String(archivo.nombre || ''))) return ERRORES.extension;
    if (Number(archivo.tamano) > TOPE_BYTES) return ERRORES.tamano;
    return null;
  }

  const esSalto = (c) => c === '\n' || c === '\r';

  // Cuenta cada separador fuera de comillas en la primera fila (la de títulos). Si empatan, coma.
  function detectarSeparador(texto) {
    const cuenta = { ',': 0, ';': 0 };
    let entreComillas = false;
    for (const c of texto) {
      if (c === COMILLA) entreComillas = !entreComillas;
      else if (!entreComillas && esSalto(c)) break;
      else if (!entreComillas && SEPARADORES.includes(c)) cuenta[c] += 1;
    }
    return cuenta[';'] > cuenta[','] ? ';' : ',';
  }

  // Parte el texto en filas de campos. Una comilla solo abre un campo si va al inicio del campo; «""» dentro es una
  // comilla. Devuelve { filas } o { comillaAbiertaEn } (el número de fila donde quedó abierta).
  function partirFilas(texto, separador) {
    const filas = [];
    let fila = [];
    let campo = '';
    let entreComillas = false;
    let inicioCampo = true;
    let filaDeLaComilla = 0;
    const cerrarCampo = () => { fila.push(campo); campo = ''; inicioCampo = true; };
    const cerrarFila = () => { cerrarCampo(); filas.push(fila); fila = []; };
    for (let i = 0; i < texto.length; i += 1) {
      const c = texto[i];
      if (entreComillas) {
        if (c === COMILLA && texto[i + 1] === COMILLA) { campo += COMILLA; i += 1; } else if (c === COMILLA) entreComillas = false;
        else campo += c;
      } else if (c === COMILLA && inicioCampo) {
        entreComillas = true;
        inicioCampo = false;
        filaDeLaComilla = filas.length + 1;
      } else if (c === separador) cerrarCampo();
      else if (esSalto(c)) {
        if (c === '\r' && texto[i + 1] === '\n') i += 1;
        cerrarFila();
      } else { campo += c; inicioCampo = false; }
    }
    if (entreComillas) return { comillaAbiertaEn: filaDeLaComilla };
    if (campo !== '' || fila.length > 0) cerrarFila();
    return { filas };
  }

  const normalizarTitulo = (t) => String(t).normalize('NFD').replace(DIACRITICOS, '').toLowerCase().trim().replace(/\s+/g, '_');
  const estaVacia = (fila) => fila.every((v) => v.trim() === '');
  const nombrarColumnas = (n) => (n === 1 ? '1 columna' : `${n} columnas`);

  function leerCsv(texto, columnasEsperadas) {
    if (typeof texto !== 'string') throw new Error('Falta el texto del archivo');
    if (!Array.isArray(columnasEsperadas) || columnasEsperadas.length === 0) throw new Error('Faltan las columnas que se esperan');
    const limpio = texto.startsWith(BOM) ? texto.slice(BOM.length) : texto;
    if (limpio.includes(CARACTER_REEMPLAZO)) return { ok: false, error: ERRORES.codificacion };
    const separador = detectarSeparador(limpio);
    const partido = partirFilas(limpio, separador);
    if (partido.comillaAbiertaEn) return { ok: false, error: `Hay una comilla sin cerrar desde el renglón ${partido.comillaAbiertaEn}.` };
    const [titulos, ...datos] = partido.filas;
    const conNumero = datos.map((valores, i) => ({ numero: i + 2, valores })).filter((r) => !estaVacia(r.valores));
    if (!titulos || estaVacia(titulos) || conNumero.length === 0) return { ok: false, error: ERRORES.vacio };
    const normalizados = titulos.map(normalizarTitulo);
    const falta = columnasEsperadas.find((c) => !normalizados.includes(c));
    if (falta) return { ok: false, error: `Falta la columna "${falta}". Las columnas son: ${columnasEsperadas.join(', ')}.` };
    if (conNumero.length > TOPE_RENGLONES) {
      return { ok: false, error: `El archivo tiene ${conNumero.length} renglones; el tope es ${TOPE_RENGLONES}. Divídalo en partes.` };
    }
    const posiciones = columnasEsperadas.map((c) => normalizados.indexOf(c));
    const renglones = conNumero.map(({ numero, valores }) => ({
      numero,
      valores: Object.fromEntries(columnasEsperadas.map((c, i) => [c, String(valores[posiciones[i]] === undefined ? '' : valores[posiciones[i]]).trim()])),
      error: valores.length === titulos.length ? null : `Tiene ${nombrarColumnas(valores.length)}; se esperaban ${titulos.length}.`,
    }));
    return { ok: true, separador, renglones, ignoradas: nombrarIgnoradas(titulos, normalizados, columnasEsperadas) };
  }

  // Paso 6b (D2): una columna esperada con el título repetido se usa la primera vez; las otras se nombran como ignoradas,
  // con su número y el de la que se usa (numeradas desde 1, como en la planilla).
  function nombrarIgnoradas(titulos, normalizados, columnasEsperadas) {
    return titulos.flatMap((titulo, i) => {
      if (!columnasEsperadas.includes(normalizados[i])) return [titulo.trim()];
      const usada = normalizados.indexOf(normalizados[i]);
      return usada === i ? [] : [`${titulo.trim()} (repetida: se usa la columna ${usada + 1} y se ignora la ${i + 1})`];
    });
  }

  // ---------- loop_025 (§12.8): escribir una fila y armar el formato de un CSV ----------
  // Un campo va entre comillas si trae el separador, una comilla, un salto o espacio al borde (leerCsv recorta los bordes
  // de lo que no va entre comillas); la comilla se dobla (RFC 4180).
  const PIDE_COMILLAS = (separador) => (valor) => valor.includes(separador) || valor.includes(COMILLA) || /[\r\n]/.test(valor) || valor !== valor.trim();

  function escribirFilaCsv(valores, separador = ',') {
    if (!Array.isArray(valores)) throw new Error('Faltan los valores de la fila');
    if (!SEPARADORES.includes(separador)) throw new Error(`El separador «${separador}» no vale: coma o punto y coma`);
    const pide = PIDE_COMILLAS(separador);
    return valores.map((v) => {
      const texto = v === null || v === undefined ? '' : String(v);
      return pide(texto) ? `${COMILLA}${texto.split(COMILLA).join(COMILLA + COMILLA)}${COMILLA}` : texto;
    }).join(separador);
  }

  // El formato de un CSV sale de UNA fuente por tabla (FormatoCsv: { archivo, columnas: [{ nombre, obligatoria, explica,
  // ejemplo }] }): la ayuda «?», la plantilla para descargar y el lector lo usan sin desalinearse. «Obligatoria» habla del
  // valor de cada renglón: la fila de títulos lleva siempre todas las columnas.
  function armarFormatoCsv(formato) {
    const columnas = formato && Array.isArray(formato.columnas) ? formato.columnas : [];
    if (columnas.length === 0) throw new Error('El formato del CSV no tiene columnas');
    if (typeof formato.archivo !== 'string' || !EXTENSION.test(formato.archivo)) throw new Error('Falta el nombre del archivo de la plantilla (.csv)');
    const nombres = columnas.map((c) => String(c.nombre));
    nombres.forEach((n) => {
      if (n === '' || normalizarTitulo(n) !== n) throw new Error(`La columna «${n}» no está normalizada (minúsculas, sin tildes, «_»)`);
    });
    const repetida = nombres.find((n, i) => nombres.indexOf(n) !== i);
    if (repetida) throw new Error(`La columna «${repetida}» está repetida`);
    const encabezado = escribirFilaCsv(nombres);
    return {
      columnas: columnas.map((c, i) => ({ orden: i + 1, nombre: nombres[i], obligatoria: Boolean(c.obligatoria), explica: String(c.explica || ''), ejemplo: String(c.ejemplo || '') })),
      encabezado,
      ejemplo: `${encabezado}\n${escribirFilaCsv(columnas.map((c) => c.ejemplo))}`,
      // BOM para que Excel lo abra en UTF-8 (el lector lo quita) y CRLF, el salto de la planilla
      plantilla: `${BOM}${encabezado}\r\n`,
      archivo: formato.archivo,
    };
  }

  const api = Object.freeze({ TOPE_RENGLONES, TOPE_BYTES, validarArchivo, leerCsv, escribirFilaCsv, armarFormatoCsv });

  raiz.QuiroCsv = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
