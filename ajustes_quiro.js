'use strict';
// Los parámetros que administra el equipo de QUIRO, de loop_036 (DISENO_EQUIPO_QUIRO.md §5.1 a §5.3, §5.5 y §8.3; D-102 a
// D-104, D-103 (5), D-111 (2) y (3)): qué valor rige (manda el tratante, después el hospital, después «para todos», después
// la fábrica; la prueba, la del día en que empieza), cambiar y restablecer con un registro firmado que solo se agrega, los
// límites de seguridad (un valor fuera se frena y se anota), los textos de la franja con sus marcadores (el precio con IVA salió a
// catalogo_suscripcion.js en loop_040), los puestos del equipo de un tratante en un hospital y el tratante en una lista que no es suya.
// Los valores de cada nivel no se guardan aparte: salen de repasar el registro (patrón de ajustes.js, que no se toca: sus
// niveles y su actor son otros).
// Amenazas: C3 (toda escritura pide el permiso a hospital.js primero), C6 (el registro solo se agrega), C8 (límites), C9 (los
// textos se rellenan como texto plano; un marcador ajeno no se guarda), C10 (validadores de lo guardado).
// loop_038 (DISENO_HOSPITALES_Y_CLINICAS.md §8.1; D-036-6, P2): quien ya hizo su relevo no ocupa puesto y el relevo no deja
// el equipo por encima del tope (amenaza C10 de esa note: el relevo como puerta para pasar el tope). equipo.js no cambia.
// estado = { catalogos: { PARAMETROS_QUIRO, HOSPITALES (los vigentes), CUENTAS, LISTAS (del catálogo) }, cuentas (registradas),
//   hospitales (lo guardado), listasCreadas, cargoListas, parametrosQuiro (el registro), reglas (REGLAS_QUIRO), ajustes }.
// Funciones puras (sin DOM ni reloj). Navegador: globalThis.QuiroAjustesQuiro; Node: module.exports.

(function iniciarModuloAjustesQuiro(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const Q = enNode ? require('./equipo.js') : raiz.QuiroEquipo;
  const HO = enNode ? require('./hospital.js') : raiz.QuiroHospital;
  const AL = enNode ? require('./alta.js') : raiz.QuiroAlta;
  const MH = enNode ? require('./medicos_hospital.js') : raiz.QuiroMedicosHospital;
  const AF = enNode ? require('./ayudantes_forma.js') : raiz.QuiroAyudantesForma;
  if (!E || !R || !Q || !HO || !AL || !MH || !AF) {
    throw new Error('ajustes_quiro.js necesita estado.js, reglas.js, ayudantes_forma.js, equipo.js, hospital.js, alta.js y medicos_hospital.js cargados antes');
  }

  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const esClave = (mapa, clave) => Boolean(mapa) && typeof clave === 'string' && Object.hasOwn(mapa, clave);
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const tieneLasClaves = (objeto, claves) => esObjetoPlano(objeto) && Object.keys(objeto).length === claves.length && claves.every((c) => Object.hasOwn(objeto, c));
  const limpiar = R.limpiarTexto;
  const estaVacio = (v) => limpiar(v) === '';
  const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

  function exigirFecha(dia) {
    if (!(dia instanceof Date) || Number.isNaN(dia.getTime())) throw new Error('Falta la fecha de hoy');
    return dia;
  }

  // ---------- Niveles, tipos y rangos de forma (§5.1) ----------
  const NIVELES = crearMapa({ general: 'general', hospital: 'hospital', tratante: 'tratante' });
  // El campo del lugar que identifica cada nivel (el general no tiene)
  const LUGAR_DEL_NIVEL = crearMapa({ hospital: 'hospitalId', tratante: 'cuentaId' });
  const TIPOS_CAMBIO = crearMapa({ cambio: 'cambio', restablecimiento: 'restablecimiento' });
  const RESULTADOS = crearMapa({ aplicado: 'aplicado', frenado: 'frenado' });
  // loop_039 (DISENO_SOPORTE_QUIRO.md §9.1): el correo de soporte lo cambia quien cambia el plan (AQ)
  const ACCION_DEL_GRUPO = crearMapa({ plan: 'AQ', franja: 'FR', soporte: 'AQ' });
  // Rango del campo (error del formulario, no se anota), distinto del límite de seguridad (se frena y se anota)
  const RANGOS = crearMapa({
    dolares: { min: 0, max: 999, error: 'Escriba de 0 a 999.', singular: 'dólar al mes', plural: 'dólares al mes' },
    dias: { min: 0, max: 365, error: 'Escriba de 0 a 365 días.', singular: 'día', plural: 'días' },
    personas: { min: 0, max: 99, error: 'Escriba de 0 a 99 personas.', singular: 'persona', plural: 'personas' },
  });
  const TIPO_SI_NO = 'siNo';
  const TIPO_TEXTO = 'texto';
  const TIPO_CORREO = 'correo';
  const MARCADOR_DIAS = '<días>';

  const TEXTOS = Object.freeze({
    nivel: 'Ese ajuste no tiene ese nivel.',
    hospital: 'Elija el hospital.',
    cedulaVacia: 'Escriba la cédula del tratante.',
    sinCuenta: 'Esa cédula no tiene cuenta en QUIRO.',
    noTratante: 'Esa cuenta no es de un tratante: el ajuste por tratante es para quien es titular de una lista o tratante de un hospital.',
    numeroVacio: 'Escriba un número.',
    noEntero: 'Escriba un número entero, sin decimales.',
    siNo: 'Elija sí o no.',
    textoVacio: 'Escriba el texto.',
    correoVacio: 'Escriba el correo.',
    noSeVen: AF.TEXTO_NO_SE_VEN,
    sinDias: `Le falta ${MARCADOR_DIAS}: la franja dice siempre cuántos días faltan.`,
    yaVale: (valor) => `Ya vale ${valor} ahí.`,
    porqueVacio: 'Escriba por qué: queda en el registro.',
    sinValorPropio: 'Ese ajuste no tiene valor propio ahí.',
    retirado: 'Ese ajuste ya no rige: el precio está en «Planes y precios».',
  });

  // Todo lo que tiene forma de marcador: <…> sin otro < o > adentro
  const MARCADOR = /<[^<>]*>/gu;

  // loop_040 (DISENO_CATALOGO_IDIOMA_REPORTES.md §5.3; P3; S1): un parámetro retirado no rige ni se cambia (falla cerrado);
  // lo guardado de él sigue siendo válido (esCambioValido no lo mira) y se ve en «Cambios»
  function exigirVigente(definicion) {
    if (definicion.retirado === true) throw new Error(TEXTOS.retirado);
    return definicion;
  }

  function buscarDefinicion(catalogo, definicionId) {
    const definicion = (catalogo || []).find((d) => d.id === definicionId);
    if (!definicion) throw new Error(`El ajuste de QUIRO «${definicionId}» no existe`);
    return exigirVigente(definicion);
  }

  // ---------- Los valores de cada nivel, de repasar el registro hasta el final del día (§5.2) ----------
  function aplicarCambios(definicion, cambios, dia) {
    const finDelDia = `${R.convertirFechaATexto(exigirFecha(dia))}T23:59:59`;
    const valores = { general: { tiene: false, valor: null }, hospital: Object.create(null), tratante: Object.create(null) };
    (Array.isArray(cambios) ? cambios : []).filter((c) => esObjetoPlano(c) && c.parametroId === definicion.id && c.resultado === RESULTADOS.aplicado
      && definicion.niveles.includes(c.nivel) && typeof c.cuando === 'string' && c.cuando <= finDelDia)
      .forEach((c) => {
        const restablece = c.tipo === TIPOS_CAMBIO.restablecimiento;
        if (c.nivel === NIVELES.general) valores.general = restablece ? { tiene: false, valor: null } : { tiene: true, valor: c.valorNuevo };
        else if (restablece) delete valores[c.nivel][c.nivelId];
        else valores[c.nivel][c.nivelId] = c.valorNuevo;
      });
    return valores;
  }

  // → { valor, nivel: 'tratante' | 'hospital' | 'general' | 'fabrica', nivelId }. lugar = { cuentaId?, hospitalId? }
  function resolverParametro(definicion, cambios, lugar, dia) {
    if (!definicion || !Object.hasOwn(definicion, 'fabrica')) throw new Error(`El ajuste de QUIRO «${definicion && definicion.id}» no tiene valor de fábrica`);
    exigirVigente(definicion);
    const valores = aplicarCambios(definicion, cambios, dia);
    const l = lugar || {};
    const nivel = [NIVELES.tratante, NIVELES.hospital].find((n) => esClave(valores[n], l[LUGAR_DEL_NIVEL[n]]));
    if (nivel) return { valor: valores[nivel][l[LUGAR_DEL_NIVEL[nivel]]], nivel, nivelId: l[LUGAR_DEL_NIVEL[nivel]] };
    if (valores.general.tiene) return { valor: valores.general.valor, nivel: NIVELES.general, nivelId: null };
    return { valor: definicion.fabrica, nivel: 'fabrica', nivelId: null };
  }

  // Los valores propios de cada nivel ese día (para la tabla y «Restablecer»): [{ nivel, nivelId, valor }]
  function listarValoresPropios(definicion, cambios, dia) {
    const valores = aplicarCambios(definicion, cambios, dia);
    const general = valores.general.tiene ? [{ nivel: NIVELES.general, nivelId: null, valor: valores.general.valor }] : [];
    const deNivel = (nivel) => Object.keys(valores[nivel]).map((nivelId) => ({ nivel, nivelId, valor: valores[nivel][nivelId] }));
    return [...general, ...deNivel(NIVELES.hospital), ...deNivel(NIVELES.tratante)];
  }

  function tieneValorPropio(definicion, cambios, nivel, nivelId, dia) {
    return listarValoresPropios(definicion, cambios, dia).some((v) => v.nivel === nivel && v.nivelId === nivelId);
  }

  // ---------- Cómo se dice (§5.3, §5.4) ----------
  function formatearValor(definicion, valor) {
    if (esClave(RANGOS, definicion.tipo)) return contar(valor, RANGOS[definicion.tipo].singular, RANGOS[definicion.tipo].plural);
    if (definicion.tipo === TIPO_SI_NO) return valor ? 'Sí' : 'No';
    if (definicion.tipo === TIPO_TEXTO) return `«${valor}»`;
    if (definicion.tipo === TIPO_CORREO) return valor;
    throw new Error(`El tipo de ajuste de QUIRO «${definicion.tipo}» no existe`);
  }

  const DONDE = crearMapa({ general: () => 'para todos', hospital: (nombre) => `en ${nombre}`, tratante: (nombre) => `para ${nombre}` });
  function describirDonde(nivel, nombre) {
    if (!esClave(DONDE, nivel)) throw new Error(`El nivel «${nivel}» no existe`);
    return DONDE[nivel](nombre);
  }

  // loop_040, tanda 2c (DISENO_CATALOGO_IDIOMA_REPORTES.md §5.1; §19, C-1 cerrado): el texto del precio con sus impuestos lo arma
  // catalogo_suscripcion.js (CS.describirPrecio) con el catálogo; aquí ya no hay precio ni IVA.

  // ---------- Los textos de la franja: marcadores y rellenado (D-111 (3); C9) ----------
  const listarMarcadores = (texto) => String(texto).match(MARCADOR) || [];
  const CLAVES_MARCADOR = crearMapa({ '<hospital>': 'hospital', '<tratante>': 'tratante', [MARCADOR_DIAS]: 'dias' });
  const contarDias = (n) => contar(n, 'día', 'días');

  // Cambia <hospital>, <tratante> y <días> en una sola pasada (lo que trae un valor no se vuelve a rellenar); «<días> días»
  // con 1 se lee «1 día». Devuelve texto plano: la vista lo pone con textContent. Un marcador sin valor queda como está.
  function rellenar(plantilla, valores, permitidos) {
    const v = valores || {};
    const vale = (marcador) => esClave(CLAVES_MARCADOR, marcador) && (!permitidos || permitidos.includes(marcador)) && v[CLAVES_MARCADOR[marcador]] !== undefined;
    return String(plantilla).replace(/<[^<>]*>( días)?/gu, (todo, dias) => {
      const marcador = dias ? todo.slice(0, -dias.length) : todo;
      if (!vale(marcador)) return todo;
      if (marcador === MARCADOR_DIAS) return dias ? contarDias(v.dias) : String(v.dias);
      return `${v[CLAVES_MARCADOR[marcador]]}${dias || ''}`;
    });
  }

  // La vista previa del formulario: el texto como se va a leer, con los valores de ejemplo y solo los marcadores del parámetro
  const armarVistaPrevia = (definicion, texto, valores) => rellenar(limpiar(texto), valores, definicion.marcadores);

  function describirMarcadores(marcadores) {
    if (marcadores.length === 1) return `Aquí solo vale ${marcadores[0]}.`;
    return `Aquí solo valen ${marcadores.slice(0, -1).join(', ')} y ${marcadores.at(-1)}.`;
  }

  // ---------- Leer un valor escrito: { valor } o { error } (forma), y el límite de seguridad ----------
  function leerNumero(definicion, entrada) {
    const rango = RANGOS[definicion.tipo];
    const texto = typeof entrada === 'number' ? String(entrada) : limpiar(entrada);
    if (texto === '' || !/^-?\d+(?:[.,]\d+)?$/.test(texto)) return { error: TEXTOS.numeroVacio };
    if (!/^-?\d+$/.test(texto)) return { error: TEXTOS.noEntero };
    const valor = Number(texto);
    return valor < rango.min || valor > rango.max ? { error: rango.error } : { valor };
  }

  function leerTexto(definicion, entrada, reglas) {
    if (typeof entrada !== 'string' || estaVacio(entrada)) return { error: TEXTOS.textoVacio };
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(entrada)) return { error: TEXTOS.noSeVen };
    const maximo = AF.exigirNumero(reglas, 'maximoTextoFranja');
    if (AF.contarLetras(entrada) > maximo) return { error: AF.describirSobran(maximo, AF.contarLetras(entrada)) };
    const marcadores = listarMarcadores(entrada);
    if (marcadores.some((m) => !definicion.marcadores.includes(m))) return { error: describirMarcadores(definicion.marcadores) };
    return marcadores.includes(MARCADOR_DIAS) ? { valor: limpiar(entrada) } : { error: TEXTOS.sinDias };
  }

  // loop_039 (DISENO_SOPORTE_QUIRO.md §9.1; amenaza S12): el correo de soporte, con la regla de correo de toda la maqueta.
  // Un carácter que no se ve se rechaza también (desvío C-4): el correo se muestra a quien no puede entrar y va en cada aviso.
  function leerCorreo(entrada) {
    if (typeof entrada !== 'string' || estaVacio(entrada)) return { error: TEXTOS.correoVacio };
    if (AF.CARACTERES_QUE_NO_SE_VEN.test(entrada)) return { error: TEXTOS.noSeVen };
    const forma = R.validarCorreo(entrada);
    return forma ? { error: forma } : { valor: R.normalizarCorreo(entrada) };
  }

  function leerValor(definicion, entrada, reglas) {
    if (esClave(RANGOS, definicion.tipo)) return leerNumero(definicion, entrada);
    if (definicion.tipo === TIPO_SI_NO) {
      if (entrada === true || entrada === 'si') return { valor: true };
      if (entrada === false || entrada === 'no') return { valor: false };
      return { error: TEXTOS.siNo };
    }
    if (definicion.tipo === TIPO_TEXTO) return leerTexto(definicion, entrada, reglas);
    if (definicion.tipo === TIPO_CORREO) return leerCorreo(entrada);
    throw new Error(`El tipo de ajuste de QUIRO «${definicion.tipo}» no existe`);
  }

  // El valor guardado es de su forma (un sí/no es booleano; un número, entero; un correo, ya normalizado)
  function esValorDeSuForma(definicion, valor, reglas) {
    if (esClave(RANGOS, definicion.tipo)) return Number.isInteger(valor) && !leerNumero(definicion, valor).error;
    if (definicion.tipo === TIPO_SI_NO) return typeof valor === 'boolean';
    if (definicion.tipo === TIPO_CORREO) return typeof valor === 'string' && leerCorreo(valor).valor === valor;
    return typeof valor === 'string' && leerTexto(definicion, valor, reglas).valor === valor;
  }

  const revisarLimite = (definicion, valor) => {
    const limite = definicion.limite;
    return limite && (valor < limite.min || valor > limite.max) ? limite.texto : null;
  };

  // ---------- Quién es tratante (el ajuste por tratante, §5.3) ----------
  const unirCuentas = (estado) => Q.unirCuentas(estado.catalogos.CUENTAS, estado.cuentas);
  function esTratante(estado, cuentaId) {
    const titular = [...(estado.catalogos.LISTAS || []), ...(estado.listasCreadas || [])].map((d) => MH.aplicarCargo(d, estado.cargoListas))
      .some((d) => AL.obtenerTratanteVigente(d, esClave(estado.cargoListas, d.id) ? estado.cargoListas[d.id] : undefined) === cuentaId);
    return titular || Object.keys(estado.hospitales || {}).some((h) => ((estado.hospitales[h] || {}).tratantes || []).some((t) => t.cuentaId === cuentaId));
  }

  // → { error } o { cuentaId, nombre }
  function buscarTratante(estado, cedula) {
    if (estaVacio(cedula)) return { error: TEXTOS.cedulaVacia };
    const cuenta = Q.buscarCuentaPorCedula(unirCuentas(estado), limpiar(cedula));
    if (!cuenta) return { error: R.validarCedulaPersona(limpiar(cedula), estado.ajustes) || TEXTOS.sinCuenta };
    return esTratante(estado, cuenta.cuentaId) ? { cuentaId: cuenta.cuentaId, nombre: cuenta.nombre } : { error: TEXTOS.noTratante };
  }

  // datos.nivel sin dar → «para todos» (la franja no muestra el campo)
  const leerNivel = (datos) => (datos.nivel === undefined ? NIVELES.general : datos.nivel);

  // → { errores, lugar: { nivel, nivelId, nivelNombre } | null }
  function revisarDonde(estado, definicion, datos) {
    const nivel = leerNivel(datos);
    if (!esClave(NIVELES, nivel) || !definicion.niveles.includes(nivel)) return { errores: { nivel: TEXTOS.nivel }, lugar: null };
    if (nivel === NIVELES.general) return { errores: {}, lugar: { nivel, nivelId: null, nivelNombre: '' } };
    if (nivel === NIVELES.hospital) {
      const hospitales = estado.catalogos.HOSPITALES;
      if (!esClave(hospitales, datos.hospitalId)) return { errores: { hospital: TEXTOS.hospital }, lugar: null };
      return { errores: {}, lugar: { nivel, nivelId: datos.hospitalId, nivelNombre: hospitales[datos.hospitalId].nombre } };
    }
    const tratante = buscarTratante(estado, datos.cedula);
    if (tratante.error) return { errores: { cedula: tratante.error }, lugar: null };
    return { errores: {}, lugar: { nivel, nivelId: tratante.cuentaId, nivelNombre: tratante.nombre } };
  }

  function revisarPorque(estado, porque) {
    if (estaVacio(porque)) return TEXTOS.porqueVacio;
    const maximo = AF.exigirNumero(estado.reglas, 'maximoPorque');
    return AF.contarLetras(porque) > maximo ? AF.describirSobran(maximo, AF.contarLetras(porque)) : null;
  }

  // datos = { nivel, hospitalId, cedula, valor, porque } → { nivel?, hospital?, cedula?, valor?, porque? } (gana la primera por campo)
  function validarCambio(estado, definicionId, datos, hoy) {
    exigirFecha(hoy);
    const definicion = buscarDefinicion(estado.catalogos.PARAMETROS_QUIRO, definicionId);
    const d = datos || {};
    const { errores, lugar } = revisarDonde(estado, definicion, d);
    const leido = leerValor(definicion, d.valor, estado.reglas);
    if (leido.error) errores.valor = leido.error;
    else if (lugar) {
      const propio = listarValoresPropios(definicion, estado.parametrosQuiro, hoy).find((v) => v.nivel === lugar.nivel && v.nivelId === lugar.nivelId);
      if (propio && JSON.stringify(propio.valor) === JSON.stringify(leido.valor)) errores.valor = TEXTOS.yaVale(formatearValor(definicion, leido.valor));
    }
    const porque = revisarPorque(estado, d.porque);
    if (porque) errores.porque = porque;
    return errores;
  }

  // ---------- El registro (solo se agrega; C6) ----------
  const CLAVES_ENTRADA = Object.freeze(['parametroId', 'nivel', 'nivelId', 'nivelNombre', 'valorAnterior', 'valorNuevo', 'tipo', 'resultado', 'motivoFreno', 'porque',
    'papel', 'nombre', 'cuando']);

  function crearEntrada(datos) {
    const d = datos || {};
    if (!d.definicion || estaVacio(d.definicion.id)) throw new Error('Una entrada del registro necesita el ajuste');
    if (!d.firma || d.firma.papel !== HO.PAPEL_EQUIPO_QUIRO || estaVacio(d.firma.nombre)) throw new Error('Una entrada de los ajustes de QUIRO la firma el equipo de QUIRO');
    if (!esClave(NIVELES, d.nivel) || !d.definicion.niveles.includes(d.nivel)) throw new Error(TEXTOS.nivel);
    if (d.nivel !== NIVELES.general && estaVacio(d.nivelId)) throw new Error('Una entrada del registro necesita dónde rige');
    if (!esClave(TIPOS_CAMBIO, d.tipo)) throw new Error(`El tipo «${d.tipo}» no existe: cambio o restablecimiento`);
    if (!esClave(RESULTADOS, d.resultado)) throw new Error(`El resultado «${d.resultado}» no existe: aplicado o frenado`);
    if (d.resultado === RESULTADOS.frenado && estaVacio(d.motivoFreno)) throw new Error('Un intento frenado necesita el motivo');
    if (estaVacio(d.porque)) throw new Error('Una entrada del registro necesita el por qué');
    if (!AF.esMomento(d.cuando)) throw new Error('Una entrada del registro necesita cuándo');
    return Object.freeze({
      parametroId: d.definicion.id, nivel: d.nivel, nivelId: d.nivel === NIVELES.general ? null : d.nivelId, nivelNombre: String(d.nivelNombre || ''),
      valorAnterior: d.valorAnterior, valorNuevo: d.valorNuevo, tipo: d.tipo, resultado: d.resultado, motivoFreno: String(d.motivoFreno || ''),
      porque: limpiar(d.porque), papel: d.firma.papel, nombre: d.firma.nombre, cuando: d.cuando,
    });
  }

  function agregarCambio(cambios, entrada) {
    const anteriores = Array.isArray(cambios) ? cambios : [];
    const ultimo = anteriores.at(-1);
    if (ultimo && entrada.cuando < ultimo.cuando) throw new Error('Un cambio no puede quedar antes del último.');
    return [...anteriores, entrada];
  }

  // C3: el permiso, primero (AQ o FR según el grupo; las acciones de QUIRO no miran el hospital, regla 0a de hospital.js)
  function exigirEquipo(actor, definicion) {
    HO.exigirPermiso(actor, {}, ACCION_DEL_GRUPO[definicion.grupo]);
    if (estaVacio((actor || {}).nombre)) throw new Error('El equipo de QUIRO firma con su nombre');
    return actor;
  }

  const lugarDe = (nivel, nivelId) => (nivel === NIVELES.general ? {} : { [LUGAR_DEL_NIVEL[nivel]]: nivelId });

  // → { parametrosQuiro, entrada, aplicado }. Fuera del límite: no se aplica, se anota «frenado» (patrón de ajustes.js, D-135).
  function cambiarParametro(estado, definicionId, datos, actor, momento) {
    const definicion = buscarDefinicion(estado.catalogos.PARAMETROS_QUIRO, definicionId);
    const quien = exigirEquipo(actor, definicion);
    if (!(momento instanceof Date)) throw new Error('Falta el momento');
    const hoy = new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
    const d = datos || {};
    AF.lanzarPrimerError(validarCambio(estado, definicionId, d, hoy));
    const { lugar } = revisarDonde(estado, definicion, d);
    const valorNuevo = leerValor(definicion, d.valor, estado.reglas).valor;
    const antes = resolverParametro(definicion, estado.parametrosQuiro, lugarDe(lugar.nivel, lugar.nivelId), hoy).valor;
    const freno = revisarLimite(definicion, valorNuevo);
    const entrada = crearEntrada(Object.assign({}, lugar, { definicion, valorAnterior: antes, valorNuevo, tipo: TIPOS_CAMBIO.cambio,
      resultado: freno ? RESULTADOS.frenado : RESULTADOS.aplicado, motivoFreno: freno || '', porque: d.porque, firma: quien, cuando: R.convertirMomentoATexto(momento) }));
    return { parametrosQuiro: agregarCambio(estado.parametrosQuiro, entrada), entrada, aplicado: !freno };
  }

  // datos = { nivel, nivelId, porque } → { nivel?, porque? }
  function validarRestablecer(estado, definicionId, datos, hoy) {
    const definicion = buscarDefinicion(estado.catalogos.PARAMETROS_QUIRO, definicionId);
    const d = datos || {};
    const nivel = leerNivel(d);
    const nivelId = nivel === NIVELES.general ? null : d.nivelId;
    const errores = {};
    if (!esClave(NIVELES, nivel) || !definicion.niveles.includes(nivel)) errores.nivel = TEXTOS.nivel;
    else if (!tieneValorPropio(definicion, estado.parametrosQuiro, nivel, nivelId, hoy || new Date())) errores.nivel = TEXTOS.sinValorPropio;
    const porque = revisarPorque(estado, d.porque);
    if (porque) errores.porque = porque;
    return errores;
  }

  // → { parametrosQuiro, entrada }: deja de tener valor propio en ese nivel y vuelve a heredar (en la franja, el literal de D-111)
  function restablecerParametro(estado, definicionId, datos, actor, momento) {
    const definicion = buscarDefinicion(estado.catalogos.PARAMETROS_QUIRO, definicionId);
    const quien = exigirEquipo(actor, definicion);
    if (!(momento instanceof Date)) throw new Error('Falta el momento');
    const hoy = new Date(momento.getFullYear(), momento.getMonth(), momento.getDate());
    const d = datos || {};
    AF.lanzarPrimerError(validarRestablecer(estado, definicionId, d, hoy));
    const nivel = leerNivel(d);
    const nivelId = nivel === NIVELES.general ? null : d.nivelId;
    const lugar = lugarDe(nivel, nivelId);
    const antes = resolverParametro(definicion, estado.parametrosQuiro, lugar, hoy).valor;
    const cuando = R.convertirMomentoATexto(momento);
    const marca = crearEntrada({ definicion, nivel, nivelId, nivelNombre: '', valorAnterior: antes, valorNuevo: antes, tipo: TIPOS_CAMBIO.restablecimiento,
      resultado: RESULTADOS.aplicado, porque: d.porque, firma: quien, cuando });
    const despues = resolverParametro(definicion, [...(estado.parametrosQuiro || []), marca], lugar, hoy).valor;
    const nivelNombre = nombrarNivel(estado, nivel, nivelId);
    const entrada = crearEntrada({ definicion, nivel, nivelId, nivelNombre, valorAnterior: antes, valorNuevo: despues, tipo: TIPOS_CAMBIO.restablecimiento,
      resultado: RESULTADOS.aplicado, porque: d.porque, firma: quien, cuando });
    return { parametrosQuiro: agregarCambio(estado.parametrosQuiro, entrada), entrada };
  }

  function nombrarNivel(estado, nivel, nivelId) {
    if (nivel === NIVELES.hospital) return esClave(estado.catalogos.HOSPITALES, nivelId) ? estado.catalogos.HOSPITALES[nivelId].nombre : '';
    if (nivel === NIVELES.tratante) {
      const cuentas = unirCuentas(estado);
      return esClave(cuentas, nivelId) ? cuentas[nivelId].nombre : '';
    }
    return '';
  }

  // ---------- Lo guardado (§8.3; C8, C10) ----------
  // contexto = { parametros, hospitales (los vigentes), cuentas (la unión), reglas }
  function esCambioValido(entrada, contexto) {
    if (!tieneLasClaves(entrada, CLAVES_ENTRADA) || typeof entrada.parametroId !== 'string') return false;
    const definicion = (contexto.parametros || []).find((d) => d.id === entrada.parametroId);
    if (!definicion || !esClave(NIVELES, entrada.nivel) || !definicion.niveles.includes(entrada.nivel)) return false;
    if (entrada.nivel === NIVELES.general ? entrada.nivelId !== null : !esClave(entrada.nivel === NIVELES.hospital ? contexto.hospitales : contexto.cuentas, entrada.nivelId)) return false;
    if (typeof entrada.nivelNombre !== 'string' || !esClave(TIPOS_CAMBIO, entrada.tipo) || !esClave(RESULTADOS, entrada.resultado)) return false;
    if (entrada.papel !== HO.PAPEL_EQUIPO_QUIRO || typeof entrada.nombre !== 'string' || estaVacio(entrada.nombre) || !AF.esMomento(entrada.cuando)) return false;
    if (typeof entrada.porque !== 'string' || revisarPorque({ reglas: contexto.reglas }, entrada.porque)) return false;
    if (!esValorDeSuForma(definicion, entrada.valorAnterior, contexto.reglas) || !esValorDeSuForma(definicion, entrada.valorNuevo, contexto.reglas)) return false;
    // Lo que rige no puede saltarse un límite; un intento frenado sí se guarda fuera de él: es la evidencia de que el límite funciona
    if (entrada.resultado === RESULTADOS.frenado) return entrada.tipo === TIPOS_CAMBIO.cambio && typeof entrada.motivoFreno === 'string' && !estaVacio(entrada.motivoFreno);
    return entrada.motivoFreno === '' && !revisarLimite(definicion, entrada.valorNuevo);
  }

  const esCambiosValidos = (cambios, contexto) => Array.isArray(cambios) && cambios.every((c) => esCambioValido(c, contexto))
    && cambios.every((c, i) => i === 0 || cambios[i - 1].cuando <= c.cuando);

  // ---------- §5.2: las reglas del plan de una lista (la prueba que rige + la extensión, y el ámbar de la prueba) ----------
  // datos = { reglasPlan, parametros, cambios, cuentaId (titular), hospitalId, inicio (de la prueba, texto) | null, extensionDias, hoy }
  function armarReglasPlan(datos) {
    const d = datos || {};
    const hoy = exigirFecha(d.hoy);
    const diaDeLaPrueba = d.inicio ? R.leerFechaTexto(d.inicio) : hoy;
    if (!diaDeLaPrueba) throw new Error(`La fecha de inicio de la prueba «${d.inicio}» no se puede leer`);
    const prueba = resolverParametro(buscarDefinicion(d.parametros, 'prueba'), d.cambios, { cuentaId: d.cuentaId, hospitalId: d.hospitalId }, diaDeLaPrueba).valor;
    const ambar = resolverParametro(buscarDefinicion(d.parametros, 'diasAmbarPrueba'), d.cambios, {}, hoy).valor;
    return Object.assign({}, d.reglasPlan, { diasPrueba: prueba + (Number.isInteger(d.extensionDias) ? d.extensionDias : 0), diasAvisoFinCobertura: ambar });
  }

  // ---------- §5.5: el tope de equipo y el tratante en lista ajena (D-103 (3), D-102 (2)) ----------
  // listas = [{ id, titularId, hospitalId, pagaElHospital, equipo }]. Personas distintas activas, sin el titular, en las listas
  // de ese titular en ese hospital que no paga el hospital (P2). Cada persona cuenta una vez.
  // loop_038 (DISENO_HOSPITALES_Y_CLINICAS.md §8.1, P2): quien ya hizo su relevo entregó su puesto: sigue activo hasta su fecha
  // de fin, pero no ocupa un puesto (si no, el relevo dejaría «6 de 5» en «Mi plan»).
  const ocupaPuesto = (m, hoy) => Q.estaActivo(m, hoy) && (m.relevo === null || m.relevo === undefined);

  function contarPuestos(listas, titularId, hospitalId, hoy) {
    exigirFecha(hoy);
    const cuentas = new Set();
    (listas || []).filter((l) => l.titularId === titularId && l.hospitalId === hospitalId && !l.pagaElHospital).forEach((l) => {
      (l.equipo || []).filter((m) => m.cuentaId !== titularId && ocupaPuesto(m, hoy)).forEach((m) => cuentas.add(m.cuentaId));
    });
    return cuentas.size;
  }

  const yaCuenta = (listas, lista, cuentaId, hoy) => typeof cuentaId === 'string' && (listas || []).some((l) => l.titularId === lista.titularId
    && l.hospitalId === lista.hospitalId && !l.pagaElHospital && (l.equipo || []).some((m) => m.cuentaId === cuentaId && ocupaPuesto(m, hoy)));

  const resolverTope = (e, lista, hoy) => resolverParametro(buscarDefinicion(e.parametros, 'tope'), e.cambios, { cuentaId: lista.titularId, hospitalId: lista.hospitalId }, hoy).valor;

  // entrada = { parametros, cambios, lista: { id, titularId, hospitalId, pagaElHospital }, nombreTitular, nombreHospital, listas,
  //   cuentaId (quien entraría, si tiene cuenta), papel, hoy } → { cedula?, papel? }. Q.validarInvitacion no cambia.
  function validarIngresoAlEquipo(entrada) {
    const e = entrada || {};
    const hoy = exigirFecha(e.hoy);
    const lista = e.lista;
    const errores = {};
    if (!lista.pagaElHospital && !yaCuenta(e.listas, lista, e.cuentaId, hoy)) {
      const tope = resolverTope(e, lista, hoy);
      if (contarPuestos(e.listas, lista.titularId, lista.hospitalId, hoy) + 1 > tope) {
        errores.cedula = `El equipo de ${e.nombreTitular} en ${e.nombreHospital} ya tiene ${contar(tope, 'persona', 'personas')}, el tope de su plan: para sumar a otra, dé de baja a alguien o pida al equipo de QUIRO que suba el tope.`;
      }
    }
    if (e.papel === 'tratante' && e.cuentaId !== lista.titularId) {
      const lugar = { cuentaId: typeof e.cuentaId === 'string' ? e.cuentaId : undefined, hospitalId: lista.hospitalId };
      if (!resolverParametro(buscarDefinicion(e.parametros, 'listaAjena'), e.cambios, lugar, hoy).valor) {
        errores.papel = `Un tratante no entra al equipo de una lista que no es suya: en ${e.nombreHospital} no está habilitado (lo habilita el equipo de QUIRO).`;
      }
    }
    return errores;
  }

  const exigirIngresoAlEquipo = (entrada) => AF.lanzarPrimerError(validarIngresoAlEquipo(entrada));

  // ---------- loop_038 §8.1 (D-036-6; C10): el relevo respeta el tope ----------
  // Quien llega sin cuenta todavía es una persona más (nunca coincide con otra)
  const LLEGA_SIN_CUENTA = Symbol('quien llega sin cuenta');

  // El relevo sobre una copia de las listas: quien sale (en la lista abierta) queda con su relevo; quien llega, activo en ella si
  // no lo estaba (como Q.compartirAcceso, que no cambia). → las listas simuladas, o null si quien sale no está en la lista abierta.
  function simularRelevo(e, hoy) {
    const hoyTexto = R.convertirFechaATexto(hoy);
    const abierta = (e.listas || []).find((l) => l.id === e.lista.id);
    if (!abierta || !(abierta.equipo || []).some((m) => m.cuentaId === e.saleCuentaId)) return null;
    const llega = typeof e.cuentaId === 'string' ? e.cuentaId : LLEGA_SIN_CUENTA;
    return e.listas.map((l) => {
      if (l.id !== e.lista.id) return l;
      const equipo = l.equipo.map((m) => (m.cuentaId === e.saleCuentaId ? Object.assign({}, m, { relevo: { a: llega, cuando: hoyTexto } }) : m));
      const yaEsta = equipo.some((m) => m.cuentaId === llega && Q.estaActivo(m, hoy));
      return Object.assign({}, l, { equipo: yaEsta ? equipo : [...equipo, { cuentaId: llega, desde: hoyTexto, hasta: null, bajaEl: null, relevo: null }] });
    });
  }

  // entrada = la de validarIngresoAlEquipo + saleCuentaId y nombreSale (quien sale). → { cedula? }. Matriz cerrada de §8.1
  // (gana la primera): 1 la paga el hospital; 2 no sube el conteo; 3 sube y cabe; 4 sube y pasa el tope (quien sale ya no ocupaba
  // un puesto). Un tope bajado con personas de más no frena un relevo que no sube el conteo (fila 2).
  function validarRelevoAlEquipo(entrada) {
    const e = entrada || {};
    const hoy = exigirFecha(e.hoy);
    const lista = e.lista;
    if (lista.pagaElHospital) return {}; // 1
    const simuladas = simularRelevo(e, hoy);
    if (!simuladas) return {};
    const antes = contarPuestos(e.listas, lista.titularId, lista.hospitalId, hoy);
    const despues = contarPuestos(simuladas, lista.titularId, lista.hospitalId, hoy);
    const tope = resolverTope(e, lista, hoy);
    if (despues <= antes || despues <= tope) return {}; // 2 y 3
    // tanda 2g (desvío C-29): sin el titular ni el lugar (están en la banda y en la nota de puestos): con ellos, 4 renglones al 200 %
    return { cedula: `Con este relevo, el equipo pasaría de ${contar(tope, 'persona', 'personas')}, el tope de su plan, porque ${e.nombreSale} ya no ocupa un puesto. Para que llegue otra persona, dé de baja a alguien o pida al equipo de QUIRO que suba el tope.` }; // 4
  }

  const exigirRelevoAlEquipo = (entrada) => AF.lanzarPrimerError(validarRelevoAlEquipo(entrada));

  const api = Object.freeze({
    NIVELES,
    TIPOS_CAMBIO,
    RESULTADOS,
    resolverParametro,
    listarValoresPropios,
    formatearValor,
    describirDonde,
    rellenar,
    armarVistaPrevia,
    validarCambio,
    crearEntrada,
    agregarCambio,
    cambiarParametro,
    validarRestablecer,
    restablecerParametro,
    esCambioValido,
    esCambiosValidos,
    armarReglasPlan,
    contarPuestos,
    validarIngresoAlEquipo,
    exigirIngresoAlEquipo,
    validarRelevoAlEquipo,
    exigirRelevoAlEquipo,
  });

  raiz.QuiroAjustesQuiro = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
