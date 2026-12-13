'use strict';
// El catálogo del hospital y lo que proponen sus listas, de loop_035 (DISENO_ADMINISTRADOR_HOSPITAL.md §3.4 y §3.5; D-113 (3)
// y (4), D-114, D-107 (2)): unir con el catálogo lo que una lista ya tenía con el mismo nombre, la cola «Propuesto por
// <lista>» (solo listas confirmadas del hospital), aceptarlo en el catálogo o asignarle un equivalente, y guardar el
// formato de impresión de la hoja.
// Amenazas: B1 (toda escritura pide el permiso a hospital.js con el hospital que el actor administra según lo guardado),
// B2 (la cola no lleva nombre, cédula ni id de paciente), B9 (foto y vínculo: solo cambian unidoA, materialId y la marca
// de lo pendiente; ningún nombre escrito ni historial se reescribe; los historiales solo crecen).
// estado = { catalogos: { HOSPITALES, LISTAS, ESPECIALIDADES }, listasCreadas, listas: { [listaId]: registro (tablas,
//   pacientes, plantillas) }, tablasHospital: { [hospitalId]: tablas }, hospitales, formatosImpresion, reglas }.
// Funciones puras (sin DOM ni reloj): hoy y el momento entran por parámetro.
// Navegador: globalThis.QuiroCatalogoHospital; Node: module.exports.

(function iniciarModuloCatalogoHospital(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const M = enNode ? require('./materiales.js') : raiz.QuiroMateriales;
  const T = enNode ? require('./tablas_referencia.js') : raiz.QuiroTablas;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const MH = enNode ? require('./medicos_hospital.js') : raiz.QuiroMedicosHospital;
  if (!R || !M || !T || !HO || !MH) {
    throw new Error('catalogo_hospital.js necesita reglas.js, materiales.js, tablas_referencia.js, hospital.js y medicos_hospital.js cargados antes');
  }

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const estaVacio = (v) => String(v === undefined || v === null ? '' : v).trim() === '';
  const TIPOS_DE_LISTA = Object.freeze(Object.keys(T.TABLAS).filter((tipo) => T.TABLAS[tipo].niveles.includes('lista')));
  const ORIGENES = crearMapa({ tabla: 'tabla', hoja: 'hoja' });
  const ESTADO_CONFIRMADA = 'confirmada';
  const SEPARADOR_CLAVE = ':';
  const TEXTO_FUERA_DE_LA_COLA = 'Ese propuesto ya no está en la cola: otra persona lo resolvió o la lista cambió.';
  const TEXTO_FORMATO = 'Cambió el formato de impresión de la hoja';
  const TEXTOS_EQUIVALENTE = crearMapa({
    materiales: 'Elija el material del catálogo que usará esta lista.',
    cirugias: 'Elija la cirugía del catálogo que usará esta lista.',
    tiposExamen: 'Elija el tipo de examen del catálogo que usará esta lista.',
  });
  const TEXTO_EQUIVALENTE_NO_VALE = 'Elija una opción de la lista que aparece al escribir.';

  // Mismo nombre = sin tildes ni mayúsculas y con los espacios repetidos como uno («Placa  de  COMPRESIÓN», §9.4 CH1).
  const normalizar = (texto) => R.normalizarTexto(texto).replace(/\s+/g, ' ');
  const mismoNombre = (a, b) => normalizar(a) === normalizar(b);
  const estaUnido = (e) => typeof e.unidoA === 'string' && e.unidoA !== '';
  const esActivoSinUnir = (e) => e.estado === 'activo' && !estaUnido(e);
  const sigueEnLista = (p) => !p.operadoEl && !p.salidaEl;
  const obtenerHoja = (p) => (p && p.materiales && p.materiales.hoja && Array.isArray(p.materiales.hoja.items) ? p.materiales.hoja : null);
  const esPendiente = (m) => Boolean(m.propuesta) && m.propuesta.estado === 'pendiente';

  function exigirTipoDeLista(tipo) {
    if (!TIPOS_DE_LISTA.includes(tipo)) throw new Error(`El tipo de tabla «${tipo}» no tiene nivel de lista`);
    return tipo;
  }

  function leerHoyDe(momento) {
    if (!(momento instanceof Date)) throw new Error('Falta el momento');
    return new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
  }

  const crearFirma = (quien, momento) => ({ papel: quien.papel, nombre: quien.nombre, cuentaId: quien.cuentaId, cuando: R.convertirMomentoATexto(momento) });
  const crearEntrada = (que, firma) => R.crearEntradaHistorial(que, firma, R.leerMomentoTexto(firma.cuando));

  // ---------- Permiso (B1): el hospital que administra el actor sale de lo guardado; esta vía es solo de quien administra ----------
  function exigirAdministrador(estado, actor, hospitalId, accion, hoy, extra) {
    const quien = HO.reconocerActor(estado.hospitales, actor);
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) throw new Error(HO.MOTIVOS.soloAdministrador);
    HO.exigirPermiso(quien, HO.describirObjetivo(estado, hospitalId, hoy, extra), accion);
    return quien;
  }

  function anotarMovimiento(hospitales, hospitalId, que, quien, momento) {
    const movimiento = HO.crearMovimiento(que, quien, momento);
    return { hospitales: HO.agregarMovimiento(hospitales, hospitalId, movimiento), movimiento };
  }

  // ---------- Unir lo que coincide (D-113 (3)): al confirmar una lista y en la migración a la 9 ----------
  // Cada elemento activo de la lista con el nombre de uno activo del hospital queda con unidoA (y una entrada en su historial).
  function unirEnTabla(tablaLista, buscarDestino, describir, firma) {
    const unidos = [];
    const historial = [...tablaLista.historial];
    const elementos = tablaLista.elementos.map((e) => {
      const destino = esActivoSinUnir(e) ? buscarDestino(e) : null;
      if (!destino) return e;
      unidos.push({ nombre: e.nombre, elementoId: e.id, a: destino.id });
      historial.push(crearEntrada(describir(e, destino), firma));
      return Object.assign({}, e, { unidoA: destino.id });
    });
    return { tabla: unidos.length ? Object.assign({}, tablaLista, { elementos, historial }) : tablaLista, unidos };
  }

  function unirCoincidentes(tablasHospital, tablasLista, firma, nombreHospital) {
    if (!tablasHospital || !tablasLista) throw new Error('Faltan las tablas del hospital o de la lista');
    if (!T.esFirmaDeTablaValida(firma)) throw new Error('Falta la firma: papel, nombre y cuándo');
    const nuevas = Object.assign({}, tablasLista);
    const unidos = [];
    TIPOS_DE_LISTA.forEach((tipo) => {
      const activos = tablasHospital[tipo].elementos.filter(esActivoSinUnir);
      const r = unirEnTabla(tablasLista[tipo], (e) => activos.find((h) => mismoNombre(h.nombre, e.nombre)) || null,
        (e) => `Se unió «${e.nombre}» al catálogo de ${nombreHospital}`, firma);
      nuevas[tipo] = r.tabla;
      r.unidos.forEach((u) => unidos.push(Object.assign({ tipo }, u)));
    });
    return { tablasLista: nuevas, unidos };
  }

  // ---------- Las listas del hospital, con su confirmación de hoy (§4.3) ----------
  const listarDefiniciones = (estado) => [...estado.catalogos.LISTAS, ...(estado.listasCreadas || [])];

  function buscarDefinicion(estado, listaId) {
    const definicion = listarDefiniciones(estado).find((l) => l.id === listaId);
    if (!definicion) throw new Error(`La lista ${listaId} no existe`);
    return definicion;
  }

  function estaConfirmada(definicion, tipoConvenio) {
    const c = MH.describirConfirmacion(definicion, tipoConvenio);
    return Boolean(c) && c.estado === ESTADO_CONFIRMADA;
  }

  // → [{ definicion, registro, confirmada, servicio }] de las listas del hospital que tienen registro
  function armarListasDelHospital(estado, hospitalId, hoy) {
    if (!esClave(estado.catalogos.HOSPITALES, hospitalId)) throw new Error(`El hospital ${hospitalId} no existe`);
    const tipoConvenio = HO.describirConvenio(estado.catalogos.HOSPITALES[hospitalId], hoy, estado.reglas).tipo;
    return listarDefiniciones(estado)
      .filter((d) => d.hospitalId === hospitalId && estado.listas && esClave(estado.listas, d.id))
      .map((d) => ({ definicion: d, registro: estado.listas[d.id], confirmada: estaConfirmada(d, tipoConvenio), servicio: estado.catalogos.ESPECIALIDADES[d.especialidadId] }));
  }

  // ---------- La cola «Propuesto por <lista>» (§3.4): solo listas confirmadas del hospital; sin pacientes (B2) ----------
  const crearClave = (listaId, tipo, origen, nombre) => [listaId, tipo, origen, normalizar(nombre)].join(SEPARADOR_CLAVE);
  const firmaCorta = (f) => (f ? { papel: f.papel, nombre: f.nombre } : null);

  // Quién agregó un elemento a la tabla de la lista: la primera entrada de su historial que lo nombra.
  function buscarAlta(tabla, nombre) {
    return tabla.historial.find((h) => typeof h.que === 'string' && h.que.includes(`«${nombre}»`)) || null;
  }

  function listarDeTabla(lista, tipo) {
    const tabla = lista.registro.tablas[tipo];
    return tabla.elementos.filter(esActivoSinUnir).map((e) => {
      const alta = buscarAlta(tabla, e.nombre);
      return { origen: ORIGENES.tabla, nombre: e.nombre, quienPone: tipo === 'materiales' ? e.quienPone : null, propuestoPor: firmaCorta(alta),
        cuando: alta ? alta.cuando : null, usos: null };
    });
  }

  // Renglones pendientes de quien sigue en la lista, agrupados por nombre: la fila lleva el más viejo
  function listarDeHojas(lista) {
    const grupos = new Map();
    (lista.registro.pacientes || []).filter(sigueEnLista).forEach((p) => {
      const hoja = obtenerHoja(p);
      (hoja ? hoja.items : []).filter(esPendiente).forEach((m) => {
        const clave = normalizar(m.nombre);
        const grupo = grupos.get(clave) || { renglones: [] };
        grupo.renglones.push(m);
        grupos.set(clave, grupo);
      });
    });
    return [...grupos.values()].map(({ renglones }) => {
      const primero = [...renglones].sort((a, b) => a.propuesta.propuestaPor.cuando.localeCompare(b.propuesta.propuestaPor.cuando))[0];
      return { origen: ORIGENES.hoja, nombre: primero.nombre, quienPone: primero.quienPone, propuestoPor: firmaCorta(primero.propuesta.propuestaPor),
        cuando: primero.propuesta.propuestaPor.cuando, usos: renglones.length };
    });
  }

  const compararCuando = (a, b) => {
    if (a.cuando === b.cuando) return 0;
    if (a.cuando === null) return 1;
    if (b.cuando === null) return -1;
    return a.cuando.localeCompare(b.cuando);
  };

  // listas = [{ definicion, registro, confirmada, servicio }] → filas, más viejo primero (el orden de las listas desempata)
  function listarPropuestos(hospitalId, listas, tipo) {
    exigirTipoDeLista(tipo);
    return (listas || [])
      .filter((l) => l.confirmada === true && l.definicion.hospitalId === hospitalId)
      .flatMap((l) => [...listarDeTabla(l, tipo), ...(tipo === 'materiales' ? listarDeHojas(l) : [])].map((f) => Object.assign({
        clave: crearClave(l.definicion.id, tipo, f.origen, f.nombre), origen: f.origen, tipo, listaId: l.definicion.id, listaNombre: l.definicion.nombre,
        servicio: l.servicio || '', nombre: f.nombre, quienPone: f.quienPone, propuestoPor: f.propuestoPor, cuando: f.cuando, usos: f.usos })))
      .sort(compararCuando);
  }

  // ---------- Resolver una fila de la cola ----------
  function leerClave(estado, clave) {
    if (typeof clave !== 'string' || clave.split(SEPARADOR_CLAVE).length < 4) throw new Error('Falta el propuesto de la cola');
    const [listaId, tipo] = clave.split(SEPARADOR_CLAVE);
    const definicion = buscarDefinicion(estado, listaId);
    return { definicion, tipo: exigirTipoDeLista(tipo), hospitalId: definicion.hospitalId };
  }

  // Permiso primero (B1), después la fila: así un administrador de otro hospital no sabe qué hay en esta cola.
  function ubicarPropuesto(estado, clave, actor, momento) {
    const hoy = leerHoyDe(momento);
    const { definicion, tipo, hospitalId } = leerClave(estado, clave);
    const listas = armarListasDelHospital(estado, hospitalId, hoy);
    const propia = listas.find((l) => l.definicion.id === definicion.id);
    const quien = exigirAdministrador(estado, actor, hospitalId, 'PR', hoy, { listaConfirmada: Boolean(propia && propia.confirmada) });
    const fila = listarPropuestos(hospitalId, listas, tipo).find((f) => f.clave === clave);
    if (!fila) throw new Error(TEXTO_FUERA_DE_LA_COLA);
    if (!estado.tablasHospital || !esClave(estado.tablasHospital, hospitalId)) throw new Error(`El hospital ${hospitalId} no tiene catálogo`);
    return { quien, fila, definicion, tipo, hospitalId, listas: listas.filter((l) => l.confirmada), tablasHospital: estado.tablasHospital[hospitalId] };
  }

  // Lo que cambia en una lista para un nombre: sus elementos (unidoA), sus renglones pendientes y sus plantillas (D-114).
  // resolverRenglones(pacientes, nombreEscrito) es M.aceptarPropuesto o M.asignarEquivalentePropuesto con su vínculo.
  function vincularEnLista(registro, tipo, nombre, destinoId, describir, resolverRenglones, firma) {
    const t = unirEnTabla(registro.tablas[tipo], (e) => (mismoNombre(e.nombre, nombre) ? { id: destinoId } : null), describir, firma);
    let cambio = t.unidos.length > 0;
    let pacientes = registro.pacientes || [];
    let plantillas = registro.plantillas || [];
    if (tipo === 'materiales') {
      const escritos = new Set();
      pacientes.filter(sigueEnLista).forEach((p) => {
        const hoja = obtenerHoja(p);
        (hoja ? hoja.items : []).filter((m) => esPendiente(m) && mismoNombre(m.nombre, nombre)).forEach((m) => escritos.add(m.nombre));
      });
      // M resuelve por su propia regla de nombre: se le pasa cada forma escrita del grupo
      escritos.forEach((escrito) => { pacientes = resolverRenglones(pacientes, escrito); });
      const vincular = (item) => (!item.materialId && mismoNombre(item.nombre, nombre) ? Object.assign({}, item, { materialId: destinoId }) : item);
      const nuevasPlantillas = plantillas.map((pl) => (pl.items.some((i) => vincular(i) !== i) ? Object.assign({}, pl, { items: pl.items.map(vincular) }) : pl));
      cambio = cambio || escritos.size > 0 || nuevasPlantillas.some((pl, i) => pl !== plantillas[i]);
      plantillas = nuevasPlantillas;
    }
    if (!cambio) return null;
    const tablas = Object.assign({}, registro.tablas, { [tipo]: t.tabla });
    return Object.assign({}, registro, { tablas }, registro.pacientes ? { pacientes } : {}, registro.plantillas ? { plantillas } : {});
  }

  function crearEnCatalogo(estado, ubicado, firma) {
    const { fila, definicion, tipo, hospitalId, tablasHospital } = ubicado;
    const igual = tablasHospital[tipo].elementos.find((e) => mismoNombre(e.nombre, fila.nombre));
    if (igual && igual.estado === 'retirado') throw new Error(`En el catálogo ya está «${igual.nombre}», retirado. Reactívelo y asígnelo como equivalente.`);
    if (igual) return { tablasHospital, elemento: igual };
    const datos = { nombre: fila.nombre };
    if (tipo === 'materiales') datos.quienPone = fila.quienPone;
    if (tipo === 'cirugias') datos.especialidadId = definicion.especialidadId;
    const opciones = tipo === 'cirugias' ? { especialidades: estado.catalogos.ESPECIALIDADES } : undefined;
    const r = T.agregarElemento(tablasHospital[tipo], tipo, hospitalId, datos, firma, 'propuesta', opciones);
    return { tablasHospital: Object.assign({}, tablasHospital, { [tipo]: r.tabla }), elemento: r.elemento };
  }

  // → { tablasHospital, listas: { [listaId]: registro }, elemento, alcanzados: [nombre de otra lista], hospitales, movimiento }
  function aceptarPropuesto(estado, clave, actor, momento) {
    const ubicado = ubicarPropuesto(estado, clave, actor, momento);
    const { quien, fila, definicion, tipo, hospitalId } = ubicado;
    const firma = crearFirma(quien, momento);
    const { tablasHospital, elemento } = crearEnCatalogo(estado, ubicado, firma);
    const nombreHospital = estado.catalogos.HOSPITALES[hospitalId].nombre;
    const listas = {};
    const alcanzados = [];
    ubicado.listas.forEach((l) => {
      const nuevo = vincularEnLista(l.registro, tipo, fila.nombre, elemento.id, (e) => `Se unió «${e.nombre}» al catálogo de ${nombreHospital}`,
        (pacientes, escrito) => M.aceptarPropuesto(pacientes, escrito, elemento.id, firma), firma);
      if (!nuevo) return;
      listas[l.definicion.id] = nuevo;
      if (l.definicion.id !== definicion.id) alcanzados.push(l.definicion.nombre);
    });
    const que = `Aceptó «${elemento.nombre}» en el catálogo (propuesto por ${definicion.nombre})`;
    return Object.assign({ tablasHospital, listas, elemento, alcanzados }, anotarMovimiento(estado.hospitales, hospitalId, que, quien, momento));
  }

  // → string | null. El equivalente es un elemento activo del catálogo del hospital de la lista, del mismo tipo.
  function validarEquivalente(estado, clave, equivalenteId) {
    const { tipo, hospitalId } = leerClave(estado, clave);
    if (estaVacio(equivalenteId)) return TEXTOS_EQUIVALENTE[tipo];
    const tablas = estado.tablasHospital && esClave(estado.tablasHospital, hospitalId) ? estado.tablasHospital[hospitalId] : null;
    const elemento = tablas ? tablas[tipo].elementos.find((e) => e.id === equivalenteId) : null;
    return elemento && esActivoSinUnir(elemento) ? null : TEXTO_EQUIVALENTE_NO_VALE;
  }

  // Igual que aceptar pero sin crear nada en el catálogo, y solo en la lista de la clave.
  function asignarEquivalente(estado, clave, equivalenteId, actor, momento) {
    const ubicado = ubicarPropuesto(estado, clave, actor, momento);
    const { quien, fila, definicion, tipo, hospitalId, tablasHospital } = ubicado;
    const error = validarEquivalente(estado, clave, equivalenteId);
    if (error) throw new Error(error);
    const firma = crearFirma(quien, momento);
    const elemento = tablasHospital[tipo].elementos.find((e) => e.id === equivalenteId);
    const nombreHospital = estado.catalogos.HOSPITALES[hospitalId].nombre;
    const propia = ubicado.listas.find((l) => l.definicion.id === definicion.id);
    const nuevo = vincularEnLista(propia.registro, tipo, fila.nombre, elemento.id,
      (e) => `Se asignó «${e.nombre}» a «${elemento.nombre}» del catálogo de ${nombreHospital}`,
      (pacientes, escrito) => M.asignarEquivalentePropuesto(pacientes, escrito, elemento.id, firma), firma);
    const que = `Asignó «${elemento.nombre}» a «${fila.nombre}» de ${definicion.nombre}`;
    return Object.assign({ tablasHospital, listas: nuevo ? { [definicion.id]: nuevo } : {}, elemento, alcanzados: [] },
      anotarMovimiento(estado.hospitales, hospitalId, que, quien, momento));
  }

  // ---------- Formato de impresión (§3.5, D-107 (2)): lo guarda quien administra; el historial solo crece ----------
  // datos = { titulo, codigo, recuadros, pie } → { formatosImpresion, hospitales, movimiento }. «Volver al de fábrica» =
  // guardar M.FORMATO_IMPRESION_DE_FABRICA.
  function guardarFormatoImpresion(estado, hospitalId, datos, actor, momento) {
    const hoy = leerHoyDe(momento);
    const quien = exigirAdministrador(estado, actor, hospitalId, 'CH', hoy);
    const errores = M.validarFormatoImpresion(datos, estado.reglas);
    if (Object.keys(errores).length) throw new Error(Object.values(errores).join(' '));
    const formatos = estado.formatosImpresion || {};
    const anterior = esClave(formatos, hospitalId) ? formatos[hospitalId] : null;
    const limpiar = (t) => String(t === undefined || t === null ? '' : t).trim();
    const formato = {
      titulo: limpiar(datos.titulo),
      codigo: limpiar(datos.codigo),
      recuadros: (datos.recuadros || []).map(limpiar).filter((r) => r !== ''),
      pie: limpiar(datos.pie),
      historial: [...(anterior && Array.isArray(anterior.historial) ? anterior.historial : []), Object.assign({ que: TEXTO_FORMATO }, crearFirma(quien, momento))],
    };
    return Object.assign({ formatosImpresion: Object.assign({}, formatos, { [hospitalId]: formato }) },
      anotarMovimiento(estado.hospitales, hospitalId, TEXTO_FORMATO, quien, momento));
  }

  const api = Object.freeze({
    unirCoincidentes,
    armarListasDelHospital,
    listarPropuestos,
    aceptarPropuesto,
    validarEquivalente,
    asignarEquivalente,
    guardarFormatoImpresion,
  });

  raiz.QuiroCatalogoHospital = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
