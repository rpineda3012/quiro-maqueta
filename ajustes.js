'use strict';
// Reglas de los ajustes de loop_018 (decisiones 8 a 11; catálogo de ajustes, D-55, D-56): herencia persona → lista →
// hospital → especialidad → fábrica y el valor que rige, de dónde sale, quién puede cambiar qué, límites de seguridad
// (un intento fuera del límite se frena y se anota), restablecer, registro de cambios que no se borra ni se edita y
// «qué valor regía» un día. Los valores de cada nivel no se guardan aparte: salen de repasar el registro de cambios,
// así el registro es la única fuente y siempre se puede reconstruir cualquier día.
// Funciones puras (sin DOM ni reloj). Navegador: globalThis.QuiroAjustes; Node: module.exports.

(function iniciarModuloAjustes(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!E || !R) throw new Error('ajustes.js necesita estado.js y reglas.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const estaVacio = (valor) => String(valor === undefined || valor === null ? '' : valor).trim() === '';

  // Orden de la herencia, de abajo hacia arriba (catálogo, «Cómo leerlo»).
  const NIVELES = Object.freeze(['persona', 'lista', 'hospital', 'especialidad', 'fabrica']);
  const NIVELES_CON_VALOR = crearMapa({ persona: 'personaId', lista: 'listaId', hospital: 'hospitalId', especialidad: 'especialidadId' });
  const NOMBRES_NIVEL = crearMapa({ persona: 'Persona', lista: 'Lista', hospital: 'Hospital', especialidad: 'Especialidad', fabrica: 'Fábrica' });
  const TIPOS_CAMBIO = crearMapa({ cambio: 'Cambio', restablecimiento: 'Restablecimiento' });
  const RESULTADOS = crearMapa({ aplicado: 'Aplicado', frenado: 'Frenado por un límite de seguridad' });
  const PAPELES = Object.freeze(['postgradista', 'tratante']);

  // Rango del campo (forma), distinto del límite de seguridad (que se frena y se anota).
  const RANGOS = crearMapa({
    dias: { min: 0, max: 365, singular: 'día', plural: 'días', error: 'Escriba de 0 a 365 días.' },
    meses: { min: 0, max: 24, singular: 'mes', plural: 'meses', error: 'Escriba de 0 a 24 meses.' },
    hora: { min: 0, max: 23, error: 'Escriba una hora de 0 a 23.' },
  });

  // ---------- Valores por nivel, a partir del registro ----------
  function crearValoresVacios() {
    return Object.keys(NIVELES_CON_VALOR).reduce((valores, nivel) => Object.assign(valores, { [nivel]: Object.create(null) }), Object.create(null));
  }

  function tieneValorPropio(valores, nivel, id, ajusteId) {
    if (!valores || !esClave(NIVELES_CON_VALOR, nivel) || !Object.hasOwn(valores, nivel)) return false;
    const delNivel = valores[nivel];
    return esClave(delNivel, id) && esClave(delNivel[id], ajusteId);
  }

  const copiarValor = (valor) => (Array.isArray(valor) ? [...valor] : valor);

  function aplicarCambios(cambios) {
    const valores = crearValoresVacios();
    [...(cambios || [])].sort((a, b) => a.cuando.localeCompare(b.cuando)).forEach((c) => {
      if (c.resultado !== 'aplicado' || !esClave(NIVELES_CON_VALOR, c.nivel)) return;
      const delNivel = valores[c.nivel];
      if (!Object.hasOwn(delNivel, c.nivelId)) delNivel[c.nivelId] = Object.create(null);
      if (c.tipo === 'restablecimiento') delete delNivel[c.nivelId][c.ajusteId];
      else delNivel[c.nivelId][c.ajusteId] = copiarValor(c.valorNuevo);
    });
    return valores;
  }

  // ---------- Valor que rige y de dónde sale ----------
  function resolverAjuste(definicion, valores, lugar) {
    if (!definicion || !Object.hasOwn(definicion, 'fabrica')) throw new Error(`El ajuste «${definicion && definicion.id}» no tiene valor de fábrica`);
    const encontrado = Object.keys(NIVELES_CON_VALOR).find((nivel) => tieneValorPropio(valores, nivel, lugar[NIVELES_CON_VALOR[nivel]], definicion.id));
    if (!encontrado) return { valor: copiarValor(definicion.fabrica), nivel: 'fabrica', nivelId: null };
    const nivelId = lugar[NIVELES_CON_VALOR[encontrado]];
    return { valor: copiarValor(valores[encontrado][nivelId][definicion.id]), nivel: encontrado, nivelId };
  }

  function describirOrigen(resuelto, nombres) {
    const n = nombres || {};
    const textos = {
      persona: 'Suyo (preferencia personal)',
      lista: 'De la lista',
      hospital: `Heredado del hospital ${n.hospital || ''}`.trim(),
      especialidad: `Heredado de la especialidad ${n.especialidad || ''}`.trim(),
      fabrica: 'De fábrica',
    };
    if (!Object.hasOwn(textos, resuelto.nivel)) throw new Error(`El nivel «${resuelto.nivel}» no existe`);
    return textos[resuelto.nivel];
  }

  function formatearValor(definicion, valor) {
    const rango = esClave(RANGOS, definicion.tipo) ? RANGOS[definicion.tipo] : null;
    if (definicion.tipo === 'hora') return `${String(valor).padStart(2, '0')}:00`;
    if (rango) return `${valor} ${valor === 1 ? rango.singular : rango.plural}`;
    if (definicion.tipo === 'siNo') return valor ? 'Sí' : 'No';
    if (definicion.tipo === 'opcion') return esClave(definicion.opciones, valor) ? definicion.opciones[valor] : String(valor);
    if (definicion.tipo === 'conjunto') {
      const elegidas = (valor || []).filter((clave) => esClave(definicion.opciones, clave)).map((clave) => definicion.opciones[clave]);
      return elegidas.length ? elegidas.join(', ') : 'Ninguno';
    }
    throw new Error(`El tipo de ajuste «${definicion.tipo}» no existe`);
  }

  // Lo que la maqueta ya usa se lee del ajuste que rige en la lista abierta (decisión 9).
  function armarAjustesQueRigen(catalogo, valores, lugar, fijos) {
    const ajustes = Object.assign({}, fijos);
    catalogo.filter((d) => d.clave).forEach((d) => { ajustes[d.clave] = resolverAjuste(d, valores, lugar).valor; });
    // Catálogo 2.7 («no se sabe»): el aviso de lo que vence se prueba con la misma anticipación que la llamada (8.1),
    // para que lo vencido se vea antes de llamar.
    if (typeof ajustes.diasAnticipacionLlamada === 'number') ajustes.diasAvisoCaduca = ajustes.diasAnticipacionLlamada;
    return ajustes;
  }

  // ---------- Quién puede cambiar qué (catálogo «Cómo leerlo»; D-56 caso 5) ----------
  function describirQuienLoCambia(definicion) {
    const niveles = definicion.niveles || [];
    if (niveles.includes('hospital')) return 'Lo cambia quien administra QUIRO por el hospital.';
    if (niveles.includes('especialidad')) return 'Lo cambia el equipo de QUIRO, igual para toda la especialidad.';
    return 'Lo cambia el equipo de QUIRO.';
  }

  function calcularPermisoCambio(definicion, quien) {
    if (!PAPELES.includes(quien.papel)) throw new Error(`El papel «${quien.papel}» no existe`);
    if (definicion.cambiaEn === 'equipo') {
      return { nivel: null, motivo: 'Se cambia en «Equipo»: solo el tratante titular, con registro y aviso al equipo.' };
    }
    // loop_031 (§6.4): con la lista en solo lectura por cobertura, el motivo lo pone quien llama
    if (quien.soloMirar) return { nivel: null, motivo: quien.motivoSoloMirar || 'La lista está solo para mirar: nadie cambia sus ajustes hasta que alguien la reciba.' };
    const niveles = definicion.niveles || [];
    const noPorLista = Boolean(definicion.limite && definicion.limite.porLista === false);
    // Si el hospital no adoptó QUIRO, lo del hospital se cambia en la lista; los límites de seguridad igual mandan (D-56).
    const enLista = niveles.includes('lista') || (!quien.hospitalAdopto && niveles.includes('hospital') && !noPorLista);
    if (!enLista) {
      const quienLo = describirQuienLoCambia(definicion);
      return { nivel: null, motivo: noPorLista ? `No se cambia por lista (límite de seguridad). ${quienLo}` : quienLo };
    }
    if (!quien.esTitular && !quien.esResponsable) {
      return { nivel: null, motivo: 'Lo cambia el tratante titular de la lista (o quien la lleva, si es autogestionada).' };
    }
    return { nivel: 'lista', motivo: '' };
  }

  // ---------- Validar un cambio: error del formulario (no se anota) o límite de seguridad (se frena y se anota) ----------
  function validarNumero(definicion, entrada) {
    const rango = RANGOS[definicion.tipo];
    const texto = String(entrada === undefined || entrada === null ? '' : entrada).trim();
    if (texto === '') return { error: 'Escriba un número.' };
    if (!/^\d+$/.test(texto)) return { error: 'Escriba un número entero, sin decimales.' };
    const valor = Number(texto);
    if (valor < rango.min || valor > rango.max) return { error: rango.error };
    const limite = definicion.limite || {};
    const fuera = (typeof limite.min === 'number' && valor < limite.min) || (typeof limite.max === 'number' && valor > limite.max);
    return fuera ? { frenado: limite.texto } : { valor };
  }

  function validarConjunto(definicion, entrada) {
    if (!Array.isArray(entrada) || !entrada.every((clave) => esClave(definicion.opciones, clave))) return { error: 'Elija de las opciones.' };
    const valor = Object.keys(definicion.opciones).filter((clave) => entrada.includes(clave));
    if (definicion.alMenosUno && valor.length === 0) return { error: 'Elija al menos una opción.' };
    const requeridos = (definicion.limite && definicion.limite.requeridos) || [];
    const faltan = requeridos.filter((clave) => !valor.includes(clave));
    if (faltan.length) return { frenado: `${definicion.limite.texto} Falta: ${faltan.map((c) => definicion.opciones[c]).join(', ')}.` };
    return { valor };
  }

  function validarCambio(definicion, entrada) {
    if (esClave(RANGOS, definicion.tipo)) return validarNumero(definicion, entrada);
    if (definicion.tipo === 'siNo') {
      if (entrada === true || entrada === 'si') return { valor: true };
      if (entrada === false || entrada === 'no') return { valor: false };
      return { error: 'Elija sí o no.' };
    }
    if (definicion.tipo === 'opcion') return esClave(definicion.opciones, entrada) ? { valor: entrada } : { error: 'Elija una de las opciones.' };
    if (definicion.tipo === 'conjunto') return validarConjunto(definicion, entrada);
    throw new Error(`El tipo de ajuste «${definicion.tipo}» no existe`);
  }

  // Cómo se escribe un valor en el formulario del ajuste (lo inverso de validarCambio).
  function convertirAEntrada(definicion, valor) {
    if (definicion.tipo === 'siNo') return valor ? 'si' : 'no';
    if (esClave(RANGOS, definicion.tipo)) return String(valor);
    return copiarValor(valor);
  }

  // ---------- Registro de cambios (no se borra ni se edita) ----------
  function crearEntradaCambio(datos) {
    const d = datos || {};
    if (!d.definicion || estaVacio(d.definicion.id)) throw new Error('Una entrada del registro necesita el ajuste');
    if (!d.firma || estaVacio(d.firma.papel) || estaVacio(d.firma.nombre)) throw new Error('Una entrada del registro necesita la firma: papel y nombre');
    if (!esClave(NIVELES_CON_VALOR, d.nivel) || estaVacio(d.nivelId)) throw new Error(`El nivel «${d.nivel}» no se cambia desde la maqueta`);
    if (!esClave(TIPOS_CAMBIO, d.tipo)) throw new Error(`El tipo «${d.tipo}» no existe: cambio o restablecimiento`);
    if (!esClave(RESULTADOS, d.resultado)) throw new Error(`El resultado «${d.resultado}» no existe: aplicado o frenado`);
    if (d.resultado === 'frenado' && estaVacio(d.motivoFreno)) throw new Error('Un intento frenado necesita el motivo');
    if (!R.leerMomentoTexto(d.cuando)) throw new Error('Una entrada del registro necesita cuándo');
    return Object.freeze({
      ajusteId: d.definicion.id, nivel: d.nivel, nivelId: d.nivelId, nivelNombre: String(d.nivelNombre || ''),
      valorAnterior: copiarValor(d.valorAnterior), valorNuevo: copiarValor(d.valorNuevo),
      tipo: d.tipo, resultado: d.resultado, motivoFreno: String(d.motivoFreno || ''), porque: String(d.porque || '').trim(),
      papel: d.firma.papel, nombre: d.firma.nombre, cuando: d.cuando,
    });
  }

  const agregarCambio = (cambios, entrada) => [...(cambios || []), entrada];

  // Una entrada leída del guardado solo vale si cada clave es propia de su catálogo (como H2 de loop_016 y loop_017).
  function esCambioValido(entrada, catalogo) {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return false;
    const definicion = typeof entrada.ajusteId === 'string' ? catalogo.find((d) => d.id === entrada.ajusteId) : null;
    if (!definicion || !esClave(NIVELES_CON_VALOR, entrada.nivel) || estaVacio(entrada.nivelId) || typeof entrada.nivelId !== 'string') return false;
    if (!esClave(TIPOS_CAMBIO, entrada.tipo) || !esClave(RESULTADOS, entrada.resultado)) return false;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(entrada.cuando)) || !R.leerMomentoTexto(entrada.cuando)) return false;
    if (typeof entrada.papel !== 'string' || estaVacio(entrada.nombre) || typeof entrada.nombre !== 'string') return false;
    const revision = validarCambio(definicion, convertirAEntrada(definicion, entrada.valorNuevo));
    if (revision.error) return false;
    // H1 de la revisión: lo que rige no puede saltarse un límite de seguridad ni vivir en un nivel que el ajuste no
    // tiene. Un intento frenado sí se guarda fuera del límite: es la evidencia de que el límite funciona.
    if (entrada.resultado !== 'aplicado') return true;
    return !revision.frenado && esNivelPermitido(definicion, entrada.nivel);
  }

  // Un ajuste vive en sus niveles; lo del hospital también puede vivir en la lista (hospital que no adoptó QUIRO,
  // D-56 caso 5), salvo lo que el límite deja «no por lista».
  function esNivelPermitido(definicion, nivel) {
    const niveles = definicion.niveles || [];
    if (niveles.includes(nivel)) return true;
    return nivel === 'lista' && niveles.includes('hospital') && !(definicion.limite && definicion.limite.porLista === false);
  }

  // ---------- Restablecer: deja de tener valor propio en ese nivel y vuelve a heredar ----------
  function describirRestablecer(definicion, valores, lugar, nivel) {
    if (definicion.restablece === false) throw new Error(`El ajuste «${definicion.id}» no se restablece`);
    const id = esClave(NIVELES_CON_VALOR, nivel) ? lugar[NIVELES_CON_VALOR[nivel]] : null;
    if (!tieneValorPropio(valores, nivel, id, definicion.id)) throw new Error(`El ajuste «${definicion.id}» no tiene valor propio en ese nivel`);
    const copia = crearValoresVacios();
    Object.keys(NIVELES_CON_VALOR).forEach((n) => {
      Object.keys(valores[n]).forEach((clave) => { copia[n][clave] = Object.assign(Object.create(null), valores[n][clave]); });
    });
    delete copia[nivel][id][definicion.id];
    return resolverAjuste(definicion, copia, lugar);
  }

  // ---------- «¿Qué valor regía el …?» (todo el día cuenta) ----------
  function calcularValorQueRegia(definicion, cambios, lugar, fecha) {
    if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) throw new Error('Falta la fecha que se quiere consultar');
    const finDelDia = `${R.convertirFechaATexto(fecha)}T23:59:59`;
    return resolverAjuste(definicion, aplicarCambios((cambios || []).filter((c) => c.cuando <= finDelDia)), lugar);
  }

  // ---------- Qué cambios se ven y quién los ve ----------
  function listarCambiosDelLugar(cambios, lugar) {
    const esDelLugar = (c) => esClave(NIVELES_CON_VALOR, c.nivel) && c.nivelId === lugar[NIVELES_CON_VALOR[c.nivel]];
    return (cambios || []).filter(esDelLugar).sort((a, b) => b.cuando.localeCompare(a.cuando));
  }

  const puedeVerCambios = (quien) => Boolean(quien && (quien.esTitular || quien.esResponsable));

  function contarPorMarca(catalogo) {
    return catalogo.reduce((cuenta, d) => Object.assign(cuenta, { [d.marca]: (cuenta[d.marca] || 0) + 1 }), {});
  }

  const api = Object.freeze({
    NIVELES,
    NOMBRES_NIVEL,
    TIPOS_CAMBIO,
    RESULTADOS,
    tieneValorPropio,
    aplicarCambios,
    resolverAjuste,
    describirOrigen,
    formatearValor,
    armarAjustesQueRigen,
    calcularPermisoCambio,
    validarCambio,
    convertirAEntrada,
    crearEntradaCambio,
    agregarCambio,
    esCambioValido,
    describirRestablecer,
    calcularValorQueRegia,
    listarCambiosDelLugar,
    puedeVerCambios,
    contarPorMarca,
  });

  raiz.QuiroAjustes = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
