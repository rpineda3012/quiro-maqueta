'use strict';
// Los reportes del hospital y el registro de accesos, de loop_035 (DISENO_ADMINISTRADOR_HOSPITAL.md §6; D-107 (4), D-108 (3)
// y (4)): totales por lista y del hospital con la cifra de QUIRO (M1 de medicion.js, sin tocarla), el detalle por paciente
// de solo lectura con lo mínimo necesario (lista blanca, LOPDP 2021 y ASVS V8.3) y el registro de cada apertura del
// detalle, que solo se agrega.
// Amenazas: B1 (abrir el detalle pide el permiso a hospital.js con el hospital que el actor administra según lo guardado),
// B2 (el detalle no lleva cédula, teléfonos ni datos clínicos), B3 (no existe ninguna función que quite, edite u ordene
// de nuevo una entrada del registro; agregar devuelve una copia y no deja retroceder en el tiempo).
// Funciones puras (sin DOM ni reloj): el momento entra por parámetro. Navegador: globalThis.QuiroReportes; Node: module.exports.

(function iniciarModuloReportes(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const MED = enNode ? require('./medicion.js') : raiz.QuiroMedicion;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const MH = enNode ? require('./medicos_hospital.js') : raiz.QuiroMedicosHospital;
  // loop_035, tanda 2f (C-68): el nombre del titular (equipo.js) y el estado del cargo de la lista (alta.js)
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const AL = enNode ? require('./alta.js') : raiz.QuiroAlta;
  if (!E || !R || !MED || !HO || !MH || !Q || !AL) {
    throw new Error('reportes.js necesita estado.js, reglas.js, medicion.js, equipo.js, hospital.js, alta.js y medicos_hospital.js cargados antes');
  }

  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const esTextoConLetras = (v) => typeof v === 'string' && v.trim() !== '';
  const esMomento = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Boolean(R.leerMomentoTexto(v));
  const sigueEnLista = (p) => !p.operadoEl && !p.salidaEl;
  const fechaLegible = (texto) => {
    const fecha = R.leerFechaTexto(texto);
    return fecha ? E.formatearFecha(fecha) : '';
  };
  const DESENLACES_PERDIDOS = Object.freeze(['suspendida', 'movida']);
  const ESTADO_CONFIRMADA = 'confirmada';

  // ---------- Totales (§6.2): la cifra del hospital se recalcula con todas las fechas juntas, no es un promedio ----------
  const calcularM1De = (pacientes) => MED.calcularM1(MED.armarFechasCerradas(pacientes));

  // listas = [{ definicion, pacientes }] (solo las confirmadas: las elige quien llama) → { filas, total }
  function armarTotales(listas) {
    const todas = (listas || []).map(({ definicion, pacientes }) => ({ definicion, pacientes: pacientes || [] }));
    const filas = todas.map(({ definicion, pacientes }) => ({ listaId: definicion.id, enEspera: pacientes.filter(sigueEnLista).length, m1: calcularM1De(pacientes) }));
    const juntos = todas.flatMap((l) => l.pacientes);
    return { filas, total: { enEspera: filas.reduce((suma, f) => suma + f.enEspera, 0), m1: calcularM1De(juntos) } };
  }

  // loop_040, tanda 2e (§8.2; RP-I1): las columnas de cifras de «Totales por lista», una sola fuente para la pantalla y la pieza que la imprime
  const COLUMNAS_TOTALES = Object.freeze(['Lista', 'En espera', 'Fechas de quirófano dadas', 'Operadas', 'Suspendidas o movidas', 'Por causa evitable',
    'Causa por confirmar']);

  // «N (X de cada 100)» o «sin datos todavía» (nunca un 0 que aparente una medición, como medicion.js)
  const formatearCifra = (n) => String(n).replace('.', ',');
  function describirEvitables(m1) {
    if (!m1 || m1.porCien === null) return 'sin datos todavía';
    return `${m1.evitables} (${formatearCifra(m1.porCien)} de cada 100)`;
  }

  // ---------- Detalle por paciente (§6.2): lista blanca; una clave nueva = una entrada aquí y su prueba (RP5) ----------
  const CAMPOS_DETALLE = Object.freeze([
    Object.freeze({ clave: 'paciente', rotulo: 'Paciente' }),
    Object.freeze({ clave: 'cirugia', rotulo: 'Cirugía' }),
    Object.freeze({ clave: 'enListaDesde', rotulo: 'En la lista desde' }),
    Object.freeze({ clave: 'estado', rotulo: 'Estado' }),
    Object.freeze({ clave: 'fechaQuirofano', rotulo: 'Fecha de quirófano' }),
    Object.freeze({ clave: 'fechasPerdidas', rotulo: 'Fechas perdidas' }),
  ]);

  function describirEstado(p) {
    if (p.operadoEl) return `Operado el ${fechaLegible(p.operadoEl)}`;
    if (p.salidaEl) return `Salió de la lista el ${fechaLegible(p.salidaEl)}`;
    return 'En espera';
  }

  function describirFechaQuirofano(quirofano) {
    const q = quirofano || {};
    if (!R.leerFechaTexto(q.fecha)) return 'sin fecha';
    return `${fechaLegible(q.fecha)} (${q.aprobada ? 'aprobada' : 'tentativa'})`;
  }

  function describirFechasPerdidas(p, causas) {
    const perdidas = (p.fechasCerradas || []).filter((f) => DESENLACES_PERDIDOS.includes(f.desenlace));
    if (perdidas.length === 0) return 'Ninguna';
    const textos = perdidas.map((f) => {
      const causa = causas.find((c) => c.id === f.causa);
      const nombre = causa ? causa.nombre : (f.otraTexto || f.causa || 'sin causa');
      const marca = esClave(R.MARCAS, f.marca) ? R.MARCAS[f.marca] : R.MARCAS.porConfirmar;
      return `${nombre} (${marca})`;
    });
    return `${perdidas.length}: ${textos.join('; ')}`;
  }

  function armarFila(p, causas, ajustesLado) {
    const fila = {
      paciente: p.nombre,
      cirugia: R.describirCirugiaConLado({ cirugia: String(p.cirugia || ''), lado: p.lado }, ajustesLado).texto,
      enListaDesde: fechaLegible(p.ingresoEl),
      estado: describirEstado(p),
      fechaQuirofano: describirFechaQuirofano(p.quirofano),
      fechasPerdidas: describirFechasPerdidas(p, causas),
    };
    // Solo las claves de la lista blanca, en su orden
    return Object.fromEntries(CAMPOS_DETALLE.map((c) => [c.clave, fila[c.clave]]));
  }

  const fechaDeSalida = (p) => p.operadoEl || p.salidaEl;

  // opciones = { causas (R.CAUSAS o las del hospital), usaLado } → filas de solo lectura
  function armarDetalle(pacientes, opciones) {
    const o = opciones || {};
    if (!Array.isArray(o.causas)) throw new Error('El detalle necesita las causas para nombrar las fechas perdidas');
    const ajustesLado = { datosDeLaLista: o.usaLado ? ['lado'] : [] };
    const lista = pacientes || [];
    const enEspera = lista.filter(sigueEnLista).sort((a, b) => String(a.ingresoEl).localeCompare(String(b.ingresoEl)));
    const salieron = lista.filter((p) => !sigueEnLista(p)).sort((a, b) => fechaDeSalida(a).localeCompare(fechaDeSalida(b)));
    return [...enEspera, ...salieron].map((p) => armarFila(p, o.causas, ajustesLado));
  }

  // ---------- Registro de accesos (§6.3, D-108 (4)): solo se agrega ----------
  const CLAVES_APERTURA = Object.freeze(['cuentaId', 'nombre', 'papel', 'hospitalId', 'listaId', 'que', 'cuando', 'desde']);

  // datos = { actor, hospitalId, listaId, listaNombre, cantidad, desde, momento }
  function crearApertura(datos) {
    const { actor, hospitalId, listaId, listaNombre, cantidad, desde, momento } = datos || {};
    const a = actor || {};
    const pacientes = cantidad === 1 ? '1 paciente' : `${cantidad} pacientes`;
    return { cuentaId: a.cuentaId, nombre: a.nombre, papel: HO.PAPEL_ADMINISTRADOR, hospitalId, listaId,
      que: `Abrió el detalle por paciente de ${listaNombre} (${pacientes})`, cuando: R.convertirMomentoATexto(momento), desde };
  }

  // Sin catálogo: la forma. Con catálogo, además el hospital existe.
  function esAperturaValida(e, catalogos) {
    if (!esObjetoPlano(e) || R.tieneClavePeligrosa(e)) return false;
    const claves = Object.keys(e);
    if (claves.length !== CLAVES_APERTURA.length || !CLAVES_APERTURA.every((c) => Object.hasOwn(e, c))) return false;
    if (e.papel !== HO.PAPEL_ADMINISTRADOR || !esMomento(e.cuando)) return false;
    if (!['cuentaId', 'nombre', 'hospitalId', 'listaId', 'que', 'desde'].every((c) => esTextoConLetras(e[c]))) return false;
    return !catalogos || esClave(catalogos.HOSPITALES, e.hospitalId);
  }

  function agregarApertura(aperturas, entrada) {
    if (!Array.isArray(aperturas)) throw new Error('Falta el registro de accesos');
    if (!esAperturaValida(entrada)) throw new Error('Un acceso necesita quién, cuándo, qué y desde dónde');
    const ultima = aperturas.at(-1);
    if (ultima && entrada.cuando < ultima.cuando) throw new Error('Un acceso no puede quedar antes del último.');
    return [...aperturas, Object.assign({}, entrada)];
  }

  // Las de un hospital, las más nuevas primero (copia: el registro guardado no cambia de orden)
  function listarAperturasDe(aperturas, hospitalId) {
    return (aperturas || []).filter((a) => a && a.hospitalId === hospitalId).reverse();
  }

  // Lo que lee el guardado 9 (§8.3)
  function esAperturasValidas(aperturas, catalogos) {
    return Array.isArray(aperturas) && aperturas.every((a) => esAperturaValida(a, catalogos))
      && aperturas.every((a, i) => i === 0 || aperturas[i - 1].cuando <= a.cuando);
  }

  // ---------- Abrir el detalle (D-107 (4)): el permiso, las filas y la entrada del registro, en un solo paso ----------
  const listarDefiniciones = (estado) => [...estado.catalogos.LISTAS, ...(estado.listasCreadas || [])];

  // estado = { catalogos: { HOSPITALES, LISTAS }, listasCreadas, listas: { [listaId]: { pacientes } }, hospitales, aperturas, reglas }
  // opciones = { desde, causas, usaLado } → { aperturas, entrada, filas }
  function abrirDetalle(estado, listaId, actor, momento, opciones) {
    if (!(momento instanceof Date)) throw new Error('Falta el momento');
    const o = opciones || {};
    if (!esTextoConLetras(o.desde)) throw new Error('Falta desde dónde se abre el detalle');
    const hoy = new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
    const definicion = listarDefiniciones(estado).find((l) => l.id === listaId);
    if (!definicion) throw new Error(`La lista ${listaId} no existe`);
    const quien = HO.reconocerActor(estado.hospitales, actor);
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) throw new Error(HO.MOTIVOS.soloAdministrador);
    const objetivo = HO.describirObjetivo(estado, definicion.hospitalId, hoy);
    HO.exigirPermiso(quien, objetivo, 'RD');
    const confirmacion = MH.describirConfirmacion(definicion, objetivo.convenio);
    if (!confirmacion || confirmacion.estado !== ESTADO_CONFIRMADA) throw new Error('Esta lista todavía no es del hospital: su detalle no está en los reportes.');
    const pacientes = estado.listas && esClave(estado.listas, listaId) ? estado.listas[listaId].pacientes || [] : [];
    const filas = armarDetalle(pacientes, o);
    const entrada = crearApertura({ actor: quien, hospitalId: definicion.hospitalId, listaId, listaNombre: definicion.nombre, cantidad: filas.length, desde: o.desde, momento });
    return { aperturas: agregarApertura(estado.aperturas || [], entrada), entrada, filas };
  }

  // ---------- loop_035, tanda 2f (§6.2, §7.1; C-68): lo que dibujan «Reportes» y los accesos de «Administración» ----------
  // El permiso del actor sobre ESE hospital según lo guardado (B1); la vista solo dibuja lo que esto devuelve.
  function exigirAdministradorDe(estado, hospitalId, actor, hoy, accion) {
    if (!(hoy instanceof Date)) throw new Error('La pantalla necesita la fecha de hoy');
    const quien = HO.reconocerActor(estado.hospitales, actor);
    if (quien.papel !== HO.PAPEL_ADMINISTRADOR) throw new Error(HO.MOTIVOS.soloAdministrador);
    const objetivo = HO.describirObjetivo(estado, hospitalId, hoy);
    HO.exigirPermiso(quien, objetivo, accion);
    return objetivo;
  }

  // estado = { catalogos: { HOSPITALES, LISTAS, ESPECIALIDADES, CUENTAS }, cuentas, listasCreadas, listas, hospitales, cargoListas, reglas }
  // → { hospital: { id, nombre, convenio }, filas: [{ listaId, nombre, servicio, titular, sinTratante, enEspera, m1 }], total }.
  // Solo las listas confirmadas de ese hospital; sin un solo dato de paciente (B2: los totales son números).
  function armarPantallaReportes(estado, hospitalId, actor, hoy) {
    const objetivo = exigirAdministradorDe(estado, hospitalId, actor, hoy, 'RT');
    const cuentas = Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
    const confirmadas = listarDefiniciones(estado).filter((d) => d.hospitalId === hospitalId).map((d) => MH.aplicarCargo(d, estado.cargoListas))
      .filter((d) => {
        const c = MH.describirConfirmacion(d, objetivo.convenio);
        return Boolean(c) && c.estado === ESTADO_CONFIRMADA;
      });
    const totales = armarTotales(confirmadas.map((d) => ({ definicion: d, pacientes: estado.listas && esClave(estado.listas, d.id) ? estado.listas[d.id].pacientes : [] })));
    const filas = confirmadas.map((d, i) => {
      const aCargo = MH.describirCargo(estado.cargoListas, d, hoy, estado.reglas).estado === AL.ESTADOS_CARGO.aCargo;
      return Object.assign({ nombre: d.nombre, servicio: estado.catalogos.ESPECIALIDADES[d.especialidadId], titular: aCargo ? cuentas[d.titularId].nombre : null,
        sinTratante: !aCargo }, totales.filas[i]);
    });
    const convenio = HO.describirConvenio(estado.catalogos.HOSPITALES[hospitalId], hoy, estado.reglas);
    return { hospital: { id: hospitalId, nombre: objetivo.nombreHospital, convenio }, filas, total: totales.total };
  }

  // Los accesos de ese hospital, los más nuevos primero (RA). estado = { catalogos: { HOSPITALES }, hospitales, aperturas, reglas }
  function listarAccesos(estado, hospitalId, actor, hoy) {
    exigirAdministradorDe(estado, hospitalId, actor, hoy, 'RA');
    return listarAperturasDe(estado.aperturas, hospitalId).map((a) => Object.assign({}, a));
  }

  const api = Object.freeze({
    CAMPOS_DETALLE,
    COLUMNAS_TOTALES,
    armarTotales,
    describirEvitables,
    armarDetalle,
    crearApertura,
    agregarApertura,
    listarAperturasDe,
    esAperturasValidas,
    abrirDetalle,
    armarPantallaReportes,
    listarAccesos,
  });

  raiz.QuiroReportes = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
