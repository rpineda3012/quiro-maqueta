'use strict';
// Las reglas de los datos de un lugar y de su historial, de loop_038 (DISENO_HOSPITALES_Y_CLINICAS.md §3.2, §4.2, §5.1 a §5.3,
// §6.1, §6.2 y §9.3; D-138, D-140, D-141): el artículo del papel según el tipo («Administrador de la Clínica …»), la forma del
// nombre, la ciudad y el tipo de un hospital o clínica, los repetidos, extender el fin del piloto o la renovación del contrato
// (8, 15, 45 o 60 días; nunca acorta), corregir los datos, el historial del lugar (solo se agrega) y los validadores de lo
// guardado en la versión 11 (datos corregidos, extensiones e historial).
// Amenazas: C2 (el historial lo ven el equipo de QUIRO y quien administra ESE lugar, según lo guardado), C3 (el historial solo
// se agrega: ninguna función quita, ordena ni edita; un cuando anterior se rechaza), C5 y C6 (días de la lista, después =
// antes + días, un piloto terminado no se extiende), C7 (repetidos contra los demás vigentes), C8 (caracteres que no se ven),
// C9 (validadores de lo guardado).
// Recibe los tipos (D.TIPOS_LUGAR), las reglas (REGLAS_HOSPITAL + REGLAS_QUIRO) y hoy por parámetro; las fechas del convenio
// salen de hospital.js (una sola fuente). Funciones puras (sin DOM ni reloj); devuelven copias.
// Navegador: globalThis.QuiroLugaresQuiro; Node: module.exports.

(function iniciarModuloLugaresQuiro(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  if (!E || !R || !AF || !HO) throw new Error('lugares_quiro.js necesita estado.js, reglas.js, ayudantes_forma.js y hospital.js cargados antes');

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => Boolean(mapa) && typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const juntarEspacios = (v) => limpiar(v).replace(/\s+/gu, ' ');
  const esTextoConLetras = (v) => typeof v === 'string' && !estaVacio(v);
  const aTexto = (fecha) => R.convertirFechaATexto(fecha);
  const fechaLegible = (fecha) => E.formatearFecha(fecha instanceof Date ? fecha : R.leerFechaTexto(fecha));
  const esFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Boolean(R.leerFechaTexto(v));
  // C-16 de loop_036: sin tildes, sin mayúsculas y con los espacios juntos
  const normalizar = (v) => R.normalizarTexto(v).replace(/\s+/gu, ' ');

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date)) throw new Error('Falta la fecha de hoy');
    return hoy;
  }

  function exigirLista(reglas, clave) {
    const lista = reglas ? reglas[clave] : undefined;
    if (!Array.isArray(lista) || lista.length === 0 || !lista.every((n) => Number.isInteger(n) && n > 0)) throw new Error(`Falta la regla «${clave}»`);
    return lista;
  }

  // «a, b o c» (en castellano, «u» delante de una palabra que suena con o: «… u otro»)
  function unirConO(palabras) {
    if (palabras.length < 2) return palabras.join('');
    const ultima = String(palabras.at(-1));
    return `${palabras.slice(0, -1).join(', ')} ${/^h?o/iu.test(ultima) ? 'u' : 'o'} ${ultima}`;
  }

  // ---------- §3.2: el tipo de lugar y el artículo del papel (D-138, P6) ----------
  function exigirTipos(tiposLugar) {
    if (!Array.isArray(tiposLugar) || tiposLugar.length === 0) throw new Error('Faltan los tipos de lugar');
    return tiposLugar;
  }
  const buscarTipo = (tiposLugar, id) => (typeof id === 'string' ? exigirTipos(tiposLugar).find((t) => t.id === id) || null : null);

  function exigirTipo(tiposLugar, id) {
    const tipo = buscarTipo(exigirTipos(tiposLugar), id);
    if (!tipo) throw new Error(`El tipo de lugar «${id}» no existe`);
    return tipo;
  }

  // → «del Hospital General de Ejemplo», «de la Clínica del Valle de Ejemplo», «de Fundación de Ejemplo»
  const nombrarConArticulo = (lugar, tiposLugar) => `${exigirTipo(tiposLugar, (lugar || {}).tipo).articulo} ${lugar.nombre}`;
  const nombrarTipo = (tipoId, tiposLugar) => exigirTipo(tiposLugar, tipoId).nombre;
  // «<nombre> · <ciudad> · <Tipo>» (el después de una línea «agregar», §6.1)
  const describirDatosLugar = (lugar, tiposLugar) => `${lugar.nombre} · ${lugar.ciudad} · ${nombrarTipo(lugar.tipo, tiposLugar)}`;

  // ---------- §4.2: la forma de los datos de un lugar (gana la primera por campo) ----------
  const TEXTOS_DATOS = Object.freeze({
    nombreVacio: 'Escriba el nombre del hospital o clínica.',
    ciudadVacia: 'Escriba la ciudad.',
    tipo: (tiposLugar) => `Elija el tipo: ${unirConO(tiposLugar.map((t) => t.nombre.toLowerCase()))}.`,
    yaExiste: (n) => `Ya hay un hospital o clínica con ese nombre en esa ciudad: ${n}.`,
  });

  function revisarCampoTexto(valor, vacio, maximo) {
    if (estaVacio(valor)) return vacio;
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(String(valor))) return AF.TEXTO_NO_SE_VEN;
    return AF.contarLetras(valor) > maximo ? AF.describirSobran(maximo, AF.contarLetras(valor)) : null;
  }

  // estado = { reglas, tiposLugar }; datos = { nombre, ciudad, tipo } → { nombre?, ciudad?, tipo? }
  function revisarDatosLugar(estado, datos) {
    const d = datos || {};
    const tiposLugar = exigirTipos((estado || {}).tiposLugar);
    const errores = {};
    const nombre = revisarCampoTexto(d.nombre, TEXTOS_DATOS.nombreVacio, AF.exigirNumero(estado.reglas, 'maximoNombreHospital'));
    const ciudad = revisarCampoTexto(d.ciudad, TEXTOS_DATOS.ciudadVacia, AF.exigirNumero(estado.reglas, 'maximoCiudad'));
    if (nombre) errores.nombre = nombre;
    if (ciudad) errores.ciudad = ciudad;
    if (!buscarTipo(tiposLugar, d.tipo)) errores.tipo = TEXTOS_DATOS.tipo(tiposLugar);
    return errores;
  }

  // C7: el vigente con el mismo nombre y ciudad (normalizados; el tipo no cuenta), salvo el excluido → el lugar o null
  function buscarLugarIgual(estado, datos, excluirId) {
    const vigentes = estado.catalogos.HOSPITALES;
    const igual = Object.keys(vigentes).find((id) => id !== excluirId && normalizar(vigentes[id].nombre) === normalizar((datos || {}).nombre)
      && normalizar(vigentes[id].ciudad) === normalizar((datos || {}).ciudad));
    return igual ? vigentes[igual] : null;
  }

  function buscarLugar(estado, hospitalId) {
    if (!esClave(estado.catalogos.HOSPITALES, hospitalId)) throw new Error(`El hospital ${hospitalId} no existe`);
    return estado.catalogos.HOSPITALES[hospitalId];
  }

  // ---------- §5.1 a §5.3: extender el fin del piloto o la renovación del contrato (D-140) ----------
  const SOBRE = crearMapa({ piloto: 'piloto', contrato: 'contrato' });
  const TEXTOS_EXTENSION = Object.freeze({
    pilotoTerminado: (n, fecha) => `El piloto de ${n} terminó el ${fecha}: ya no se extiende. Para seguir, páselo a contrato.`,
    sinConvenio: (n) => `${n} no tiene piloto ni contrato: no hay una fecha que extender.`,
    dias: (opciones) => `Elija cuántos días se suman: ${unirConO(opciones)}.`,
    motivoVacio: 'Escriba el motivo: queda en el historial.',
  });

  // Filas 1 a 4 de §5.1 (gana la primera) → { sobre, antes: 'AAAA-MM-DD' } o { boton }
  function revisarConvenioExtendible(lugar, hoy, reglas) {
    const convenio = HO.describirConvenio(lugar, hoy, reglas);
    if (convenio.tipo === HO.CONVENIOS.piloto) return { sobre: SOBRE.piloto, antes: convenio.terminaEl }; // 1
    if (convenio.tipo === HO.CONVENIOS.contrato) return { sobre: SOBRE.contrato, antes: HO.describirRenovacionContrato(lugar, hoy, reglas).renuevaEl }; // 2
    if (HO.tuvoPiloto(lugar)) return { boton: TEXTOS_EXTENSION.pilotoTerminado(lugar.nombre, fechaLegible(HO.calcularFinPiloto(lugar, hoy, reglas))) }; // 3 (P3)
    return { boton: TEXTOS_EXTENSION.sinConvenio(lugar.nombre) }; // 4
  }

  // Los días: un número (o un texto de cifras) que esté en la lista; cualquier otra cosa → null
  function leerDias(valor, opciones) {
    const texto = typeof valor === 'string' ? limpiar(valor) : null;
    const numero = typeof valor === 'number' ? valor : (texto !== null && /^\d+$/.test(texto) ? Number(texto) : Number.NaN);
    return opciones.includes(numero) ? numero : null;
  }

  function revisarMotivo(motivo, maximo) {
    if (estaVacio(motivo)) return TEXTOS_EXTENSION.motivoVacio;
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(String(motivo))) return AF.TEXTO_NO_SE_VEN;
    return AF.contarLetras(motivo) > maximo ? AF.describirSobran(maximo, AF.contarLetras(motivo)) : null;
  }

  // estado = { catalogos: { HOSPITALES (vigentes con sus capas) }, reglas }; datos = { dias, motivo } o undefined (solo el botón).
  // → { boton? } o { dias?, motivo? }
  function validarExtensionConvenio(estado, hospitalId, datos, hoy) {
    exigirHoy(hoy);
    const fila = revisarConvenioExtendible(buscarLugar(estado, hospitalId), hoy, estado.reglas);
    if (fila.boton) return { boton: fila.boton };
    if (datos === undefined) return {};
    const d = datos || {};
    const errores = {};
    const opciones = exigirLista(estado.reglas, 'diasExtensionConvenio');
    if (leerDias(d.dias, opciones) === null) errores.dias = TEXTOS_EXTENSION.dias(opciones);
    const motivo = revisarMotivo(d.motivo, AF.exigirNumero(estado.reglas, 'maximoPorque'));
    if (motivo) errores.motivo = motivo;
    return errores;
  }

  // → { sobre, antes, despues } (AAAA-MM-DD): después = antes + días, sobre la fecha vigente (nunca acorta, P4). Lanza fuera
  // de las filas 1 y 2 de §5.1 o con días fuera de la lista.
  function calcularExtension(lugar, dias, hoy, reglas) {
    exigirHoy(hoy);
    const opciones = exigirLista(reglas, 'diasExtensionConvenio');
    if (typeof dias !== 'number' || !opciones.includes(dias)) throw new Error(TEXTOS_EXTENSION.dias(opciones));
    const fila = revisarConvenioExtendible(lugar, hoy, reglas);
    if (fila.boton) throw new Error(fila.boton);
    return { sobre: fila.sobre, antes: fila.antes, despues: aTexto(E.sumarDias(R.leerFechaTexto(fila.antes), dias)) };
  }

  // ---------- §6.2: corregir el nombre, la ciudad o el tipo (D-141) ----------
  const TEXTO_SIN_CAMBIOS = 'No cambió nada: corrija el nombre, la ciudad o el tipo.';
  const leerDatos = (d) => ({ nombre: juntarEspacios(d.nombre), ciudad: juntarEspacios(d.ciudad), tipo: d.tipo });

  // datos = { nombre, ciudad, tipo, motivo } → { nombre?, ciudad?, tipo?, motivo?, sinCambios? }. Un cambio solo de mayúsculas
  // o tildes sí es cambio (se corrige una falta) y no choca consigo mismo (el repetido se busca entre los DEMÁS vigentes).
  function validarCorreccionLugar(estado, hospitalId, datos) {
    const lugar = buscarLugar(estado, hospitalId);
    const d = datos || {};
    const errores = revisarDatosLugar(estado, d);
    if (!errores.nombre && !errores.ciudad) {
      const otro = buscarLugarIgual(estado, d, hospitalId);
      if (otro) errores.nombre = TEXTOS_DATOS.yaExiste(otro.nombre);
    }
    const motivo = revisarMotivo(d.motivo, AF.exigirNumero(estado.reglas, 'maximoPorque'));
    if (motivo) errores.motivo = motivo;
    if (errores.nombre || errores.ciudad || errores.tipo) return errores;
    const nuevos = leerDatos(d);
    const sinCambios = nuevos.nombre === lugar.nombre && nuevos.ciudad === lugar.ciudad && nuevos.tipo === lugar.tipo;
    return sinCambios ? Object.assign(errores, { sinCambios: TEXTO_SIN_CAMBIOS }) : errores;
  }

  // Solo lo que cambió: { antes: 'Nombre: a · Tipo: c', despues: 'Nombre: b · Tipo: d' }
  function describirCorreccion(viejo, nuevo, tiposLugar) {
    const campos = [['Nombre', (l) => l.nombre], ['Ciudad', (l) => l.ciudad], ['Tipo', (l) => nombrarTipo(l.tipo, tiposLugar)]]
      .filter(([, leer]) => leer(viejo) !== leer(nuevo));
    const armar = (lugar) => campos.map(([rotulo, leer]) => `${rotulo}: ${leer(lugar)}`).join(' · ');
    return { antes: armar(viejo), despues: armar(nuevo) };
  }

  // ---------- §6.1: el historial del lugar (D-140, D-108 (4); C3): solo se agrega ----------
  const TIPOS_HISTORIAL = crearMapa({ agregar: 'agregar', piloto: 'piloto', contrato: 'contrato', extension: 'extension', correccion: 'correccion', convenio: 'convenio' });
  const CON_MOTIVO = new Set([TIPOS_HISTORIAL.extension, TIPOS_HISTORIAL.correccion]);
  const CLAVES_HISTORIAL = Object.freeze(['tipo', 'que', 'antes', 'despues', 'motivo', 'papel', 'nombre', 'cuando']);
  const TEXTOS_HISTORIAL = Object.freeze({
    sinContrato: 'Sin contrato',
    piloto: (inicio, fin) => `Piloto del ${inicio} al ${fin}`,
    pilotoTerminado: (fin) => `Piloto terminado el ${fin}`,
    contrato: (desde) => `Contrato desde el ${desde}`,
    extension: (sobre, dias) => (sobre === SOBRE.piloto ? `Extendió ${dias} días el piloto` : `Extendió ${dias} días la renovación del contrato`),
    fecha: (sobre, fecha) => (sobre === SOBRE.piloto ? `Termina el ${fecha}` : `Se renueva el ${fecha}`),
    correccion: 'Corrigió los datos',
  });

  // El convenio de hoy en palabras: el antes de «pasar a contrato» (§6.1), que solo se pide sin contrato (lanza con uno)
  function describirConvenioActual(lugar, hoy, reglas) {
    const convenio = HO.describirConvenio(lugar, hoy, reglas);
    if (convenio.tipo === HO.CONVENIOS.contrato) throw new Error(`${lugar.nombre} ya tiene contrato.`);
    if (!HO.tuvoPiloto(lugar)) return TEXTOS_HISTORIAL.sinContrato;
    const fin = fechaLegible(HO.calcularFinPiloto(lugar, hoy, reglas));
    if (convenio.tipo === HO.CONVENIOS.piloto) return TEXTOS_HISTORIAL.piloto(fechaLegible(HO.leerInicioPiloto(lugar.piloto, hoy)), fin);
    return TEXTOS_HISTORIAL.pilotoTerminado(fin);
  }

  const esTextoONulo = (v) => v === null || esTextoConLetras(v);
  const esEntradaHistorialValida = (e) => tieneLasClaves(e, CLAVES_HISTORIAL) && esClave(TIPOS_HISTORIAL, e.tipo) && esTextoConLetras(e.que)
    && esTextoONulo(e.antes) && esTextoONulo(e.despues) && (CON_MOTIVO.has(e.tipo) ? esTextoConLetras(e.motivo) : e.motivo === null)
    && e.papel === HO.PAPEL_EQUIPO_QUIRO && esTextoConLetras(e.nombre) && AF.esMomento(e.cuando);

  // textos = { que, antes?, despues?, motivo? } → la línea con la firma de quien la escribe
  const crearEntradaHistorial = (tipo, textos, actor, momento) => ({ tipo, que: textos.que, antes: textos.antes === undefined ? null : textos.antes,
    despues: textos.despues === undefined ? null : textos.despues, motivo: textos.motivo === undefined ? null : textos.motivo, papel: actor.papel,
    nombre: actor.nombre, cuando: R.convertirMomentoATexto(momento) });

  const leerHistorialDe = (historialLugares, hospitalId) => (esObjetoPlano(historialLugares) && Object.hasOwn(historialLugares, hospitalId)
    && Array.isArray(historialLugares[hospitalId]) ? historialLugares[hospitalId] : []);

  // → copia de historialLugares con la línea al final del lugar. Lanza si la línea no vale o queda antes de la última del lugar.
  function agregarAlHistorial(historialLugares, hospitalId, entrada) {
    if (typeof hospitalId !== 'string' || R.tieneClavePeligrosa({ [hospitalId]: true }) || hospitalId === '') throw new Error(`El hospital «${hospitalId}» no puede tener historial`);
    if (!esEntradaHistorialValida(entrada)) throw new Error('Una línea del historial necesita qué pasó, la firma y el momento');
    const anteriores = leerHistorialDe(historialLugares, hospitalId);
    const ultima = anteriores.at(-1);
    if (ultima && entrada.cuando < ultima.cuando) throw new Error('Una línea del historial no puede quedar antes de la última.');
    return Object.assign({}, esObjetoPlano(historialLugares) ? historialLugares : {}, { [hospitalId]: [...anteriores, Object.assign({}, entrada)] });
  }

  // C2: el equipo de QUIRO (HQ) ve el de cualquier lugar; cualquier otro, solo quien administra ESE lugar con convenio (RA, según
  // lo guardado: B1). → las líneas del lugar, lo más nuevo primero (copia; lo guardado no cambia de orden).
  // estado = { catalogos: { HOSPITALES }, hospitales, reglas, historialLugares }
  function armarHistorialLugar(estado, hospitalId, actor, hoy) {
    exigirHoy(hoy);
    if (actor && actor.papel === HO.PAPEL_EQUIPO_QUIRO) {
      HO.exigirPermiso(actor, {}, 'HQ');
      buscarLugar(estado, hospitalId);
    } else {
      HO.exigirPermiso(HO.reconocerActor(estado.hospitales, actor), HO.describirObjetivo(estado, hospitalId, hoy), 'RA');
    }
    return leerHistorialDe(estado.historialLugares, hospitalId).map((e) => Object.assign({}, e)).reverse();
  }

  // ---------- §9.3: validadores de lo guardado en la versión 11 (C9) ----------
  const CLAVES_DATOS_LUGAR = Object.freeze(['nombre', 'ciudad', 'tipo']);
  const esMapaSeguro = (v) => esObjetoPlano(v) && !R.tieneClavePeligrosa(v);
  const esTextoDeTope = (v, maximo) => esTextoConLetras(v) && !AF.CARACTERES_QUE_NO_SE_VEN.test(v) && AF.contarLetras(v) <= maximo;

  // datosLugares: sobre lugares vigentes (catálogo o nuevos, SIN la capa de datos), forma exacta dentro de sus topes, tipo de la
  // lista y ningún par nombre + ciudad repetido entre los vigentes ya corregidos (C7).
  function esDatosLugaresValidos(datosLugares, lugares, reglas, tiposLugar) {
    if (!esMapaSeguro(datosLugares) || !esObjetoPlano(lugares)) return false;
    const maximoNombre = AF.exigirNumero(reglas, 'maximoNombreHospital');
    const maximoCiudad = AF.exigirNumero(reglas, 'maximoCiudad');
    const formaValida = Object.keys(datosLugares).every((id) => {
      const d = datosLugares[id];
      return esClave(lugares, id) && tieneLasClaves(d, CLAVES_DATOS_LUGAR) && esTextoDeTope(d.nombre, maximoNombre) && esTextoDeTope(d.ciudad, maximoCiudad)
        && Boolean(buscarTipo(tiposLugar, d.tipo));
    });
    if (!formaValida) return false;
    const pares = Object.keys(lugares).map((id) => (Object.hasOwn(datosLugares, id) ? datosLugares[id] : lugares[id]))
      .map((l) => `${normalizar(l.nombre)}\u{1F}${normalizar(l.ciudad)}`);
    return new Set(pares).size === pares.length;
  }

  const CLAVES_EXTENSION = Object.freeze(['sobre', 'dias', 'antes', 'despues', 'motivo', 'papel', 'nombre', 'cuando']);

  // extensionesConvenio: sobre vigentes (con sus convenios); cada lista en orden de cuando; cada una con su forma, días de la
  // lista, después = antes + días, motivo y firma del equipo; las de piloto, en un lugar que tuvo piloto; las de contrato, en
  // uno con contrato; cada antes ≥ el después anterior de su mismo «sobre» (nunca acorta: C5).
  function esExtensionesConvenioValidas(extensionesConvenio, vigentes, reglas) {
    if (!esMapaSeguro(extensionesConvenio) || !esObjetoPlano(vigentes)) return false;
    const opciones = exigirLista(reglas, 'diasExtensionConvenio');
    const maximo = AF.exigirNumero(reglas, 'maximoPorque');
    const esValida = (x, lugar) => tieneLasClaves(x, CLAVES_EXTENSION) && esClave(SOBRE, x.sobre) && Number.isInteger(x.dias) && opciones.includes(x.dias)
      && esFecha(x.antes) && esFecha(x.despues) && aTexto(E.sumarDias(R.leerFechaTexto(x.antes), x.dias)) === x.despues
      && esTextoDeTope(x.motivo, maximo) && x.papel === HO.PAPEL_EQUIPO_QUIRO && esTextoConLetras(x.nombre) && AF.esMomento(x.cuando)
      && (x.sobre === SOBRE.piloto ? HO.tuvoPiloto(lugar) : lugar.convenio === HO.CONVENIOS.contrato);
    return Object.keys(extensionesConvenio).every((id) => {
      const lista = extensionesConvenio[id];
      if (!esClave(vigentes, id) || !Array.isArray(lista) || !lista.every((x) => esValida(x, vigentes[id]))) return false;
      const enOrden = lista.every((x, i) => i === 0 || lista[i - 1].cuando <= x.cuando);
      const nuncaAcorta = lista.every((x, i) => lista.slice(0, i).filter((y) => y.sobre === x.sobre).every((y) => x.antes >= y.despues));
      return enOrden && nuncaAcorta;
    });
  }

  // historialLugares: sobre vigentes; cada línea con su forma por tipo y la firma del equipo; un cuando que no retrocede (C3)
  function esHistorialLugaresValido(historialLugares, vigentes) {
    if (!esMapaSeguro(historialLugares) || !esObjetoPlano(vigentes)) return false;
    return Object.keys(historialLugares).every((id) => {
      const lista = historialLugares[id];
      return esClave(vigentes, id) && Array.isArray(lista) && lista.every(esEntradaHistorialValida) && lista.every((e, i) => i === 0 || lista[i - 1].cuando <= e.cuando);
    });
  }

  const api = Object.freeze({
    SOBRE,
    TIPOS_HISTORIAL,
    TEXTOS_HISTORIAL,
    nombrarConArticulo,
    nombrarTipo,
    describirDatosLugar,
    revisarDatosLugar,
    buscarLugarIgual,
    validarExtensionConvenio,
    calcularExtension,
    validarCorreccionLugar,
    describirCorreccion,
    describirConvenioActual,
    crearEntradaHistorial,
    agregarAlHistorial,
    armarHistorialLugar,
    esDatosLugaresValidos,
    esExtensionesConvenioValidas,
    esHistorialLugaresValido,
  });

  raiz.QuiroLugaresQuiro = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
