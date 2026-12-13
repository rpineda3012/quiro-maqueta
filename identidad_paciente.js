'use strict';
// loop_043 (DISENO_IDENTIDAD_PACIENTE.md §3 a §6; D-150): la identidad del paciente. Decide si una identidad vale, cómo se dice
// y si repite a otra: fecha de nacimiento (la edad se calcula con el hoy de la maqueta), documento por tipo y país (solo la
// cédula de Ecuador pasa el dígito verificador, D-147), nacionalidad (P5: obligatoria, con «No se sabe»), repetido exacto por
// documento (bloquea) y parecido por nombre y fecha (avisa y deja seguir, P1), y lo guardado (§6).
// Funciones puras, sin DOM ni reloj: el contexto entra por parámetro, { catalogo, paises, hoy, ajustes }: catalogo = el de
// suscripción unido (países y su documento), paises = D.PAISES_IDENTIDAD, ajustes con digitosCedula y edadMaxima.
// Sale de reglas.js para no agrandar el módulo más compartido; un país o una regla nueva es un dato o una versión del catálogo.
// Tanda 2b (§4 «Teléfono», P4): el teléfono del paciente con el código del país elegido de una lista y el número aparte; se guarda
// en E.164 («+593991234567») y se dice en grupos («+593 99 123 4567»). Navegador: globalThis.QuiroIdentidadPaciente (después de
// catalogo_suscripcion.js y antes de guardado.js); Node: module.exports.

(function iniciarModuloIdentidadPaciente(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  const CS = enNode ? require('./catalogo_suscripcion.js') : raiz.QuiroCatalogoSuscripcion;
  if (!E || !R || !CS) throw new Error('identidad_paciente.js necesita estado.js, reglas.js y catalogo_suscripcion.js cargados antes');

  const TIPOS_DOCUMENTO = Object.freeze(['nacional', 'pasaporte', 'otroPais', 'sinDocumento']);
  const NACIONALIDAD_DESCONOCIDA = 'desconocida';
  const CLAVES_DOCUMENTO = Object.freeze(['tipo', 'paisId', 'numero']);
  const NUMERO_GUARDADO = /^[A-Z0-9]{1,20}$/;
  const FECHA_TEXTO = /^\d{4}-\d{2}-\d{2}$/;
  const MESES_POR_ANIO = 12;
  // La regla de 5 a 20 letras o números vive en el catálogo (VALIDACIONES_DOCUMENTO.letrasYNumeros): el pasaporte y el documento
  // de un país que no está en el catálogo la usan.
  const REGLA_GENERAL = CS.VALIDACIONES_DOCUMENTO.letrasYNumeros;

  const TEXTOS = Object.freeze({
    fechaCompleta: 'Escriba la fecha de nacimiento completa: día, mes y año.',
    fechaNoExiste: 'Esa fecha no existe. Revise el día, el mes y el año.',
    fechaFutura: 'La fecha de nacimiento no puede ser posterior a hoy.',
    fechaMasDe: (maxima) => `Con esa fecha tendría más de ${maxima} años. Revise el año.`,
    nacionalidadVacia: 'Elija la nacionalidad. Si no se sabe, elija «No se sabe».',
    nacionalidadSinElegir: 'Elija un país de la lista que aparece al escribir, o «No se sabe».',
    tipo: 'Elija el documento del paciente. Si no tiene, elija «Sin documento».',
    paisVacio: { pasaporte: 'Elija el país que emitió el pasaporte.', otroPais: 'Elija el país que emitió el documento.' },
    paisSinElegir: 'Elija un país de la lista que aparece al escribir.',
    paisPredeterminado: (rotulo, pais) => `Si el documento es de ${pais}, elija «${rotulo} de ${pais}» en «Documento».`,
    numeroVacio: { pasaporte: 'Escriba el número de pasaporte.', otroPais: 'Escriba el número de documento.' },
    rotuloNumero: { pasaporte: 'Número de pasaporte', otroPais: 'Número de documento' },
    rotuloPais: { pasaporte: 'País que emitió el pasaporte', otroPais: 'País que emitió el documento' },
    opcion: { pasaporte: 'Pasaporte', otroPais: 'Documento de otro país', sinDocumento: 'Sin documento' },
    sinDocumento: 'Sin documento',
    noSeSabe: 'No se sabe',
    estado: { operado: 'operado', salio: 'salió de la lista', espera: 'en espera' },
    telefonoCodigo: 'Elija el código del país de la lista.',
    telefonoConCodigo: 'Escriba el número sin el código del país: el código se elige en «Código del país».',
    telefonoCifras: 'El número lleva cifras; puede llevar espacios, guiones, puntos o paréntesis.',
    telefonoLargo: (codigo, maximo, cifras, conservaCero) => `Con el código +${codigo}, el número lleva de ${TELEFONO_MINIMO_CIFRAS} a ${maximo} cifras`
      + `${conservaCero ? '' : ', sin contar el 0 inicial'}; tiene ${cifras}.`,
  });

  // UIT-T E.164: hasta 15 cifras con el código del país. El número del paciente lleva al menos 6 (§4)
  const TELEFONO_MAXIMO_CIFRAS = 15;
  const TELEFONO_MINIMO_CIFRAS = 6;
  const TELEFONO_GUARDADO = /^\+\d+$/;
  const TELEFONO_GRUPO_FINAL = 4;
  const TELEFONO_GRUPO = 3;
  // Lo que no se ve no cuenta (como en reglas.limpiarCelular: Unicode UAX #9): marcas de dirección, de ancho cero y U+FEFF que
  // trae un número copiado de contactos; el espacio duro y el tabulador valen como espacio
  const INVISIBLES = /[\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}\u{FEFF}]/gu;
  const ESPACIOS_RAROS = /[\u{00A0}\t]/gu;
  const SEPARADORES_VISIBLES = /^[\d \-.()]+$/;

  const limpiar = (valor) => String(valor === undefined || valor === null ? '' : valor).trim();
  const esTexto = (valor) => typeof valor === 'string';
  const esObjetoPlano = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const esTipo = (tipo) => esTexto(tipo) && TIPOS_DOCUMENTO.includes(tipo);
  // Igualdad estricta en una lista cerrada (amenaza 4): una clave como «constructor» no encuentra nada
  const buscarPais = (paises, paisId) => (esTexto(paisId) ? paises.find((p) => p.paisId === paisId) || null : null);

  function exigirEdadMaxima(ajustes) {
    const maxima = ajustes ? ajustes.edadMaxima : undefined;
    if (!Number.isInteger(maxima)) throw new Error('Falta el ajuste «edadMaxima»');
    return maxima;
  }

  // ---------- Fecha de nacimiento y edad ----------
  function leerFechaNacimiento(texto) {
    const fecha = esTexto(texto) && FECHA_TEXTO.test(texto) ? R.leerFechaTexto(texto) : null;
    if (!fecha) throw new Error('La fecha de nacimiento no se puede leer');
    return fecha;
  }

  // Meses cumplidos entre la fecha y hoy; el 29 de febrero cumple el 1 de marzo en un año no bisiesto (sale solo: el 28 todavía no).
  function contarMeses(nacio, hoy) {
    const meses = (hoy.getFullYear() - nacio.getFullYear()) * MESES_POR_ANIO + (hoy.getMonth() - nacio.getMonth());
    return hoy.getDate() < nacio.getDate() ? meses - 1 : meses;
  }

  const calcularEdad = (fecha, hoy) => Math.floor(contarMeses(leerFechaNacimiento(fecha), hoy) / MESES_POR_ANIO);

  function describirEdad(fecha, hoy) {
    const meses = contarMeses(leerFechaNacimiento(fecha), hoy);
    const anios = Math.floor(meses / MESES_POR_ANIO);
    if (anios >= 1) return anios === 1 ? '1 año' : `${anios} años`;
    if (meses >= 1) return meses === 1 ? '1 mes' : `${meses} meses`;
    return 'menos de 1 mes';
  }

  // Los pacientes de ejemplo traen su edad y los días desde su último cumpleaños (datos.js): la fecha se cuenta hacia atrás desde
  // hoy, así la edad que se ve es la declarada el día en que se abra la maqueta.
  function calcularFechaNacimiento(nacimiento, hoy) {
    if (!esObjetoPlano(nacimiento) || !Number.isInteger(nacimiento.edad) || !Number.isInteger(nacimiento.diasDesdeCumple)) {
      throw new Error('Falta la edad o los días del nacimiento de ejemplo');
    }
    const cumple = new Date(hoy.getFullYear() - nacimiento.edad, hoy.getMonth(), hoy.getDate());
    cumple.setDate(cumple.getDate() - nacimiento.diasDesdeCumple);
    return R.convertirFechaATexto(cumple);
  }

  function validarFechaNacimiento(texto, contexto) {
    const maxima = exigirEdadMaxima(contexto.ajustes);
    const limpio = esTexto(texto) ? texto.trim() : '';
    if (!FECHA_TEXTO.test(limpio)) return TEXTOS.fechaCompleta;
    const fecha = R.leerFechaTexto(limpio);
    if (!fecha) return TEXTOS.fechaNoExiste;
    if (E.calcularDiasEntre(contexto.hoy, fecha) > 0) return TEXTOS.fechaFutura;
    if (calcularEdad(limpio, contexto.hoy) > maxima) return TEXTOS.fechaMasDe(maxima);
    return null;
  }

  const describirFechaNacimiento = (fecha) => E.formatearFecha(leerFechaNacimiento(fecha));

  // ---------- Nacionalidad ----------
  function validarNacionalidad(borrador, paises) {
    const b = borrador || {};
    if (b.nacionalidad === NACIONALIDAD_DESCONOCIDA || buscarPais(paises, b.nacionalidad)) return null;
    return limpiar(b.nacionalidad) === '' && limpiar(b.nacionalidadEscrita) === '' ? TEXTOS.nacionalidadVacia : TEXTOS.nacionalidadSinElegir;
  }

  function describirNacionalidad(nacionalidad, paises) {
    if (nacionalidad === NACIONALIDAD_DESCONOCIDA) return TEXTOS.noSeSabe;
    const pais = buscarPais(paises, nacionalidad);
    if (!pais) throw new Error('La nacionalidad no está en la lista de países');
    return pais.nombre;
  }

  // ---------- Documento ----------
  const paisPredeterminado = (contexto) => contexto.catalogo.paisPredeterminado;
  const paisDelCatalogo = (contexto, paisId) => CS.buscarVigente(contexto.catalogo.paises, { paisId }, contexto.hoy);
  const rotuloNacional = (contexto) => CS.describirDocumento(contexto.catalogo, paisPredeterminado(contexto), contexto.hoy);
  const nombreNacional = (contexto) => paisDelCatalogo(contexto, paisPredeterminado(contexto)).nombre;

  function listarOpcionesDocumento(contexto) {
    return TIPOS_DOCUMENTO.map((valor) => ({ valor, texto: valor === 'nacional' ? `${rotuloNacional(contexto)} de ${nombreNacional(contexto)}` : TEXTOS.opcion[valor] }));
  }

  const describirRotuloNumero = (tipo, contexto) => (tipo === 'nacional' ? rotuloNacional(contexto) : TEXTOS.rotuloNumero[tipo]);
  const describirRotuloPais = (tipo) => TEXTOS.rotuloPais[tipo];

  // La regla del número: la cédula, la del país predeterminado; el pasaporte, la general; otro país, la del catálogo si está en él
  const enCatalogo = (contexto, paisId) => esTexto(paisId) && Boolean(paisDelCatalogo(contexto, paisId));

  function describirPistaNumero(tipo, paisId, contexto) {
    if (tipo === 'nacional') return CS.describirPistaDocumento(contexto.catalogo, paisPredeterminado(contexto), contexto.hoy);
    if (tipo === 'otroPais' && enCatalogo(contexto, paisId)) return CS.describirPistaDocumento(contexto.catalogo, paisId, contexto.hoy);
    return REGLA_GENERAL.pista;
  }

  function revisarNumero(tipo, paisId, numero, contexto) {
    if (tipo === 'nacional') return CS.validarDocumento(contexto.catalogo, paisPredeterminado(contexto), numero, contexto.hoy, contexto.ajustes);
    if (numero === '') return TEXTOS.numeroVacio[tipo];
    if (tipo === 'otroPais' && enCatalogo(contexto, paisId)) return CS.validarDocumento(contexto.catalogo, paisId, numero, contexto.hoy, contexto.ajustes);
    return REGLA_GENERAL.revisar(numero);
  }

  function revisarPais(tipo, b, contexto) {
    const pais = buscarPais(contexto.paises, b.docPaisId);
    if (!pais) return limpiar(b.docPaisId) === '' && limpiar(b.docPaisEscrito) === '' ? TEXTOS.paisVacio[tipo] : TEXTOS.paisSinElegir;
    if (tipo === 'otroPais' && pais.paisId === paisPredeterminado(contexto)) return TEXTOS.paisPredeterminado(rotuloNacional(contexto), nombreNacional(contexto));
    return null;
  }

  // → { tipo?, pais?, numero? } (vacío = vale). Un mapa por campo: el documento son tres campos en pantalla (§19, C-1).
  function validarDocumento(borrador, contexto) {
    const b = borrador || {};
    const tipo = b.documentoTipo;
    if (!esTipo(tipo)) return { tipo: TEXTOS.tipo };
    if (tipo === 'sinDocumento') return {};
    const errores = {};
    if (tipo !== 'nacional') {
      const pais = revisarPais(tipo, b, contexto);
      if (pais) errores.pais = pais;
      // Un país mal elegido no deja revisar el número con su regla: primero el país
      if (pais && limpiar(b.docNumero) !== '') return errores;
    }
    const numero = revisarNumero(tipo, b.docPaisId, limpiar(b.docNumero), contexto);
    if (numero) errores.numero = numero;
    return errores;
  }

  function armarDocumento(borrador, contexto) {
    if (Object.keys(validarDocumento(borrador, contexto)).length > 0) throw new Error('El documento tiene errores: no se arma');
    const tipo = borrador.documentoTipo;
    if (tipo === 'sinDocumento') return { tipo, paisId: null, numero: '' };
    const paisId = tipo === 'nacional' ? paisPredeterminado(contexto) : borrador.docPaisId;
    return { tipo, paisId, numero: limpiar(borrador.docNumero).toUpperCase() };
  }

  function describirDocumentoPaciente(documento, contexto) {
    const d = esObjetoPlano(documento) ? documento : {};
    if (d.tipo === 'sinDocumento') return TEXTOS.sinDocumento;
    if (d.tipo === 'nacional') return `${rotuloNacional(contexto)} ${d.numero}`;
    const pais = buscarPais(contexto.paises, d.paisId);
    if (!pais || !TEXTOS.opcion[d.tipo] || !esTexto(d.numero)) throw new Error('El documento del paciente no tiene una forma conocida');
    const que = d.tipo === 'pasaporte' ? 'Pasaporte' : 'Documento';
    return `${que} de ${pais.nombre} ${d.numero}`;
  }

  // ---------- Cómo se dice (§7.2) ----------
  function describirIdentidad(paciente, contexto) {
    const fechaNacimiento = describirFechaNacimiento(paciente.fechaNacimiento);
    return {
      fechaNacimiento,
      nacimiento: `Nació el ${fechaNacimiento}`,
      edad: describirEdad(paciente.fechaNacimiento, contexto.hoy),
      documento: describirDocumentoPaciente(paciente.documento, contexto),
      tieneNumero: paciente.documento.tipo !== 'sinDocumento',
      nacionalidad: describirNacionalidad(paciente.nacionalidad, contexto.paises),
    };
  }

  // La hoja impresa: la fecha y el documento, sin la edad (una hoja impresa no envejece bien)
  const describirIdentidadImpresa = (paciente, contexto) => ({
    fechaNacimiento: describirFechaNacimiento(paciente.fechaNacimiento), documento: describirDocumentoPaciente(paciente.documento, contexto) });

  function describirEstado(paciente) {
    if (paciente.operadoEl) return TEXTOS.estado.operado;
    return paciente.salidaEl ? TEXTOS.estado.salio : TEXTOS.estado.espera;
  }

  const describirParecido = (paciente, contexto) => [paciente.nombre, `nació el ${describirFechaNacimiento(paciente.fechaNacimiento)}`,
    describirDocumentoPaciente(paciente.documento, contexto), describirEstado(paciente)].join(' · ');

  const describirRepetidoExacto = (paciente) => `Ya hay un paciente en la lista con este documento: ${paciente.nombre}${paciente.operadoEl ? ' (operado)' : ''}. No se anota dos veces.`;

  const describirParecidoEnHistorial = (paciente) => `Se avisó que ${paciente.nombre} tiene el mismo nombre y la misma fecha de nacimiento; quien anotó dijo que es otra persona.`;

  // ---------- Buscador de países ----------
  function buscarPaises(texto, paises, opciones) {
    const excluir = opciones && Array.isArray(opciones.excluir) ? opciones.excluir : [];
    const buscado = R.normalizarTexto(texto);
    const conNombre = paises.filter((p) => !excluir.includes(p.paisId)).map((p) => ({ p, nombre: R.normalizarTexto(p.nombre) }))
      .filter((x) => x.nombre.includes(buscado));
    const porNombre = (a, b) => a.p.nombre.localeCompare(b.p.nombre, 'es');
    const empiezan = conNombre.filter((x) => x.nombre.startsWith(buscado)).sort(porNombre);
    const contienen = conNombre.filter((x) => !x.nombre.startsWith(buscado)).sort(porNombre);
    return [...empiezan, ...contienen].map((x) => x.p);
  }

  // ---------- Repetidos (§5) ----------
  // «Pérez Ana» = «Ana Pérez»: sin tildes, minúsculas, guiones como espacio y las palabras ordenadas
  const normalizarNombre = (texto) => R.normalizarTexto(texto).replace(/-/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');

  function claveDocumento(documento) {
    if (!esObjetoPlano(documento) || !esTipo(documento.tipo) || documento.tipo === 'sinDocumento') return null;
    const numero = limpiar(documento.numero).toUpperCase();
    if (!esTexto(documento.paisId) || numero === '') return null;
    return `${documento.tipo}|${documento.paisId}|${numero}`;
  }

  // candidato = { nombre, fechaNacimiento, documento (null si tiene errores) } → { exacto, parecido }: el primero del registro
  function buscarRepetido(pacientes, candidato) {
    const clave = claveDocumento(candidato.documento);
    const exacto = clave ? pacientes.find((p) => claveDocumento(p.documento) === clave) || null : null;
    if (exacto) return { exacto, parecido: null };
    const nombre = normalizarNombre(candidato.nombre);
    const fechaValida = esTexto(candidato.fechaNacimiento) && FECHA_TEXTO.test(candidato.fechaNacimiento) && Boolean(R.leerFechaTexto(candidato.fechaNacimiento));
    if (nombre === '' || !fechaValida) return { exacto: null, parecido: null };
    const parecido = pacientes.find((p) => p.fechaNacimiento === candidato.fechaNacimiento && normalizarNombre(p.nombre) === nombre) || null;
    return { exacto: null, parecido };
  }

  // ---------- Teléfono con el código del país (§4 «Teléfono»; tanda 2b; P4) ----------
  // Un código por opción: los países que lo comparten van juntos («+1 · Canadá, Estados Unidos, República Dominicana»), en el orden
  // del nombre del primero. conservaCero: el código lo marca si algún país suyo conserva el 0 inicial (Italia).
  function listarCodigos(paises) {
    const porCodigo = new Map();
    paises.forEach((p) => {
      const actual = porCodigo.get(p.codigoTelefono) || { codigo: p.codigoTelefono, nombres: [], conservaCero: false };
      actual.nombres.push(p.nombre);
      actual.conservaCero = actual.conservaCero || p.conservaCero === true;
      porCodigo.set(p.codigoTelefono, actual);
    });
    const porNombre = (a, b) => a.localeCompare(b, 'es');
    return [...porCodigo.values()].map((c) => Object.assign(c, { nombres: c.nombres.sort(porNombre) })).sort((a, b) => porNombre(a.nombres[0], b.nombres[0]));
  }

  const listarCodigosTelefono = (paises) => listarCodigos(paises).map((c) => ({ valor: c.codigo, texto: `+${c.codigo} · ${c.nombres.join(', ')}` }));

  // Igualdad estricta en una lista cerrada (amenaza 4): un código forzado o «constructor» no encuentra nada
  const buscarCodigo = (paises, codigo) => (esTexto(codigo) ? listarCodigos(paises).find((c) => c.codigo === codigo) || null : null);

  function calcularCodigoPredeterminado(contexto) {
    const pais = buscarPais(contexto.paises, paisPredeterminado(contexto));
    if (!pais) throw new Error('El país predeterminado del catálogo no está en la lista de países');
    return pais.codigoTelefono;
  }

  const limpiarTelefono = (numero) => limpiar(numero).replace(INVISIBLES, '').replace(ESPACIOS_RAROS, ' ').trim();
  const maximoCifras = (codigo) => TELEFONO_MAXIMO_CIFRAS - codigo.length;

  // Las cifras que se guardan después del código: sin el 0 inicial con que se marca dentro del país, salvo donde se conserva
  function leerCifras(numero, codigo) {
    const cifras = limpiarTelefono(numero).replace(/\D/g, '');
    return !codigo.conservaCero && cifras.startsWith('0') ? cifras.slice(1) : cifras;
  }

  // → { codigo?, numero? } (vacío = vale). Un mapa por campo, como validarDocumento (§19, C-1): el código y el número son dos
  // controles y cada error va junto al suyo. Sin número no hay nada que revisar (matriz cerrada: teléfono vacío vale).
  function validarTelefonoPaciente(codigo, numero, paises) {
    const limpio = limpiarTelefono(numero);
    if (limpio === '') return {};
    const elegido = buscarCodigo(paises, codigo);
    if (!elegido) return { codigo: TEXTOS.telefonoCodigo };
    if (limpio.startsWith('+')) return { numero: TEXTOS.telefonoConCodigo };
    if (!SEPARADORES_VISIBLES.test(limpio)) return { numero: TEXTOS.telefonoCifras };
    const cifras = leerCifras(limpio, elegido).length;
    const maximo = maximoCifras(elegido.codigo);
    if (cifras < TELEFONO_MINIMO_CIFRAS || cifras > maximo) return { numero: TEXTOS.telefonoLargo(elegido.codigo, maximo, cifras, elegido.conservaCero) };
    return {};
  }

  function armarTelefono(codigo, numero, paises) {
    if (limpiarTelefono(numero) === '') return '';
    if (Object.keys(validarTelefonoPaciente(codigo, numero, paises)).length > 0) throw new Error('El teléfono tiene errores: no se arma');
    return `+${codigo}${leerCifras(numero, buscarCodigo(paises, codigo))}`;
  }

  // Lo guardado: «+», un código de la lista y de 6 a 15 − cifras del código, como lo deja armarTelefono (§6 pide de 7 a 15 en total)
  function leerTelefonoGuardado(e164, paises) {
    if (!esTexto(e164) || !TELEFONO_GUARDADO.test(e164)) return null;
    const cifras = e164.slice(1);
    const codigo = listarCodigos(paises).find((c) => cifras.startsWith(c.codigo));
    if (!codigo) return null;
    const nacional = cifras.slice(codigo.codigo.length);
    return nacional.length >= TELEFONO_MINIMO_CIFRAS && nacional.length <= maximoCifras(codigo.codigo) ? { codigo, nacional } : null;
  }

  function exigirTelefonoGuardado(e164, paises) {
    const leido = leerTelefonoGuardado(e164, paises);
    if (!leido) throw new Error('El teléfono no tiene la forma guardada (+ código del país y número)');
    return leido;
  }

  // Grupos desde el final: 4 cifras y luego de a 3 («99 123 4567», «202 555 0123»). Es una muestra: el producto usa la numeración de
  // cada país (DISENO_IDENTIDAD_PACIENTE.md, «Para el producto real»).
  function agruparCifras(cifras) {
    const grupos = [cifras.slice(-TELEFONO_GRUPO_FINAL)];
    for (let fin = cifras.length - TELEFONO_GRUPO_FINAL; fin > 0; fin -= TELEFONO_GRUPO) grupos.unshift(cifras.slice(Math.max(0, fin - TELEFONO_GRUPO), fin));
    return grupos.join(' ');
  }

  function formatearTelefono(e164, paises) {
    if (e164 === '') return '';
    const { codigo, nacional } = exigirTelefonoGuardado(e164, paises);
    return `+${codigo.codigo} ${agruparCifras(nacional)}`;
  }

  // Para «Modificar datos»: el código y el número. Si las cifras guardadas empiezan en 0 (los números de ejemplo, que no son de nadie),
  // el número lleva el 0 inicial con que se marca dentro del país: así, al volver a armarlo, sale el mismo teléfono (§19, C-17).
  function separarTelefono(e164, contexto) {
    if (e164 === '') return { codigo: calcularCodigoPredeterminado(contexto), numero: '' };
    const { codigo, nacional } = exigirTelefonoGuardado(e164, contexto.paises);
    const numero = !codigo.conservaCero && nacional.startsWith('0') ? `0${nacional}` : nacional;
    return { codigo: codigo.codigo, numero: agruparCifras(numero) };
  }

  const esTelefonoGuardadoValido = (valor, paises) => valor === undefined || valor === '' || Boolean(leerTelefonoGuardado(valor, paises));

  // ---------- Lo guardado (§6) ----------
  const tieneLaIdentidadNueva = (p) => ['fechaNacimiento', 'documento', 'nacionalidad'].every((c) => Object.hasOwn(p, c));
  const esPacienteDeFormaVieja = (p) => Object.hasOwn(p, 'cedula') || Object.hasOwn(p, 'edad') || !tieneLaIdentidadNueva(p);

  function esDocumentoGuardadoValido(d, contexto) {
    if (!esObjetoPlano(d) || Object.keys(d).length !== CLAVES_DOCUMENTO.length || !CLAVES_DOCUMENTO.every((c) => Object.hasOwn(d, c)) || !esTipo(d.tipo)) return false;
    if (d.tipo === 'sinDocumento') return d.paisId === null && d.numero === '';
    if (!esTexto(d.numero) || !NUMERO_GUARDADO.test(d.numero)) return false;
    if (d.tipo === 'nacional') return d.paisId === paisPredeterminado(contexto);
    const pais = buscarPais(contexto.paises, d.paisId);
    return Boolean(pais) && !(d.tipo === 'otroPais' && pais.paisId === paisPredeterminado(contexto));
  }

  // Sin re-pasar el dígito verificador (§6): lo guardado se valida por su forma; la regla del país la pasó al anotarse.
  // Tanda 2b (C-2 de la tanda 2a): los dos teléfonos, "" o con su código (un teléfono de antes, sin código, reinicia).
  // Q-2 de la QA (paso 4b): la fecha, tal como la guarda la pantalla (año-mes-día, sin espacios); validarFechaNacimiento
  // recorta lo tecleado, pero lo guardado con espacios no se podría pintar.
  function esIdentidadGuardadaValida(p, contexto) {
    if (!esObjetoPlano(p) || esPacienteDeFormaVieja(p)) return false;
    if (!esTexto(p.fechaNacimiento) || !FECHA_TEXTO.test(p.fechaNacimiento)) return false;
    if (validarFechaNacimiento(p.fechaNacimiento, contexto) !== null) return false;
    const nacionalidad = p.nacionalidad === NACIONALIDAD_DESCONOCIDA || Boolean(buscarPais(contexto.paises, p.nacionalidad));
    const telefonos = [p.telefono, p.telefonoFamiliar].every((t) => esTelefonoGuardadoValido(t, contexto.paises));
    return nacionalidad && telefonos && esDocumentoGuardadoValido(p.documento, contexto);
  }

  const api = Object.freeze({
    TIPOS_DOCUMENTO,
    NACIONALIDAD_DESCONOCIDA,
    calcularEdad,
    describirEdad,
    calcularFechaNacimiento,
    validarFechaNacimiento,
    describirFechaNacimiento,
    validarNacionalidad,
    describirNacionalidad,
    listarOpcionesDocumento,
    describirRotuloNumero,
    describirRotuloPais,
    describirPistaNumero,
    validarDocumento,
    armarDocumento,
    describirDocumentoPaciente,
    describirIdentidad,
    describirIdentidadImpresa,
    describirParecido,
    describirRepetidoExacto,
    describirParecidoEnHistorial,
    buscarPaises,
    normalizarNombre,
    claveDocumento,
    buscarRepetido,
    listarCodigosTelefono,
    calcularCodigoPredeterminado,
    validarTelefonoPaciente,
    armarTelefono,
    formatearTelefono,
    separarTelefono,
    esPacienteDeFormaVieja,
    esIdentidadGuardadaValida,
  });

  raiz.QuiroIdentidadPaciente = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
