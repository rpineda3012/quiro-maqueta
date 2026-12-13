'use strict';
// El registro de los reportes de loop_040 (DISENO_CATALOGO_IDIOMA_REPORTES.md §8.1 a §8.5 y §8.8; D-151, D-152; amenazas S7 a S11): qué piezas de
// reporte hay en el programa, cuál imprime cada hospital (sin asignación rige la de fábrica), asignar una pieza y volver a la de fábrica (solo se
// agregan asignaciones), el historial de cada hospital, el armado con los datos de un solo hospital (recortados y congelados: ninguna pieza recibe
// el estado entero) y la comprobación de lo que QUIRO exige imprimir, el ejemplo con datos inventados y el validador de lo guardado en la 13.
// Las piezas son código del programa (pieza_*.js): una asignación guarda solo el id de una lista cerrada; nada se carga ni se ejecuta desde un
// dato (S11). Lo impreso sale en español (D-157; Q3 del Director): las piezas no reciben idioma (§19).
// Funciones puras (sin DOM ni reloj): tipos, piezas, lugares, reglas, fecha y quien actúa entran por parámetro; no lee datos.js.
// Navegador: globalThis.QuiroRegistroReportes (después de las pieza_*.js, que se suman a globalThis.QuiroPiezasReporte); Node: module.exports
// (lee las pieza_*.js de su carpeta).

(function iniciarModuloRegistroReportes(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  if (!R || !AF || !HO) throw new Error('registro_reportes.js necesita reglas.js, ayudantes_forma.js y hospital.js cargados antes');

  // Una pieza nueva = un archivo pieza_*.js (y su <script> en el navegador), sin tocar este núcleo. Lo que se registra después de cargar no entra.
  function leerPiezasDeLaCarpeta() {
    const fs = require('node:fs');
    const path = require('node:path');
    return fs.readdirSync(__dirname).filter((archivo) => /^pieza_[a-z_]+\.js$/.test(archivo)).sort().map((archivo) => require(path.join(__dirname, archivo)));
  }
  const REGISTRADAS = Object.freeze(enNode ? leerPiezasDeLaCarpeta() : [...(raiz.QuiroPiezasReporte || [])]);

  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const esClave = (mapa, clave) => esObjetoPlano(mapa) && typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const esTexto = (v) => typeof v === 'string' && !estaVacio(v);
  const ACCION_ASIGNAR = 'RQ';
  const ACCION_VER = 'RT';
  const ID_PIEZA = /^[a-z][a-zA-Z0-9]*$/;
  const ID_ASIGNACION = /^ar-([1-9]\d*)$/;
  const CLAVES_PIEZA = Object.freeze(['id', 'nombre', 'tipo', 'deFabrica', 'version', 'armar']);
  const CLAVES_VERSION = Object.freeze(['numero', 'probadaEl', 'aprobadaPor']);
  const CLAVES_ASIGNACION = Object.freeze(['id', 'hospitalId', 'tipo', 'piezaId', 'porque', 'firma']);
  const CLAVES_FIRMA = Object.freeze(['papel', 'nombre', 'cuando']);
  // Como las firmas del catálogo (Q39-1 de loop_039): la forma que escribe R.convertirMomentoATexto, con una hora posible
  const MOMENTO_GUARDADO = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;

  const TEXTOS = Object.freeze({
    malEscrito: (detalle) => `Hay un reporte mal escrito en el programa: ${detalle}.`,
    tipo: 'Ese reporte no existe.',
    lugar: 'Ese lugar no existe en QUIRO.',
    retirada: 'Ese reporte ya no está en QUIRO.',
    hoy: 'Falta la fecha de hoy',
    momento: 'Falta el momento',
    impresoEl: 'Falta el momento de la impresión',
    firma: 'El equipo de QUIRO firma con su nombre.',
    atras: 'Una asignación no puede quedar antes de la última.',
    sinConvenio: 'Ese lugar no tiene contrato ni piloto: imprime el reporte de QUIRO.',
    elegir: 'Elija un reporte de la lista.',
    noEsDelTipo: 'Ese reporte no existe para ese tipo.',
    yaImprime: 'Ese hospital ya imprime ese reporte.',
    porqueVacio: 'Escriba por qué lo cambia.',
    hojaIncompleta: 'Esa hoja no trae lo que QUIRO exige imprimir.',
    reporteIncompleto: 'Ese reporte no trae lo que QUIRO exige imprimir.',
    ejemplo: 'Falta el hospital del ejemplo.',
  });

  // ---------- Copias congeladas: la pieza recibe una copia que no puede cambiar (S7) ----------
  function copiarCongelado(valor) {
    if (valor instanceof Date) return Object.freeze(new Date(valor.getTime()));
    if (Array.isArray(valor)) return Object.freeze(valor.map(copiarCongelado));
    if (esObjetoPlano(valor)) return Object.freeze(Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, copiarCongelado(v)])));
    return valor;
  }
  const tomar = (objeto, claves) => (esObjetoPlano(objeto) ? Object.fromEntries(claves.filter((c) => Object.hasOwn(objeto, c)).map((c) => [c, objeto[c]])) : null);

  function leerImpresoEl(valor) {
    const fecha = valor instanceof Date ? valor : (typeof valor === 'string' ? R.leerMomentoTexto(valor) : null);
    if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) throw new Error(TEXTOS.impresoEl);
    return fecha;
  }

  // ---------- Lo propio de cada tipo: qué recibe la pieza (lista blanca) y qué tiene que traer lo que devuelve ----------
  // Un tipo nuevo = su fila en TIPOS_REPORTE (datos.js), su pieza de fábrica y su entrada aquí: el recorte y lo exigido son código (§19).
  function recortarHoja(d) {
    const p = d.paciente || {};
    const h = d.hoja || {};
    // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): de la identidad, solo los dos textos que se imprimen (nunca el documento con su tipo y
    // país, la nacionalidad ni la fecha sin formato)
    const identidad = esObjetoPlano(p.identidad) ? { identidad: tomar(p.identidad, ['fechaNacimiento', 'documento']) } : {};
    return {
      paciente: Object.assign(tomar(p, ['nombre', 'cirugia', 'lado', 'alergias']), identidad,
        esObjetoPlano(p.quirofano) ? { quirofano: tomar(p.quirofano, ['fecha', 'aprobada']) } : {}),
      hoja: { estado: h.estado, items: (Array.isArray(h.items) ? h.items : []).map((m) => tomar(m, ['nombre', 'cantidad', 'quienPone', 'nota'])),
        aprobacion: esObjetoPlano(h.aprobacion) ? tomar(h.aprobacion, ['nombre', 'cuando']) : null },
      contexto: tomar(d.contexto, ['hospital', 'servicio', 'lista']) || {},
      formato: esObjetoPlano(d.formato) ? tomar(d.formato, ['titulo', 'codigo', 'recuadros', 'pie']) : null,
      impresoEl: leerImpresoEl(d.impresoEl),
      ajustes: tomar(d.ajustes, ['usaHojaMateriales', 'datosDeLaLista']) || {},
    };
  }

  // Lo que QUIRO exige imprimir (D-103 (2), D-149 (3)): el paciente con su fecha de nacimiento y su documento en cada hoja (loop_043, §7.2), la
  // cirugía con su lado, cada material con quién lo pone y quién aprobó. No depende de la pieza.
  function traeLoExigidoEnLaHoja(m, d) {
    if (!esObjetoPlano(m)) return false;
    const p = d.paciente;
    const identidad = esObjetoPlano(p.identidad) ? p.identidad : {};
    if (!esTexto(identidad.fechaNacimiento) || !esTexto(identidad.documento)) return false;
    const esperado = R.describirCirugiaConLado({ cirugia: String(p.cirugia || ''), lado: p.lado }, d.ajustes);
    const base = `${p.nombre} · Nació el ${identidad.fechaNacimiento} · ${identidad.documento}`;
    const encabezado = Array.isArray(m.encabezado) ? m.encabezado : [];
    const dice = (rotulo, valor) => encabezado.some((fila) => Array.isArray(fila) && fila[0] === rotulo && fila[1] === valor);
    const cirugia = esObjetoPlano(m.cirugia) ? m.cirugia : {};
    const partes = esObjetoPlano(m.identificacionPartes) ? m.identificacionPartes : {};
    const items = d.hoja.items;
    const renglones = Array.isArray(m.renglones) ? m.renglones : [];
    const aprobo = d.hoja.aprobacion ? d.hoja.aprobacion.nombre : '';
    return dice('Paciente', p.nombre) && dice('Fecha de nacimiento', identidad.fechaNacimiento) && dice('Documento', identidad.documento) && dice('Cirugía', esperado.texto)
      && partes.base === base && typeof m.identificacion === 'string' && m.identificacion.startsWith(base)
      && cirugia.texto === esperado.texto && cirugia.lado === esperado.lado && partes.lado === esperado.lado
      && renglones.length === items.length && renglones.every((r, i) => esObjetoPlano(r) && r.material === items[i].nombre && esTexto(r.quienPone))
      && esTexto(m.aprobacion) && m.aprobacion.includes(aprobo);
  }

  function recortarTotales(d) {
    const fila = (f) => tomar(f, ['nombre', 'servicio', 'titular', 'enEspera', 'm1']);
    return {
      hospital: tomar(d.hospital, ['nombre']) || {},
      filas: (Array.isArray(d.filas) ? d.filas : []).map(fila),
      total: tomar(d.total, ['enEspera', 'm1']) || {},
      impresoEl: leerImpresoEl(d.impresoEl),
    };
  }

  function traeLoExigidoEnLosTotales(m, d) {
    if (!esObjetoPlano(m) || !esTexto(m.titulo) || !esTexto(m.pie)) return false;
    const esFila = (fila, largo) => Array.isArray(fila) && fila.length === largo && fila.every((c) => typeof c === 'string');
    const columnas = Array.isArray(m.columnas) && m.columnas.every(esTexto) ? m.columnas : null;
    return Boolean(columnas) && Array.isArray(m.renglones) && m.renglones.length === d.filas.length
      && m.renglones.every((fila) => esFila(fila, columnas.length)) && esFila(m.total, columnas.length);
  }

  const FORMAS = Object.freeze({
    hojaMateriales: Object.freeze({ recortar: recortarHoja, traeLoExigido: traeLoExigidoEnLaHoja, incompleto: TEXTOS.hojaIncompleta,
      ejemplo: (base, hospital) => Object.assign({}, base, { contexto: Object.assign({ hospital: hospital.nombre }, base.contexto),
        formato: esObjetoPlano(hospital.formato) ? hospital.formato : base.formato }) }),
    totalesHospital: Object.freeze({ recortar: recortarTotales, traeLoExigido: traeLoExigidoEnLosTotales, incompleto: TEXTOS.reporteIncompleto,
      ejemplo: (base, hospital) => Object.assign({}, base, { hospital: { nombre: hospital.nombre } }) }),
  });

  // ---------- §8.2: las piezas (misma interfaz) ----------
  const esFechaTexto = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Boolean(R.leerFechaTexto(v));
  const esVersion = (v) => tieneLasClaves(v, CLAVES_VERSION) && Object.isFrozen(v) && Number.isSafeInteger(v.numero) && v.numero >= 1 && esFechaTexto(v.probadaEl)
    && esTexto(v.aprobadaPor);

  function exigirTipos(tipos) {
    const ids = Array.isArray(tipos) ? tipos.map((t) => (esObjetoPlano(t) ? t.id : null)) : [];
    const valen = ids.length > 0 && ids.every((id) => typeof id === 'string' && Object.hasOwn(FORMAS, id)) && new Set(ids).size === ids.length
      && tipos.every((t) => esTexto(t.nombre));
    if (!valen) throw new Error(TEXTOS.malEscrito('un tipo de reporte no tiene cómo armarse'));
    return ids;
  }

  function revisarPieza(p, ids, vistos) {
    if (!tieneLasClaves(p, CLAVES_PIEZA) || !Object.isFrozen(p)) return 'una pieza no tiene la forma de las demás';
    if (typeof p.id !== 'string' || !ID_PIEZA.test(p.id) || vistos.has(p.id)) return `el id «${String(p.id)}» falta, se repite o no es de una palabra`;
    if (!esTexto(p.nombre) || !ids.includes(p.tipo) || typeof p.deFabrica !== 'boolean') return `«${p.id}» no dice su nombre, su tipo o si es de fábrica`;
    if (!esVersion(p.version)) return `«${p.id}» no dice su versión entera`;
    return typeof p.armar === 'function' ? null : `«${p.id}» no sabe armarse`;
  }

  // → la lista congelada, en el orden de los tipos y con la de fábrica primero; lanza si una está mal (falla cerrado al cargar)
  function validarPiezas(piezas, tipos) {
    const ids = exigirTipos(tipos);
    if (!Array.isArray(piezas)) throw new Error(TEXTOS.malEscrito('falta la lista de piezas'));
    const vistos = new Set();
    piezas.forEach((p) => {
      const error = revisarPieza(p, ids, vistos);
      if (error) throw new Error(TEXTOS.malEscrito(error));
      vistos.add(p.id);
    });
    ids.forEach((id) => {
      if (piezas.filter((p) => p.tipo === id && p.deFabrica).length !== 1) throw new Error(TEXTOS.malEscrito(`«${id}» no tiene una sola pieza de fábrica`));
    });
    const orden = (p) => [ids.indexOf(p.tipo), p.deFabrica ? 0 : 1];
    return Object.freeze([...piezas].sort((a, b) => {
      const [ta, fa] = orden(a);
      const [tb, fb] = orden(b);
      return ta - tb || fa - fb || a.nombre.localeCompare(b.nombre, 'es');
    }));
  }

  const listarPiezas = (tipos) => validarPiezas(REGISTRADAS, tipos);

  // ---------- §8.8: la pieza que imprime ----------
  // ctx = { tipos (TIPOS_REPORTE), piezas (listarPiezas), lugares (los vigentes, con su convenio), reglas (diasPiloto, maximoPorque) }
  function exigirTipo(ctx, tipo) {
    const ids = exigirTipos(ctx.tipos);
    if (typeof tipo !== 'string' || !ids.includes(tipo)) throw new Error(TEXTOS.tipo);
    return tipo;
  }

  function exigirLugar(ctx, hospitalId) {
    if (!esClave(ctx.lugares, hospitalId)) throw new Error(TEXTOS.lugar);
    return ctx.lugares[hospitalId];
  }

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date) || Number.isNaN(hoy.getTime())) throw new Error(TEXTOS.hoy);
    return hoy;
  }

  function buscarPiezaDeFabrica(ctx, tipo) {
    exigirTipo(ctx, tipo);
    return validarPiezas(ctx.piezas, ctx.tipos).find((p) => p.tipo === tipo && p.deFabrica);
  }

  const tieneConvenioHoy = (ctx, lugar, hoy) => HO.tieneConvenio(HO.describirConvenio(lugar, hoy, ctx.reglas).tipo);
  const buscarUltima = (asignaciones, hospitalId, tipo) => (Array.isArray(asignaciones) ? asignaciones : [])
    .filter((a) => esObjetoPlano(a) && a.hospitalId === hospitalId && a.tipo === tipo).at(-1) || null;

  // consulta = { hospitalId, tipo, hoy, listaDelLugar } — listaDelLugar: false si la lista no es del lugar (sin confirmar): imprime la de fábrica
  function buscarPiezaDe(ctx, asignaciones, consulta) {
    const { hospitalId, tipo, hoy, listaDelLugar } = consulta || {};
    const fabrica = buscarPiezaDeFabrica(ctx, tipo); // fila 1
    const lugar = exigirLugar(ctx, hospitalId); // fila 2
    if (listaDelLugar === false || !tieneConvenioHoy(ctx, lugar, exigirHoy(hoy))) return fabrica; // fila 3
    const ultima = buscarUltima(asignaciones, hospitalId, tipo);
    if (!ultima) return fabrica; // fila 5
    const pieza = validarPiezas(ctx.piezas, ctx.tipos).find((p) => p.id === ultima.piezaId && p.tipo === tipo); // fila 4
    if (!pieza) throw new Error(TEXTOS.retirada);
    return pieza;
  }

  // ---------- §8.3: asignar (solo se agregan) ----------
  function exigirEquipo(actor) {
    HO.exigirPermiso(actor, {}, ACCION_ASIGNAR);
    if (estaVacio(actor.nombre)) throw new Error(TEXTOS.firma);
    return actor;
  }

  function revisarPorque(reglas, porque) {
    if (estaVacio(porque)) return TEXTOS.porqueVacio;
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(String(porque))) return AF.TEXTO_NO_SE_VEN;
    const maximo = AF.exigirNumero(reglas, 'maximoPorque');
    const largo = AF.contarLetras(porque);
    return largo > maximo ? AF.describirSobran(maximo, largo) : null;
  }

  // datos = { hospitalId, tipo, piezaId, porque } → { campo: error } (vacío = sin errores). Lanza sin permiso, con un tipo o un lugar que no existen.
  function validarAsignacion(ctx, asignaciones, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    exigirTipo(ctx, d.tipo);
    const lugar = exigirLugar(ctx, d.hospitalId);
    const errores = {};
    if (!tieneConvenioHoy(ctx, lugar, exigirHoy(hoy))) errores.hospitalId = TEXTOS.sinConvenio;
    const piezaId = typeof d.piezaId === 'string' ? d.piezaId.trim() : '';
    const pieza = validarPiezas(ctx.piezas, ctx.tipos).find((p) => p.id === piezaId && p.tipo === d.tipo);
    if (piezaId === '') errores.piezaId = TEXTOS.elegir;
    else if (!pieza) errores.piezaId = TEXTOS.noEsDelTipo;
    else if (!errores.hospitalId && buscarPiezaDe(ctx, asignaciones, { hospitalId: d.hospitalId, tipo: d.tipo, hoy }).id === pieza.id) errores.piezaId = TEXTOS.yaImprime;
    const porque = revisarPorque(ctx.reglas, d.porque);
    if (porque) errores.porque = porque;
    return errores;
  }

  const diaDe = (momento) => new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());

  // R-1 (§19, C-55): después del mayor, no del largo de la lista: una lista válida puede traer huecos y nunca se repite un id
  const numerarSiguiente = (lista) => Math.max(0, ...lista.map((a) => (a && typeof a.id === 'string' ? /^ar-(\d+)$/.exec(a.id) : null))
    .filter(Boolean).map((partes) => Number(partes[1]))) + 1;

  // → { asignacionesReporte, asignacion }: una copia con la nueva al final; lo que entró no cambia. Lanza el primer error.
  function asignarPieza(ctx, asignaciones, datos, actor, momento) {
    exigirEquipo(actor);
    if (!(momento instanceof Date) || Number.isNaN(momento.getTime())) throw new Error(TEXTOS.momento);
    const lista = Array.isArray(asignaciones) ? asignaciones : [];
    AF.lanzarPrimerError(validarAsignacion(ctx, lista, datos, actor, diaDe(momento)));
    const cuando = R.convertirMomentoATexto(momento);
    const ultima = lista.at(-1);
    if (ultima && esObjetoPlano(ultima.firma) && cuando < ultima.firma.cuando) throw new Error(TEXTOS.atras);
    const asignacion = { id: `ar-${numerarSiguiente(lista)}`, hospitalId: datos.hospitalId, tipo: datos.tipo, piezaId: datos.piezaId.trim(), porque: limpiar(datos.porque),
      firma: { papel: HO.PAPEL_EQUIPO_QUIRO, nombre: limpiar(actor.nombre), cuando } };
    return { asignacionesReporte: [...lista, asignacion], asignacion };
  }

  // ---------- §8.3: el historial de un hospital (lo más nuevo arriba): el equipo (RQ) o quien administra ese lugar según lo guardado (RT) ----------
  // estado = { hospitales (quién administra), asignacionesReporte }
  function listarHistorial(ctx, estado, hospitalId, actor, hoy) {
    const lugar = exigirLugar(ctx, hospitalId);
    if (actor && actor.papel === HO.PAPEL_EQUIPO_QUIRO) HO.exigirPermiso(actor, {}, ACCION_ASIGNAR);
    else {
      const quien = HO.reconocerActor(estado.hospitales, actor);
      const objetivo = { hospitalId, nombreHospital: lugar.nombre, convenio: HO.describirConvenio(lugar, exigirHoy(hoy), ctx.reglas).tipo };
      HO.exigirPermiso(quien, objetivo, ACCION_VER);
    }
    return (estado.asignacionesReporte || []).filter((a) => a.hospitalId === hospitalId).reverse()
      .map((a) => Object.assign({}, a, { firma: Object.assign({}, a.firma) }));
  }

  // ---------- §8.3: armar un reporte ----------
  function exigirForma(pieza) {
    if (!esObjetoPlano(pieza)) throw new Error(TEXTOS.malEscrito('falta la pieza'));
    if (typeof pieza.tipo !== 'string' || !Object.hasOwn(FORMAS, pieza.tipo)) throw new Error(TEXTOS.tipo);
    const error = revisarPieza(pieza, [pieza.tipo], new Set());
    if (error) throw new Error(TEXTOS.malEscrito(error));
    return FORMAS[pieza.tipo];
  }

  // La pieza recibe solo lo de su tipo, recortado y congelado (S7); lo que devuelve se comprueba (lo exigido no depende de la pieza)
  function armarReporte(pieza, datos) {
    const forma = exigirForma(pieza);
    const recibe = copiarCongelado(forma.recortar(datos || {}));
    const modelo = pieza.armar(recibe);
    if (!forma.traeLoExigido(modelo, recibe)) throw new Error(forma.incompleto);
    return modelo;
  }

  // «Ver un ejemplo»: los datos inventados de DATOS_EJEMPLO_REPORTE con el nombre (y el formato, si lo hay) del hospital elegido; nunca un paciente (S10)
  function armarEjemplo(pieza, hospital, ejemplos) {
    const forma = exigirForma(pieza);
    if (!esObjetoPlano(hospital) || !esTexto(hospital.nombre)) throw new Error(TEXTOS.ejemplo);
    if (!esClave(ejemplos, pieza.tipo)) throw new Error(TEXTOS.tipo);
    return armarReporte(pieza, forma.ejemplo(ejemplos[pieza.tipo], hospital));
  }

  // ---------- §10.3: lo guardado en la 13 ----------
  const esFirmaValida = (f) => tieneLasClaves(f, CLAVES_FIRMA) && f.papel === HO.PAPEL_EQUIPO_QUIRO && esTexto(f.nombre) && typeof f.cuando === 'string'
    && MOMENTO_GUARDADO.test(f.cuando) && AF.esMomento(f.cuando);

  // contexto = { tipos, piezas, lugares (mapa de los lugares que existen), reglas }
  function esAsignacionesValidas(asignaciones, contexto) {
    if (!Array.isArray(asignaciones)) return false;
    const ids = exigirTipos(contexto.tipos);
    const piezas = validarPiezas(contexto.piezas, contexto.tipos);
    const vistos = new Set();
    let ultimoCuando = '';
    return asignaciones.every((a) => {
      if (!tieneLasClaves(a, CLAVES_ASIGNACION) || typeof a.id !== 'string' || !ID_ASIGNACION.test(a.id) || vistos.has(a.id)) return false;
      vistos.add(a.id);
      if (!ids.includes(a.tipo) || !esClave(contexto.lugares, a.hospitalId)) return false;
      if (!piezas.some((p) => p.id === a.piezaId && p.tipo === a.tipo)) return false;
      if (typeof a.porque !== 'string' || revisarPorque(contexto.reglas, a.porque) !== null) return false;
      if (!esFirmaValida(a.firma) || a.firma.cuando < ultimoCuando) return false;
      ultimoCuando = a.firma.cuando;
      return true;
    });
  }

  const api = Object.freeze({
    validarPiezas,
    listarPiezas,
    buscarPiezaDeFabrica,
    buscarPiezaDe,
    validarAsignacion,
    asignarPieza,
    listarHistorial,
    armarReporte,
    armarEjemplo,
    esAsignacionesValidas,
  });

  raiz.QuiroRegistroReportes = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
