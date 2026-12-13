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
  const PAPEL_ADMINISTRADOR = 'administrador';
  const PAPELES = Object.freeze(['postgradista', 'tratante', PAPEL_ADMINISTRADOR]);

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

  const MOTIVO_ES_DE_LA_LISTA = 'Es de cada lista: lo cambia su tratante titular.';
  const MOTIVO_OTRO_HOSPITAL = 'Usted administra otro hospital: este no.';

  // loop_035 (§3.2, D-113 (2), P3): quien administra el hospital de la lista (quien.hospitalId) cambia en el nivel hospital;
  // lo que es solo de lista sigue con el titular. Falla cerrado: sin hospital de la lista, es «otro hospital».
  function calcularPermisoAdministrador(niveles, quien) {
    const suyo = typeof quien.hospitalId === 'string' && quien.hospitalId !== '' && quien.administraHospitalId === quien.hospitalId;
    if (!suyo) return { nivel: null, motivo: MOTIVO_OTRO_HOSPITAL };
    return niveles.includes('hospital') ? { nivel: 'hospital', motivo: '' } : { nivel: null, motivo: MOTIVO_ES_DE_LA_LISTA };
  }

  function calcularPermisoCambio(definicion, quien) {
    if (!PAPELES.includes(quien.papel)) throw new Error(`El papel «${quien.papel}» no existe`);
    if (definicion.cambiaEn === 'equipo') {
      return { nivel: null, motivo: 'Se cambia en «Equipo»: solo el tratante titular, con registro y aviso al equipo.' };
    }
    const niveles = definicion.niveles || [];
    if (quien.papel === PAPEL_ADMINISTRADOR) return calcularPermisoAdministrador(niveles, quien);
    // loop_031 (§6.4): con la lista en solo lectura por cobertura, el motivo lo pone quien llama
    if (quien.soloMirar) return { nivel: null, motivo: quien.motivoSoloMirar || 'La lista está solo para mirar: nadie cambia sus ajustes hasta que alguien la reciba.' };
    // loop_035 (D-113 (2)): con la lista bajo el hospital, nada con nivel hospital se cambia desde la lista (ninguno liberado)
    if (quien.listaBajoHospital && niveles.includes('hospital')) {
      return { nivel: null, motivo: `Lo fija ${quien.nombreHospital || 'el hospital'}: lo cambia quien administra QUIRO por el hospital.` };
    }
    // loop_035, tanda 2d (§2.6; D-106): el interruptor de la maqueta se quitó (una clave suya que llegue se ignora). El
    // nivel hospital lo cambia quien lo administra (arriba). En el Docente sigue D-56 caso 5 (P-1).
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

  // loop_032 Q4-4: guardar el valor que ya regía por herencia se acepta (solo se rechaza el valor propio del mismo nivel),
  // así que un «cambio» aplicado con antes = después era heredado; el registro lo dice para que no parezca un error.
  const PROPIO_DE_NIVEL = crearMapa({ persona: 'propio de la persona', lista: 'propio de la lista', hospital: 'propio del hospital', especialidad: 'propio de la especialidad' });

  // loop_033 (D-135): un intento frenado no se lee como hecho: «Pidió: … No se aplicó: … Sigue en …».
  const cerrarConPunto = (texto) => (/[.!?]$/.test(texto) ? texto : `${texto}.`);

  function describirAntesDespues(definicion, entrada) {
    const antes = formatearValor(definicion, entrada.valorAnterior);
    const despues = formatearValor(definicion, entrada.valorNuevo);
    if (entrada.resultado === 'frenado') {
      return `Pidió: ${antes} → ${despues}. No se aplicó: ${cerrarConPunto(String(entrada.motivoFreno || '').trim())} Sigue en ${antes}.`;
    }
    const fijaLoHeredado = entrada.tipo === 'cambio' && entrada.resultado === 'aplicado'
      && JSON.stringify(entrada.valorAnterior) === JSON.stringify(entrada.valorNuevo) && esClave(PROPIO_DE_NIVEL, entrada.nivel);
    return fijaLoHeredado ? `${antes} (heredado) → ${despues} (${PROPIO_DE_NIVEL[entrada.nivel]})` : `${antes} → ${despues}`;
  }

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

  // ---------- loop_032: un ajuste del hospital (a qué listas afecta y qué queda al restablecerlo) ----------
  // «A», «A» y «B», «A», «B» y «C»
  function unirNombres(listas) {
    const nombres = listas.map((l) => `«${l.nombre}»`);
    return nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : nombres.join('');
  }

  // Las listas del hospital que heredan el ajuste (sin valor propio de lista) y las que tienen el suyo, en el orden recibido.
  function calcularImpactoHospital(definicion, valores, hospitalId, listas) {
    if (!definicion || !(definicion.niveles || []).includes('hospital')) throw new Error(`El ajuste «${definicion && definicion.id}» no es del hospital`);
    if (estaVacio(hospitalId)) throw new Error('Falta el hospital');
    if (!Array.isArray(listas)) throw new Error('Las listas tienen que venir en una lista');
    const delHospital = listas.filter((l) => l.hospitalId === hospitalId);
    if (delHospital.length === 0) throw new Error(`El hospital «${hospitalId}» no tiene listas`);
    const resumir = (l) => ({ id: l.id, nombre: l.nombre });
    const propia = (l) => tieneValorPropio(valores, 'lista', l.id, definicion.id);
    return {
      heredan: delHospital.filter((l) => !propia(l)).map(resumir),
      conValorPropio: delHospital.filter(propia).map(resumir),
      total: delHospital.length,
    };
  }

  const AVISO_NINGUNA = 'No afecta a ninguna lista hoy: todas las listas del hospital tienen valor propio. Regirá en las listas nuevas y en las que se restablezcan.';

  function describirResumenImpacto(heredan, total) {
    if (total === 1) return heredan === 1 ? 'Lo hereda la única lista del hospital.' : 'La única lista del hospital tiene valor propio: no lo hereda.';
    if (heredan === total) return `Lo heredan las ${total} listas del hospital.`;
    if (heredan === 0) return `Ninguna de las ${total} listas del hospital lo hereda: todas tienen valor propio.`;
    return `Lo ${heredan === 1 ? 'hereda' : 'heredan'} ${heredan} de las ${total} listas del hospital.`;
  }

  function describirImpactoHospital(impacto) {
    if (!impacto || !Array.isArray(impacto.heredan) || !Array.isArray(impacto.conValorPropio)) throw new Error('Falta el impacto: las listas que heredan y las que tienen valor propio');
    const { heredan, conValorPropio } = impacto;
    const aviso = heredan.length === 0 ? AVISO_NINGUNA
      : `Afecta a ${heredan.length === 1 ? '1 lista que hereda' : `${heredan.length} listas que heredan`} este ajuste: ${unirNombres(heredan)}.`;
    let noCambian = '';
    if (conValorPropio.length === 1) noCambian = `No cambia la lista con valor propio: ${unirNombres(conValorPropio)}.`;
    if (conValorPropio.length > 1) noCambian = `No cambian las ${conValorPropio.length} listas con valor propio: ${unirNombres(conValorPropio)}.`;
    return { resumen: describirResumenImpacto(heredan.length, impacto.total), aviso, noCambian };
  }

  // Lo que queda en cada servicio (especialidad) de las listas del hospital al quitar el valor propio del hospital.
  function describirRestablecerHospital(definicion, valores, hospitalId, especialidadIds) {
    const servicios = [...new Set(especialidadIds || [])];
    if (servicios.length === 0) throw new Error('Falta al menos un servicio (especialidad) de las listas del hospital');
    return servicios.map((especialidadId) => {
      const r = describirRestablecer(definicion, valores, { hospitalId, especialidadId }, 'hospital');
      return { especialidadId, valor: r.valor, nivel: r.nivel, nivelId: r.nivelId };
    });
  }

  function describirOrigenHospital(resuelto, nombres) {
    const n = nombres || {};
    const textos = { hospital: 'propio del hospital', especialidad: `heredado de la especialidad ${n.especialidad || ''}`.trim(), fabrica: 'de fábrica' };
    if (!resuelto || !Object.hasOwn(textos, resuelto.nivel)) throw new Error(`El nivel «${resuelto && resuelto.nivel}» no es del hospital ni de arriba`);
    return textos[resuelto.nivel];
  }

  function describirQuedara(definicion, resultados, nombresEspecialidad) {
    if (!Array.isArray(resultados) || resultados.length === 0) throw new Error('Falta lo que queda en al menos un servicio');
    const nombres = nombresEspecialidad || {};
    const decir = (r) => `${formatearValor(definicion, r.valor)} (${describirOrigenHospital(r, { especialidad: nombres[r.especialidadId] })})`;
    const clave = (r) => JSON.stringify([r.valor, r.nivel, r.nivelId]);
    if (resultados.every((r) => clave(r) === clave(resultados[0]))) return decir(resultados[0]);
    return `según el servicio de cada lista: ${resultados.map((r) => `${nombres[r.especialidadId] || r.especialidadId}, ${decir(r)}`).join('; ')}`;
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

  // loop_035 (§3.3): y quien administra el hospital de la lista (los del hospital); el de otro hospital, no (B1)
  const administraEsteHospital = (quien) => quien.papel === PAPEL_ADMINISTRADOR && typeof quien.hospitalId === 'string' && quien.hospitalId !== ''
    && quien.administraHospitalId === quien.hospitalId;
  const puedeVerCambios = (quien) => Boolean(quien && (administraEsteHospital(quien) || (quien.papel !== PAPEL_ADMINISTRADOR && (quien.esTitular || quien.esResponsable))));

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
    describirAntesDespues,
    esCambioValido,
    describirRestablecer,
    MOTIVO_ES_DE_LA_LISTA,
    calcularImpactoHospital,
    describirImpactoHospital,
    describirRestablecerHospital,
    describirOrigenHospital,
    describirQuedara,
    calcularValorQueRegia,
    listarCambiosDelLugar,
    puedeVerCambios,
    contarPorMarca,
  });

  raiz.QuiroAjustes = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
