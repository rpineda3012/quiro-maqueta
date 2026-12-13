'use strict';
// El catálogo de suscripción de loop_040 (DISENO_CATALOGO_IDIOMA_REPORTES.md §4 y §5.2; D-143, D-145 a D-147; amenazas S1 a S6
// y S12): países (moneda y documento), impuestos por país con vigencia y precios de cada plan por país y
// periodo. Una sola regla de vigencia para las tres listas. Cambiar algo = agregar una versión (nunca se edita, borra ni
// reordena una: lo ya cobrado no cambia). Dinero en enteros (centavos) y tasas en centésimas de punto porcentual; cada impuesto
// se redondea por separado, mitad hacia arriba. Lo que vale en un país (moneda, precio, impuesto) es dato: aquí no hay ninguno.
// Funciones puras, sin DOM ni reloj: catálogo, fecha, reglas y quien actúa entran por parámetro. Textos en español (el idioma no
// va en la maqueta, decisión del dueño del 2026-12-12; §19, C-2). Tanda 2c (Q2 del Director; §19, C-13): sin datos en inglés: cada país
// tiene un nombre y un rótulo del documento, y no tiene idioma de lo impreso; cada moneda, su nombre en singular y en plural.
// Navegador: globalThis.QuiroCatalogoSuscripcion (después de hospital.js); Node: module.exports.

(function iniciarModuloCatalogoSuscripcion(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  if (!R || !AF || !HO) throw new Error('catalogo_suscripcion.js necesita reglas.js, ayudantes_forma.js y hospital.js cargados antes');

  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const ACCION = 'CS';
  const PAPEL_EQUIPO = HO.PAPEL_EQUIPO_QUIRO;
  const DIVISOR_TASA = 10000; // tasa en centésimas de punto: base × tasa / 10000
  const MITAD_TASA = DIVISOR_TASA / 2;
  const CIFRAS_TASA = 2;
  const MESES_POR_ANIO = 12;
  const PAIS_ID = /^[A-Z]{2}$/;
  const LISTAS = Object.freeze({
    paises: Object.freeze({ prefijo: 'vpa', clave: Object.freeze(['paisId']) }),
    impuestos: Object.freeze({ prefijo: 'vim', clave: Object.freeze(['impuestoId']) }),
    precios: Object.freeze({ prefijo: 'vpr', clave: Object.freeze(['planId', 'paisId', 'periodo']) }),
  });
  const NOMBRES_LISTAS = Object.freeze(Object.keys(LISTAS));
  const CLAVES_VERSION = Object.freeze({
    paises: Object.freeze(['id', 'paisId', 'nombre', 'moneda', 'documento', 'desde', 'firma', 'porque']),
    impuestos: Object.freeze(['id', 'impuestoId', 'paisId', 'nombre', 'tasa', 'cobra', 'desde', 'firma', 'porque']),
    precios: Object.freeze(['id', 'planId', 'paisId', 'periodo', 'moneda', 'centavos', 'desde', 'firma', 'porque']),
  });
  const CLAVES_FIRMA = Object.freeze(['papel', 'nombre', 'cuando']);
  const PERIODOS = Object.freeze({ mensual: 'al mes', anual: 'al año' });

  // Una validación nueva es código (una entrada y su prueba), no dato: un dato no ejecuta nada (S11). → null o el error.
  const LETRAS_Y_NUMEROS = /^[A-Za-z0-9]{5,20}$/;
  // tanda 2d (§7.3; §19, C-18): detalle = cómo se revisa, dicho en la ficha del país («Cédula · se revisa con …»)
  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §4): pista = lo que dice bajo el número al anotar a un paciente (la pista vive con su regla)
  const VALIDACIONES_DOCUMENTO = Object.freeze({
    cedulaEcuador: Object.freeze({ nombre: 'Cédula de Ecuador (dígito verificador)', detalle: 'se revisa con el dígito verificador de Ecuador',
      pista: '10 números, sin guiones.', revisar: (texto, ajustes) => R.validarCedulaPersona(texto, ajustes) }),
    letrasYNumeros: Object.freeze({ nombre: 'De 5 a 20 letras o números', detalle: 'de 5 a 20 letras o números', pista: 'De 5 a 20 letras o números, sin espacios.',
      revisar: (texto) => (LETRAS_Y_NUMEROS.test(String(texto === undefined || texto === null ? '' : texto).trim()) ? null : 'Escriba de 5 a 20 letras o números, sin espacios.') }),
  });

  const TEXTOS = Object.freeze({
    fecha: 'Esa fecha no es válida.',
    lista: 'Esa lista no está en el catálogo.',
    sinPrecioPlan: 'Ese plan no tiene precio en QUIRO.',
    monedaDelPais: 'La moneda de ese país no está en QUIRO.',
    sinPais: 'Ese país no está en QUIRO.',
    sinImpuesto: 'Ese impuesto no está en QUIRO.',
    queEs: 'Falta saber si es un plan o un contrato.',
    lugarSinPais: 'Ese lugar no tiene país en QUIRO.',
    monto: 'El monto es un número entero de centavos.',
    tasa: 'La tasa de un impuesto es un número entero de centésimas.',
    periodo: 'Ese periodo no existe.',
    describir: 'Ese precio no se puede describir.',
    firma: 'El equipo de QUIRO firma con su nombre.',
    momento: 'Falta el momento',
    desdeVacio: 'Escriba desde qué día rige.',
    desdeMal: 'Escriba una fecha válida.',
    desdeAntes: 'Desde hoy o después: lo ya cobrado no cambia.',
    porqueVacio: 'Escriba por qué lo cambia.',
    igual: 'Es igual a lo que rige ese día: no hay nada que cambiar.',
    mensualVacio: 'Escriba el precio al mes.',
    anualVacio: 'Escriba el precio al año.',
    montoForma: 'Escriba el precio con números, por ejemplo 15 o 15,50.',
    montoCero: 'El precio es mayor que 0: lo gratis es la prueba.',
    tope: (cifra, moneda, periodo) => `Hasta ${cifra} ${moneda} ${periodo}: un precio mayor suele ser un error de tipeo.`,
    anualMayor: `El precio al año no puede pasar de ${MESES_POR_ANIO} veces el precio al mes.`,
    paisVacio: 'Escriba las 2 letras del país.',
    paisForma: 'Son 2 letras, como EC o PE.',
    paisRepetido: 'Ese país ya está: cámbielo desde su sección.',
    nombreVacio: 'Escriba el nombre del país.',
    rotuloVacio: 'Escriba el nombre del documento.',
    moneda: 'Elija la moneda.',
    validacion: 'Elija cómo se revisa el documento.',
    impuestoVacio: 'Escriba el nombre del impuesto, como sale en la factura.',
    impuestoRepetido: 'Ese impuesto ya existe: use otro nombre o cambie su tasa.',
    otroConEseNombre: 'Ese día o después ya se cobra otro impuesto con este nombre: deje de cobrar el otro primero.',
    tasaVacia: 'Escriba la tasa.',
    tasaForma: 'Escriba la tasa con números, por ejemplo 15 o 10,5.',
    tasaRango: (maxima) => `Entre 0,01 y ${maxima} %: una tasa mayor suele ser un error de tipeo.`,
    yaNoSeCobra: 'Ese día ya no se cobra.',
    sinPaisDescripcion: 'Todavía no hay precio para ese país.',
    sinPrecio: (pais) => `Todavía no vendemos en ${pais}.`,
    otraMoneda: (moneda) => `Todavía no hay precio en ${moneda}.`,
  });

  // ---------- Fechas como texto AAAA-MM-DD (se comparan como texto) ----------
  function leerFecha(fecha) {
    const texto = fecha instanceof Date ? R.convertirFechaATexto(fecha) : fecha;
    if (typeof texto !== 'string' || !R.leerFechaTexto(texto)) throw new Error(TEXTOS.fecha);
    return texto;
  }

  // ---------- §4.1: el catálogo unido y la regla de vigencia ----------
  // fabrica primero, luego lo del equipo en su orden; monedas y planes viajan con él (los usan el precio y sus textos)
  function unirCatalogo(fabrica, guardado, base) {
    const g = guardado || {};
    const b = base || {};
    const unir = (lista) => Object.freeze([...(fabrica[lista] || []), ...(Array.isArray(g[lista]) ? g[lista] : [])]);
    return Object.freeze({ paises: unir('paises'), impuestos: unir('impuestos'), precios: unir('precios'), paisPredeterminado: fabrica.paisPredeterminado,
      monedas: b.monedas || [], planes: b.planes || [] });
  }

  const cumpleFiltro = (version, filtro) => Object.keys(filtro).every((k) => version[k] === filtro[k]);

  // La de «desde» mayor que no pasa de la fecha; a igual «desde», la última de la lista (así se corrige una programada sin editarla)
  function buscarVigente(lista, filtro, fecha) {
    const dia = leerFecha(fecha);
    let vigente = null;
    (lista || []).forEach((v) => {
      if (cumpleFiltro(v, filtro) && v.desde <= dia && (!vigente || v.desde >= vigente.desde)) vigente = v;
    });
    return vigente;
  }

  const filtroDe = (lista, version) => Object.fromEntries(LISTAS[lista].clave.map((k) => [k, version[k]]));

  function exigirLista(lista) {
    if (!NOMBRES_LISTAS.includes(lista)) throw new Error(TEXTOS.lista);
    return lista;
  }

  // rige · programada · reemplazada (otra posterior con la misma fecha) · yaNoRige
  function describirEstadoVersion(catalogo, lista, version, hoy) {
    const versiones = catalogo[exigirLista(lista)];
    const dia = leerFecha(hoy);
    const filtro = filtroDe(lista, version);
    if (buscarVigente(versiones, filtro, dia) === version) return 'rige';
    const posicion = versiones.indexOf(version);
    if (versiones.some((v, i) => i > posicion && cumpleFiltro(v, filtro) && v.desde === version.desde)) return 'reemplazada';
    return version.desde > dia ? 'programada' : 'yaNoRige';
  }

  // ---------- §4.3: el precio vigente (matriz cerrada; gana la primera fila) ----------
  const buscarEn = (lista, campo, valor) => (Array.isArray(lista) ? lista.find((x) => x[campo] === valor) : undefined) || null;
  const buscarPais = (catalogo, paisId, fecha) => (typeof paisId === 'string' ? buscarVigente(catalogo.paises, { paisId }, fecha) : null);

  function exigirPlanConPrecio(catalogo, planId, periodo) {
    const plan = buscarEn(catalogo.planes, 'id', planId);
    if (!plan || plan.conPrecio !== true || !plan.periodos.includes(periodo)) throw new Error(TEXTOS.sinPrecioPlan);
    return plan;
  }

  function exigirMoneda(catalogo, codigo) {
    const moneda = buscarEn(catalogo.monedas, 'codigo', codigo);
    if (!moneda) throw new Error(TEXTOS.monedaDelPais);
    return moneda;
  }

  function buscarPrecio(catalogo, consulta) {
    const { planId, paisId, periodo, fecha } = consulta || {};
    exigirPlanConPrecio(catalogo, planId, periodo);
    const pais = buscarPais(catalogo, paisId, fecha);
    if (!pais) return { estado: 'sinPais' };
    const moneda = exigirMoneda(catalogo, pais.moneda);
    const version = buscarVigente(catalogo.precios, { planId, paisId, periodo }, fecha);
    if (!version) return { estado: 'sinPrecio', pais };
    if (version.moneda !== pais.moneda) return { estado: 'otraMoneda', pais, moneda };
    return { estado: 'conPrecio', pais, moneda, centavos: version.centavos, version };
  }

  // ---------- §4.4 y §4.5: impuestos vigentes y montos ----------
  function listarImpuestos(catalogo, paisId, fecha) {
    const ids = [...new Set(catalogo.impuestos.filter((v) => v.paisId === paisId).map((v) => v.impuestoId))];
    return ids.map((impuestoId) => buscarVigente(catalogo.impuestos, { impuestoId }, fecha))
      .filter((v) => v && v.cobra === true)
      .map((v) => ({ impuestoId: v.impuestoId, nombre: v.nombre, tasa: v.tasa }));
  }

  // R-2 (§19, C-56): ¿hay un día en que ese impuesto y otro del mismo país con el mismo nombre se cobran a la vez? Lo que se cobra
  // solo cambia en un «desde», así que basta mirar los «desde» de los dos. La usan las escrituras y la 13 (la misma regla).
  function chocaElNombre(impuestos, impuestoId) {
    const propias = impuestos.filter((v) => v.impuestoId === impuestoId);
    if (propias.length === 0) return false;
    const cobra = (id, dia) => { const v = buscarVigente(impuestos, { impuestoId: id }, dia); return Boolean(v) && v.cobra === true; };
    const nombre = R.normalizarTexto(propias[0].nombre);
    const otras = impuestos.filter((v) => v.impuestoId !== impuestoId && v.paisId === propias[0].paisId && R.normalizarTexto(v.nombre) === nombre);
    return [...new Set(otras.map((v) => v.impuestoId))].some((otroId) => {
      const dias = new Set([...propias, ...otras.filter((v) => v.impuestoId === otroId)].map((v) => v.desde));
      return [...dias].some((dia) => cobra(impuestoId, dia) && cobra(otroId, dia));
    });
  }

  // Cada impuesto en enteros, mitad hacia arriba, por separado; el total es la suma (como lo muestra una factura)
  function calcularTotal(centavos, impuestos) {
    if (!Number.isSafeInteger(centavos) || centavos < 0) throw new Error(TEXTOS.monto);
    const conMonto = (impuestos || []).map((i) => {
      if (!Number.isSafeInteger(i.tasa) || i.tasa < 0) throw new Error(TEXTOS.tasa);
      return { impuestoId: i.impuestoId, nombre: i.nombre, tasa: i.tasa, centavos: Math.floor((centavos * i.tasa + MITAD_TASA) / DIVISOR_TASA) };
    });
    return { base: centavos, impuestos: conMonto, total: conMonto.reduce((suma, i) => suma + i.centavos, centavos) };
  }

  // ---------- §4.6: el país que paga los impuestos (matriz cerrada) ----------
  function elegirPaisDeImpuestos(entrada) {
    const e = entrada || {};
    const existe = (paisId) => Boolean(buscarPais(e.catalogo, paisId, e.fecha));
    if (e.que === 'contrato') {
      if (existe(e.paisLugar)) return e.paisLugar;
      throw new Error(TEXTOS.lugarSinPais); // nunca un país supuesto
    }
    if (e.que !== 'plan') throw new Error(TEXTOS.queEs);
    const deFactura = e.datosFactura ? e.datosFactura.paisId : null;
    if (existe(deFactura)) return deFactura;
    if (existe(e.paisCuenta)) return e.paisCuenta;
    return e.catalogo.paisPredeterminado;
  }

  // ---------- §4.7: cómo se dice ----------
  // Sin decimales si la parte menor es 0; si no, con todas sus cifras y coma (sin separador de miles: «1.500» tiene dos lecturas)
  function formatearDinero(centavos, decimales) {
    const divisor = 10 ** decimales;
    const menor = centavos % divisor;
    const entero = Math.floor(centavos / divisor);
    return menor === 0 ? String(entero) : `${entero},${String(menor).padStart(decimales, '0')}`;
  }

  // Una tasa: sin los ceros del final («15», «10,5», «12,25»)
  function formatearTasa(tasa) {
    if (!Number.isSafeInteger(tasa) || tasa < 0) throw new Error(TEXTOS.tasa);
    const texto = formatearDinero(tasa, CIFRAS_TASA);
    return texto.includes(',') ? texto.replace(/0+$/, '') : texto;
  }

  const nombrarMoneda = (moneda, centavos) => (centavos === 10 ** moneda.decimales ? moneda.nombres.uno : moneda.nombres.otros);

  // tanda 2d (§7.2; §19, C-18): un monto como lo dicen las pantallas del catálogo («15 dólares», «1 dólar», «17,25 dólares»)
  function describirMonto(centavos, moneda) {
    if (!Number.isSafeInteger(centavos) || centavos < 0) throw new Error(TEXTOS.monto);
    return `${formatearDinero(centavos, moneda.decimales)} ${nombrarMoneda(moneda, centavos)}`;
  }
  const decirImpuesto = (i) => `el ${i.nombre} del ${formatearTasa(i.tasa)} %`;
  const unirConY = (partes) => (partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`);

  function describirPrecio(entrada) {
    const { precio, impuestos, periodo } = entrada || {};
    if (!Object.hasOwn(PERIODOS, periodo)) throw new Error(TEXTOS.periodo);
    const p = precio || {};
    if (p.estado === 'sinPais') return TEXTOS.sinPaisDescripcion;
    if (p.estado === 'sinPrecio') return TEXTOS.sinPrecio(p.pais.nombre);
    if (p.estado === 'otraMoneda') return TEXTOS.otraMoneda(p.moneda.nombres.otros);
    if (p.estado !== 'conPrecio') throw new Error(TEXTOS.describir);
    const lista = impuestos || [];
    const base = `${formatearDinero(p.centavos, p.moneda.decimales)} ${nombrarMoneda(p.moneda, p.centavos)} ${PERIODOS[periodo]}`;
    if (lista.length === 0) return `${base}, sin impuestos`;
    const total = formatearDinero(calcularTotal(p.centavos, lista).total, p.moneda.decimales);
    const que = lista.length === 1 ? lista[0].nombre : 'impuestos';
    return `${base} más ${que} (${total} con ${unirConY(lista.map(decirImpuesto))})`;
  }

  // ---------- Leer lo escrito: montos y tasas ----------
  // Una sola coma o punto seguida de 1 o 2 cifras (según la moneda); «1.500» y «1,500» se rechazan: dos lecturas (D-144)
  function leerCifra(texto, decimales) {
    const limpio = String(texto === undefined || texto === null ? '' : texto).trim();
    if (limpio === '') return { vacio: true };
    const forma = decimales > 0 ? new RegExp(`^(\\d+)(?:[.,](\\d{1,${decimales}}))?$`) : /^(\d+)$/;
    const partes = forma.exec(limpio);
    if (!partes) return { forma: true };
    const valor = Number(partes[1]) * 10 ** decimales + Number((partes[2] || '').padEnd(decimales, '0') || 0);
    return Number.isSafeInteger(valor) ? { valor } : { forma: true };
  }

  function leerMonto(texto, moneda) {
    const r = leerCifra(texto, moneda.decimales);
    if (r.vacio) return { vacio: true };
    if (r.forma) return { error: TEXTOS.montoForma };
    if (r.valor === 0) return { error: TEXTOS.montoCero };
    return { centavos: r.valor };
  }

  function leerTasa(texto, reglas) {
    const maxima = AF.exigirNumero(reglas, 'tasaMaxima');
    const r = leerCifra(texto, CIFRAS_TASA);
    if (r.vacio) return { error: TEXTOS.tasaVacia };
    if (r.forma) return { error: TEXTOS.tasaForma };
    if (r.valor < 1 || r.valor > maxima) return { error: TEXTOS.tasaRango(formatearTasa(maxima)) };
    return { tasa: r.valor };
  }

  // ---------- §4.2: lo común de toda versión nueva ----------
  // El permiso, primero (regla 0a: sin mirar el lugar); la firma lleva nombre
  function exigirEquipo(actor) {
    HO.exigirPermiso(actor, {}, ACCION);
    if (estaVacio(actor.nombre)) throw new Error(TEXTOS.firma);
    return actor;
  }

  function revisarTexto(texto, maximo, vacio) {
    if (estaVacio(texto)) return vacio;
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(String(texto))) return AF.TEXTO_NO_SE_VEN;
    const largo = AF.contarLetras(texto);
    return largo > maximo ? AF.describirSobran(maximo, largo) : null;
  }

  const revisarPorque = (reglas, porque) => revisarTexto(porque, AF.exigirNumero(reglas, 'maximoPorque'), TEXTOS.porqueVacio);

  function revisarDesde(desde, hoy) {
    if (estaVacio(desde)) return TEXTOS.desdeVacio;
    const texto = limpiar(desde);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || !R.leerFechaTexto(texto)) return TEXTOS.desdeMal;
    return texto < leerFecha(hoy) ? TEXTOS.desdeAntes : null;
  }

  const ponerError = (errores, campo, error) => { if (error && !errores[campo]) errores[campo] = error; };
  const catalogoDe = (ctx) => unirCatalogo(ctx.fabrica, ctx.guardado, { monedas: ctx.monedas, planes: ctx.planes });

  function exigirPaisVigente(catalogo, paisId, fecha) {
    const pais = buscarPais(catalogo, paisId, fecha);
    if (!pais) throw new Error(TEXTOS.sinPais);
    return pais;
  }

  function exigirMomento(momento) {
    if (!(momento instanceof Date) || Number.isNaN(momento.getTime())) throw new Error(TEXTOS.momento);
    return momento;
  }

  const diaDe = (momento) => new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
  const firmar = (actor, momento) => ({ papel: PAPEL_EQUIPO, nombre: limpiar(actor.nombre), cuando: R.convertirMomentoATexto(momento) });
  // R-1 (§19, C-55): después del mayor, no del largo de la lista: un guardado válido puede traer huecos y nunca se repite un id
  function siguienteId(ctx, lista, mas) {
    const prefijo = `${LISTAS[lista].prefijo}-`;
    const numeros = ((ctx.guardado && ctx.guardado[lista]) || []).map((v) => (v && typeof v.id === 'string' ? v.id : ''))
      .filter((id) => id.startsWith(prefijo) && /^\d+$/.test(id.slice(prefijo.length))).map((id) => Number(id.slice(prefijo.length)));
    return `${prefijo}${Math.max(0, ...numeros) + (mas || 1)}`;
  }

  // Escribe al final de su lista, sobre una copia: lo guardado que entró no cambia
  function agregarAl(ctx, lista, versiones) {
    const g = ctx.guardado || {};
    const copia = Object.fromEntries(NOMBRES_LISTAS.map((l) => [l, [...(Array.isArray(g[l]) ? g[l] : [])]]));
    copia[lista].push(...versiones);
    return copia;
  }

  // validar(ctx, datos, actor, hoy) → errores; escribir(...) lanza el primero o arma las versiones
  function crearEscritura(validar, armar) {
    return (ctx, datos, actor, momento) => {
      exigirEquipo(actor);
      const cuando = exigirMomento(momento);
      AF.lanzarPrimerError(validar(ctx, datos, actor, diaDe(cuando)));
      return armar(ctx, datos || {}, firmar(actor, cuando), diaDe(cuando));
    };
  }

  // ---------- Precio: mensual y anual a la vez (nunca uno solo) ----------
  function validarVersionPrecio(ctx, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    const catalogo = catalogoDe(ctx);
    exigirPlanConPrecio(catalogo, d.planId, 'mensual');
    const pais = exigirPaisVigente(catalogo, d.paisId, hoy);
    const errores = {};
    const desdeError = revisarDesde(d.desde, hoy);
    const dia = desdeError ? leerFecha(hoy) : limpiar(d.desde);
    const paisEseDia = buscarPais(catalogo, d.paisId, dia) || pais;
    const moneda = exigirMoneda(catalogo, paisEseDia.moneda);
    const mensual = leerMonto(d.mensual, moneda);
    const anual = leerMonto(d.anual, moneda);
    const nombre = moneda.nombres.otros;
    ponerError(errores, 'mensual', mensual.vacio ? TEXTOS.mensualVacio : mensual.error);
    ponerError(errores, 'mensual', mensual.centavos > moneda.topeCentavos ? TEXTOS.tope(formatearDinero(moneda.topeCentavos, moneda.decimales), nombre, PERIODOS.mensual) : null);
    ponerError(errores, 'anual', anual.vacio ? TEXTOS.anualVacio : anual.error);
    const topeAnual = moneda.topeCentavos * MESES_POR_ANIO;
    ponerError(errores, 'anual', anual.centavos > topeAnual ? TEXTOS.tope(formatearDinero(topeAnual, moneda.decimales), nombre, PERIODOS.anual) : null);
    if (!errores.mensual && !errores.anual && anual.centavos > mensual.centavos * MESES_POR_ANIO) errores.anual = TEXTOS.anualMayor;
    ponerError(errores, 'desde', desdeError);
    ponerError(errores, 'porque', revisarPorque(ctx.reglas, d.porque));
    if (Object.keys(errores).length === 0) {
      const regira = (periodo) => buscarPrecio(catalogo, { planId: d.planId, paisId: d.paisId, periodo, fecha: dia });
      const [m, a] = [regira('mensual'), regira('anual')];
      if (m.estado === 'conPrecio' && a.estado === 'conPrecio' && m.centavos === mensual.centavos && a.centavos === anual.centavos) errores.mensual = TEXTOS.igual;
    }
    return errores;
  }

  const agregarVersionPrecio = crearEscritura(validarVersionPrecio, (ctx, d, firma) => {
    const catalogo = catalogoDe(ctx);
    const desde = limpiar(d.desde);
    const moneda = exigirMoneda(catalogo, exigirPaisVigente(catalogo, d.paisId, desde).moneda);
    const porque = limpiar(d.porque);
    const crear = (periodo, texto, mas) => ({ id: siguienteId(ctx, 'precios', mas), planId: d.planId, paisId: d.paisId, periodo, moneda: moneda.codigo,
      centavos: leerMonto(texto, moneda).centavos, desde, firma, porque });
    const versiones = [crear('mensual', d.mensual, 1), crear('anual', d.anual, 2)];
    return { catalogoGuardado: agregarAl(ctx, 'precios', versiones), versiones };
  });

  // ---------- Países: desde hoy (P5) ----------
  const leerPaisId = (texto) => limpiar(texto).toUpperCase();

  function revisarDatosPais(ctx, d, errores) {
    const reglas = ctx.reglas;
    const maxNombre = AF.exigirNumero(reglas, 'maximoNombrePais');
    const maxRotulo = AF.exigirNumero(reglas, 'maximoRotuloDocumento');
    ponerError(errores, 'nombre', revisarTexto(d.nombre, maxNombre, TEXTOS.nombreVacio));
    ponerError(errores, 'moneda', buscarEn(ctx.monedas, 'codigo', d.moneda) ? null : TEXTOS.moneda);
    ponerError(errores, 'validacion', typeof d.validacion === 'string' && Object.hasOwn(VALIDACIONES_DOCUMENTO, d.validacion) ? null : TEXTOS.validacion);
    ponerError(errores, 'rotulo', revisarTexto(d.rotulo, maxRotulo, TEXTOS.rotuloVacio));
    ponerError(errores, 'porque', revisarPorque(reglas, d.porque));
    return errores;
  }

  function validarPaisNuevo(ctx, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    const errores = {};
    const paisId = leerPaisId(d.paisId);
    if (paisId === '') errores.paisId = TEXTOS.paisVacio;
    else if (!PAIS_ID.test(paisId)) errores.paisId = TEXTOS.paisForma;
    else if (catalogoDe(ctx).paises.some((v) => v.paisId === paisId)) errores.paisId = TEXTOS.paisRepetido;
    leerFecha(hoy);
    return revisarDatosPais(ctx, d, errores);
  }

  const armarVersionPais = (ctx, d, firma, hoy, paisId) => ({ id: siguienteId(ctx, 'paises'), paisId, nombre: limpiar(d.nombre), moneda: d.moneda,
    documento: { rotulo: limpiar(d.rotulo), validacion: d.validacion }, desde: leerFecha(hoy), firma, porque: limpiar(d.porque) });

  const agregarPais = crearEscritura(validarPaisNuevo, (ctx, d, firma, hoy) => {
    const version = armarVersionPais(ctx, d, firma, hoy, leerPaisId(d.paisId));
    return { catalogoGuardado: agregarAl(ctx, 'paises', [version]), version };
  });

  function validarCambioPais(ctx, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    const vigente = exigirPaisVigente(catalogoDe(ctx), d.paisId, hoy);
    const errores = revisarDatosPais(ctx, d, {});
    if (Object.keys(errores).length === 0) {
      const igual = limpiar(d.nombre) === vigente.nombre && d.moneda === vigente.moneda && d.validacion === vigente.documento.validacion
        && limpiar(d.rotulo) === vigente.documento.rotulo;
      if (igual) errores.nombre = TEXTOS.igual;
    }
    return errores;
  }

  // Cambiar la moneda no convierte los precios: quedan en «otraMoneda» hasta que el equipo ponga uno (fila 5 de §4.3)
  const agregarVersionPais = crearEscritura(validarCambioPais, (ctx, d, firma, hoy) => {
    const version = armarVersionPais(ctx, d, firma, hoy, d.paisId);
    return { catalogoGuardado: agregarAl(ctx, 'paises', [version]), version };
  });

  // ---------- Impuestos ----------
  function exigirImpuesto(catalogo, impuestoId) {
    const primera = typeof impuestoId === 'string' ? catalogo.impuestos.find((v) => v.impuestoId === impuestoId) : null;
    if (!primera) throw new Error(TEXTOS.sinImpuesto);
    return primera;
  }

  function validarImpuestoNuevo(ctx, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    const catalogo = catalogoDe(ctx);
    exigirPaisVigente(catalogo, d.paisId, hoy);
    const errores = {};
    ponerError(errores, 'nombre', revisarTexto(d.nombre, AF.exigirNumero(ctx.reglas, 'maximoNombreImpuesto'), TEXTOS.impuestoVacio));
    const desdeError = revisarDesde(d.desde, hoy);
    if (!errores.nombre) {
      // R-2: el nuevo se cobra desde su «desde» en adelante; choca con otro del mismo nombre que se cobre ese día o después
      const nuevo = { impuestoId: siguienteImpuestoId(catalogo, d.paisId), paisId: d.paisId, nombre: limpiar(d.nombre), cobra: true,
        desde: desdeError ? leerFecha(hoy) : limpiar(d.desde) };
      if (chocaElNombre([...catalogo.impuestos, nuevo], nuevo.impuestoId)) errores.nombre = TEXTOS.impuestoRepetido;
    }
    ponerError(errores, 'tasa', leerTasa(d.tasa, ctx.reglas).error);
    ponerError(errores, 'desde', desdeError);
    ponerError(errores, 'porque', revisarPorque(ctx.reglas, d.porque));
    return errores;
  }

  function siguienteImpuestoId(catalogo, paisId) {
    const prefijo = `${paisId.toLowerCase()}-`;
    const numeros = catalogo.impuestos.map((v) => v.impuestoId).filter((id) => id.startsWith(prefijo) && /^\d+$/.test(id.slice(prefijo.length)))
      .map((id) => Number(id.slice(prefijo.length)));
    return `${prefijo}${Math.max(0, ...numeros) + 1}`;
  }

  const armarVersionImpuesto = (ctx, base, cambio, firma) => Object.assign({ id: siguienteId(ctx, 'impuestos'), impuestoId: base.impuestoId, paisId: base.paisId,
    nombre: base.nombre }, cambio, { firma });

  const agregarImpuesto = crearEscritura(validarImpuestoNuevo, (ctx, d, firma) => {
    const base = { impuestoId: siguienteImpuestoId(catalogoDe(ctx), d.paisId), paisId: d.paisId, nombre: limpiar(d.nombre) };
    const version = armarVersionImpuesto(ctx, base, { tasa: leerTasa(d.tasa, ctx.reglas).tasa, cobra: true, desde: limpiar(d.desde) }, firma);
    version.porque = limpiar(d.porque);
    return { catalogoGuardado: agregarAl(ctx, 'impuestos', [version]), version };
  });

  // Cambiar la tasa (o volver a cobrar uno que se dejó de cobrar)
  function validarCambioTasa(ctx, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    const catalogo = catalogoDe(ctx);
    const base = exigirImpuesto(catalogo, d.impuestoId);
    const errores = {};
    const tasa = leerTasa(d.tasa, ctx.reglas);
    const desdeError = revisarDesde(d.desde, hoy);
    ponerError(errores, 'tasa', tasa.error);
    ponerError(errores, 'desde', desdeError);
    ponerError(errores, 'porque', revisarPorque(ctx.reglas, d.porque));
    if (Object.keys(errores).length === 0) {
      const regira = buscarVigente(catalogo.impuestos, { impuestoId: d.impuestoId }, limpiar(d.desde));
      if (regira && regira.cobra === true && regira.tasa === tasa.tasa) errores.tasa = TEXTOS.igual;
      // R-2: volver a cobrarlo no puede chocar con otro del mismo nombre que se cobre ese día o después
      const nueva = { impuestoId: base.impuestoId, paisId: base.paisId, nombre: base.nombre, cobra: true, desde: limpiar(d.desde) };
      if (!errores.tasa && chocaElNombre([...catalogo.impuestos, nueva], nueva.impuestoId)) errores.desde = TEXTOS.otroConEseNombre;
    }
    return errores;
  }

  // Un impuesto que cambia de tasa conserva su país y su nombre (la 13 lo exige)
  const agregarVersionTasa = crearEscritura(validarCambioTasa, (ctx, d, firma) => {
    const base = exigirImpuesto(catalogoDe(ctx), d.impuestoId);
    const version = armarVersionImpuesto(ctx, base, { tasa: leerTasa(d.tasa, ctx.reglas).tasa, cobra: true, desde: limpiar(d.desde) }, firma);
    version.porque = limpiar(d.porque);
    return { catalogoGuardado: agregarAl(ctx, 'impuestos', [version]), version };
  });

  function validarDejarDeCobrar(ctx, datos, actor, hoy) {
    exigirEquipo(actor);
    const d = datos || {};
    const catalogo = catalogoDe(ctx);
    exigirImpuesto(catalogo, d.impuestoId);
    const errores = {};
    const desdeError = revisarDesde(d.desde, hoy);
    if (desdeError) errores.desde = desdeError;
    else {
      const regira = buscarVigente(catalogo.impuestos, { impuestoId: d.impuestoId }, limpiar(d.desde));
      if (!regira || regira.cobra !== true) errores.desde = TEXTOS.yaNoSeCobra;
    }
    ponerError(errores, 'porque', revisarPorque(ctx.reglas, d.porque));
    return errores;
  }

  const dejarDeCobrarImpuesto = crearEscritura(validarDejarDeCobrar, (ctx, d, firma) => {
    const base = exigirImpuesto(catalogoDe(ctx), d.impuestoId);
    const version = armarVersionImpuesto(ctx, base, { tasa: 0, cobra: false, desde: limpiar(d.desde) }, firma);
    version.porque = limpiar(d.porque);
    return { catalogoGuardado: agregarAl(ctx, 'impuestos', [version]), version };
  });

  // ---------- §4.8: el documento de cada país ----------
  function validarDocumento(catalogo, paisId, texto, fecha, ajustes) {
    const pais = exigirPaisVigente(catalogo, paisId, fecha);
    return VALIDACIONES_DOCUMENTO[pais.documento.validacion].revisar(texto, ajustes);
  }

  const describirDocumento = (catalogo, paisId, fecha) => exigirPaisVigente(catalogo, paisId, fecha).documento.rotulo;

  // loop_043 (§4): la pista del número del documento de ese país, la de su regla
  const describirPistaDocumento = (catalogo, paisId, fecha) => VALIDACIONES_DOCUMENTO[exigirPaisVigente(catalogo, paisId, fecha).documento.validacion].pista;

  // ---------- §4.9: lo que leen las pantallas ----------
  // Los países vigentes ese día: el predeterminado primero, luego por nombre
  function listarPaisesVigentes(catalogo, fecha) {
    const ids = [...new Set(catalogo.paises.map((v) => v.paisId))];
    const vigentes = ids.map((paisId) => buscarPais(catalogo, paisId, fecha)).filter(Boolean);
    const predeterminado = vigentes.filter((p) => p.paisId === catalogo.paisPredeterminado);
    const otros = vigentes.filter((p) => p.paisId !== catalogo.paisPredeterminado).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return [...predeterminado, ...otros];
  }

  // Lo más nuevo arriba: «desde» mayor primero; a igual «desde», la escrita después
  function ordenarLoMasNuevoArriba(versiones) {
    return versiones.map((version, posicion) => ({ version, posicion }))
      .sort((a, b) => (a.version.desde === b.version.desde ? b.posicion - a.posicion : (a.version.desde < b.version.desde ? 1 : -1)))
      .map((x) => x.version);
  }

  // El plan llega por parámetro (el que tiene precio, como en armarPlanesYPrecios): ningún id de plan escrito aquí
  function buscarProgramado(catalogo, planId, paisId, dia) {
    const futuras = catalogo.precios.filter((v) => v.planId === planId && v.paisId === paisId && v.desde > dia).map((v) => v.desde).sort();
    if (futuras.length === 0) return null;
    const desde = futuras[0];
    const enEseDia = (periodo) => buscarVigente(catalogo.precios, { planId, paisId, periodo }, desde);
    const [mensual, anual] = [enEseDia('mensual'), enEseDia('anual')];
    return { desde, mensual: mensual ? mensual.centavos : null, anual: anual ? anual.centavos : null };
  }

  function armarPlanesYPrecios(catalogo, hoy, diasPrueba) {
    const dia = leerFecha(hoy);
    const plan = buscarEn(catalogo.planes, 'conPrecio', true);
    const filas = listarPaisesVigentes(catalogo, dia).map((pais) => {
      const [mensual, anual] = plan.periodos.map((periodo) => buscarPrecio(catalogo, { planId: plan.id, paisId: pais.paisId, periodo, fecha: dia }));
      return { pais, mensual, anual, estado: mensual.estado, desde: mensual.version ? mensual.version.desde : null, programado: buscarProgramado(catalogo, plan.id, pais.paisId, dia) };
    });
    const versiones = ordenarLoMasNuevoArriba(catalogo.precios.filter((v) => v.planId === plan.id))
      .map((version) => ({ version, estado: describirEstadoVersion(catalogo, 'precios', version, dia) }));
    return { gratis: { dias: diasPrueba }, pro: { filas, versiones }, hospitales: {} };
  }

  function armarPaisesEImpuestos(catalogo, hoy) {
    const dia = leerFecha(hoy);
    return listarPaisesVigentes(catalogo, dia).map((pais) => {
      const delPais = catalogo.impuestos.filter((v) => v.paisId === pais.paisId);
      const conEstado = (lista, version) => ({ version, estado: describirEstadoVersion(catalogo, lista, version, dia) });
      const impuestos = delPais.map((v) => conEstado('impuestos', v)).filter((x) => (x.estado === 'rige' && x.version.cobra) || x.estado === 'programada');
      const propias = [...catalogo.paises.filter((v) => v.paisId === pais.paisId), ...delPais];
      const versiones = ordenarLoMasNuevoArriba(propias).map((v) => conEstado(Object.hasOwn(v, 'impuestoId') ? 'impuestos' : 'paises', v));
      return { pais, impuestos, versiones };
    });
  }

  // ---------- Lo guardado y la fábrica (§10.3) ----------
  const esTextoVisible = (texto, maximo) => typeof texto === 'string' && revisarTexto(texto, maximo, 'vacío') === null;
  const esFechaTexto = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Boolean(R.leerFechaTexto(v));
  const esEntero = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;

  // tanda 2c (§19, C-11; Q39-1 de loop_039): AF.esMomento deja pasar una hora imposible («25:61»), que la lectura corre al día siguiente;
  // un momento guardado exige la forma que escribe R.convertirMomentoATexto, con hora 00 a 23 y minuto y segundo 00 a 59
  const MOMENTO_GUARDADO = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
  function esFirmaValida(firma) {
    return tieneLasClaves(firma, CLAVES_FIRMA) && firma.papel === PAPEL_EQUIPO && typeof firma.nombre === 'string' && !estaVacio(firma.nombre)
      && typeof firma.cuando === 'string' && MOMENTO_GUARDADO.test(firma.cuando) && AF.esMomento(firma.cuando);
  }

  // Lo propio de cada lista (sin firma, porqué ni id)
  function esPaisDeSuForma(v, contexto) {
    const { reglas, monedas } = contexto;
    const maxNombre = reglas.maximoNombrePais;
    const maxRotulo = reglas.maximoRotuloDocumento;
    return PAIS_ID.test(v.paisId) && esTextoVisible(v.nombre, maxNombre) && Boolean(buscarEn(monedas, 'codigo', v.moneda))
      && tieneLasClaves(v.documento, ['rotulo', 'validacion']) && esTextoVisible(v.documento.rotulo, maxRotulo)
      && typeof v.documento.validacion === 'string' && Object.hasOwn(VALIDACIONES_DOCUMENTO, v.documento.validacion) && esFechaTexto(v.desde);
  }

  function esImpuestoDeSuForma(v, contexto) {
    const tasaValida = v.cobra === true ? esEntero(v.tasa, 1, contexto.reglas.tasaMaxima) : v.cobra === false && v.tasa === 0;
    return typeof v.impuestoId === 'string' && v.impuestoId !== '' && PAIS_ID.test(v.paisId) && esTextoVisible(v.nombre, contexto.reglas.maximoNombreImpuesto)
      && tasaValida && esFechaTexto(v.desde);
  }

  function esPrecioDeSuForma(v, contexto) {
    const plan = buscarEn(contexto.planes, 'id', v.planId);
    const moneda = buscarEn(contexto.monedas, 'codigo', v.moneda);
    if (!plan || plan.conPrecio !== true || !plan.periodos.includes(v.periodo) || !moneda || !esFechaTexto(v.desde)) return false;
    const tope = v.periodo === 'anual' ? moneda.topeCentavos * MESES_POR_ANIO : moneda.topeCentavos;
    return esEntero(v.centavos, 1, tope) && PAIS_ID.test(v.paisId);
  }

  const DE_SU_FORMA = Object.freeze({ paises: esPaisDeSuForma, impuestos: esImpuestoDeSuForma, precios: esPrecioDeSuForma });

  // Recorre las tres listas en orden (países primero: un impuesto o un precio pide un país ya existente)
  function revisarListas(fabrica, guardado, contexto, deFabrica) {
    const paisesVistos = new Set(deFabrica ? [] : fabrica.paises.map((v) => v.paisId));
    const impuestosVistos = new Map(deFabrica ? [] : fabrica.impuestos.map((v) => [v.impuestoId, v]));
    const ids = new Set();
    const idPropio = deFabrica ? /^(vpa|vim|vpr)-f\d+$/ : /^(vpa|vim|vpr)-\d+$/;
    return NOMBRES_LISTAS.every((lista) => {
      let ultimoCuando = '';
      return guardado[lista].every((v) => {
        if (!tieneLasClaves(v, CLAVES_VERSION[lista]) || typeof v.id !== 'string') return false;
        const partes = idPropio.exec(v.id);
        if (!partes || partes[1] !== LISTAS[lista].prefijo || ids.has(v.id)) return false;
        ids.add(v.id);
        if (!DE_SU_FORMA[lista](v, contexto)) return false;
        if (deFabrica) {
          if (v.firma !== null || v.porque !== null) return false;
        } else {
          if (!esFirmaValida(v.firma) || v.firma.cuando < ultimoCuando || v.desde < v.firma.cuando.slice(0, 10)) return false;
          if (revisarPorque(contexto.reglas, v.porque) !== null) return false;
          ultimoCuando = v.firma.cuando;
        }
        if (lista === 'paises') { paisesVistos.add(v.paisId); return true; }
        if (!paisesVistos.has(v.paisId)) return false;
        if (lista === 'impuestos') {
          const anterior = impuestosVistos.get(v.impuestoId);
          if (anterior && (anterior.paisId !== v.paisId || anterior.nombre !== v.nombre)) return false;
          if (!anterior) impuestosVistos.set(v.impuestoId, v);
        }
        return true;
      });
    }) && sinNombresQueChocan(deFabrica ? guardado.impuestos : [...fabrica.impuestos, ...guardado.impuestos]);
  }

  // R-2 (§19, C-56): la misma regla que las escrituras, sobre todo el catálogo (fábrica y lo guardado)
  const sinNombresQueChocan = (impuestos) => [...new Set(impuestos.map((v) => v.impuestoId))].every((id) => !chocaElNombre(impuestos, id));

  const tieneLasListas = (g) => tieneLasClaves(g, NOMBRES_LISTAS) && NOMBRES_LISTAS.every((l) => Array.isArray(g[l]));

  // contexto = { monedas, planes, reglas }
  function esFabricaValida(fabrica, contexto) {
    if (!tieneLasClaves(fabrica, [...NOMBRES_LISTAS, 'paisPredeterminado'])) return false;
    const listas = Object.fromEntries(NOMBRES_LISTAS.map((l) => [l, fabrica[l]]));
    if (!tieneLasListas(listas) || !revisarListas(fabrica, listas, contexto, true)) return false;
    return fabrica.paises.some((v) => v.paisId === fabrica.paisPredeterminado);
  }

  // contexto = { fabrica, monedas, planes, reglas }
  function esCatalogoGuardadoValido(guardado, contexto) {
    return tieneLasListas(guardado) && revisarListas(contexto.fabrica, guardado, contexto, false);
  }

  const api = Object.freeze({
    VALIDACIONES_DOCUMENTO,
    unirCatalogo,
    buscarVigente,
    describirEstadoVersion,
    buscarPrecio,
    listarImpuestos,
    calcularTotal,
    elegirPaisDeImpuestos,
    describirPrecio,
    describirMonto,
    formatearTasa,
    leerMonto,
    leerTasa,
    validarVersionPrecio,
    agregarVersionPrecio,
    validarPaisNuevo,
    agregarPais,
    validarCambioPais,
    agregarVersionPais,
    validarImpuestoNuevo,
    agregarImpuesto,
    validarCambioTasa,
    agregarVersionTasa,
    validarDejarDeCobrar,
    dejarDeCobrarImpuesto,
    validarDocumento,
    describirDocumento,
    describirPistaDocumento,
    armarPlanesYPrecios,
    armarPaisesEImpuestos,
    esFabricaValida,
    esCatalogoGuardadoValido,
  });

  raiz.QuiroCatalogoSuscripcion = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
