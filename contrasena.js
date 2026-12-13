'use strict';
// Contraseña de la cuenta de loop_034 (DISENO_CAMBIOS_DE_FLUJO.md §3.4, §3.6 y §3.7; D-133 (4), D-034-1, D-034-2): cómo se
// elige (NIST SP 800-63B 3.1.1.2: largo, lista de conocidas, sin reglas de composición) y cómo se guarda (solo una
// huella PBKDF2-SHA-256 con sal aleatoria; OWASP Password Storage Cheat Sheet). El texto de la contraseña nunca sale de
// aquí: ni en un resultado, ni en un error (amenaza A1).
// Las reglas, la lista de conocidas y el `crypto` entran por parámetro (pruebas sin reloj ni red).
// Navegador: globalThis.QuiroContrasena; Node: module.exports.

(function iniciarModuloContrasena(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const ALGORITMO = 'PBKDF2-SHA-256';
  const HASH = 'SHA-256';
  const PALABRA_PROHIBIDA = 'quiro';
  const MINIMO_LETRAS_CORREO = 3;
  const LARGO_SEGUIDILLA = 8;
  const TEXTO_SIN_CRIPTO = 'Este navegador no deja crear la contraseña en esta página. Abra la maqueta con doble clic o desde localhost.';

  function exigirNumero(reglas, clave) {
    if (!reglas || !Number.isInteger(reglas[clave]) || reglas[clave] <= 0) throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  // NFKC (NIST 3.1.1.2): «ﬁ» y «ﬁ» escrito de otra forma son la misma contraseña. Sin recortar espacios.
  const normalizar = (texto) => String(texto === undefined || texto === null ? '' : texto).normalize('NFKC');
  const contarCaracteres = (texto) => [...texto].length;

  function esRepetida(caracteres) {
    return caracteres.length > 0 && caracteres.every((c) => c === caracteres[0]);
  }

  // Una seguidilla de LARGO_SEGUIDILLA o más caracteres que suben o bajan de a uno («abcdefgh», «98765432»).
  function tieneSeguidilla(caracteres) {
    const puntos = caracteres.map((c) => c.codePointAt(0));
    let sube = 1;
    let baja = 1;
    for (let i = 1; i < puntos.length; i += 1) {
      sube = puntos[i] - puntos[i - 1] === 1 ? sube + 1 : 1;
      baja = puntos[i] - puntos[i - 1] === -1 ? baja + 1 : 1;
      if (sube >= LARGO_SEGUIDILLA || baja >= LARGO_SEGUIDILLA) return true;
    }
    return false;
  }

  function usaDatosPropios(minusculas, contexto) {
    const c = contexto || {};
    const cedula = String(c.cedula || '').trim();
    const local = String(c.correo || '').trim().toLowerCase().split('@')[0];
    return minusculas.includes(PALABRA_PROHIBIDA) || (cedula !== '' && minusculas.includes(cedula))
      || (contarCaracteres(local) >= MINIMO_LETRAS_CORREO && minusculas.includes(local));
  }

  // §3.4, matriz cerrada (gana la primera fila). contexto = { cedula, correo, nombre }; conocidas: en minúsculas.
  function validarContrasenaNueva(texto, contexto, reglas, conocidas) {
    if (!Array.isArray(conocidas)) throw new Error('Validar la contraseña necesita la lista de contraseñas conocidas');
    const minimo = exigirNumero(reglas, 'minimoContrasena');
    const maximo = exigirNumero(reglas, 'maximoContrasena');
    const normal = normalizar(texto);
    const largo = contarCaracteres(normal);
    if (largo === 0) return 'Escriba una contraseña.';
    if (largo < minimo) return `La contraseña lleva al menos ${minimo} caracteres; tiene ${largo}.`;
    if (largo > maximo) return `La contraseña lleva hasta ${maximo} caracteres; tiene ${largo}.`;
    const minusculas = normal.toLowerCase();
    if (conocidas.includes(minusculas)) return 'Esa contraseña es muy conocida y fácil de adivinar: elija otra.';
    if (usaDatosPropios(minusculas, contexto)) return 'No use su cédula, su correo ni la palabra QUIRO en la contraseña.';
    const caracteres = [...minusculas];
    if (esRepetida(caracteres) || tieneSeguidilla(caracteres)) return 'No use un mismo carácter repetido ni una seguidilla como abcdefgh.';
    return null;
  }

  // ---------- Huella (§3.6) ----------
  function exigirCripto(cripto) {
    if (!cripto || !cripto.subtle || typeof cripto.getRandomValues !== 'function') throw new Error(TEXTO_SIN_CRIPTO);
    return cripto;
  }

  const aBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
  function leerBase64(texto) {
    if (typeof texto !== 'string' || texto === '' || !/^[A-Za-z0-9+/]+={0,2}$/.test(texto)) return null;
    try {
      return Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
    } catch (error) {
      return null;
    }
  }

  async function derivar(texto, sal, iteraciones, bytes, cripto) {
    const clave = await cripto.subtle.importKey('raw', new TextEncoder().encode(normalizar(texto)), 'PBKDF2', false, ['deriveBits']);
    const bits = await cripto.subtle.deriveBits({ name: 'PBKDF2', hash: HASH, salt: sal, iterations: iteraciones }, clave, bytes * 8);
    return new Uint8Array(bits);
  }

  // reglas: { iteracionesHuella, bytesSal, bytesHuella } (REGLAS_CUENTA). → { algoritmo, iteraciones, sal, huella } (base64).
  async function crearHuella(texto, reglas, cripto = raiz.crypto) {
    const c = exigirCripto(cripto);
    const iteraciones = exigirNumero(reglas, 'iteracionesHuella');
    const sal = c.getRandomValues(new Uint8Array(exigirNumero(reglas, 'bytesSal')));
    const huella = await derivar(texto, sal, iteraciones, exigirNumero(reglas, 'bytesHuella'), c);
    return { algoritmo: ALGORITMO, iteraciones, sal: aBase64(sal), huella: aBase64(huella) };
  }

  // Recalcula con la sal y las iteraciones guardadas y compara TODOS los bytes sin salir antes (amenaza A2).
  async function verificarContrasena(texto, guardada, cripto = raiz.crypto) {
    const g = guardada && typeof guardada === 'object' ? guardada : null;
    if (!g || g.algoritmo !== ALGORITMO || !Number.isInteger(g.iteraciones) || g.iteraciones <= 0) return false;
    const sal = leerBase64(g.sal);
    const esperada = leerBase64(g.huella);
    if (!sal || !esperada) return false;
    const calculada = await derivar(texto, sal, g.iteraciones, esperada.length, exigirCripto(cripto));
    let diferencia = calculada.length ^ esperada.length;
    for (let i = 0; i < esperada.length; i += 1) diferencia |= calculada[i] ^ esperada[i];
    return diferencia === 0;
  }

  const api = Object.freeze({
    ALGORITMO,
    TEXTO_SIN_CRIPTO,
    validarContrasenaNueva,
    crearHuella,
    verificarContrasena,
  });

  raiz.QuiroContrasena = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
