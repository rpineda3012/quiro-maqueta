'use strict';
// Buscador CIE de loop_022 (decisión 6; §7 de DISENO_TABLAS_REFERENCIA.md): busca en una muestra de códigos por
// palabras o por código, sin distinguir mayúsculas ni tildes, y dice qué anunciar. Genérico por dentro
// (buscarPorPalabras), así lo reusan las tablas de referencia para buscar materiales.
// Funciones puras (sin DOM). Navegador: globalThis.QuiroCie; Node: module.exports.

(function iniciarModuloCie(raiz) {
  const MAXIMO_RESULTADOS = 8;
  const LARGO_CONSULTA_MOSTRADA = 40;
  const PUNTOS_SUSPENSIVOS = '…';
  const FORMA_CODIGO = /^[A-Z]\d{2}(\.\d{1,2})?$/;
  const DIACRITICOS = /[̀-ͯ]/g;

  function normalizarBusqueda(texto) {
    return String(texto === undefined || texto === null ? '' : texto)
      .normalize('NFD').replace(DIACRITICOS, '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // Para comparar códigos: además sin puntos ni espacios («s820» encuentra «S82.0»).
  const normalizarCodigo = (texto) => normalizarBusqueda(texto).replace(/[.\s]/g, '');

  // Todas las palabras escritas tienen que estar en el texto; primero lo que empieza con la primera palabra, y dentro de
  // cada grupo se respeta el orden en que vienen los elementos.
  function buscarPorPalabras(items, texto, leerTexto, max) {
    if (!Array.isArray(items)) throw new Error('Falta la lista de elementos donde buscar');
    const palabras = normalizarBusqueda(texto).split(' ').filter(Boolean);
    if (palabras.length === 0) return { resultados: [], total: 0 };
    const coinciden = items.filter((x) => {
      const t = normalizarBusqueda(leerTexto(x));
      return palabras.every((p) => t.includes(p));
    });
    const empiezan = coinciden.filter((x) => normalizarBusqueda(leerTexto(x)).startsWith(palabras[0]));
    const ordenados = [...empiezan, ...coinciden.filter((x) => !empiezan.includes(x))];
    return { resultados: ordenados.slice(0, max === undefined ? MAXIMO_RESULTADOS : max), total: ordenados.length };
  }

  const porCodigo = (a, b) => a.codigo.localeCompare(b.codigo);

  function buscarCie(texto, muestra, max) {
    if (!Array.isArray(muestra)) throw new Error('Falta la muestra de códigos CIE');
    const tope = max === undefined ? MAXIMO_RESULTADOS : max;
    const codigo = normalizarCodigo(texto);
    if (codigo === '') return { resultados: [], total: 0 };
    const porInicio = muestra.filter((x) => normalizarCodigo(x.codigo).startsWith(codigo)).sort(porCodigo);
    const porPalabras = buscarPorPalabras([...muestra].sort(porCodigo), texto, (x) => `${x.descripcion} ${x.codigo}`, muestra.length)
      .resultados.filter((x) => !porInicio.includes(x));
    const todos = [...porInicio, ...porPalabras];
    return { resultados: todos.slice(0, tope), total: todos.length };
  }

  // Opciones del combobox CIE (Anotar y la hoja; una sola regla para las dos vistas): una por resultado, con lo que queda
  // escrito al elegirla, y lo que se anuncia.
  function armarOpcionesCie(texto, muestra) {
    const r = buscarCie(texto, muestra);
    return {
      opciones: r.resultados.map((c) => ({ texto: c.codigo, detalle: c.descripcion, entrada: c.codigo, dato: c })),
      anuncio: describirAnuncio(r.total, r.resultados.length, texto),
    };
  }

  function describirCie(codigo, muestra) {
    const encontrado = (muestra || []).find((x) => x.codigo === codigo);
    return encontrado ? { codigo: encontrado.codigo, descripcion: encontrado.descripcion } : null;
  }

  // El código es opcional: vacío vale; lo escrito sin elegir de la lista, no.
  function validarEleccionCie(escrito, elegido) {
    if (normalizarBusqueda(escrito) === '') return null;
    return elegido && typeof elegido.codigo === 'string' ? null : 'Elija un código de la lista o deje el campo vacío.';
  }

  // Paso 6b (D6): lo escrito que se repite en un mensaje se acorta con «…» para no llenar la pantalla con una consulta
  // pegada; se cuenta por caracteres completos (Array.from), así no parte uno doble.
  function acortarConsulta(texto) {
    const caracteres = Array.from(String(texto === undefined || texto === null ? '' : texto).trim());
    return caracteres.length > LARGO_CONSULTA_MOSTRADA ? caracteres.slice(0, LARGO_CONSULTA_MOSTRADA).join('') + PUNTOS_SUSPENSIVOS : caracteres.join('');
  }

  function describirAnuncio(total, mostrados, texto) {
    const escrito = acortarConsulta(texto);
    if (escrito === '') return '';
    if (total === 0) return `No hay códigos en la muestra con «${escrito}». Pruebe otra palabra o déjelo vacío: el código es opcional.`;
    const cuantos = total === 1 ? '1 resultado' : `${total} resultados`;
    return mostrados < total ? `${mostrados} de ${cuantos}; use las flechas para elegir.` : `${cuantos}; use las flechas para elegir.`;
  }

  // loop_022, paso 4: qué hace cada tecla en el combobox con lista (WAI-ARIA APG; §7). Lo usan el buscador CIE y el de
  // materiales (crearCombobox de interfaz.js). estado = { abierta, activa (-1 = ninguna), total, hayTexto }; «consumir»
  // dice si la tecla se queda en el combobox (preventDefault y sin llegar al Escape general de app.js).
  const resultadoTecla = (accion, activa, consumir) => ({ accion, activa, consumir });

  function decidirTeclaCombobox(estado, tecla) {
    if (!estado || typeof estado.abierta !== 'boolean' || !Number.isInteger(estado.activa) || !Number.isInteger(estado.total) || estado.total < 0) {
      throw new Error('Falta el estado del combobox: abierta, activa y total');
    }
    if (!tecla || typeof tecla.clave !== 'string') throw new Error('Falta la tecla que se apretó');
    const { abierta, activa, total, hayTexto } = estado;
    const ultima = total - 1;
    switch (tecla.clave) {
      case 'ArrowDown':
        if (total === 0) return resultadoTecla('ninguna', -1, false);
        if (!abierta) return resultadoTecla('abrir', tecla.alt ? -1 : 0, true);
        if (tecla.alt) return resultadoTecla('ninguna', activa, true);
        return resultadoTecla('mover', Math.min(activa + 1, ultima), true);
      case 'ArrowUp':
        if (total === 0) return resultadoTecla('ninguna', -1, false);
        if (!abierta) return resultadoTecla('abrir', ultima, true);
        return resultadoTecla('mover', activa === -1 ? ultima : Math.max(activa - 1, 0), true);
      case 'Enter':
        return abierta && activa >= 0 ? resultadoTecla('elegir', activa, true) : resultadoTecla('ninguna', activa, false);
      case 'Escape':
        if (abierta) return resultadoTecla('cerrar', -1, true);
        return hayTexto ? resultadoTecla('borrar', -1, true) : resultadoTecla('ninguna', -1, false);
      case 'Tab':
        return abierta ? resultadoTecla('cerrar', -1, false) : resultadoTecla('ninguna', activa, false);
      default:
        return resultadoTecla('ninguna', activa, false);
    }
  }

  function esMuestraValida(muestra) {
    if (!Array.isArray(muestra) || muestra.length === 0) return false;
    const vistos = new Set();
    return muestra.every((x) => {
      if (!x || typeof x !== 'object' || typeof x.codigo !== 'string' || !FORMA_CODIGO.test(x.codigo)) return false;
      if (typeof x.descripcion !== 'string' || x.descripcion.trim() === '' || vistos.has(x.codigo)) return false;
      vistos.add(x.codigo);
      return true;
    });
  }

  const api = Object.freeze({
    MAXIMO_RESULTADOS,
    LARGO_CONSULTA_MOSTRADA,
    normalizarBusqueda,
    buscarPorPalabras,
    buscarCie,
    armarOpcionesCie,
    describirCie,
    validarEleccionCie,
    acortarConsulta,
    describirAnuncio,
    esMuestraValida,
    decidirTeclaCombobox,
  });

  raiz.QuiroCie = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
