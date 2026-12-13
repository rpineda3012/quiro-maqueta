'use strict';
// Plantillas por cirugía del hospital (loop_025; §12.2 a §12.8 de DISENO_TABLAS_REFERENCIA.md): las reglas de la tabla
// «Plantillas por cirugía» del hospital. Validar, crear, modificar, eliminar (de verdad: ningún registro guarda el id de
// una plantilla; las hojas copian sus materiales), cargar desde un CSV agrupado (una plantilla entra entera o no entra),
// ofrecerlas en la hoja de un paciente según la especialidad de su lista (D-75), buscarlas, filtrarlas y contarlas, y
// validar lo que se lee del guardado.
// Regla «foto + vínculo»: la plantilla guarda el nombre de su cirugía y de cada material (la foto) y su id (el vínculo).
// La especialidad no se guarda: sale de la cirugía (una sola verdad).
// contexto = { hospitalId, cirugias, materiales, cantidadMaxima }: las cirugías y los materiales VISIBLES DEL HOSPITAL
// (T.resolverTabla(tipo, tablasHospital, null), todos los estados) y el tope de cantidad de la hoja.
// Funciones puras (sin DOM ni reloj): la firma trae el «cuándo». No mutan lo que reciben. Validar devuelve los errores
// o null; cambiar lanza Error en llano si se llama fuera de regla.
// Navegador: globalThis.QuiroPlantillas; Node: module.exports.

(function iniciarModuloPlantillas(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const M = enNode ? require('./materiales.js') : raiz.QuiroMateriales;
  const C = enNode ? require('./buscador_cie.js') : raiz.QuiroCie;
  const T = enNode ? require('./tablas_referencia.js') : raiz.QuiroTablas;
  if (!R || !M || !C || !T) throw new Error('plantillas_hospital.js necesita reglas.js, materiales.js, buscador_cie.js y tablas_referencia.js cargados antes');

  const PREFIJO_ID = 'ph-';
  const TODAS = 'todas';
  const MAXIMO_LETRAS_NOTA = 120;
  const CARACTERES_DE_CONTROL = /[\u{0000}-\u{001f}\u{007f}]/u;
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const estaVacio = (valor) => String(valor === undefined || valor === null ? '' : valor).trim() === '';
  const limpiar = (valor) => String(valor === undefined || valor === null ? '' : valor).trim();
  const mismoNombre = (a, b) => R.normalizarTexto(a) === R.normalizarTexto(b);
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es');
  const contarCon = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

  // §12.8: una fuente para la ayuda «?», la plantilla para descargar y el lector (CSV.leerCsv con sus nombres).
  const columna = (nombre, obligatoria, explica, ejemplo) => Object.freeze({ nombre, obligatoria, explica, ejemplo });
  const FORMATO_CSV = Object.freeze({
    archivo: 'quiro_plantilla_plantillas_por_cirugia.csv',
    columnas: Object.freeze([
      columna('plantilla', true, 'Nombre de la plantilla: los renglones con el mismo nombre forman una plantilla.', 'Artroscopia de rodilla (ejemplo)'),
      columna('cirugia', true, 'Tal como está en Cirugías del hospital, activa: de ella sale la especialidad.', 'Artroscopia de rodilla'),
      columna('material', true, 'Tal como está en Materiales del hospital, activo. Un renglón por material.', 'Vendas elásticas'),
      columna('quien_pone', true, 'Quién lo pone: casa comercial, hospital o paciente.', 'paciente'),
      columna('cantidad', true, 'Número entero, desde 1 hasta el tope de cantidad de la hoja; si se pasa, la vista previa dice cuál es.', '2'),
      columna('nota', false, 'Medida o nota, hasta 120 letras. Puede quedar vacía.', 'de 15 cm'),
    ]),
  });

  // ---------- Lectura del contexto ----------
  const delHospital = (visibles) => (visibles || []).filter((e) => e.nivel !== 'lista');
  const buscarPorId = (visibles, id) => (typeof id === 'string' && id !== '' ? delHospital(visibles).find((e) => e.id === id) || null : null);

  function derivarEspecialidad(plantilla, cirugias) {
    const cirugia = plantilla ? buscarPorId(cirugias, plantilla.cirugiaId) : null;
    return cirugia && typeof cirugia.especialidadId === 'string' ? cirugia.especialidadId : null;
  }

  function armarItemDesdeMaterial(elemento) {
    if (!elemento || estaVacio(elemento.id) || estaVacio(elemento.nombre)) throw new Error('Falta el material de la tabla');
    if (elemento.estado === 'retirado') throw new Error(`«${elemento.nombre}» está retirado: no se ofrece para lo nuevo`);
    return { nombre: elemento.nombre, quienPone: elemento.quienPone, cantidad: 1, nota: '', materialId: elemento.id };
  }

  function exigirContexto(contexto) {
    const c = contexto || {};
    if (estaVacio(c.hospitalId)) throw new Error('Falta el hospital de la tabla de plantillas');
    if (!Array.isArray(c.cirugias) || !Array.isArray(c.materiales) || !Number.isInteger(c.cantidadMaxima)) {
      throw new Error('Faltan las cirugías, los materiales o el tope de cantidad del hospital');
    }
    return c;
  }

  function exigirFirma(firma) {
    if (!T.esFirmaDeTablaValida(firma)) throw new Error('Falta la firma: papel, nombre y cuándo (con hora)');
  }

  // ---------- Validar (crear, modificar y cada grupo del CSV usan la misma regla: §12.5) ----------
  function revisarNota(nota) {
    const texto = limpiar(nota);
    if (texto.length > MAXIMO_LETRAS_NOTA) return 'La nota pasa de 120 letras.';
    if (CARACTERES_DE_CONTROL.test(texto)) return 'La nota tiene caracteres no válidos.';
    return null;
  }

  function revisarNombre(nombre, tabla, idPropio) {
    const forma = T.revisarFormaNombre(nombre);
    if (forma) return forma;
    const igual = ((tabla && tabla.plantillas) || []).find((p) => p.id !== idPropio && mismoNombre(p.nombre, nombre));
    return igual ? `Ya hay una plantilla «${igual.nombre}» en el hospital.` : null;
  }

  // Lo retirado vale solo si ya estaba en la plantilla que se modifica (se conserva); para lo nuevo, no.
  function revisarCirugia(cirugiaId, contexto, previa) {
    const cirugia = buscarPorId(contexto.cirugias, cirugiaId);
    if (!cirugia) return 'Elija la cirugía de la tabla Cirugías del hospital.';
    if (cirugia.estado === 'retirado' && !(previa && previa.cirugiaId === cirugiaId)) return 'Esa cirugía está retirada: elija otra o reactívela.';
    return null;
  }

  const estabaEnLaPrevia = (previa, m) => Boolean(previa) && (previa.items || []).some((x) => (m.materialId ? x.materialId === m.materialId : !x.materialId && mismoNombre(x.nombre, m.nombre)));

  function revisarRenglon(m, contexto, previa, vistos) {
    const errores = {};
    const material = buscarPorId(contexto.materiales, m.materialId);
    if (!material && !(!m.materialId && estabaEnLaPrevia(previa, m))) errores.materialId = 'Elija el material de la tabla Materiales del hospital.';
    else if (material && material.estado === 'retirado' && !estabaEnLaPrevia(previa, m)) errores.materialId = 'Ese material está retirado: elija otro o reactívelo.';
    else if (m.materialId && vistos.has(m.materialId)) errores.materialId = 'Ya está en la plantilla.';
    if (m.materialId) vistos.add(m.materialId);
    const delMaterial = M.validarMaterial({ nombre: m.nombre || (material && material.nombre) || 'material', quienPone: m.quienPone, cantidad: m.cantidad },
      { cantidadMaximaMaterial: contexto.cantidadMaxima });
    if (delMaterial.quienPone) errores.quienPone = delMaterial.quienPone;
    if (delMaterial.cantidad) errores.cantidad = delMaterial.cantidad;
    const nota = revisarNota(m.nota);
    if (nota) errores.nota = nota;
    return errores;
  }

  function validarPlantilla(datos, tabla, contexto, idPropio) {
    const c = exigirContexto(contexto);
    const d = datos || {};
    const previa = idPropio ? ((tabla && tabla.plantillas) || []).find((p) => p.id === idPropio) || null : null;
    const errores = {};
    const nombre = revisarNombre(d.nombre, tabla, idPropio);
    if (nombre) errores.nombre = nombre;
    const cirugia = revisarCirugia(d.cirugiaId, c, previa);
    if (cirugia) errores.cirugiaId = cirugia;
    const items = Array.isArray(d.items) ? d.items : [];
    if (items.length === 0) errores.items = 'Agregue al menos un material.';
    const vistos = new Set();
    const renglones = {};
    items.forEach((m, i) => {
      const e = revisarRenglon(m || {}, c, previa, vistos);
      if (Object.keys(e).length) renglones[i] = e;
    });
    if (Object.keys(renglones).length) errores.renglones = renglones;
    return Object.keys(errores).length ? errores : null;
  }

  function listarFrases(errores) {
    const { renglones, ...resto } = errores;
    return [...Object.values(resto), ...Object.values(renglones || {}).flatMap((r) => Object.values(r))];
  }

  function exigirValida(datos, tabla, contexto, idPropio) {
    const errores = validarPlantilla(datos, tabla, contexto, idPropio);
    if (errores) throw new Error(`La plantilla no vale: ${[...new Set(listarFrases(errores))].join(' ')}`);
  }

  // ---------- Cambiar (cada cambio, una entrada firmada en «Cambios de esta tabla») ----------
  const copiarTabla = (tabla) => ({ plantillas: [...((tabla && tabla.plantillas) || [])], historial: [...((tabla && tabla.historial) || [])] });
  const crearEntrada = (que, firma) => R.crearEntradaHistorial(que, firma, R.leerMomentoTexto(firma.cuando));
  const convertirCantidad = (valor) => (typeof valor === 'string' && /^\d+$/.test(valor.trim()) ? Number(valor.trim()) : valor);

  function numeroDeId(id, hospitalId) {
    const prefijo = `${PREFIJO_ID}${hospitalId}-`;
    return typeof id === 'string' && id.startsWith(prefijo) && /^\d+$/.test(id.slice(prefijo.length)) ? Number(id.slice(prefijo.length)) : 0;
  }
  // D11: el mayor del hospital + 1 (ningún registro guarda el id de una plantilla).
  const crearIdSiguiente = (plantillas, hospitalId) => `${PREFIJO_ID}${hospitalId}-${plantillas.reduce((n, p) => Math.max(n, numeroDeId(p && p.id, hospitalId)), 0) + 1}`;

  // Lo que se guardaría, ya limpio y sin firma: modificar y «¿hay cambios?» comparan esto (una sola regla, H3-1).
  function armarDatosLimpios(datos, contexto) {
    const cirugia = buscarPorId(contexto.cirugias, datos.cirugiaId);
    const items = datos.items.map((m) => {
      const material = buscarPorId(contexto.materiales, m.materialId);
      return { nombre: limpiar(m.nombre) || material.nombre, quienPone: m.quienPone, cantidad: convertirCantidad(m.cantidad), nota: limpiar(m.nota), materialId: m.materialId || null };
    });
    return { nombre: limpiar(datos.nombre), cirugia: cirugia.nombre, cirugiaId: cirugia.id, items };
  }

  const armarContenido = (datos, contexto, firma) => Object.assign(armarDatosLimpios(datos, contexto), { papel: firma.papel, nombreFirma: firma.nombre, cuando: firma.cuando });

  const describirFoto = (p) => `(cirugía ${p.cirugia}; ${contarCon(p.items.length, 'material', 'materiales')}: ${p.items.map((m) => m.nombre).join(', ')})`;

  function crearPlantilla(tabla, datos, firma, contexto) {
    const c = exigirContexto(contexto);
    exigirFirma(firma);
    exigirValida(datos, tabla, c);
    const nueva = copiarTabla(tabla);
    const plantilla = Object.assign({ id: crearIdSiguiente(nueva.plantillas, c.hospitalId) }, armarContenido(datos, c, firma));
    nueva.plantillas.push(plantilla);
    nueva.historial.push(crearEntrada(`Se creó la plantilla «${plantilla.nombre}» ${describirFoto(plantilla)}`, firma));
    return { tabla: nueva, plantilla };
  }

  const describirNota = (nota) => (estaVacio(nota) ? 'sin nota' : `«${limpiar(nota)}»`);
  const describirQuien = (clave) => M.QUIENES_PONEN[clave] || String(clave);
  const claveItem = (m) => (m.materialId ? `id:${m.materialId}` : `nombre:${R.normalizarTexto(m.nombre)}`);

  // Lo que cambió, en una frase (mismo estilo que M.describirCambiosHoja): cambios, agregados y quitados.
  function describirCambiosPlantilla(antes, despues) {
    const partes = [];
    if (antes.nombre !== despues.nombre) partes.push(`«${antes.nombre}» pasó a llamarse «${despues.nombre}»`);
    if (antes.cirugia !== despues.cirugia) partes.push(`cirugía: ${antes.cirugia} → ${despues.cirugia}`);
    const previos = new Map((antes.items || []).map((m) => [claveItem(m), m]));
    const actuales = new Set((despues.items || []).map(claveItem));
    const cambios = [];
    const agregados = [];
    (despues.items || []).forEach((m) => {
      const p = previos.get(claveItem(m));
      if (!p) { agregados.push(`se agregó ${m.nombre} (${m.cantidad})`); return; }
      if (String(p.cantidad) !== String(m.cantidad)) cambios.push(`cantidad de ${m.nombre}: ${p.cantidad} → ${m.cantidad}`);
      if (limpiar(p.nota) !== limpiar(m.nota)) cambios.push(`nota de ${m.nombre}: ${describirNota(p.nota)} → ${describirNota(m.nota)}`);
      if (p.quienPone !== m.quienPone) cambios.push(`quién pone ${m.nombre}: ${describirQuien(p.quienPone)} → ${describirQuien(m.quienPone)}`);
    });
    const quitados = (antes.items || []).filter((m) => !actuales.has(claveItem(m))).map((m) => `se quitó ${m.nombre}`);
    return [...partes, ...cambios, ...agregados, ...quitados].join('; ');
  }

  function exigirPlantilla(tabla, id) {
    const indice = ((tabla && tabla.plantillas) || []).findIndex((p) => p.id === id);
    if (indice === -1) throw new Error(`La plantilla ${id} no está en la tabla`);
    return indice;
  }

  // Los datos tienen que ser válidos (validarPlantilla da null): compara lo que se guardaría con la plantilla de la tabla.
  function hayCambiosEnPlantilla(tabla, id, datos, contexto) {
    const c = exigirContexto(contexto);
    const indice = exigirPlantilla(tabla, id);
    exigirValida(datos, tabla, c, id);
    return describirCambiosPlantilla(tabla.plantillas[indice], armarDatosLimpios(datos, c)) !== '';
  }

  function modificarPlantilla(tabla, id, datos, firma, contexto) {
    const c = exigirContexto(contexto);
    exigirFirma(firma);
    const indice = exigirPlantilla(tabla, id);
    exigirValida(datos, tabla, c, id);
    const antes = tabla.plantillas[indice];
    const despues = Object.assign({ id }, armarContenido(datos, c, firma));
    const frase = describirCambiosPlantilla(antes, despues);
    if (frase === '') throw new Error('No hay cambios que guardar');
    const nueva = copiarTabla(tabla);
    nueva.plantillas[indice] = despues;
    nueva.historial.push(crearEntrada(`Se cambió la plantilla «${despues.nombre}»: ${frase}`, firma));
    return nueva;
  }

  function eliminarPlantilla(tabla, id, firma) {
    exigirFirma(firma);
    const indice = exigirPlantilla(tabla, id);
    const quitada = tabla.plantillas[indice];
    const nueva = copiarTabla(tabla);
    nueva.plantillas.splice(indice, 1);
    nueva.historial.push(crearEntrada(`Se eliminó la plantilla «${quitada.nombre}» ${describirFoto(quitada)}`, firma));
    return { tabla: nueva, quitada };
  }

  // ---------- CSV (§12.6): clasificar cada renglón, agrupar por plantilla y confirmar ----------
  const buscarEnHospital = (visibles, nombre) => T.buscarPorNombre(delHospital(visibles), nombre);
  const esCantidadValida = (texto, maxima) => /^\d+$/.test(texto) && Number(texto) >= 1 && Number(texto) <= maxima;

  // Las reglas 1 a 11 de la matriz: lo que el renglón trae mal por sí solo. Devuelve el motivo o lo leído.
  function revisarCampos(renglon, contexto) {
    const v = renglon.valores || {};
    if (renglon.error) return { motivo: renglon.error };
    if (estaVacio(v.plantilla)) return { motivo: 'Falta el nombre de la plantilla.' };
    const forma = T.revisarFormaNombre(v.plantilla);
    if (forma) return { motivo: forma };
    if (estaVacio(v.cirugia)) return { motivo: 'Falta la cirugía.' };
    const cirugia = buscarEnHospital(contexto.cirugias, limpiar(v.cirugia));
    if (!cirugia) return { motivo: `No hay una cirugía "${limpiar(v.cirugia)}" en la tabla Cirugías del hospital.` };
    if (cirugia.estado === 'retirado') return { motivo: `La cirugía "${limpiar(v.cirugia)}" está retirada: reactívela o use otra.` };
    if (estaVacio(v.material)) return { motivo: 'Falta el material.' };
    const material = buscarEnHospital(contexto.materiales, limpiar(v.material));
    if (!material) return { motivo: `No hay un material "${limpiar(v.material)}" en la tabla Materiales del hospital.` };
    if (material.estado === 'retirado') return { motivo: `El material "${limpiar(v.material)}" está retirado: reactívelo o use otro.` };
    const quien = R.normalizarTexto(v.quien_pone).replace(/\s+/g, ' ');
    if (!Object.hasOwn(T.QUIEN_PONE_CSV, quien)) return { motivo: `"${limpiar(v.quien_pone)}" no vale: escriba casa comercial, hospital o paciente.` };
    if (!esCantidadValida(limpiar(v.cantidad), contexto.cantidadMaxima)) return { motivo: `La cantidad va de 1 a ${contexto.cantidadMaxima}, en números enteros.` };
    const nota = revisarNota(v.nota);
    if (nota) return { motivo: nota };
    return { cirugia, material, quienPone: T.QUIEN_PONE_CSV[quien] };
  }

  const nombreDeGrupo = (renglon) => {
    const nombre = limpiar(renglon.valores && renglon.valores.plantilla);
    return nombre === '' ? `#${renglon.numero}` : R.normalizarTexto(nombre);
  };

  function clasificarRenglonesPlantillas(renglones, tabla, contexto) {
    const c = exigirContexto(contexto);
    const existentes = (tabla && tabla.plantillas) || [];
    const grupos = new Map(); // grupo → { cirugia, numeroCirugia, materiales: Map(materialId → número) }
    const clasificados = (renglones || []).map((renglon) => {
      const valores = Object.assign({}, renglon.valores);
      const grupo = nombreDeGrupo(renglon);
      const salida = (estado, motivo, datos) => Object.assign({ numero: renglon.numero, valores, estado, motivo, grupo }, datos ? { datos } : {});
      const leido = revisarCampos(renglon, c);
      if (leido.motivo) return salida('conError', leido.motivo);
      const nombre = limpiar(valores.plantilla);
      const existente = existentes.find((p) => mismoNombre(p.nombre, nombre));
      if (existente) return salida('yaExiste', `Ya hay una plantilla "${existente.nombre}" en el hospital: cámbiela en la tabla.`);
      if (!grupos.has(grupo)) grupos.set(grupo, { cirugia: leido.cirugia, numero: renglon.numero, materiales: new Map() });
      const g = grupos.get(grupo);
      if (g.cirugia.id !== leido.cirugia.id) return salida('conError', `La plantilla "${nombre}" ya va con la cirugía "${g.cirugia.nombre}" en el renglón ${g.numero}.`);
      if (g.materiales.has(leido.material.id)) return salida('yaExiste', `Repetido: el material ya está en esta plantilla, en el renglón ${g.materiales.get(leido.material.id)}.`);
      g.materiales.set(leido.material.id, renglon.numero);
      return salida('seCarga', null, {
        plantilla: nombre, cirugiaId: leido.cirugia.id, cirugia: leido.cirugia.nombre, especialidadId: leido.cirugia.especialidadId || null,
        item: { nombre: leido.material.nombre, quienPone: leido.quienPone, cantidad: Number(limpiar(valores.cantidad)), nota: limpiar(valores.nota), materialId: leido.material.id },
      });
    });
    // Fila G: una plantilla a medias es un protocolo incompleto; se carga entera o no se carga
    const primerError = new Map();
    clasificados.forEach((x) => { if (x.estado === 'conError' && !primerError.has(x.grupo)) primerError.set(x.grupo, x.numero); });
    return clasificados.map((x) => {
      if (x.estado !== 'seCarga' || !primerError.has(x.grupo)) return x;
      const { datos, ...resto } = x;
      return Object.assign(resto, { estado: 'conError', motivo: `La plantilla "${datos.plantilla}" no se carga: corrija el renglón ${primerError.get(x.grupo)}.` });
    });
  }

  // cirugias (opcional): las del hospital, para decir la especialidad de un grupo que no se carga si su cirugía existe.
  function agruparCarga(clasificados, cirugias) {
    const grupos = new Map();
    (clasificados || []).forEach((x) => {
      if (!grupos.has(x.grupo)) {
        grupos.set(x.grupo, { grupo: x.grupo, nombre: limpiar(x.valores.plantilla), cirugia: limpiar(x.valores.cirugia), especialidadId: null, renglones: [], seCarga: false, materiales: 0 });
      }
      const g = grupos.get(x.grupo);
      g.renglones.push(x);
      if (x.estado === 'seCarga') {
        Object.assign(g, { seCarga: true, materiales: g.materiales + 1, cirugia: x.datos.cirugia, especialidadId: x.datos.especialidadId });
      }
    });
    return [...grupos.values()].map((g) => {
      if (g.especialidadId || !cirugias) return g;
      const cirugia = buscarEnHospital(cirugias, g.cirugia);
      return cirugia ? Object.assign(g, { cirugia: cirugia.nombre, especialidadId: cirugia.especialidadId || null }) : g;
    });
  }

  function confirmarCargaPlantillas(tabla, clasificados, firma, contexto) {
    const c = exigirContexto(contexto);
    exigirFirma(firma);
    const grupos = agruparCarga(clasificados).filter((g) => g.seCarga);
    if (grupos.length === 0) throw new Error('No hay plantillas válidas para cargar');
    let nueva = copiarTabla(tabla);
    const cargadas = grupos.map((g) => {
      const filas = g.renglones.filter((x) => x.estado === 'seCarga');
      const datos = { nombre: filas[0].datos.plantilla, cirugiaId: filas[0].datos.cirugiaId, items: filas.map((x) => x.datos.item) };
      exigirValida(datos, nueva, c);
      const plantilla = Object.assign({ id: crearIdSiguiente(nueva.plantillas, c.hospitalId) }, armarContenido(datos, c, firma));
      nueva = { plantillas: [...nueva.plantillas, plantilla], historial: nueva.historial };
      return plantilla;
    });
    const detalle = cargadas.map((p, i) => `${p.nombre} con ${i === 0 ? contarCon(p.items.length, 'material', 'materiales') : p.items.length}`).join(', ');
    nueva.historial = [...nueva.historial, crearEntrada(`Carga desde CSV: ${contarCon(cargadas.length, 'plantilla', 'plantillas')} (${detalle})`, firma)];
    return { tabla: nueva, cargadas: cargadas.length };
  }

  // ---------- En la hoja del paciente (D-75, §12.7): qué se ofrece y dónde ----------
  const conNivel = (p, nivel) => Object.assign({}, p, { nivel });

  function esDeEstaCirugia(p, paciente) {
    if (p.cirugiaId && paciente.cirugiaId) return p.cirugiaId === paciente.cirugiaId;
    return mismoNombre(p.cirugia, paciente.cirugia);
  }

  function armarOfertaPlantillas(entrada) {
    const e = entrada || {};
    if (estaVacio(e.especialidadId)) throw new Error('Falta la especialidad de la lista para ofrecer plantillas');
    const paciente = e.paciente || {};
    const oferta = { deEstaCirugia: { lista: [], hospital: [] }, buscables: [] };
    (e.deLaLista || []).forEach((p) => {
      if (mismoNombre(p.cirugia, paciente.cirugia)) oferta.deEstaCirugia.lista.push(conNivel(p, 'lista'));
      else oferta.buscables.push(conNivel(p, 'lista'));
    });
    (e.delHospital || []).forEach((p) => {
      if (!p.cirugiaId || derivarEspecialidad(p, e.cirugias) !== e.especialidadId) return; // nunca: sin vínculo u otra especialidad
      if (esDeEstaCirugia(p, paciente)) oferta.deEstaCirugia.hospital.push(conNivel(p, 'hospital'));
      else oferta.buscables.push(conNivel(p, 'hospital'));
    });
    return oferta;
  }

  const textoDeBusqueda = (p) => `${p.nombre} ${p.cirugia}`;

  function buscarPlantillas(buscables, texto, max = 8) {
    return C.buscarPorPalabras(buscables || [], texto, textoDeBusqueda, max);
  }

  // ---------- En Tablas › Plantillas por cirugía: filtrar y contar ----------
  function filtrarPlantillas(plantillas, cirugias, filtros, especialidades) {
    const f = filtros || {};
    const especialidadId = f.especialidadId || TODAS;
    if (especialidadId !== TODAS && !(esObjetoPlano(especialidades) && Object.hasOwn(especialidades, especialidadId))) {
      throw new Error(`La especialidad «${especialidadId}» no existe`);
    }
    const cirugiaId = f.cirugiaId || TODAS;
    let lista = (plantillas || []).filter((p) => (especialidadId === TODAS || derivarEspecialidad(p, cirugias) === especialidadId)
      && (cirugiaId === TODAS || p.cirugiaId === cirugiaId));
    if (!estaVacio(f.texto)) {
      const encontradas = new Set(C.buscarPorPalabras(lista, f.texto, textoDeBusqueda, lista.length).resultados);
      lista = lista.filter((p) => encontradas.has(p));
    }
    return [...lista].sort(porNombre);
  }

  function contarPorEspecialidad(plantillas, cirugias, especialidades) {
    const cuenta = Object.assign({ todas: (plantillas || []).length }, Object.fromEntries(Object.keys(especialidades || {}).map((id) => [id, 0])));
    (plantillas || []).forEach((p) => {
      const id = derivarEspecialidad(p, cirugias);
      if (id && Object.hasOwn(cuenta, id) && id !== TODAS) cuenta[id] += 1;
    });
    return cuenta;
  }

  // loop_034 (DISENO_CAMBIOS_DE_FLUJO.md §7.5; D-112): las especialidades de las listas del hospital (catálogo y creadas),
  // sin repetir, en el orden del catálogo de especialidades. El filtro de «Plantillas por cirugía» muestra solo estas.
  function listarEspecialidadesDelHospital(definiciones, hospitalId, especialidades) {
    const usadas = new Set((definiciones || []).filter((d) => d && d.hospitalId === hospitalId).map((d) => d.especialidadId));
    return Object.keys(especialidades || {}).filter((id) => usadas.has(id));
  }

  function listarCirugiasConPlantillas(plantillas, cirugias, especialidadId) {
    const cuentas = new Map();
    (plantillas || []).forEach((p) => {
      const cirugia = buscarPorId(cirugias, p.cirugiaId);
      if (!cirugia || (especialidadId !== TODAS && cirugia.especialidadId !== especialidadId)) return;
      const previa = cuentas.get(cirugia.id) || { id: cirugia.id, nombre: cirugia.nombre, cuenta: 0 };
      cuentas.set(cirugia.id, Object.assign(previa, { cuenta: previa.cuenta + 1 }));
    });
    return [...cuentas.values()].sort(porNombre);
  }

  // El filtro «Cirugía» vale solo si esa cirugía sigue entre las que tienen plantillas (en la especialidad elegida); si no
  // (se eliminó su última plantilla, o cambió la especialidad), vuelve a «todas»: el desplegable y la tabla dicen lo mismo.
  function resolverFiltroCirugia(cirugiaId, plantillas, cirugias, especialidadId) {
    if (typeof cirugiaId !== 'string' || cirugiaId === TODAS) return TODAS;
    return listarCirugiasConPlantillas(plantillas, cirugias, especialidadId).some((c) => c.id === cirugiaId) ? cirugiaId : TODAS;
  }

  // ---------- Lo que se lee del guardado (claves propias, nada heredado) ----------
  function tieneClavesPeligrosas(valor) {
    if (Array.isArray(valor)) return valor.some(tieneClavesPeligrosas);
    if (!esObjetoPlano(valor)) return false;
    return R.tieneClavePeligrosa(valor) || Object.values(valor).some(tieneClavesPeligrosas);
  }

  function esPlantillaHospitalValida(p) {
    if (!esObjetoPlano(p) || tieneClavesPeligrosas(p) || !M.esPlantillaValida(p)) return false;
    if (typeof p.id !== 'string' || estaVacio(p.id) || !(p.cirugiaId === null || (typeof p.cirugiaId === 'string' && !estaVacio(p.cirugiaId)))) return false;
    if (p.items.length === 0 || !p.items.every((m) => Number.isInteger(m.cantidad) && m.cantidad >= 1)) return false;
    return T.esFirmaDeTablaValida({ papel: p.papel, nombre: p.nombreFirma, cuando: p.cuando });
  }

  function sonPlantillasHospitalValidas(lista, hospitalId) {
    if (!Array.isArray(lista) || estaVacio(hospitalId)) return false;
    if (!lista.every((p) => esPlantillaHospitalValida(p) && numeroDeId(p.id, hospitalId) > 0)) return false;
    const ids = lista.map((p) => p.id);
    const nombres = lista.map((p) => R.normalizarTexto(p.nombre));
    return new Set(ids).size === ids.length && new Set(nombres).size === nombres.length;
  }

  const esHistorialValido = (historial) => Array.isArray(historial) && historial.every((e) => esObjetoPlano(e) && !R.tieneClavePeligrosa(e)
    && typeof e.que === 'string' && !estaVacio(e.que) && T.esFirmaDeTablaValida(e));

  const api = Object.freeze({
    FORMATO_CSV,
    TODAS,
    derivarEspecialidad,
    armarItemDesdeMaterial,
    validarPlantilla,
    crearPlantilla,
    modificarPlantilla,
    hayCambiosEnPlantilla,
    eliminarPlantilla,
    describirCambiosPlantilla,
    clasificarRenglonesPlantillas,
    agruparCarga,
    confirmarCargaPlantillas,
    armarOfertaPlantillas,
    buscarPlantillas,
    filtrarPlantillas,
    contarPorEspecialidad,
    listarEspecialidadesDelHospital,
    listarCirugiasConPlantillas,
    resolverFiltroCirugia,
    esPlantillaHospitalValida,
    sonPlantillasHospitalValidas,
    esHistorialValido,
  });

  raiz.QuiroPlantillas = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
