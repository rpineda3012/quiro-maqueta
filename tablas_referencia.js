'use strict';
// Tablas de referencia de loop_022 (decisiones 2 a 5 y 10; §1, §4, §5.1 y §6 de DISENO_TABLAS_REFERENCIA.md):
// materiales, cirugías, tipos de examen y motivos de suspensión. Semilla de fábrica derivada de los datos, herencia
// hospital → lista (unión), crear, modificar, borrar lo nunca usado, retirar lo usado, contar usos, clasificar lo leído
// de un CSV, permisos por papel y validación de lo que se lee del guardado.
// Regla «foto + vínculo»: cada registro guarda el texto con que se escribió y el id del elemento; nada de aquí reescribe
// un registro. Funciones puras (sin DOM ni reloj): la firma trae el «cuándo». No mutan lo que reciben.
// Navegador: globalThis.QuiroTablas; Node: module.exports.

(function iniciarModuloTablas(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const M = enNode ? require('./materiales.js') : raiz.QuiroMateriales;
  const C = enNode ? require('./buscador_cie.js') : raiz.QuiroCie;
  if (!R || !M || !C) throw new Error('tablas_referencia.js necesita reglas.js, materiales.js y buscador_cie.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const estaVacio = (valor) => String(valor === undefined || valor === null ? '' : valor).trim() === '';
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

  // loop_025 (§12.8): el formato de cada CSV es UNA fuente por tabla (FormatoCsv de lector_csv.js): de ella salen la ayuda
  // «?», la plantilla para descargar y las columnas que pide el lector (columnasCsv, derivada: ya no puede desalinearse).
  const columnaCsv = (nombre, explica, ejemplo) => Object.freeze({ nombre, obligatoria: true, explica, ejemplo });
  const formatoCsv = (archivo, columnas) => Object.freeze({ archivo, columnas: Object.freeze(columnas) });
  const UNICO = 'Hasta 120 letras; no se repite en el hospital ni en sus listas.';
  const FORMATOS_CSV = Object.freeze({
    materiales: formatoCsv('quiro_plantilla_materiales.csv', [
      columnaCsv('nombre', 'Nombre genérico, sin marcas, hasta 120 letras; no se repite en el hospital ni en sus listas.', 'Placa de compresión'),
      columnaCsv('quien_pone', 'Quién lo pone: casa comercial, hospital o paciente.', 'casa comercial')]),
    cirugias: formatoCsv('quiro_plantilla_cirugias.csv', [
      columnaCsv('nombre', `${UNICO} La especialidad se elige en pantalla al cargar en el hospital.`, 'Osteotomía de tibia')]),
    tiposExamen: formatoCsv('quiro_plantilla_tipos_de_examen.csv', [columnaCsv('nombre', UNICO, 'Nefrología')]),
    motivos: formatoCsv('quiro_plantilla_motivos.csv', [
      columnaCsv('nombre', 'Hasta 120 letras. Cada motivo cargado nace «por confirmar»: no hay columna de marca.', 'Corte de luz en el hospital')]),
  });
  const definirTabla = (tipo, titulo, prefijo, niveles) => Object.freeze({
    titulo, prefijo, niveles: Object.freeze(niveles), formatoCsv: FORMATOS_CSV[tipo], columnasCsv: Object.freeze(FORMATOS_CSV[tipo].columnas.map((c) => c.nombre)),
  });

  // Una tabla nueva = una entrada aquí + su regla de usos (contarUsos): el resto no se toca (Open/Closed).
  const TABLAS = crearMapa({
    materiales: definirTabla('materiales', 'Materiales', 'mat', ['hospital', 'lista']),
    cirugias: definirTabla('cirugias', 'Cirugías', 'cir', ['hospital', 'lista']),
    tiposExamen: definirTabla('tiposExamen', 'Tipos de examen', 'exa', ['hospital', 'lista']),
    motivos: definirTabla('motivos', 'Motivos de suspensión', 'mot', ['hospital']),
  });
  const TIPOS_DE_LISTA = Object.freeze(Object.keys(TABLAS).filter((tipo) => TABLAS[tipo].niveles.includes('lista')));
  const ESTADOS = crearMapa({ activo: 'Activo', retirado: 'Retirado' });
  const ORIGENES = crearMapa({ semilla: 'De fábrica', manual: 'Agregado a mano', csv: 'Cargado desde CSV', propuesta: 'Propuesto y aceptado' });
  const ORIGENES_NUEVOS = Object.freeze(['manual', 'csv', 'propuesta']);
  const VERSIONES_CIE = crearMapa({
    cie10: Object.freeze({ nombre: 'CIE-10', elegible: true }),
    cie11: Object.freeze({ nombre: 'CIE-11', elegible: false, nota: 'llegará más adelante' }),
  });
  const VERSION_CIE_INICIAL = 'cie10';
  const MOTIVO_SIEMPRE_OFRECIDO = 'otra';
  const MAXIMO_LETRAS_NOMBRE = 120;
  const CARACTERES_DE_CONTROL = /[\u0000-\u001f\u007f]/;
  const TRAMOS_DE_CONTROL = /[\u0000-\u001f\u007f]+/g;
  const MITAD_DE_LETRA_DOBLE = /[\ud800-\udbff]$/;
  const MOMENTO_CON_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  // En el CSV se acepta «casa comercial» además de las claves de M.QUIENES_PONEN.
  const QUIEN_PONE_CSV = crearMapa({ casa: 'casa', 'casa comercial': 'casa', hospital: 'hospital', paciente: 'paciente' });
  const PAPEL_ADMINISTRADOR = 'administrador';
  const PAPELES = Object.freeze(['postgradista', 'tratante', PAPEL_ADMINISTRADOR]);

  function exigirTipo(tipo) {
    if (!esClave(TABLAS, tipo)) throw new Error(`La tabla «${tipo}» no existe`);
    return TABLAS[tipo];
  }

  // La regla común de firma (R.esFirmaValida) más la hora: el historial de una tabla se ordena por momento.
  const esFirmaDeTablaValida = (f) => R.esFirmaValida(f) && MOMENTO_CON_HORA.test(f.cuando);

  function exigirFirma(firma) {
    if (!esFirmaDeTablaValida(firma)) throw new Error('Falta la firma: papel, nombre y cuándo');
  }

  const crearEntrada = (que, firma) => R.crearEntradaHistorial(que, firma, R.leerMomentoTexto(firma.cuando));
  const describirQuienPone = (clave) => (esClave(M.QUIENES_PONEN, clave) ? M.QUIENES_PONEN[clave].toLowerCase() : String(clave));

  // ---------- Semilla de fábrica (§1.3): se deriva de los datos, no se copia a mano ----------
  function crearTablaVacia() {
    return { elementos: [], siguiente: 1, historial: [] };
  }

  function derivarMaterialesBase(porCirugia) {
    const vistos = new Map();
    Object.values(porCirugia || {}).forEach((lista) => lista.forEach(([nombre, quienPone]) => {
      const clave = R.normalizarTexto(nombre);
      const previo = vistos.get(clave);
      if (previo && previo.quienPone !== quienPone) {
        throw new Error(`El material «${previo.nombre}» tiene dos «quién lo pone» distintos: ${previo.quienPone} y ${quienPone}`);
      }
      if (!previo) vistos.set(clave, { nombre, quienPone });
    }));
    return [...vistos.values()];
  }

  // loop_025 (§12.10): las cirugías de fábrica de cada especialidad, con su especialidad, en el orden de las especialidades
  // (traumatología primero: así sus ids son los de siempre).
  function armarCirugiasSemilla(porEspecialidad) {
    if (!esObjetoPlano(porEspecialidad) || Object.keys(porEspecialidad).length === 0) throw new Error('Faltan las cirugías de cada especialidad');
    return Object.freeze(Object.entries(porEspecialidad).flatMap(([especialidadId, nombres]) => {
      if (!Array.isArray(nombres)) throw new Error(`Las cirugías de «${especialidadId}» no son una lista`);
      return nombres.map((nombre) => {
        if (estaVacio(nombre)) throw new Error(`Hay una cirugía sin nombre en «${especialidadId}»`);
        return Object.freeze({ nombre, especialidadId });
      });
    }));
  }

  function armarSemilla(fuentes) {
    const f = fuentes || {};
    ['materialesPorCirugia', 'tiposCirugia', 'tiposExamen', 'causas'].forEach((parte) => {
      if (!f[parte]) throw new Error(`Falta «${parte}» para armar la semilla de las tablas`);
    });
    return Object.freeze({
      materiales: Object.freeze(derivarMaterialesBase(f.materialesPorCirugia)),
      // Como texto (sin especialidad, como antes de loop_025) o como { nombre, especialidadId }
      cirugias: Object.freeze(f.tiposCirugia.map((c) => (typeof c === 'string' ? c : Object.freeze(Object.assign({}, c))))),
      tiposExamen: Object.freeze([...f.tiposExamen]),
      motivos: Object.freeze(f.causas.map((c) => ({ id: c.id, nombre: c.nombre, marca: c.marca, fila: c.fila }))),
    });
  }

  const crearBase = (id, nombre, origen) => ({ id, nombre, estado: 'activo', origen, retiro: null });

  function crearTablaSemilla(tipo, valores, hospitalId) {
    const { prefijo } = TABLAS[tipo];
    const elementos = valores.map((v, i) => {
      const id = `${prefijo}-${hospitalId}-${i + 1}`;
      if (tipo === 'materiales') return Object.assign(crearBase(id, v.nombre, 'semilla'), { quienPone: v.quienPone });
      if (tipo === 'motivos') return Object.assign(crearBase(v.id, v.nombre, 'semilla'), { marca: v.marca, fijo: true, fila: v.fila });
      if (tipo === 'cirugias' && typeof v !== 'string') return Object.assign(crearBase(id, v.nombre, 'semilla'), { especialidadId: v.especialidadId });
      return crearBase(id, v, 'semilla');
    });
    // Los motivos semilla usan los ids de R.CAUSAS: el contador de los propios empieza en 1.
    return { elementos, siguiente: tipo === 'motivos' ? 1 : valores.length + 1, historial: [] };
  }

  function crearTablasIniciales(semilla, hospitalId) {
    if (estaVacio(hospitalId)) throw new Error('Falta el hospital de las tablas');
    const s = semilla || {};
    const tipos = Object.keys(TABLAS);
    if (!tipos.every((tipo) => Array.isArray(s[tipo]))) throw new Error('La semilla de las tablas está incompleta');
    const tablas = Object.fromEntries(tipos.map((tipo) => [tipo, crearTablaSemilla(tipo, s[tipo], hospitalId)]));
    return Object.assign(tablas, { versionCie: VERSION_CIE_INICIAL });
  }

  const crearTablasListaVacias = () => Object.fromEntries(TIPOS_DE_LISTA.map((tipo) => [tipo, crearTablaVacia()]));

  // ---------- Herencia hospital → lista: la unión (§1.2) ----------
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es');

  // Los motivos van en el orden del catálogo («Otra» al final, como R.CAUSAS); lo demás, por nombre.
  function resolverTabla(tipo, tablasHospital, tablasLista) {
    exigirTipo(tipo);
    const visibles = (tabla, nivel) => (tabla ? tabla.elementos.map((e) => Object.assign({}, e, { nivel })) : []);
    const ordenar = (lista) => (tipo === 'motivos' ? lista : lista.sort(porNombre));
    const delHospital = ordenar(visibles(tablasHospital && tablasHospital[tipo], 'hospital'));
    const deLaLista = TABLAS[tipo].niveles.includes('lista') ? ordenar(visibles(tablasLista && tablasLista[tipo], 'lista')) : [];
    return [...delHospital, ...deLaLista];
  }

  // loop_035 (§3.4): un elemento de la lista con «unidoA» ya está en el catálogo del hospital: no se ofrece, y lo que se
  // escribe con su nombre usa para lo nuevo el del catálogo. En lo viejo sigue nombrándose como se escribió.
  const estaUnido = (e) => typeof e.unidoA === 'string' && e.unidoA !== '';
  const listarOfrecibles = (visibles) => visibles.filter((e) => e.estado === 'activo' && !estaUnido(e));
  const buscarElemento = (visibles, id) => visibles.find((e) => e.id === id) || null;
  const mismoNombre = (a, b) => R.normalizarTexto(a) === R.normalizarTexto(b);
  const buscarPorNombre = (visibles, nombre) => visibles.find((e) => mismoNombre(e.nombre, nombre)) || null;
  const seguirUnion = (visibles, e) => (e && estaUnido(e) ? buscarElemento(visibles, e.unidoA) || e : e);

  // Lo que se ofrece para lo nuevo con ese nombre: el activo que se llama así o, si se llama así uno unido, su destino.
  function buscarOfreciblePorNombre(visibles, nombre) {
    const ofrecido = buscarPorNombre(listarOfrecibles(visibles), nombre);
    if (ofrecido) return ofrecido;
    const destino = seguirUnion(visibles, visibles.find((e) => estaUnido(e) && mismoNombre(e.nombre, nombre)) || null);
    return destino && !estaUnido(destino) && destino.estado === 'activo' ? destino : null;
  }

  // Lo que se escribe (o elige) para un registro nuevo: el texto se guarda siempre; el id, solo si es un elemento activo.
  // Así un tipo de examen escrito a mano queda como texto del registro y no entra a la tabla.
  function vincularTexto(visibles, texto) {
    const limpio = String(texto === undefined || texto === null ? '' : texto).trim();
    const elemento = buscarOfreciblePorNombre(visibles, limpio);
    return { texto: limpio, id: elemento ? elemento.id : null };
  }

  function etiquetarRegistro(texto, id, visibles) {
    const elemento = id ? buscarElemento(visibles, id) : null;
    return elemento && elemento.estado === 'retirado' ? `${texto} (retirado)` : texto;
  }

  // Lo elegido en un borrador frente a la tabla de hoy (H2 de la revisión): activo (se ofrece), retirado (ya no se
  // ofrece: se quita del borrador), libre (escrito a mano, sin vínculo) o vacío. Si hay uno activo con ese nombre, manda.
  function clasificarTextoElegido(visibles, texto) {
    if (estaVacio(texto)) return { estado: 'vacio', elemento: null };
    const activo = buscarOfreciblePorNombre(visibles || [], texto);
    if (activo) return { estado: 'activo', elemento: activo };
    const retirado = buscarPorNombre(visibles || [], texto);
    return retirado ? { estado: 'retirado', elemento: retirado } : { estado: 'libre', elemento: null };
  }

  const buscarOfrecibles = (visibles, texto, max) => C.buscarPorPalabras(listarOfrecibles(visibles), texto, (e) => e.nombre, max);

  // ---------- Validar (crear, modificar y CSV usan la misma regla del nombre: §6) ----------
  function revisarFormaNombre(nombre) {
    const limpio = String(nombre === undefined || nombre === null ? '' : nombre).trim();
    if (limpio === '') return 'Falta el nombre.';
    if (CARACTERES_DE_CONTROL.test(limpio)) return 'El nombre tiene caracteres no válidos.';
    if (limpio.length > MAXIMO_LETRAS_NOMBRE) return `El nombre pasa de ${MAXIMO_LETRAS_NOMBRE} letras.`;
    return null;
  }

  // Un nombre que la versión 4 aceptaba y la tabla no (H1 de la revisión): cada tramo de caracteres de control pasa a
  // un espacio y lo que pasa de 120 letras se recorta (sin dejar media letra doble). Dice qué se ajustó, para dejar
  // constancia. Un nombre que ya vale sale igual.
  function ajustarNombreElemento(nombre) {
    const original = String(nombre === undefined || nombre === null ? '' : nombre);
    const limpio = original.replace(TRAMOS_DE_CONTROL, ' ').trim();
    const sinCaracteresNoValidos = CARACTERES_DE_CONTROL.test(original.trim());
    const recortado = limpio.length > MAXIMO_LETRAS_NOMBRE;
    const ajustado = recortado ? limpio.slice(0, MAXIMO_LETRAS_NOMBRE).replace(MITAD_DE_LETRA_DOBLE, '').trim() : limpio;
    return { nombre: ajustado, recortado, sinCaracteresNoValidos };
  }

  const buscarChoque = (nombre, choques, idPropio) => (choques || []).find((e) => e.id !== idPropio && mismoNombre(e.nombre, nombre)) || null;

  // opciones (loop_025) = { especialidades }: solo al crear o cargar una cirugía del HOSPITAL, que lleva su especialidad
  // (la de la lista es la de su lista y no se pregunta).
  const pideEspecialidad = (tipo, opciones) => tipo === 'cirugias' && Boolean(opciones && opciones.especialidades);

  function validarElemento(tipo, datos, choques, idPropio, opciones) {
    exigirTipo(tipo);
    const d = datos || {};
    const errores = {};
    const forma = revisarFormaNombre(d.nombre);
    const choque = forma ? null : buscarChoque(d.nombre, choques, idPropio);
    if (forma) errores.nombre = forma;
    else if (choque && choque.estado === 'retirado') errores.nombre = 'Está retirado: reactívelo en vez de crearlo.';
    else if (choque) errores.nombre = `Ya está en la tabla como «${choque.nombre}».`;
    if (tipo === 'materiales' && !esClave(M.QUIENES_PONEN, d.quienPone)) errores.quienPone = 'Elija quién lo pone: casa comercial, hospital o paciente.';
    if (tipo === 'motivos' && d.marca !== undefined && !esClave(R.MARCAS, d.marca)) errores.marca = 'Elija la marca: evitable, no evitable o por confirmar.';
    if (pideEspecialidad(tipo, opciones) && !esClave(opciones.especialidades, d.especialidadId)) errores.especialidadId = 'Elija la especialidad.';
    return Object.keys(errores).length ? errores : null;
  }

  function exigirValido(tipo, datos, choques, idPropio, opciones) {
    const errores = validarElemento(tipo, datos, choques, idPropio, opciones);
    if (errores) throw new Error(Object.values(errores).join(' '));
  }

  // ---------- Cambiar (cada cambio, una entrada firmada en el historial de la tabla) ----------
  const copiarTabla = (tabla) => ({ elementos: [...tabla.elementos], siguiente: tabla.siguiente, historial: [...tabla.historial] });

  // Un elemento nuevo; un motivo nuevo nace «por confirmar» y no fijo (decisión 4), aunque se pida otra marca.
  function crearElementoNuevo(tabla, tipo, nivelId, datos, origen) {
    const id = `${TABLAS[tipo].prefijo}-${nivelId}-${tabla.siguiente}`;
    const base = crearBase(id, String(datos.nombre).trim(), origen);
    if (tipo === 'materiales') return Object.assign(base, { quienPone: datos.quienPone });
    if (tipo === 'motivos') return Object.assign(base, { marca: 'porConfirmar', fijo: false, fila: null });
    if (tipo === 'cirugias' && datos.especialidadId !== undefined) return Object.assign(base, { especialidadId: datos.especialidadId });
    return base;
  }

  const describirCreacion = (tipo, elemento, origen, opciones) => {
    let detalle = tipo === 'materiales' ? ` (lo pone: ${describirQuienPone(elemento.quienPone)})` : '';
    if (pideEspecialidad(tipo, opciones)) detalle = ` (especialidad: ${opciones.especialidades[elemento.especialidadId]})`;
    return origen === 'propuesta' ? `Se aceptó ${PROPUESTO_POR_TIPO[tipo]} «${elemento.nombre}»${detalle}` : `Se creó «${elemento.nombre}»${detalle}`;
  };
  // loop_035 (§3.4): el catálogo del hospital acepta también cirugías y tipos de examen propuestos por una lista
  const PROPUESTO_POR_TIPO = crearMapa({ materiales: 'el material propuesto', cirugias: 'la cirugía propuesta', tiposExamen: 'el tipo de examen propuesto',
    motivos: 'el motivo propuesto' });

  function exigirAlta(tipo, nivelId, firma, origen) {
    exigirTipo(tipo);
    if (estaVacio(nivelId)) throw new Error('Falta el nivel (hospital o lista) del elemento');
    if (!ORIGENES_NUEVOS.includes(origen)) throw new Error(`El origen «${origen}» no vale para un elemento nuevo`);
    exigirFirma(firma);
  }

  function agregarElemento(tabla, tipo, nivelId, datos, firma, origen, opciones) {
    exigirAlta(tipo, nivelId, firma, origen);
    exigirValido(tipo, datos, tabla.elementos, undefined, opciones);
    const nueva = copiarTabla(tabla);
    const elemento = crearElementoNuevo(nueva, tipo, nivelId, datos, origen);
    nueva.elementos.push(elemento);
    nueva.siguiente += 1;
    nueva.historial.push(crearEntrada(describirCreacion(tipo, elemento, origen, opciones), firma));
    return { tabla: nueva, elemento };
  }

  function exigirElemento(tabla, id) {
    const indice = tabla.elementos.findIndex((e) => e.id === id);
    if (indice === -1) throw new Error(`El elemento ${id} no está en la tabla`);
    return indice;
  }

  const reemplazarElemento = (tabla, indice, elemento, entrada) => {
    const nueva = copiarTabla(tabla);
    nueva.elementos[indice] = elemento;
    nueva.historial.push(entrada);
    return nueva;
  };

  // Un motivo de fábrica no cambia nombre ni marca; la marca de un motivo propio, solo mientras nadie lo usó: si no,
  // se retira y se crea otro (decisión 4: ninguna cifra vieja de la Medición se mueve).
  function exigirCambioDeMotivo(actual, cambios, usos) {
    const cambiaNombre = cambios.nombre !== undefined && cambios.nombre !== actual.nombre;
    const cambiaMarca = cambios.marca !== undefined && cambios.marca !== actual.marca;
    if (actual.fijo && (cambiaNombre || cambiaMarca)) throw new Error('Un motivo de fábrica no cambia de nombre ni de marca: retírelo y cree otro');
    if (cambiaMarca && usos && usos.total > 0) throw new Error('Este motivo ya se usó: su marca no cambia; retírelo y cree otro con la marca nueva');
  }

  function modificarElemento(tabla, tipo, id, cambios, firma, usos) {
    exigirTipo(tipo);
    exigirFirma(firma);
    const indice = exigirElemento(tabla, id);
    const actual = tabla.elementos[indice];
    const c = cambios || {};
    if (tipo === 'motivos') exigirCambioDeMotivo(actual, c, usos);
    const nombre = c.nombre === undefined ? actual.nombre : String(c.nombre).trim();
    const partes = [];
    if (nombre !== actual.nombre) partes.push(`«${actual.nombre}» pasó a llamarse «${nombre}»`);
    if (tipo === 'materiales' && c.quienPone !== undefined && c.quienPone !== actual.quienPone) {
      partes.push(`quién lo pone: ${describirQuienPone(actual.quienPone)} → ${describirQuienPone(c.quienPone)}`);
    }
    if (tipo === 'motivos' && c.marca !== undefined && c.marca !== actual.marca) partes.push(`marca de «${actual.nombre}»: ${R.MARCAS[actual.marca]} → ${R.MARCAS[c.marca] || c.marca}`);
    if (partes.length === 0) throw new Error('No hay cambios que guardar');
    const despues = Object.assign({}, actual, { nombre },
      tipo === 'materiales' && c.quienPone !== undefined ? { quienPone: c.quienPone } : {},
      tipo === 'motivos' && c.marca !== undefined ? { marca: c.marca } : {});
    exigirValido(tipo, despues, tabla.elementos, id);
    return reemplazarElemento(tabla, indice, despues, crearEntrada(partes.join('; '), firma));
  }

  function borrarElemento(tabla, id, usos, firma) {
    exigirFirma(firma);
    const indice = exigirElemento(tabla, id);
    const elemento = tabla.elementos[indice];
    if (elemento.fijo) throw new Error('Un motivo de fábrica no se borra: retírelo');
    if (!usos || usos.total > 0) throw new Error(`«${elemento.nombre}» ya se usó: no se borra, retírelo`);
    const nueva = copiarTabla(tabla);
    nueva.elementos.splice(indice, 1);
    nueva.historial.push(crearEntrada(`Se borró «${elemento.nombre}» (nunca se usó)`, firma));
    return { tabla: nueva, quitado: { elemento, indice } };
  }

  function deshacerBorrar(tabla, quitado, firma) {
    exigirFirma(firma);
    if (!quitado || !quitado.elemento) throw new Error('No hay un elemento borrado que devolver');
    if (tabla.elementos.some((e) => e.id === quitado.elemento.id)) throw new Error(`El elemento ${quitado.elemento.id} ya está en la tabla`);
    const nueva = copiarTabla(tabla);
    nueva.elementos.splice(Math.min(quitado.indice, nueva.elementos.length), 0, quitado.elemento);
    nueva.historial.push(crearEntrada(`Se deshizo el borrado de «${quitado.elemento.nombre}»`, firma));
    return nueva;
  }

  function retirarElemento(tabla, id, firma) {
    exigirFirma(firma);
    const indice = exigirElemento(tabla, id);
    const actual = tabla.elementos[indice];
    if (actual.id === MOTIVO_SIEMPRE_OFRECIDO && actual.fijo) throw new Error('El motivo «Otra» se ofrece siempre: no se retira');
    if (actual.estado === 'retirado') throw new Error(`«${actual.nombre}» ya está retirado`);
    const despues = Object.assign({}, actual, { estado: 'retirado', retiro: { papel: firma.papel, nombre: firma.nombre, cuando: firma.cuando } });
    return reemplazarElemento(tabla, indice, despues, crearEntrada(`Se retiró «${actual.nombre}»`, firma));
  }

  function reactivarElemento(tabla, id, firma) {
    exigirFirma(firma);
    const indice = exigirElemento(tabla, id);
    const actual = tabla.elementos[indice];
    if (actual.estado === 'activo') throw new Error(`«${actual.nombre}» ya está activo`);
    return reemplazarElemento(tabla, indice, Object.assign({}, actual, { estado: 'activo', retiro: null }), crearEntrada(`Se reactivó «${actual.nombre}»`, firma));
  }

  // ---------- Usos (decisión 3: la pantalla dice cuántos registros lo usan antes de retirar) ----------
  // alcance = { listas: [registro de lista], plantillasHospital: [plantilla] }. Un elemento del hospital se cuenta en
  // todas las listas de ese hospital; uno de la lista, solo en ella: eso lo decide quien arma el alcance.
  const renglonesDe = (p) => (p.materiales && p.materiales.hoja && Array.isArray(p.materiales.hoja.items) ? p.materiales.hoja.items : []);
  const autorizacionesDe = (p) => (p.chequeo && Array.isArray(p.chequeo.autorizaciones) ? p.chequeo.autorizaciones : []);
  const USOS_POR_PACIENTE = crearMapa({
    materiales: (p, id) => ({ renglones: renglonesDe(p).filter((m) => m.materialId === id).length }),
    cirugias: (p, id) => ({ cirugia: p.cirugiaId === id ? 1 : 0 }),
    tiposExamen: (p, id) => ({ autorizaciones: autorizacionesDe(p).filter((a) => a.tipoId === id).length }),
    motivos: (p, id) => ({ fechas: (p.fechasCerradas || []).filter((f) => f.causa === id).length }),
  });

  function contarUsos(tipo, id, alcance) {
    exigirTipo(tipo);
    const a = alcance || {};
    const cuenta = { total: 0, pacientes: 0, renglones: 0, plantillas: 0, fechas: 0, autorizaciones: 0 };
    (a.listas || []).forEach((lista) => (lista.pacientes || []).forEach((p) => {
      const usos = USOS_POR_PACIENTE[tipo](p, id);
      const suma = Object.values(usos).reduce((x, y) => x + y, 0);
      if (suma === 0) return;
      cuenta.pacientes += 1;
      cuenta.renglones += usos.renglones || 0;
      cuenta.fechas += usos.fechas || 0;
      cuenta.autorizaciones += usos.autorizaciones || 0;
      cuenta.total += suma;
    }));
    if (tipo === 'materiales') {
      const plantillas = [...(a.listas || []).flatMap((l) => l.plantillas || []), ...(a.plantillasHospital || [])];
      cuenta.plantillas = plantillas.reduce((n, pl) => n + (pl.items || []).filter((m) => m.materialId === id).length, 0);
      cuenta.total += cuenta.plantillas;
    }
    // loop_025: una plantilla del hospital guarda el vínculo con su cirugía (las de la lista van solo por texto)
    if (tipo === 'cirugias') {
      cuenta.plantillas = (a.plantillasHospital || []).filter((pl) => pl.cirugiaId === id).length;
      cuenta.total += cuenta.plantillas;
    }
    return cuenta;
  }

  // ---------- CSV: clasificar lo leído (matriz cerrada del §6) y confirmar la carga ----------
  function clasificarRenglon(tipo, renglon, choques, vistos, opciones) {
    const valores = renglon.valores || {};
    const conError = (motivo) => ({ numero: renglon.numero, valores, estado: 'conError', motivo });
    const yaExiste = (motivo) => ({ numero: renglon.numero, valores, estado: 'yaExiste', motivo });
    if (renglon.error) return conError(renglon.error);
    const forma = revisarFormaNombre(valores.nombre);
    if (forma) return conError(forma);
    const nombre = String(valores.nombre).trim();
    const quien = R.normalizarTexto(valores.quien_pone).replace(/\s+/g, ' ');
    if (tipo === 'materiales' && !esClave(QUIEN_PONE_CSV, quien)) return conError(`"${valores.quien_pone}" no vale: escriba casa comercial, hospital o paciente.`);
    const choque = buscarChoque(nombre, choques);
    if (choque && choque.estado === 'retirado') return yaExiste('Está retirado: reactívelo en vez de cargarlo.');
    if (choque) return yaExiste(`Ya está en la tabla como "${choque.nombre}".`);
    const previo = vistos.get(R.normalizarTexto(nombre));
    if (previo) return yaExiste(`Repetido: ya está en el renglón ${previo}.`);
    vistos.set(R.normalizarTexto(nombre), renglon.numero);
    const datos = tipo === 'materiales' ? { nombre, quienPone: QUIEN_PONE_CSV[quien] } : { nombre };
    // loop_025: la especialidad de las cirugías del hospital se elige en pantalla (el CSV no la trae)
    if (tipo === 'cirugias' && opciones && opciones.especialidadId !== undefined) datos.especialidadId = opciones.especialidadId;
    return { numero: renglon.numero, valores, estado: 'seCarga', motivo: null, datos };
  }

  // opciones (loop_025) = { especialidadId } al cargar cirugías en el hospital.
  function clasificarRenglonesCsv(tipo, renglones, choques, opciones) {
    exigirTipo(tipo);
    const vistos = new Map();
    return (renglones || []).map((r) => clasificarRenglon(tipo, r, choques, vistos, opciones));
  }

  // opciones (loop_025) = { especialidades }: con ellas, cada cirugía cargada tiene que traer una especialidad conocida.
  function confirmarCarga(tabla, tipo, nivelId, clasificados, firma, opciones) {
    exigirAlta(tipo, nivelId, firma, 'csv');
    const validos = (clasificados || []).filter((c) => c.estado === 'seCarga');
    if (validos.length === 0) throw new Error('No hay renglones válidos para cargar');
    const nueva = copiarTabla(tabla);
    const cargados = validos.map((c) => {
      exigirValido(tipo, c.datos, nueva.elementos, undefined, opciones);
      const elemento = crearElementoNuevo(nueva, tipo, nivelId, c.datos, 'csv');
      nueva.elementos.push(elemento);
      nueva.siguiente += 1;
      return elemento;
    });
    const cuantos = cargados.length === 1 ? '1 elemento' : `${cargados.length} elementos`;
    nueva.historial.push(crearEntrada(`Carga desde CSV: ${cuantos} (${cargados.map((e) => e.nombre).join(', ')})`, firma));
    return { tabla: nueva, cargados: cargados.length };
  }

  // ---------- Permisos (§4; decisión 2 reinterpretada y precisiones del Director) ----------
  // quien = ctx.obtenerQuien() de app.js. opciones = { nombreTitular, nombreHospital }.
  // Solo el tratante titular edita las tablas de la lista (tampoco la responsable de una autogestionada). Lo del hospital:
  // quien lo administra, o el titular desde la lista si el hospital no adoptó QUIRO. loop_035, tanda 2d (§2.6; D-106): el
  // interruptor de la maqueta se quitó (una clave suya que llegue se ignora).
  // loop_035 (§3.2, D-113 (2) y (4)): quien administra el hospital de la lista (quien.hospitalId) edita lo del hospital y
  // nada de la lista; con la lista bajo el hospital (convenio y lista confirmada) nadie edita sus tablas propias, también
  // el titular propone y lo propuesto lo resuelve el administrador en su cola. Falla cerrado: sin el papel, sin hospital.
  const MOTIVO_OTRO_HOSPITAL = 'Usted administra otro hospital: este no.';
  const MOTIVO_LISTA_ADMINISTRADOR = 'Las tablas de cada lista no se muestran al administrador: el catálogo es del hospital.';

  function calcularPermisosAdministrador(quien) {
    const suyo = !estaVacio(quien.hospitalId) && quien.administraHospitalId === quien.hospitalId;
    return {
      editarLista: false,
      editarHospital: suyo,
      proponerMaterial: false,
      resolverPropuesto: false,
      motivoLista: suyo ? MOTIVO_LISTA_ADMINISTRADOR : MOTIVO_OTRO_HOSPITAL,
      motivoHospital: suyo ? null : MOTIVO_OTRO_HOSPITAL,
    };
  }

  function calcularPermisosTablas(quien, opciones) {
    if (!quien || !PAPELES.includes(quien.papel)) throw new Error(`El papel «${quien ? quien.papel : ''}» no existe`);
    if (quien.papel === PAPEL_ADMINISTRADOR) return calcularPermisosAdministrador(quien);
    const o = opciones || {};
    const titular = estaVacio(o.nombreTitular) ? 'el tratante titular' : o.nombreTitular;
    const hospital = estaVacio(o.nombreHospital) ? 'el hospital' : o.nombreHospital;
    const soloMirar = Boolean(quien.soloMirar);
    const bajoHospital = Boolean(quien.listaBajoHospital);
    const editarLista = !soloMirar && !bajoHospital && Boolean(quien.esTitular);
    const editarHospital = !quien.hospitalAdopto && !soloMirar && Boolean(quien.esTitular);
    let motivoLista = null;
    // loop_031 (§6.4): solo lectura por cobertura trae su propio motivo
    const motivoSoloMirar = quien.motivoSoloMirar || 'La lista está solo para mirar: nadie cambia sus tablas hasta que alguien la reciba.';
    if (soloMirar) motivoLista = motivoSoloMirar;
    else if (bajoHospital) motivoLista = `Las tablas las mantiene ${hospital}: usted las usa igual. Si falta un material, escríbalo en la hoja: queda propuesto a quien administra el hospital.`;
    else if (!editarLista) motivoLista = `Las edita ${titular}. Si falta un material, escríbalo en la hoja: queda propuesto.`;
    let motivoHospital = null;
    if (!editarHospital) {
      if (quien.hospitalAdopto) motivoHospital = 'Lo del hospital lo cambia quien administra QUIRO por el hospital.';
      else if (soloMirar) motivoHospital = motivoSoloMirar;
      else motivoHospital = `Lo del hospital lo edita ${titular} desde la lista, porque este hospital no adoptó QUIRO.`;
    }
    return {
      editarLista,
      editarHospital,
      proponerMaterial: !soloMirar && (bajoHospital || !quien.esTitular),
      resolverPropuesto: bajoHospital ? false : editarLista,
      motivoLista,
      motivoHospital,
    };
  }

  // ---------- Paso 3: piezas puras de la pantalla «Tablas de referencia» ----------
  // Choque de nombres (§6): el hospital y las listas dadas (en la lista, ella; en el hospital, cada lista del hospital).
  function armarChoques(tipo, tablasHospital, tablasDeListas) {
    exigirTipo(tipo);
    const deListas = TABLAS[tipo].niveles.includes('lista') ? (tablasDeListas || []).flatMap((t) => resolverTabla(tipo, null, t)) : [];
    return [...resolverTabla(tipo, tablasHospital, null), ...deListas];
  }

  const FILTROS_ESTADO = crearMapa({ activos: 'Activos', retirados: 'Retirados', todos: 'Todos' });
  const FILTRAR = crearMapa({ activos: (e) => e.estado === 'activo', retirados: (e) => e.estado === 'retirado', todos: () => true });

  function filtrarPorEstado(visibles, filtro) {
    if (!esClave(FILTRAR, filtro)) throw new Error(`El filtro «${filtro}» no existe`);
    return visibles.filter(FILTRAR[filtro]);
  }

  // loop_025 (D-75): lo que ofrece una lista de una especialidad. Las cirugías de la lista son de su especialidad; las del
  // hospital, de la suya (una sin especialidad no se ofrece en ninguna).
  function filtrarPorEspecialidad(visibles, especialidadId) {
    if (estaVacio(especialidadId)) throw new Error('Falta la especialidad para filtrar');
    return (visibles || []).filter((e) => e.nivel === 'lista' || e.especialidadId === especialidadId);
  }

  // loop_025 (§12.9): por qué una fila no tiene acciones, dicho en la columna «Acciones» (matriz cerrada; gana la primera).
  // contexto = { quien, nombreTitular, nombreHospital }. loop_035, tanda 2d (§2.6, §3.2; D-106, D-113 (2)): sin el
  // interruptor; filas del administrador y de la lista bajo el hospital.
  function describirPorQueNoSeEdita(elemento, acciones, contexto) {
    if (!elemento || estaVacio(elemento.id)) throw new Error('Falta el elemento de la tabla');
    if (!esObjetoPlano(acciones)) throw new Error('Faltan las acciones del elemento');
    if (acciones.modificar || acciones.retirar || acciones.reactivar || acciones.borrar) return null;
    const c = contexto || {};
    const q = c.quien || {};
    const titular = estaVacio(c.nombreTitular) ? 'el tratante titular' : c.nombreTitular;
    const hospital = estaVacio(c.nombreHospital) ? 'el hospital' : c.nombreHospital;
    const esAdministrador = q.papel === PAPEL_ADMINISTRADOR;
    if (!esAdministrador && q.soloMirar) return q.motivoSoloMirar ? 'Lista en solo lectura.' : 'Lista solo para mirar.';
    if (elemento.nivel === 'lista') {
      if (esAdministrador) return MOTIVO_LISTA_ADMINISTRADOR;
      if (q.listaBajoHospital) return `Queda en la cola de quien administra ${hospital}.`;
      if (!q.esTitular) return `Lo edita ${titular}.`;
      return null;
    }
    const editaHospital = esAdministrador ? !estaVacio(q.hospitalId) && q.administraHospitalId === q.hospitalId : !q.hospitalAdopto && Boolean(q.esTitular);
    if (!editaHospital) {
      if (esAdministrador) return MOTIVO_OTRO_HOSPITAL;
      if (!q.hospitalAdopto) return `Lo edita ${titular} desde la lista.`;
      return 'Lo cambia quien administra QUIRO por el hospital.';
    }
    if (elemento.fijo && elemento.id === MOTIVO_SIEMPRE_OFRECIDO) return 'Viene con QUIRO y se ofrece siempre.';
    return null;
  }

  // Para describir lo viejo (fechas cerradas, Medición): el nombre de lo retirado lleva «(retirado)».
  const etiquetarElementos = (visibles) => visibles.map((e) => Object.assign({}, e, { nombre: etiquetarRegistro(e.nombre, e.id, visibles) }));

  const contarCon = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
  const DETALLE_USOS = crearMapa({
    materiales: (u) => [u.renglones ? `${contarCon(u.renglones, 'renglón', 'renglones')} de ${contarCon(u.pacientes, 'paciente', 'pacientes')}` : null,
      u.plantillas ? contarCon(u.plantillas, 'plantilla', 'plantillas') : null],
    cirugias: (u) => [u.pacientes || !u.plantillas ? contarCon(u.pacientes, 'paciente', 'pacientes') : null,
      u.plantillas ? contarCon(u.plantillas, 'plantilla', 'plantillas') : null],
    tiposExamen: (u) => [`${contarCon(u.autorizaciones, 'autorización', 'autorizaciones')} de ${contarCon(u.pacientes, 'paciente', 'pacientes')}`],
    motivos: (u) => [`${contarCon(u.fechas, 'fecha cerrada', 'fechas cerradas')} de ${contarCon(u.pacientes, 'paciente', 'pacientes')}`],
  });

  function describirUsos(tipo, usos) {
    exigirTipo(tipo);
    if (!usos || !usos.total) return 'Ningún registro lo usa.';
    const detalle = DETALLE_USOS[tipo](usos).filter(Boolean).join(', ');
    return `${usos.total === 1 ? 'Lo usa' : 'Lo usan'} ${contarCon(usos.total, 'registro', 'registros')} (${detalle}).`;
  }

  // Qué se dibuja en cada fila: lo que el papel no puede, no se dibuja (§4).
  function calcularAccionesElemento(tipo, elemento, permisos, usos) {
    exigirTipo(tipo);
    if (!elemento || estaVacio(elemento.id)) throw new Error('Falta el elemento de la tabla');
    if (!usos || !Number.isInteger(usos.total)) throw new Error('Faltan los usos del elemento');
    const p = permisos || {};
    const editable = elemento.nivel === 'hospital' ? Boolean(p.editarHospital) : Boolean(p.editarLista);
    const fijo = Boolean(elemento.fijo);
    const siempreOfrecido = fijo && elemento.id === MOTIVO_SIEMPRE_OFRECIDO;
    return {
      modificar: editable && !fijo,
      retirar: editable && elemento.estado === 'activo' && !siempreOfrecido,
      reactivar: editable && elemento.estado === 'retirado',
      borrar: editable && !fijo && usos.total === 0,
      marcaEditable: editable && tipo === 'motivos' && !fijo && usos.total === 0,
    };
  }

  function listarNivelesEditables(tipo, permisos) {
    const p = permisos || {};
    const puede = { lista: Boolean(p.editarLista), hospital: Boolean(p.editarHospital) };
    const niveles = exigirTipo(tipo).niveles;
    // La lista primero: es lo que el titular edita a diario; el hospital afecta a todas sus listas.
    return ['lista', 'hospital'].filter((nivel) => niveles.includes(nivel) && puede[nivel]);
  }

  function unirHistoriales(tipo, tablasHospital, tablasLista) {
    exigirTipo(tipo);
    // orden: el lugar en su historial; con el mismo «cuándo» (dos cambios en un segundo), el último hecho va primero.
    const de = (tablas, nivel) => (tablas && tablas[tipo] ? tablas[tipo].historial.map((e, orden) => ({ nivel, orden, entrada: e })) : []);
    const lista = TABLAS[tipo].niveles.includes('lista') ? de(tablasLista, 'lista') : [];
    return [...de(tablasHospital, 'hospital'), ...lista]
      .sort((a, b) => b.entrada.cuando.localeCompare(a.entrada.cuando) || b.orden - a.orden)
      .map(({ nivel, entrada }) => Object.assign({ nivel }, entrada));
  }

  // ---------- Lo que se lee del guardado (H2 de loop_016: claves propias, nada heredado) ----------
  const { tieneClavePeligrosa } = R;
  const esEntradaValida = (e) => esFirmaDeTablaValida(e) && typeof e.que === 'string' && !estaVacio(e.que) && !tieneClavePeligrosa(e);
  const esEnteroONulo = (v) => v === null || Number.isInteger(v);

  // loop_035 (§3.4, §8.3): unidoA, si está, es el id de un elemento del mismo tipo de tabla (y, con los ids del hospital,
  // uno que existe en él: G12 del guardado 9).
  function esUnionValida(e, tipo, idsHospital) {
    if (!Object.hasOwn(e, 'unidoA') || e.unidoA === undefined) return true;
    if (typeof e.unidoA !== 'string' || estaVacio(e.unidoA) || !e.unidoA.startsWith(`${TABLAS[tipo].prefijo}-`)) return false;
    return !idsHospital || idsHospital.includes(e.unidoA);
  }

  function esElementoValido(e, tipo, idsHospital) {
    if (!esObjetoPlano(e) || tieneClavePeligrosa(e) || typeof e.id !== 'string' || estaVacio(e.id) || typeof e.nombre !== 'string' || estaVacio(e.nombre)) return false;
    if (!esClave(ESTADOS, e.estado) || !esClave(ORIGENES, e.origen) || !esUnionValida(e, tipo, idsHospital)) return false;
    if (e.estado === 'retirado' ? !esFirmaDeTablaValida(e.retiro) : e.retiro !== null) return false;
    if (tipo === 'materiales') return esClave(M.QUIENES_PONEN, e.quienPone);
    if (tipo === 'motivos') return esClave(R.MARCAS, e.marca) && typeof e.fijo === 'boolean' && esEnteroONulo(e.fila);
    return true;
  }

  // ---------- Paso 4: agregar un material a la hoja buscando en la tabla (§7 y §8 de la design note) ----------
  // Lo escrito que ya está activo se vincula; lo nuevo entra a la tabla de la lista si lo escribe quien la edita (el
  // titular) o queda «propuesto» si no (la postgradista, respuesta 2 del dueño); lo retirado no se ofrece para lo nuevo.
  function decidirAltaMaterial(visibles, nombre, opciones) {
    const forma = revisarFormaNombre(nombre);
    if (forma) return { accion: 'error', error: forma };
    const limpio = String(nombre).trim();
    const igual = seguirUnion(visibles || [], buscarPorNombre(visibles || [], limpio));
    if (igual && igual.estado === 'retirado') {
      return { accion: 'error', error: `«${igual.nombre}» está retirado en la tabla: no se ofrece para lo nuevo. Se reactiva en Ajustes › Tablas de referencia.` };
    }
    if (igual) return { accion: 'vincular', elemento: igual };
    return { accion: opciones && opciones.agregaALaTabla ? 'agregarATabla' : 'proponer', nombre: limpio };
  }

  // Opciones del buscador de materiales: los activos que coinciden (hasta 8) y, al final, «agregar lo escrito» si se puede.
  function armarOpcionesMaterial(visibles, texto, opciones) {
    if (estaVacio(texto)) return { opciones: [], total: 0 };
    const o = opciones || {};
    const { resultados, total } = buscarOfrecibles(visibles || [], texto, o.max);
    const lista = resultados.map((elemento) => ({ tipo: 'elemento', elemento }));
    const alta = decidirAltaMaterial(visibles, texto, o);
    if (alta.accion === 'agregarATabla' || alta.accion === 'proponer') lista.push({ tipo: 'nuevo', nombre: alta.nombre, propone: alta.accion === 'proponer' });
    return { opciones: lista, total };
  }

  const NOTA_NUEVO = Object.freeze({ agregar: ' La última opción lo agrega a la tabla de la lista.', proponer: ' La última opción lo escribe como material nuevo: queda propuesto.' });

  function describirAnuncioMaterial(datos) {
    const { total, mostrados, texto, nuevo } = datos || {};
    const escrito = String(texto === undefined || texto === null ? '' : texto).trim();
    if (escrito === '') return '';
    const nota = nuevo && Object.hasOwn(NOTA_NUEVO, nuevo) ? NOTA_NUEVO[nuevo] : '';
    if (total === 0) return nota ? `No hay materiales en la tabla con «${escrito}».${nota}` : `No hay materiales en la tabla con «${escrito}».`;
    const cuantos = total === 1 ? '1 material de la tabla' : `${total} materiales de la tabla`;
    return `${mostrados < total ? `${mostrados} de ${total} materiales de la tabla` : cuantos}; use las flechas para elegir.${nota}`;
  }

  // opciones = { idsHospital } (opcional): los ids del catálogo del hospital a los que puede apuntar un unidoA
  function esTablaValida(tabla, tipo, opciones) {
    if (!esClave(TABLAS, tipo) || !esObjetoPlano(tabla) || tieneClavePeligrosa(tabla)) return false;
    if (!Array.isArray(tabla.elementos) || !Number.isInteger(tabla.siguiente) || tabla.siguiente < 1 || !Array.isArray(tabla.historial)) return false;
    const idsHospital = opciones && Array.isArray(opciones.idsHospital) ? opciones.idsHospital : null;
    const ids = tabla.elementos.map((e) => (esObjetoPlano(e) ? e.id : null));
    return new Set(ids).size === ids.length && tabla.elementos.every((e) => esElementoValido(e, tipo, idsHospital)) && tabla.historial.every(esEntradaValida);
  }

  function esTablasHospitalValidas(tablas) {
    if (!esObjetoPlano(tablas) || tieneClavePeligrosa(tablas)) return false;
    const version = esClave(VERSIONES_CIE, tablas.versionCie) ? VERSIONES_CIE[tablas.versionCie] : null;
    return Boolean(version && version.elegible) && Object.keys(TABLAS).every((tipo) => esTablaValida(tablas[tipo], tipo));
  }

  // loop_025 (§12.11): en la versión 6 del guardado, cada cirugía del hospital lleva una especialidad conocida.
  const sonCirugiasDelHospitalValidas = (tabla, especialidades) => esTablaValida(tabla, 'cirugias') && esObjetoPlano(especialidades)
    && tabla.elementos.every((e) => esClave(especialidades, e.especialidadId));

  function esTablasListaValidas(tablas) {
    if (!esObjetoPlano(tablas) || tieneClavePeligrosa(tablas)) return false;
    const claves = Object.keys(tablas);
    return claves.length === TIPOS_DE_LISTA.length && TIPOS_DE_LISTA.every((tipo) => esTablaValida(tablas[tipo], tipo));
  }

  const api = Object.freeze({
    TABLAS,
    ESTADOS,
    ORIGENES,
    VERSIONES_CIE,
    MAXIMO_LETRAS_NOMBRE,
    crearTablaVacia,
    derivarMaterialesBase,
    armarSemilla,
    crearTablasIniciales,
    crearTablasListaVacias,
    resolverTabla,
    listarOfrecibles,
    buscarElemento,
    buscarPorNombre,
    vincularTexto,
    etiquetarRegistro,
    buscarOfrecibles,
    clasificarTextoElegido,
    ajustarNombreElemento,
    esFirmaDeTablaValida,
    validarElemento,
    agregarElemento,
    modificarElemento,
    borrarElemento,
    deshacerBorrar,
    retirarElemento,
    reactivarElemento,
    contarUsos,
    clasificarRenglonesCsv,
    confirmarCarga,
    calcularPermisosTablas,
    armarChoques,
    FILTROS_ESTADO,
    filtrarPorEstado,
    etiquetarElementos,
    describirUsos,
    calcularAccionesElemento,
    listarNivelesEditables,
    unirHistoriales,
    decidirAltaMaterial,
    armarOpcionesMaterial,
    describirAnuncioMaterial,
    esTablaValida,
    esTablasHospitalValidas,
    esTablasListaValidas,
    // loop_025 (revisarFormaNombre y QUIEN_PONE_CSV: la misma regla del nombre y del «quién lo pone» para las plantillas)
    revisarFormaNombre,
    QUIEN_PONE_CSV,
    armarCirugiasSemilla,
    filtrarPorEspecialidad,
    describirPorQueNoSeEdita,
    sonCirugiasDelHospitalValidas,
  });

  raiz.QuiroTablas = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
