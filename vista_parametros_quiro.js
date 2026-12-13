'use strict';
// Pantalla #parametros, «Ajustes de QUIRO» del equipo de QUIRO (loop_036, DISENO_EQUIPO_QUIRO.md §5.3 y §5.4; D-102 a D-104,
// D-103 (5), D-111 (2) y (3)): prueba, tope de equipo y tratante en lista ajena (para todos, por hospital o por
// tratante; el precio, retirado en loop_040, pasa a «Planes y precios»), los textos y los días de la franja de cobertura (solo para todos), y el registro de
// cambios (solo se lee: ningún botón borra, edita ni ordena una entrada, C6).
// loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §9.1; D-142 (2), P5): el segmento «Soporte», con el correo de soporte (se cambia como
// cualquier ajuste, solo para todos) y el horario de atención, los feriados y los plazos de cada tipo de pedido (solo se leen).
// Solo DOM y foco: qué vale lo decide ajustes_quiro.js (por ctx.validarCambioQuiro y ctx.validarRestablecerQuiro) y la escritura
// la hace app.js con la regla, que pide el permiso primero (C3), frena lo que pasa el límite (C8) y lanza sin tocar nada. Los
// textos de la franja y su vista previa entran con textContent (C9). Un formulario abierto a la vez, dentro de su fila (C-53).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaParametrosQuiro).

(function iniciarVistaParametrosQuiro(raiz) {
  const CAMPOS = Object.freeze({ nivel: 'parametro-nivel', hospital: 'parametro-hospital', cedula: 'parametro-cedula', valor: 'parametro-valor',
    porque: 'parametro-porque', restablecerPorque: 'restablecer-porque' });
  const FORMULARIOS = Object.freeze({ cambiar: 'form-parametro', restablecer: 'form-restablecer-parametro' });
  // loop_039, tanda 2e (DISENO_SOPORTE_QUIRO.md §9.1): «Soporte», después de «Franja de cobertura» y antes de «Cambios»
  // loop_040, tanda 2c (DISENO_CATALOGO_IDIOMA_REPORTES.md §7.1, §7.5; §19, C-1 cerrado): el precio está retirado (pasa a «Planes y precios»,
  // tanda 2d): «Prueba y equipo» sin su fila; sus cambios guardados se siguen leyendo en «Cambios»
  // loop_040, tanda 2d (§7.1): «Planes y precios» y «Países e impuestos» después de «Prueba y equipo»; los dibuja vista_catalogo_quiro.js
  // (esta vista solo le cede el cuerpo).
  // loop_040, tanda 2f (§7.1, §8.6): «Reportes», antes de «Cambios»; lo dibuja vista_reportes_quiro.js (también solo se le cede el cuerpo)
  const SEGMENTOS = Object.freeze({ plan: 'Prueba y equipo', planes: 'Planes y precios', paises: 'Países e impuestos', franja: 'Franja de cobertura', soporte: 'Soporte',
    reportes: 'Reportes', cambios: 'Cambios' });
  const SEGMENTOS_DEL_CATALOGO = Object.freeze(['planes', 'paises']);
  const SEGMENTO_DE_REPORTES = 'reportes';
  // §7.1 (C-19): la nota de la banda dice, en una frase, lo que rige aquí (ya existe «Reportes»)
  const NOTA_PAGINA = 'Lo que rige en QUIRO para todos: la prueba gratis y el equipo, los precios y los impuestos de cada país, los textos de la franja, el correo de '
    + 'soporte y el reporte que imprime cada hospital.';
  // §5.3 (P3): lo guardado del precio retirado dice dónde está ahora (el de todos pasó a versiones de «Planes y precios»; el de un tratante, no)
  const NOTAS_PRECIO_RETIRADO = Object.freeze({
    general: 'Este precio pasó a «Planes y precios».',
    tratante: 'Ya no rige: el precio es uno solo por país, en «Planes y precios».',
  });
  const NIVELES_TEXTO = Object.freeze({ general: 'Para todos', hospital: 'Un hospital', tratante: 'Un tratante' });
  const UNIDADES = Object.freeze({ dias: 'días', personas: 'personas' });
  const TIPO_SI_NO = 'siNo';
  const TIPO_TEXTO = 'texto';
  const TIPO_CORREO = 'correo';
  const GRUPO_PLAN = 'plan';
  const GRUPO_FRANJA = 'franja';
  const GRUPO_SOPORTE = 'soporte';
  const TEXTOS_SOPORTE = Object.freeze({
    pistaCorreo: 'Ahí llegan los avisos de los pedidos y ahí escribe quien no puede entrar.',
    notaHorario: 'En la maqueta son datos fijos; en QUIRO real los cambia el equipo de QUIRO.',
  });
  const PARAMETRO_PRUEBA = 'prueba';
  const DE_FABRICA = 'de fábrica';
  const NINGUNO = 'Ninguno';
  // La vista previa (§5.3): cuántos días faltan en el ejemplo; los nombres salen de los datos de la maqueta (AQ23)
  const DIAS_DE_EJEMPLO = 12;
  const COLUMNAS_PLAN = Object.freeze(['Ajuste', 'Para todos', 'Por hospital o tratante', 'Acciones']);
  const COLUMNAS_FRANJA = Object.freeze(['Ajuste', 'Valor', 'Acciones']);
  // En «Franja de cobertura», los textos y los días en ámbar en tablas aparte (§5.4)
  const esTexto = (definicion) => definicion.tipo === TIPO_TEXTO;

  function crear(ctx) {
    const { R, D, AQ, Q, I, $, HOY } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, mostrarErrorCampo } = I;
    // abierto: { tipo: 'cambiar', parametroId } | { tipo: 'restablecer', parametroId, nivel, nivelId } | null. Lo escrito sobrevive
    // al repintar mientras el formulario siga abierto.
    const estadoVacio = () => ({ abierto: null, nivel: 'general', hospitalId: '', hospitalEscrito: '', cedula: '', valor: '', porque: '' });
    const estado = Object.assign({ ver: 'plan' }, estadoVacio());
    const limpiar = R.limpiarTexto;
    const fechaDe = (texto) => R.formatearFechaConDia(R.leerFechaTexto(String(texto).slice(0, 10)));
    const definiciones = () => D.PARAMETROS_QUIRO;
    // Los que rigen (un retirado no se dibuja ni se cambia); «Cambios» busca en todos para nombrar lo guardado
    const vigentes = () => definiciones().filter((d) => d.retirado !== true);
    const buscarDefinicion = (id) => definiciones().find((d) => d.id === id) || null;
    // Un «Cambiar» o un «Restablecer» forjado sobre un retirado no abre nada (como uno inventado)
    const buscarVigente = (id) => vigentes().find((d) => d.id === id) || null;
    const cambios = () => ctx.registroCompleto.parametrosQuiro || [];
    const crearSeccion = (id, texto, hijos, clase) => crearElemento('section', { clase: clase || 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto }), ...hijos]);
    // Toda acción con ícono y texto (§7); la de fila lleva el objeto en texto oculto (P7)
    const boton = (icono, texto, atributos, clase, textoOculto) => crearBotonIconoTexto({ icono, texto, clase, textoOculto, atributos });
    const botonCancelar = () => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-accion': 'cancelar', texto: 'Cancelar' });

    // ---------- Cómo se dice un valor y dónde rige (§5.3, §5.4) ----------
    const formatear = (definicion, valor) => AQ.formatearValor(definicion, valor);
    function nombrarNivel(nivel, nivelId) {
      if (nivel === 'hospital') return (ctx.obtenerHospitales()[nivelId] || {}).nombre || nivelId;
      if (nivel === 'tratante') return ctx.nombreDeCuenta(nivelId);
      return '';
    }
    const describirDonde = (nivel, nivelId) => AQ.describirDonde(nivel, nombrarNivel(nivel, nivelId));
    const propiosDe = (definicion) => AQ.listarValoresPropios(definicion, cambios(), HOY);
    const generalPropio = (definicion) => propiosDe(definicion).find((v) => v.nivel === 'general') || null;

    // «de fábrica» o «desde el <fecha>» del último cambio aplicado para todos
    function describirOrigen(definicion) {
      if (!generalPropio(definicion)) return DE_FABRICA;
      const ultimo = cambios().filter((c) => c.parametroId === definicion.id && c.nivel === 'general' && c.resultado === 'aplicado').at(-1);
      return `desde el ${fechaDe(ultimo.cuando)}`;
    }

    function describirGeneral(definicion) {
      const valor = AQ.resolverParametro(definicion, cambios(), {}, HOY).valor;
      return `${formatear(definicion, valor)} · ${describirOrigen(definicion)}`;
    }

    // ---------- Las tablas (§5.4; bajo 900 px de contenedor, tarjetas con data-rotulo, como «Hospitales y contratos») ----------
    const botonRestablecer = (definicion, nivel, nivelId) => boton('rotate-ccw', 'Restablecer',
      { 'data-accion': 'restablecer', 'data-parametro': definicion.id, 'data-nivel': nivel, 'data-nivel-id': nivelId }, 'boton--fila', `: ${definicion.titulo} ${describirDonde(nivel, nivelId)}`);
    const botonCambiar = (definicion) => boton('pencil', 'Cambiar', { 'data-accion': 'cambiar', 'data-parametro': definicion.id }, 'boton--fila', `: ${definicion.titulo}`);

    function crearCeldaGeneral(definicion, rotulo) {
      const propio = generalPropio(definicion);
      return crearElemento('td', { 'data-rotulo': rotulo }, [crearElemento('span', { texto: describirGeneral(definicion) }),
        propio ? crearElemento('span', { clase: 'parametros-restablecer' }, [botonRestablecer(definicion, 'general', null)]) : null]);
    }

    function crearCeldaPropios(definicion, rotulo) {
      const propios = propiosDe(definicion).filter((v) => v.nivel !== 'general');
      if (!propios.length) return crearElemento('td', { 'data-rotulo': rotulo, texto: NINGUNO });
      return crearElemento('td', { 'data-rotulo': rotulo }, [crearElemento('ul', { clase: 'parametros-propios' }, propios.map((v) => crearElemento('li', {}, [
        crearElemento('span', { texto: `${nombrarNivel(v.nivel, v.nivelId)}: ${formatear(definicion, v.valor)}` }), botonRestablecer(definicion, v.nivel, v.nivelId)])))]);
    }

    function crearFila(definicion, columnas) {
      const celdas = [crearElemento('th', { scope: 'row', 'data-rotulo': columnas[0], texto: definicion.titulo }), crearCeldaGeneral(definicion, columnas[1])];
      if (columnas.length === COLUMNAS_PLAN.length) celdas.push(crearCeldaPropios(definicion, columnas[2]));
      celdas.push(crearElemento('td', { 'data-rotulo': columnas.at(-1), clase: 'hospitales-acciones' }, [botonCambiar(definicion)]));
      return crearElemento('tr', { 'data-parametro': definicion.id }, celdas);
    }

    function crearFilaFormulario(definicion, columnas) {
      const a = estado.abierto;
      if (!a || a.parametroId !== definicion.id) return null;
      const formulario = a.tipo === 'cambiar' ? crearFormCambiar(definicion) : crearFormRestablecer(definicion);
      return crearElemento('tr', { clase: 'fila-formulario', 'data-formulario-de': definicion.id }, [crearElemento('td', { colspan: columnas.length }, [formulario])]);
    }

    function crearTabla(id, lista, columnas) {
      const filas = lista.flatMap((d) => [crearFila(d, columnas), crearFilaFormulario(d, columnas)]).filter(Boolean);
      return crearElemento('div', { clase: 'tabla-hospitales-marco' }, [crearElemento('table', { clase: 'tabla-hospitales tabla-parametros', id }, [
        crearElemento('thead', {}, [crearElemento('tr', {}, columnas.map((c) => crearElemento('th', { scope: 'col', texto: c })))]),
        crearElemento('tbody', {}, filas),
      ])]);
    }

    // ---------- El formulario «Cambiar» (§5.3; §11.2) ----------
    function crearNivel(definicion) {
      if (definicion.niveles.length < 2) return null;
      return I.crearEleccion({ id: CAMPOS.nivel, leyenda: 'Dónde rige', valor: estado.nivel, ancho: 'completo',
        opciones: definicion.niveles.map((n) => ({ valor: n, texto: NIVELES_TEXTO[n] })) });
    }

    // Busca entre los hospitales vigentes (también los nuevos que validó el equipo) por nombre o ciudad
    function buscarHospitales(texto) {
      const todos = Object.entries(ctx.obtenerHospitales()).map(([id, h]) => Object.assign({ id }, h)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      const hallados = limpiar(texto) === '' ? todos : ctx.CIE.buscarPorPalabras(todos, texto, (h) => `${h.nombre} ${h.ciudad}`, todos.length).resultados;
      const cuantos = hallados.length === 1 ? '1 hospital' : `${hallados.length} hospitales`;
      return { opciones: hallados.map((h) => ({ texto: h.nombre, detalle: h.ciudad, entrada: h.nombre, dato: h.id })),
        anuncio: hallados.length ? `${cuantos}.` : 'Ningún hospital con ese nombre o ciudad.' };
    }

    function elegirHospital(dato) {
      const vigentes = ctx.obtenerHospitales();
      if (!Object.hasOwn(vigentes, dato)) return;
      Object.assign(estado, { hospitalId: dato, hospitalEscrito: vigentes[dato].nombre });
      I.atenderCorreccion({ type: 'change', target: $(CAMPOS.hospital) }, VALIDADORES);
    }

    // Escribir otra cosa deja de valer como elegido (D-126: el error vuelve si ya se mostró)
    function escribirHospital(texto) {
      const elegido = estado.hospitalId ? ctx.obtenerHospitales()[estado.hospitalId].nombre : null;
      estado.hospitalEscrito = texto;
      if (texto !== elegido) estado.hospitalId = '';
    }

    const crearHospital = () => I.crearCombobox({ id: CAMPOS.hospital, etiqueta: 'Hospital', valor: estado.hospitalEscrito, ancho: 'completo',
      pista: 'Busque por nombre o por ciudad.', buscar: buscarHospitales, alElegir: elegirHospital, alEscribir: escribirHospital });

    // La cédula corta y sola en su renglón (E1, campo-solo); su zona dice de quién es si es de un tratante (solo el nombre, C11)
    // Solo «dónde rige» se valida aquí (el valor es el de fábrica y el porqué no importa): la regla dice si la cédula es de un tratante
    function crearNotaTratante(definicion) {
      if (limpiar(estado.cedula) === '') return null;
      const errores = ctx.validarCambioQuiro(definicion.id, { nivel: 'tratante', cedula: estado.cedula, valor: definicion.fabrica, porque: '-' });
      const cuenta = errores.cedula ? null : Q.buscarCuentaPorCedula(ctx.obtenerCuentas(), limpiar(estado.cedula));
      return cuenta ? crearElemento('p', { clase: 'nota nota--info', id: 'parametro-tratante', texto: `Tratante: ${cuenta.nombre}.` }) : null;
    }

    function crearCedula(definicion) {
      const campo = crearCampo({ id: CAMPOS.cedula, etiqueta: 'Cédula del tratante', valor: estado.cedula, ancho: 'corto',
        atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula } });
      campo.setAttribute('class', `${campo.getAttribute('class')} campo-solo`);
      campo.append(crearElemento('div', { id: 'parametro-zona', 'aria-live': 'polite' }, [crearNotaTratante(definicion)].filter(Boolean)));
      return campo;
    }

    const describirMarcadores = (definicion) => `Marcadores: ${definicion.marcadores.join(', ')}. Hasta ${D.REGLAS_QUIRO.maximoTextoFranja} caracteres.`;
    const valoresDeEjemplo = () => ({ hospital: (Object.values(ctx.obtenerHospitales())[0] || {}).nombre, tratante: ctx.nombreDeCuenta(D.LISTAS[0].titularId),
      dias: DIAS_DE_EJEMPLO });
    const armarVistaPrevia = (definicion, texto) => `Vista previa: ${AQ.armarVistaPrevia(definicion, texto, valoresDeEjemplo())}`;

    function crearValor(definicion) {
      if (definicion.tipo === TIPO_CORREO) return crearValorCorreo();
      if (definicion.tipo === TIPO_SI_NO) {
        return I.crearEleccion({ id: CAMPOS.valor, leyenda: 'Valor', valor: estado.valor, ancho: 'medio', opciones: [{ valor: 'si', texto: 'Sí' }, { valor: 'no', texto: 'No' }] });
      }
      if (esTexto(definicion)) {
        const campo = crearCampo({ id: CAMPOS.valor, etiqueta: 'Valor', valor: estado.valor, ancho: 'completo', pista: describirMarcadores(definicion),
          atributos: { maxlength: D.REGLAS_QUIRO.maximoTextoFranja * 2, spellcheck: 'false' } });
        // La vista previa es un p dentro del grupo (§11.2): se repinta al escribir, como texto plano (C9)
        campo.append(crearElemento('p', { clase: 'nota vista-previa', id: 'parametro-vista-previa', 'aria-live': 'polite', texto: armarVistaPrevia(definicion, estado.valor) }));
        return campo;
      }
      const campo = crearCampo({ id: CAMPOS.valor, etiqueta: 'Valor', valor: estado.valor, ancho: 'minimo', pista: UNIDADES[definicion.tipo],
        atributos: { inputmode: 'numeric', maxlength: 4 } });
      campo.setAttribute('class', `${campo.getAttribute('class')} campo-solo`);
      return campo;
    }

    // loop_039, tanda 2e (§9.1, §13.2): el correo de soporte se escribe entero, a lo ancho (un «largo» dejaría medio renglón libre)
    function crearValorCorreo() {
      return crearCampo({ id: CAMPOS.valor, etiqueta: 'Correo', valor: estado.valor, ancho: 'completo', tipo: 'email', pista: TEXTOS_SOPORTE.pistaCorreo,
        atributos: { spellcheck: 'false' } });
    }

    function crearFormCambiar(definicion) {
      const nivel = definicion.niveles.length < 2 ? 'general' : estado.nivel;
      return crearElemento('form', { id: FORMULARIOS.cambiar, clase: 'formulario-ficha formulario-fila', novalidate: true, 'aria-label': `Cambiar ${definicion.titulo}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearNivel(definicion),
          nivel === 'hospital' ? crearHospital() : null,
          nivel === 'tratante' ? crearCedula(definicion) : null,
          crearValor(definicion),
          crearCampo({ id: CAMPOS.porque, etiqueta: 'Por qué', valor: estado.porque, ancho: 'completo', pista: 'Queda en el registro con su nombre, la fecha y la hora.' }),
        ].filter(Boolean)),
        crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), boton('save', 'Guardar', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // ---------- El formulario «Restablecer» (§5.3) ----------
    function crearFormRestablecer(definicion) {
      const a = estado.abierto;
      return crearElemento('form', { id: FORMULARIOS.restablecer, clase: 'formulario-ficha formulario-fila', novalidate: true,
        'aria-label': `Restablecer ${definicion.titulo} ${describirDonde(a.nivel, a.nivelId)}` }, [
        crearElemento('p', { clase: 'nota', texto: describirVuelta(definicion, a.nivel) }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.restablecerPorque, etiqueta: 'Por qué', valor: estado.porque, ancho: 'completo', pista: 'Queda en el registro con su nombre, la fecha y la hora.' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [botonCancelar(), boton('rotate-ccw', 'Restablecer', { type: 'submit' }, 'boton--principal')]),
      ]);
    }

    // Lo que hereda al quitar su valor propio: el de todos (si lo tiene) o el de fábrica; el de todos vuelve al de fábrica
    function describirVuelta(definicion, nivel) {
      const general = nivel === 'general' ? null : generalPropio(definicion);
      return general ? `Vuelve a ${formatear(definicion, general.valor)} (para todos).` : `Vuelve a ${formatear(definicion, definicion.fabrica)} (de fábrica).`;
    }

    // ---------- «Cambios» (§5.4; C6): solo se lee, lo más nuevo primero ----------
    function describirEntrada(e) {
      const definicion = buscarDefinicion(e.parametroId);
      const titulo = definicion ? definicion.titulo : e.parametroId;
      const valor = (v) => (definicion ? formatear(definicion, v) : String(v));
      const donde = AQ.describirDonde(e.nivel, e.nivelNombre);
      const cambio = `${titulo} ${donde}: ${valor(e.valorAnterior)} → ${valor(e.valorNuevo)}.`;
      if (e.resultado === 'frenado') return `Pidió: ${cambio} No se aplicó: ${e.motivoFreno} Sigue en ${valor(e.valorAnterior)}. Por qué: ${e.porque}`;
      if (e.tipo === 'restablecimiento') return `Restableció ${cambio} Por qué: ${e.porque}`;
      return `${cambio} Por qué: ${e.porque}`;
    }

    // loop_040, tanda 2d (§5.3): solo lo que rigió (lo frenado nunca rigió) de un ajuste retirado
    function crearNotaRetirado(e) {
      const definicion = buscarDefinicion(e.parametroId);
      if (!definicion || definicion.retirado !== true || e.resultado === 'frenado' || !Object.hasOwn(NOTAS_PRECIO_RETIRADO, e.nivel)) return null;
      return crearElemento('p', { clase: 'nota historial-nota', texto: NOTAS_PRECIO_RETIRADO[e.nivel] });
    }

    function crearCambios() {
      const entradas = cambios().slice().reverse();
      if (!entradas.length) return crearElemento('p', { clase: 'texto-bloque', texto: 'Todavía no hay cambios en los ajustes de QUIRO.' });
      return crearElemento('ol', { clase: 'historial', id: 'parametros-cambios' }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: describirEntrada(e) }),
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
        crearNotaRetirado(e),
      ])));
    }

    // ---------- Pintar ----------
    // loop_040, tanda 2d (§7.1): siete segmentos no caben en un renglón a 1024 px: envuelven en renglones, en su orden
    const crearSegmentos = () => crearElemento('div', { clase: 'segmentado segmentado--envuelve', role: 'group', 'aria-label': 'Qué ver', id: 'parametros-ver' },
      Object.entries(SEGMENTOS).map(([clave, texto]) => crearElemento('button', { type: 'button', clase: 'segmento', 'data-parametros-ver': clave,
        'aria-pressed': estado.ver === clave ? 'true' : 'false', texto })));

    // ---------- «Soporte» (loop_039, §9.1; P5): el correo se cambia; el horario, los feriados y los plazos solo se leen ----------
    function crearHorario() {
      const s = ctx.describirSoporte();
      const filas = [['Horario de atención', s.horario], ['Feriados sin atención', s.feriados], ...s.plazos.map((p) => [p.nombre, p.plazo])];
      return [
        crearElemento('dl', { clase: 'datos', id: 'parametros-horario' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })])),
        crearElemento('p', { clase: 'nota', texto: TEXTOS_SOPORTE.notaHorario }),
      ];
    }

    function crearContenido() {
      if (SEGMENTOS_DEL_CATALOGO.includes(estado.ver)) return [ctx.catalogoQuiro.crearSegmento(estado.ver)];
      if (estado.ver === SEGMENTO_DE_REPORTES) return [ctx.reportesQuiro.crearSegmento()];
      if (estado.ver === 'cambios') return [crearSeccion('parametros-cambios-titulo', SEGMENTOS.cambios, [crearCambios()])];
      if (estado.ver === 'soporte') {
        return [
          crearSeccion('parametros-correo-titulo', 'Correo de soporte', [crearTabla('parametros-tabla-soporte', definiciones().filter((d) => d.grupo === GRUPO_SOPORTE),
            COLUMNAS_FRANJA)], 'hoja-seccion seccion-tabla'),
          crearSeccion('parametros-horario-titulo', 'Horario y plazos', crearHorario()),
        ];
      }
      if (estado.ver === 'franja') {
        // loop_039 (L7 de DISENO_SOPORTE_QUIRO.md): por su grupo; con «no es del plan», el correo de soporte se colaba aquí
        const franja = definiciones().filter((d) => d.grupo === GRUPO_FRANJA);
        return [
          crearSeccion('parametros-textos-titulo', 'Textos', [crearTabla('parametros-tabla-textos', franja.filter(esTexto), COLUMNAS_FRANJA)], 'hoja-seccion seccion-tabla'),
          crearSeccion('parametros-ambar-titulo', 'Días en ámbar', [crearTabla('parametros-tabla-ambar', franja.filter((d) => !esTexto(d)), COLUMNAS_FRANJA)], 'hoja-seccion seccion-tabla'),
        ];
      }
      return [crearSeccion('parametros-plan-titulo', SEGMENTOS.plan, [crearTabla('parametros-tabla-plan', vigentes().filter((d) => d.grupo === GRUPO_PLAN), COLUMNAS_PLAN)],
        'hoja-seccion seccion-tabla')];
    }

    function pintar() {
      $('banda-parametros').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-parametros', tabindex: '-1' }, ['Ajustes de QUIRO', crearBotonAyuda('parametrosQuiro', 'ajustes de QUIRO')]),
        crearElemento('p', { clase: 'nota-pagina', texto: NOTA_PAGINA }),
      ])]));
      $('parametros-cuerpo').replaceChildren(crearSegmentos(), ...crearContenido());
    }

    const enfocarTitulo = () => { $('titulo-parametros').focus(); return $('titulo-parametros'); };

    // ---------- Abrir y cerrar (uno a la vez) ----------
    function abrir(nuevo, foco, escrito) {
      Object.assign(estado, estadoVacio(), escrito || {}, { abierto: nuevo });
      pintar();
      const control = $(foco);
      if (control) control.focus();
    }

    const buscarBoton = (cumple) => Array.from($('parametros-cuerpo').querySelectorAll('button')).find(cumple) || null;

    function cerrar() {
      const a = estado.abierto;
      Object.assign(estado, estadoVacio());
      pintar();
      // El foco vuelve al botón que lo abrió (si sigue en pantalla) o al título
      const origen = a ? buscarBoton((b) => b.getAttribute('data-parametro') === a.parametroId && b.getAttribute('data-accion') === a.tipo) : null;
      if (origen) origen.focus();
      else enfocarTitulo();
    }

    // Un texto de la franja se abre con el que rige (se corrige, no se escribe de cero); un número o un sí/no, vacío
    function abrirCambiar(parametroId) {
      const definicion = buscarVigente(parametroId);
      if (!definicion) return;
      const valor = esTexto(definicion) ? AQ.resolverParametro(definicion, cambios(), {}, HOY).valor : '';
      abrir({ tipo: 'cambiar', parametroId }, definicion.niveles.length < 2 ? CAMPOS.valor : CAMPOS.nivel, { valor });
    }

    // Un «Restablecer» forjado (o uno que ya no aplica) dice el texto de la regla y no abre nada
    function abrirRestablecer(parametroId, nivel, nivelId) {
      const definicion = buscarVigente(parametroId);
      if (!definicion) return;
      const datos = { nivel, nivelId: nivel === 'general' ? null : nivelId, porque: '' };
      const errores = ctx.validarRestablecerQuiro(parametroId, datos);
      if (errores.nivel) {
        ctx.mostrarAvisoBreve(errores.nivel);
        return;
      }
      abrir({ tipo: 'restablecer', parametroId, nivel, nivelId: datos.nivelId }, CAMPOS.restablecerPorque);
    }

    // ---------- Lo que se lee de la pantalla (el hospital lo escribe el buscador al elegir) ----------
    // Sin «Dónde rige» (la franja), no se manda nivel: la regla lo lee como «para todos»
    function leerDatos(parametroId) {
      const definicion = buscarDefinicion(parametroId);
      const leido = (id) => ($(id) ? $(id).value : '');
      const valor = definicion.tipo === TIPO_SI_NO ? I.leerEleccion(CAMPOS.valor) : leido(CAMPOS.valor);
      const datos = { hospitalId: estado.hospitalId, cedula: leido(CAMPOS.cedula), valor, porque: leido(CAMPOS.porque) };
      return definicion.niveles.length < 2 ? datos : Object.assign({ nivel: I.leerEleccion(CAMPOS.nivel) || estado.nivel }, datos);
    }

    // ---------- Errores (D-126) ----------
    function validarCambiar() {
      const a = estado.abierto;
      const ids = { nivel: CAMPOS.nivel, hospital: CAMPOS.hospital, cedula: CAMPOS.cedula, valor: CAMPOS.valor, porque: CAMPOS.porque };
      return { ids, errores: ctx.validarCambioQuiro(a.parametroId, leerDatos(a.parametroId)) };
    }

    function leerRestablecer() {
      const a = estado.abierto;
      return { nivel: a.nivel, nivelId: a.nivelId, porque: $(CAMPOS.restablecerPorque).value };
    }

    function validarRestablecer() {
      return { ids: { porque: CAMPOS.restablecerPorque }, errores: ctx.validarRestablecerQuiro(estado.abierto.parametroId, leerRestablecer()) };
    }

    const VALIDADORES = Object.freeze({
      'form-parametro': validarCambiar,
      'form-restablecer-parametro': validarRestablecer,
    });

    // Muestra los errores de los campos que están en pantalla; el que no es de un campo (un nivel forjado) va al aviso
    function mostrarErrores(v) {
      const enPantalla = Object.keys(v.ids).filter((clave) => $(v.ids[clave]));
      enPantalla.forEach((clave) => mostrarErrorCampo(v.ids[clave], v.errores[clave] || null));
      const suelto = Object.keys(v.errores).find((clave) => !enPantalla.includes(clave));
      if (suelto) {
        ctx.mostrarAvisoBreve(v.errores[suelto]);
        return true;
      }
      const primero = enPantalla.find((clave) => v.errores[clave]);
      if (!primero) return false;
      $(v.ids[primero]).focus();
      return true;
    }

    // ---------- Enviar ----------
    function hacer(accion) {
      try {
        accion();
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      Object.assign(estado, estadoVacio());
      pintar();
      return enfocarTitulo();
    }

    // El valor que se pidió, ya validado, con su forma (para decirlo en la confirmación)
    function leerValorPedido(definicion, valor) {
      if (definicion.tipo === TIPO_CORREO) return R.normalizarCorreo(valor);
      if (definicion.tipo === TIPO_SI_NO) return valor === 'si';
      if (esTexto(definicion)) return limpiar(valor);
      return Number(limpiar(valor));
    }

    function enviarCambiar() {
      const v = validarCambiar();
      if (mostrarErrores(v)) return;
      const { parametroId } = estado.abierto;
      const definicion = buscarDefinicion(parametroId);
      const datos = leerDatos(parametroId);
      const nivel = datos.nivel || 'general';
      const nivelId = { general: null, hospital: datos.hospitalId, tratante: null }[nivel];
      const cuenta = nivel === 'tratante' ? Q.buscarCuentaPorCedula(ctx.obtenerCuentas(), limpiar(datos.cedula)) : null;
      const lugar = { general: {}, hospital: { hospitalId: nivelId }, tratante: { cuentaId: cuenta && cuenta.cuentaId } }[nivel];
      const donde = AQ.describirDonde(nivel, nivel === 'tratante' ? cuenta.nombre : nombrarNivel(nivel, nivelId));
      const antes = formatear(definicion, AQ.resolverParametro(definicion, cambios(), lugar, HOY).valor);
      const despues = formatear(definicion, leerValorPedido(definicion, datos.valor));
      const prueba = parametroId === PARAMETRO_PRUEBA ? ' Rige para las pruebas que empiecen desde hoy; las que ya corren siguen con la suya.' : '';
      ctx.pedirConfirmacion({
        titulo: `¿Cambiar ${definicion.titulo}?`,
        texto: `${antes} → ${despues} ${donde}.${prueba}`,
        detalle: esTexto(definicion) ? [armarVistaPrevia(definicion, datos.valor)] : null,
        accion: 'Guardar el cambio',
        alConfirmar: () => hacer(() => ctx.cambiarParametroQuiro(parametroId, datos)),
      });
    }

    function enviarRestablecer() {
      const v = validarRestablecer();
      if (mostrarErrores(v)) return;
      const { parametroId, nivel, nivelId } = estado.abierto;
      const definicion = buscarDefinicion(parametroId);
      const datos = leerRestablecer();
      ctx.pedirConfirmacion({
        titulo: `¿Restablecer ${definicion.titulo} ${describirDonde(nivel, nivelId)}?`,
        texto: describirVuelta(definicion, nivel),
        accion: 'Restablecer',
        alConfirmar: () => hacer(() => ctx.restablecerParametroQuiro(parametroId, datos)),
      });
    }

    const ENVIOS = Object.freeze({ 'form-parametro': enviarCambiar, 'form-restablecer-parametro': enviarRestablecer });

    // ---------- Escribir y elegir ----------
    function recordarEscrito(evento) {
      const { id } = evento.target;
      if (id === CAMPOS.valor) estado.valor = evento.target.value;
      if (id === CAMPOS.porque || id === CAMPOS.restablecerPorque) estado.porque = evento.target.value;
      if (id === CAMPOS.cedula) {
        estado.cedula = evento.target.value;
        // La zona cambia sin redibujar (el foco no se mueve)
        $('parametro-zona').replaceChildren(...[crearNotaTratante(buscarDefinicion(estado.abierto.parametroId))].filter(Boolean));
      }
      const previa = $('parametro-vista-previa');
      if (id === CAMPOS.valor && previa) previa.textContent = armarVistaPrevia(buscarDefinicion(estado.abierto.parametroId), evento.target.value);
    }

    // Cambiar «Dónde rige» redibuja el formulario (aparece el buscador o la cédula); lo escrito se conserva
    function cambiarNivel(evento) {
      Object.assign(estado, { nivel: evento.target.value, valor: $(CAMPOS.valor) ? $(CAMPOS.valor).value : estado.valor,
        porque: $(CAMPOS.porque) ? $(CAMPOS.porque).value : estado.porque });
      if (buscarDefinicion(estado.abierto.parametroId).tipo === TIPO_SI_NO) estado.valor = I.leerEleccion(CAMPOS.valor);
      pintar();
      const elegido = $(CAMPOS.nivel) ? $(CAMPOS.nivel).querySelector('input:checked') : null;
      if (elegido) elegido.focus();
    }

    function atenderClic(evento) {
      const control = evento.target.closest('button');
      if (!control || !control.dataset) return;
      const { accion, parametro, nivel, nivelId, parametrosVer } = control.dataset;
      if (parametrosVer && Object.hasOwn(SEGMENTOS, parametrosVer)) {
        // Cambiar de segmento cierra también lo abierto del catálogo y de «Reportes» (lo escrito no se guarda)
        ctx.catalogoQuiro.reiniciar();
        ctx.reportesQuiro.reiniciar();
        Object.assign(estado, estadoVacio(), { ver: parametrosVer });
        pintar();
        const pulsado = buscarBoton((b) => b.getAttribute('data-parametros-ver') === parametrosVer);
        if (pulsado) pulsado.focus();
      } else if (accion === 'cambiar') abrirCambiar(parametro);
      else if (accion === 'restablecer') abrirRestablecer(parametro, nivel, nivelId);
      else if (accion === 'cancelar') cerrar();
    }

    function conectarEventos() {
      const pantalla = $('pantalla-parametros');
      pantalla.addEventListener('click', atenderClic);
      pantalla.addEventListener('input', (evento) => {
        if (estado.abierto) recordarEscrito(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        if (estado.abierto && evento.target.name === CAMPOS.nivel) {
          cambiarNivel(evento);
          return;
        }
        if (estado.abierto && evento.target.name === CAMPOS.valor) estado.valor = evento.target.value;
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        const id = evento.target.id;
        if (estado.abierto && Object.hasOwn(ENVIOS, id)) ENVIOS[id]();
      });
    }

    // «Reiniciar maqueta» y cambiar de papel: también lo abierto en «Planes y precios», «Países e impuestos» y «Reportes» (S18)
    function reiniciar() {
      Object.assign(estado, estadoVacio(), { ver: 'plan' });
      ctx.catalogoQuiro.reiniciar();
      ctx.reportesQuiro.reiniciar();
    }

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaParametrosQuiro = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
