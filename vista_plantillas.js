'use strict';
// Segmento «Plantillas por cirugía» de Tablas de referencia (loop_025; §12.6, §12.7 y §12.13 de
// DISENO_TABLAS_REFERENCIA.md): las plantillas del hospital, con filtros por especialidad, cirugía y texto (D-75); crear,
// modificar y eliminar (con confirmación) para quien edita lo del hospital; cargar desde un CSV agrupado con vista previa.
// Solo dibuja y llama funciones puras (plantillas_hospital.js, tablas_referencia.js, lector_csv.js); el texto leído de un
// archivo entra al DOM siempre como texto (crearElemento con «texto»), nunca como HTML.
// La crea vista_tablas.js (globalThis.QuiroVistaPlantillas.crear(ctx, deTablas)), que le pasa solo lo suyo: crearFirma,
// obtenerPermisos y pintar. Lo que el papel no puede hacer no se dibuja.

(function iniciarVistaPlantillas(raiz) {
  const TODAS = 'todas';

  function crear(ctx, deTablas) {
    const { P, T, M, D, CSV, I, AJ, $ } = ctx;
    const { crearElemento, crearCampo, crearBotonAyuda, crearBotonIconoTexto, mostrarErrorCampo } = I;
    // filtros: especialidadId null = la de la lista abierta. form: { modo, id, borrador, inicial }. csv: lo leído y clasificado.
    const estado = { filtros: { especialidadId: null, cirugiaId: TODAS, texto: '' }, form: null, csv: null };

    const botonCancelar = (id) => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id, texto: 'Cancelar' });
    const botonFila = (icono, texto, atributos, nombre) => crearBotonIconoTexto({ icono, texto, clase: 'boton--fila', atributos, textoOculto: ` «${nombre}»` });
    const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
    const copiar = (valor) => JSON.parse(JSON.stringify(valor));
    const nombreEspecialidad = (id) => (id && Object.hasOwn(D.ESPECIALIDADES, id) ? D.ESPECIALIDADES[id] : 'Sin especialidad');

    // ---------- Lo que lee de app.js ----------
    const hospitalId = () => ctx.obtenerDefinicionLista().hospitalId;
    const obtenerTabla = () => ctx.obtenerTablaPlantillas();
    const cirugiasDelHospital = () => T.resolverTabla('cirugias', ctx.obtenerTablasHospital(), null);
    const materialesDelHospital = () => T.resolverTabla('materiales', ctx.obtenerTablasHospital(), null);
    const armarContexto = () => ({ hospitalId: hospitalId(), cirugias: cirugiasDelHospital(), materiales: materialesDelHospital(), cantidadMaxima: AJ.cantidadMaximaMaterial });
    // loop_034 (§7.5; D-112 (2)): el filtro muestra solo las especialidades de las listas del hospital; uno guardado con una
    // especialidad que el hospital ya no usa vuelve a la de la lista abierta.
    const especialidadesDelHospital = () => P.listarEspecialidadesDelHospital(ctx.listarDefiniciones(), hospitalId(), D.ESPECIALIDADES);
    const especialidadElegida = () => {
      const guardada = estado.filtros.especialidadId;
      return guardada && (guardada === TODAS || especialidadesDelHospital().includes(guardada)) ? guardada : ctx.obtenerDefinicionLista().especialidadId;
    };
    const nombreTitular = () => ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId);

    function describirNotaPermisos(permisos) {
      if (permisos.editarHospital) return null;
      const quien = ctx.obtenerQuien();
      if (quien.soloMirar) return quien.motivoSoloMirar || 'La lista está solo para mirar: nadie cambia sus tablas hasta que alguien la reciba.';
      // loop_035 (§2.6; D-106): sin el interruptor, el texto ya no lo nombra
      if (quien.hospitalAdopto) return 'Las cambia quien administra QUIRO por el hospital.';
      return `Las edita ${nombreTitular()} desde la lista, porque este hospital no adoptó QUIRO.`;
    }

    // ---------- Filtros (D-75) ----------
    // loop_034 (§7.5; D-112 (1)): el rótulo dice qué es el número y cada botón dice de qué son sus plantillas
    const ROTULO_ESPECIALIDAD = 'Especialidad (el número es cuántas plantillas hay)';
    // Lo que se oye después del número: « plantillas de Cirugía general» o « plantillas en total»
    const describirTrasNumero = (n, id, texto) => ` ${n === 1 ? 'plantilla' : 'plantillas'}${id === TODAS ? ' en total' : ` de ${texto}`}`;

    // Hasta D.UMBRAL_OPCIONES_BOTONES especialidades, los botones de siempre (más «Todas»); desde la sexta, una desplegable
    // igual a la de «Cirugía» (D-112 (2), D-125).
    function crearFiltroEspecialidad(cuentas, elegida) {
      const opcionesEsp = [[TODAS, 'Todas'], ...especialidadesDelHospital().map((id) => [id, D.ESPECIALIDADES[id]])];
      if (opcionesEsp.length - 1 > D.UMBRAL_OPCIONES_BOTONES) {
        return crearElemento('div', { clase: 'rejilla-campos' }, [I.crearEleccion({ id: 'plantillas-especialidad', leyenda: ROTULO_ESPECIALIDAD, valor: elegida, vacio: null,
          opciones: opcionesEsp.map(([id, texto]) => ({ valor: id, texto: `${texto} (${cuentas[id] || 0})` })), ancho: 'largo' })]);
      }
      return crearElemento('div', { clase: 'filtro-bloque' }, [
        crearElemento('p', { clase: 'filtro-titulo', id: 'plantillas-esp-rotulo', texto: ROTULO_ESPECIALIDAD }),
        crearElemento('div', { clase: 'segmentado', role: 'group', 'aria-labelledby': 'plantillas-esp-rotulo' }, opcionesEsp.map(([id, texto]) =>
          crearElemento('button', { type: 'button', clase: 'segmento', 'data-plantillas-especialidad': id, 'aria-pressed': elegida === id ? 'true' : 'false' }, [
            texto, I.oculto(': '), crearElemento('span', { clase: 'cuenta', texto: String(cuentas[id] || 0) }), I.oculto(describirTrasNumero(cuentas[id] || 0, id, texto))]))),
      ]);
    }

    function crearTarjetaFiltros(plantillas, cirugias) {
      const cuentas = P.contarPorEspecialidad(plantillas, cirugias, D.ESPECIALIDADES);
      const elegida = especialidadElegida();
      const conPlantillas = P.listarCirugiasConPlantillas(plantillas, cirugias, elegida);
      const totalCirugias = conPlantillas.reduce((n, c) => n + c.cuenta, 0);
      // loop_034 (E19, D-125): pocas cirugías con plantilla, botones; muchas, desplegable (siempre con «Todas las cirugías»)
      const cirugia = I.crearEleccion({ id: 'plantillas-cirugia', leyenda: 'Cirugía', valor: estado.filtros.cirugiaId, vacio: null, ancho: 'largo',
        opciones: [{ valor: TODAS, texto: `Todas las cirugías (${totalCirugias})` }, ...conPlantillas.map((c) => ({ valor: c.id, texto: `${c.nombre} (${c.cuenta})` }))] });
      const busqueda = crearCampo({ id: 'plantillas-buscar', etiqueta: 'Buscar plantilla', tipo: 'search', opcional: true, valor: estado.filtros.texto,
        pista: 'Por nombre de la plantilla o de la cirugía.', ancho: 'largo' });
      // loop_030 (§4.6): la especialidad (píldoras) en su renglón; cirugía y búsqueda, a medias en una rejilla
      return crearElemento('div', { clase: 'tarjeta tarjeta--filtros-plantillas', id: 'plantillas-filtros' }, [
        crearFiltroEspecialidad(cuentas, elegida),
        crearElemento('div', { clase: 'rejilla-campos' }, [cirugia, busqueda]),
      ]);
    }

    function describirFiltros() {
      const esp = especialidadElegida() === TODAS ? 'todas las especialidades' : nombreEspecialidad(especialidadElegida());
      const cir = estado.filtros.cirugiaId === TODAS ? 'todas las cirugías' : (T.buscarElemento(cirugiasDelHospital(), estado.filtros.cirugiaId) || { nombre: '' }).nombre;
      const texto = estado.filtros.texto.trim() ? `, con «${estado.filtros.texto.trim()}»` : '';
      return `${esp}, ${cir}${texto}`;
    }

    // ---------- Tabla ----------
    function describirCirugia(p, cirugias) {
      const cirugia = p.cirugiaId ? T.buscarElemento(cirugias, p.cirugiaId) : null;
      if (!cirugia) return 'Sin cirugía de la tabla';
      return cirugia.estado === 'retirado' ? `${cirugia.nombre} (retirada)` : cirugia.nombre;
    }

    function crearMateriales(p) {
      const linea = (m) => [m.nombre, String(m.cantidad), `lo pone: ${(M.QUIENES_PONEN[m.quienPone] || m.quienPone).toLowerCase()}`, m.nota ? m.nota : null].filter(Boolean).join(' · ');
      return crearElemento('details', { clase: 'de-donde materiales-plantilla' }, [
        crearElemento('summary', {}, [plural(p.items.length, 'material', 'materiales'), I.oculto(` de «${p.nombre}»`)]),
        crearElemento('ul', { clase: 'lista-simple' }, p.items.map((m) => crearElemento('li', { texto: linea(m) }))),
      ]);
    }

    function crearFila(p, cirugias, editar) {
      return crearElemento('tr', { 'data-plantilla': p.id }, [
        crearElemento('th', { scope: 'row', 'data-rotulo': 'Nombre', texto: p.nombre }),
        crearElemento('td', { 'data-rotulo': 'Cirugía', texto: describirCirugia(p, cirugias) }),
        crearElemento('td', { 'data-rotulo': 'Especialidad', texto: p.cirugiaId ? nombreEspecialidad(P.derivarEspecialidad(p, cirugias)) : '—' }),
        crearElemento('td', { 'data-rotulo': 'Materiales' }, [crearMateriales(p)]),
        editar ? crearElemento('td', { clase: 'tabla-ref-acciones', 'data-rotulo': 'Acciones' }, [crearElemento('div', { clase: 'acciones-fila' }, [
          botonFila('pencil', 'Modificar', { 'data-plantilla-modificar': p.id }, p.nombre),
          botonFila('trash-2', 'Eliminar', { 'data-plantilla-eliminar': p.id }, p.nombre),
        ])]) : null,
      ]);
    }

    function crearResultados(permisos) {
      const { plantillas } = obtenerTabla();
      const cirugias = cirugiasDelHospital();
      const filtradas = P.filtrarPlantillas(plantillas, cirugias, { especialidadId: especialidadElegida(), cirugiaId: estado.filtros.cirugiaId, texto: estado.filtros.texto }, D.ESPECIALIDADES);
      const estadoTexto = crearElemento('p', { clase: 'nota resultado-plantillas', id: 'plantillas-resultado', role: 'status', texto: plural(filtradas.length, 'plantilla', 'plantillas') });
      if (filtradas.length === 0) {
        return [estadoTexto, crearElemento('div', { clase: 'vacio-plantillas' }, [
          crearElemento('p', { clase: 'texto-bloque', id: 'plantillas-vacia', texto: 'No hay plantillas con estos filtros.' }),
          crearBotonIconoTexto({ icono: 'funnel-x', texto: 'Quitar los filtros', atributos: { id: 'plantillas-quitar-filtros' } }),
        ])];
      }
      const titulos = ['Nombre', 'Cirugía', 'Especialidad', 'Materiales', permisos.editarHospital ? 'Acciones' : null].filter(Boolean);
      return [estadoTexto, crearElemento('div', { clase: 'tabla-ref-marco' }, [crearElemento('table', { clase: 'tabla-ref tabla-plantillas', id: 'plantillas-tabla' }, [
        crearElemento('caption', { texto: `Plantillas por cirugía: ${describirFiltros()}` }),
        crearElemento('thead', {}, [crearElemento('tr', {}, titulos.map((t) => crearElemento('th', { scope: 'col', texto: t })))]),
        crearElemento('tbody', {}, filtradas.map((p) => crearFila(p, cirugias, permisos.editarHospital))),
      ])])];
    }

    function crearHistorial() {
      const entradas = [...obtenerTabla().historial].reverse();
      return crearElemento('details', { clase: 'de-donde historial-tabla' }, [
        crearElemento('summary', {}, [`Cambios de esta tabla (${entradas.length})`]),
        entradas.length
          ? crearElemento('ol', { clase: 'historial' }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
            crearElemento('p', { clase: 'historial-que', texto: e.que }),
            crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
          ])))
          : crearElemento('p', { clase: 'nota', texto: 'Todavía no hay cambios en esta tabla.' }),
      ]);
    }

    // ---------- Formulario en línea: agregar o modificar (borrador en memoria) ----------
    function crearOpcionesCirugia(cirugias, actualId) {
      const grupos = Object.entries(D.ESPECIALIDADES).map(([id, nombre]) => {
        const deEsta = cirugias.filter((c) => c.especialidadId === id && (c.estado === 'activo' || c.id === actualId));
        if (deEsta.length === 0) return null;
        return crearElemento('optgroup', { label: nombre }, deEsta.map((c) => crearElemento('option', { value: c.id, texto: c.estado === 'retirado' ? `${c.nombre} (retirada)` : c.nombre })));
      }).filter(Boolean);
      return [crearElemento('option', { value: '', texto: 'Elija la cirugía' }), ...grupos];
    }

    const describirEspecialidadBorrador = () => {
      const cirugia = T.buscarElemento(cirugiasDelHospital(), estado.form.borrador.cirugiaId);
      return cirugia ? `Especialidad: ${nombreEspecialidad(cirugia.especialidadId)} (sale de la cirugía).` : 'Especialidad: sale de la cirugía que elija.';
    };

    function crearRenglon(m, i, materiales) {
      const material = T.buscarElemento(materiales, m.materialId);
      const nombre = material && material.estado === 'retirado' ? `${m.nombre} (retirado)` : m.nombre;
      const rotulo = (texto) => crearElemento('span', {}, [texto, I.oculto(` de ${m.nombre}`)]);
      const atributos = (campo, extra) => Object.assign({ 'data-plantilla-renglon': i, 'data-campo-plantilla': campo }, extra || {});
      const opcionesQuien = [crearElemento('option', { value: '', texto: 'Elija quién' }),
        ...Object.entries(M.QUIENES_PONEN).map(([valor, texto]) => crearElemento('option', { value: valor, texto }))];
      // loop_030 (§4.6): 6 · 6 / 4 · 8 (paso 3b: el error de «Cantidad» no cabía en 3 renglones en el 4 · 3 · 2 · 3 de la variante
      // V1); «Material» es texto fijo, así que su celda lleva el tamaño
      return crearElemento('li', { clase: 'material material--editable', 'data-material-plantilla': i }, [
        crearElemento('div', { clase: 'rejilla-campos renglon-plantilla' }, [
          crearElemento('div', { clase: I.armarClasesTamano({ clase: 'renglon-plantilla-nombre', ancho: 'largo' }) }, [
            crearElemento('span', { clase: 'renglon-plantilla-rotulo', texto: 'Material' }), crearElemento('strong', { texto: nombre })]),
          crearCampo({ id: `plantilla-h-quienPone-${i}`, etiqueta: rotulo('Quién lo pone'), tipo: 'select', opcionesSelect: opcionesQuien, valor: m.quienPone, atributos: atributos('quienPone'),
            ancho: 'largo', enCompacto: 'mitad' }),
          crearCampo({ id: `plantilla-h-cantidad-${i}`, etiqueta: rotulo('Cantidad'), valor: String(m.cantidad), atributos: atributos('cantidad', { inputmode: 'numeric' }),
            ancho: 'medio' }),
          crearCampo({ id: `plantilla-h-nota-${i}`, etiqueta: rotulo('Nota'), opcional: true, valor: m.nota || '', atributos: atributos('nota'), ancho: 'amplio' }),
        ]),
        crearElemento('span', { clase: 'material-quitar' }, [crearBotonIconoTexto({ icono: 'trash-2', texto: 'Quitar', clase: 'boton--fila',
          atributos: { 'data-plantilla-quitar-material': i }, textoOculto: ` ${m.nombre}` })]),
      ]);
    }

    function crearListaMateriales() {
      const { items } = estado.form.borrador;
      const materiales = materialesDelHospital();
      return items.length
        ? crearElemento('ul', { clase: 'materiales', id: 'plantilla-h-materiales', 'aria-labelledby': 'plantilla-h-materiales-titulo' }, items.map((m, i) => crearRenglon(m, i, materiales)))
        : crearElemento('p', { clase: 'texto-bloque', id: 'plantilla-h-materiales', texto: 'Todavía no tiene materiales: búsquelos en la tabla de abajo.' });
    }

    const tituloMateriales = () => `Materiales (${estado.form.borrador.items.length})`;

    function buscarMaterial(texto) {
      const visibles = materialesDelHospital().filter((e) => e.nivel === 'hospital');
      if (texto.trim() === '') return { opciones: [], anuncio: '' };
      const { resultados, total } = T.buscarOfrecibles(visibles, texto, 8);
      const opciones = resultados.map((e) => ({ texto: e.nombre, detalle: `Lo pone: ${M.QUIENES_PONEN[e.quienPone].toLowerCase()}`, dato: e }));
      return { opciones, anuncio: T.describirAnuncioMaterial({ total, mostrados: resultados.length, texto }) };
    }

    function agregarMaterial(elemento) {
      const { items } = estado.form.borrador;
      const indice = items.findIndex((m) => m.materialId === elemento.id);
      if (indice >= 0) {
        mostrarErrorCampo('plantilla-h-material', 'Ya está en la plantilla.');
        $(`plantilla-h-cantidad-${indice}`).focus();
        return;
      }
      items.push(P.armarItemDesdeMaterial(elemento));
      repintarMateriales();
      mostrarErrorCampo('plantilla-h-material', null);
      $('plantilla-h-material-estado').textContent = `Se agregó ${elemento.nombre} a la plantilla.`;
    }

    function crearForm() {
      const { modo, borrador } = estado.form;
      const previa = modo === 'modificar' ? obtenerTabla().plantillas.find((p) => p.id === estado.form.id) : null;
      const cirugias = cirugiasDelHospital();
      return crearElemento('form', { id: 'form-plantilla-hospital', clase: 'formulario-ficha hoja-seccion', novalidate: true, 'aria-labelledby': 'form-plantilla-titulo' }, [
        crearElemento('h3', { id: 'form-plantilla-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1', texto: previa ? `Modificar «${previa.nombre}»` : 'Agregar plantilla' }),
        crearElemento('p', { clase: 'nota', texto: 'Va al hospital: la ven todas sus listas, en la hoja de cada paciente de la misma especialidad. Propone y no decide.' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'plantilla-h-nombre', etiqueta: 'Nombre', valor: borrador.nombre, pista: 'Hasta 120 letras; no se repite en el hospital.', ancho: 'largo' }),
          // La celda es la caja que junta la cirugía con su especialidad
          crearElemento('div', { clase: I.armarClasesTamano({ clase: 'campo-cirugia-plantilla', ancho: 'largo' }) }, [
            crearCampo({ id: 'plantilla-h-cirugia', etiqueta: 'Cirugía', tipo: 'select', opcionesSelect: crearOpcionesCirugia(cirugias, borrador.cirugiaId), valor: borrador.cirugiaId || '' }),
            crearElemento('p', { clase: 'nota', id: 'plantilla-h-especialidad', 'aria-live': 'polite', texto: describirEspecialidadBorrador() }),
          ]),
        ]),
        crearElemento('div', { clase: 'plantilla-materiales' }, [
          crearElemento('h4', { clase: 'subtitulo-bloque', id: 'plantilla-h-materiales-titulo', texto: tituloMateriales() }),
          crearListaMateriales(),
          crearElemento('div', { clase: 'rejilla-campos' }, [I.crearCombobox({ id: 'plantilla-h-material', etiqueta: 'Agregar un material de la tabla',
            pista: 'Solo materiales activos de la tabla Materiales del hospital.', buscar: buscarMaterial, alElegir: agregarMaterial, ancho: 'completo' })]),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar('plantillas-cancelar-form'),
          previa ? crearBotonIconoTexto({ icono: 'save', texto: 'Guardar el cambio', clase: 'boton--principal', atributos: { type: 'submit' } })
            : crearBotonIconoTexto({ icono: 'plus', texto: 'Crear plantilla', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    // Agregar o quitar un material redibuja solo la lista: lo escrito en los demás campos se conserva.
    function repintarMateriales() {
      $('plantilla-h-materiales').replaceWith(crearListaMateriales());
      $('plantilla-h-materiales-titulo').textContent = tituloMateriales();
    }

    // ---------- Carga desde CSV (§12.6) ----------
    const columnasCsv = () => P.FORMATO_CSV.columnas.map((c) => c.nombre);
    const ESTADO_RENGLON = Object.freeze({ seCarga: ['listo', 'Se carga'], yaExiste: [null, 'Ya existe'], conError: ['falta', 'Con error'] });
    const crearResultado = (c) => crearElemento('span', { clase: 'resultado-renglon' }, [
      ESTADO_RENGLON[c.estado][0] ? I.crearEtiqueta(ESTADO_RENGLON[c.estado][0], ESTADO_RENGLON[c.estado][1])
        : crearElemento('span', { clase: 'etiqueta etiqueta-neutra', texto: ESTADO_RENGLON[c.estado][1] }),
      c.motivo ? crearElemento('span', { clase: 'tabla-ref-detalle', texto: c.motivo }) : null,
    ]);

    function crearGrupoCarga(g) {
      const quien = (c) => (c.datos ? M.QUIENES_PONEN[c.datos.item.quienPone] : c.valores.quien_pone);
      return crearElemento('section', { clase: 'grupo-carga', 'aria-label': `Plantilla «${g.nombre || 'sin nombre'}»` }, [
        crearElemento('h5', { clase: 'grupo-carga-titulo' }, [
          crearElemento('span', { texto: `Plantilla «${g.nombre || 'sin nombre'}» · Cirugía ${g.cirugia || 'sin cirugía'} · ${nombreEspecialidad(g.especialidadId)}` }),
          g.seCarga ? I.crearEtiqueta('listo', 'Se carga') : I.crearEtiqueta('falta', 'No se carga'),
        ]),
        crearElemento('table', { clase: 'tabla-ref tabla-csv' }, [
          crearElemento('caption', { clase: 'visualmente-oculto', texto: `Renglones de la plantilla «${g.nombre || 'sin nombre'}»` }),
          crearElemento('thead', {}, [crearElemento('tr', {}, ['Renglón', 'Material', 'Quién lo pone', 'Cantidad', 'Nota', 'Resultado'].map((t) => crearElemento('th', { scope: 'col', texto: t })))]),
          crearElemento('tbody', {}, g.renglones.map((c) => crearElemento('tr', {}, [
            crearElemento('th', { scope: 'row', clase: 'cifra', 'data-rotulo': 'Renglón', texto: String(c.numero) }),
            crearElemento('td', { 'data-rotulo': 'Material', texto: c.valores.material || '' }),
            crearElemento('td', { 'data-rotulo': 'Quién lo pone', texto: quien(c) || '' }),
            crearElemento('td', { 'data-rotulo': 'Cantidad', texto: c.valores.cantidad || '' }),
            crearElemento('td', { 'data-rotulo': 'Nota', texto: c.valores.nota || '' }),
            crearElemento('td', { 'data-rotulo': 'Resultado' }, [crearResultado(c)]),
          ]))),
        ]),
      ]);
    }

    function crearVistaPrevia() {
      const { clasificados, ignoradas, archivo } = estado.csv;
      const grupos = P.agruparCarga(clasificados, cirugiasDelHospital());
      const seCargan = grupos.filter((g) => g.seCarga);
      const materiales = seCargan.reduce((n, g) => n + g.materiales, 0);
      const cuenta = (e) => clasificados.filter((c) => c.estado === e).length;
      return crearElemento('div', { clase: 'vista-previa-csv' }, [
        crearElemento('h4', { id: 'plantillas-csv-previa-titulo', clase: 'subtitulo-bloque', tabindex: '-1', texto: `Vista previa de «${archivo}»` }),
        crearElemento('p', { clase: 'csv-resumen', texto: `${plural(seCargan.length, 'plantilla se carga', 'plantillas se cargan')} (${plural(materiales, 'material', 'materiales')}) · ${plural(cuenta('yaExiste'), 'renglón ya existe', 'renglones ya existen')} · ${cuenta('conError')} con error` }),
        ignoradas.length ? crearElemento('p', { clase: 'nota', texto: `Columnas que no se usan: ${ignoradas.join(', ')}.` }) : null,
        ...grupos.map(crearGrupoCarga),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar('plantillas-csv-cancelar'),
          crearBotonIconoTexto({ icono: 'upload', clase: 'boton--principal',
            texto: seCargan.length === 0 ? 'Cargar (no hay plantillas válidas)' : seCargan.length === 1 ? 'Cargar la plantilla válida' : `Cargar las ${seCargan.length} plantillas válidas`,
            atributos: { id: 'plantillas-csv-confirmar', disabled: seCargan.length === 0 } }),
        ]),
      ]);
    }

    function crearSeccionCsv() {
      const formato = CSV.armarFormatoCsv(P.FORMATO_CSV);
      const pista = `La primera fila lleva los títulos. Hasta ${CSV.TOPE_RENGLONES} renglones y 1 MB. Guárdelo como «CSV UTF-8».`;
      return crearElemento('section', { clase: 'hoja-seccion seccion-csv', 'aria-labelledby': 'plantillas-csv-titulo' }, [
        crearElemento('h3', { id: 'plantillas-csv-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1' }, ['Cargar plantillas por cirugía desde CSV', crearBotonAyuda('csv', 'cargar desde CSV')]),
        crearElemento('p', { clase: 'nota', texto: 'Un renglón por material: los renglones con el mismo nombre de plantilla forman una. Una plantilla se carga entera o no se carga; las que ya existen no cambian.' }),
        crearElemento('div', { clase: 'csv-ejemplo' }, [
          crearElemento('p', { clase: 'nota', id: 'plantillas-csv-ejemplo-titulo', texto: `Columnas: ${formato.encabezado.split(',').join(', ')}. Ejemplo:` }),
          crearElemento('pre', { clase: 'csv-ejemplo-texto', 'aria-labelledby': 'plantillas-csv-ejemplo-titulo', texto: formato.ejemplo }),
        ]),
        crearCampo({ id: 'plantillas-csv-archivo', etiqueta: 'Archivo CSV', tipo: 'file', pista, atributos: { accept: '.csv,text/csv' } }),
        estado.csv.clasificados ? crearVistaPrevia() : crearElemento('div', { clase: 'acciones-form' }, [botonCancelar('plantillas-csv-cancelar')]),
      ]);
    }

    // H3-2: la cirugía del filtro que ya no tiene plantillas (se eliminó la última) vuelve a «Todas» antes de pintar.
    function ajustarFiltroCirugia() {
      estado.filtros.cirugiaId = P.resolverFiltroCirugia(estado.filtros.cirugiaId, obtenerTabla().plantillas, cirugiasDelHospital(), especialidadElegida());
    }

    // ---------- Lo que pinta vista_tablas.js en su segmento ----------
    function crearSeccion(permisos) {
      ajustarFiltroCirugia();
      const { plantillas } = obtenerTabla();
      const nota = describirNotaPermisos(permisos);
      return crearElemento('section', { clase: 'hoja-seccion seccion-tabla', 'aria-labelledby': 'tablas-titulo' }, [
        crearElemento('h2', { id: 'tablas-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1' }, ['Plantillas por cirugía', crearBotonAyuda('plantillasHospital', 'plantillas por cirugía')]),
        nota ? crearElemento('p', { clase: 'nota', id: 'plantillas-permisos', texto: nota }) : null,
        permisos.editarHospital ? crearElemento('div', { clase: 'barra-tabla' }, [crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'plus', texto: 'Agregar plantilla', atributos: { id: 'plantillas-agregar', 'aria-expanded': estado.form && estado.form.modo === 'agregar' ? 'true' : 'false' } }),
          crearBotonIconoTexto({ icono: 'upload', texto: 'Cargar desde CSV', atributos: { id: 'plantillas-csv', 'aria-expanded': estado.csv ? 'true' : 'false' } }),
        ])]) : null,
        crearTarjetaFiltros(plantillas, cirugiasDelHospital()),
        estado.form && permisos.editarHospital ? crearForm() : null,
        estado.csv && permisos.editarHospital ? crearSeccionCsv() : null,
        crearElemento('div', { clase: 'resultados-plantillas', id: 'plantillas-resultados' }, crearResultados(permisos)),
        crearHistorial(),
      ]);
    }

    const pintar = (enfocar) => deTablas.pintar(enfocar);
    const repintarResultados = () => $('plantillas-resultados').replaceChildren(...crearResultados(deTablas.obtenerPermisos()));

    // ---------- Acciones ----------
    function elegirEspecialidad(id, enfocar) {
      if (id !== TODAS && !Object.hasOwn(D.ESPECIALIDADES, id)) return;
      Object.assign(estado.filtros, { especialidadId: id, cirugiaId: TODAS }); // cambiar de especialidad vuelve la cirugía a «Todas»
      pintar(enfocar || `[data-plantillas-especialidad="${id}"]`);
    }

    function quitarFiltros() {
      estado.filtros = { especialidadId: TODAS, cirugiaId: TODAS, texto: '' };
      pintar('#plantillas-buscar');
    }

    const armarBorrador = (p) => ({ nombre: p ? p.nombre : '', cirugiaId: p ? p.cirugiaId : '', items: p ? copiar(p.items).map((m) => Object.assign(m, { cantidad: String(m.cantidad) })) : [] });

    function abrirForm(modo, id) {
      const previa = id ? obtenerTabla().plantillas.find((p) => p.id === id) : null;
      const borrador = armarBorrador(previa);
      Object.assign(estado, { form: { modo, id: id || null, borrador, inicial: JSON.stringify(borrador) }, csv: null });
      pintar('#plantilla-h-nombre');
    }

    function cerrarForm() {
      const previo = estado.form;
      estado.form = null;
      pintar(previo && previo.modo === 'modificar' ? `[data-plantilla-modificar="${previo.id}"]` : '#plantillas-agregar');
    }

    function pedirCerrarForm() {
      if (JSON.stringify(estado.form.borrador) === estado.form.inicial) {
        cerrarForm();
        return;
      }
      ctx.pedirConfirmacion({
        titulo: '¿Descartar los cambios de la plantilla?',
        texto: 'Lo escrito en el formulario se pierde. La tabla queda como estaba.',
        accion: 'Descartar',
        alConfirmar: () => {
          const previo = estado.form;
          estado.form = null;
          pintar();
          return document.querySelector(previo.modo === 'modificar' ? `[data-plantilla-modificar="${previo.id}"]` : '#plantillas-agregar') || $('tablas-titulo');
        },
      });
    }

    // Cada error junto a su casilla y el foco en la primera. El del material de un renglón (retirado o repetido) va con su
    // cantidad: el nombre no es una casilla.
    // [idCampo, mensaje] de cada casilla del formulario, con el error que le toca (o vacío)
    function repartirErrores(errores) {
      const avisos = [['plantilla-h-nombre', errores.nombre], ['plantilla-h-cirugia', errores.cirugiaId]];
      estado.form.borrador.items.forEach((_, i) => {
        const r = (errores.renglones && errores.renglones[i]) || {};
        avisos.push([`plantilla-h-quienPone-${i}`, r.quienPone], [`plantilla-h-cantidad-${i}`, [r.materialId, r.cantidad].filter(Boolean).join(' ')], [`plantilla-h-nota-${i}`, r.nota]);
      });
      avisos.push(['plantilla-h-material', errores.items]);
      return avisos;
    }

    // loop_033 (D-126, F32): validador sin efectos (lee el borrador, que anotarEnBorrador tiene al día). Claves = ids.
    function revisarFormPlantilla() {
      if (!estado.form) return { ids: {}, errores: {} };
      const errores = P.validarPlantilla(estado.form.borrador, obtenerTabla(), armarContexto(), estado.form.id || undefined) || {};
      const avisos = repartirErrores(errores);
      return { ids: Object.fromEntries(avisos.map(([id]) => [id, id])), errores: Object.fromEntries(avisos.filter(([, m]) => m)) };
    }

    const VALIDADORES = Object.freeze({ 'form-plantilla-hospital': revisarFormPlantilla });

    function mostrarErrores(errores) {
      const avisos = repartirErrores(errores);
      avisos.forEach(([id, mensaje]) => mostrarErrorCampo(id, mensaje || null));
      const primero = avisos.find(([, mensaje]) => mensaje);
      if (primero) $(primero[0]).focus();
    }

    function guardarForm() {
      const { modo, id, borrador } = estado.form;
      const contexto = armarContexto();
      const tabla = obtenerTabla();
      const errores = P.validarPlantilla(borrador, tabla, contexto, id || undefined);
      if (errores) {
        mostrarErrores(errores);
        return;
      }
      const firma = deTablas.crearFirma();
      let guardada = null;
      if (modo === 'agregar') {
        const r = P.crearPlantilla(tabla, borrador, firma, contexto);
        ctx.registrarCambioPlantillas(r.tabla);
        guardada = r.plantilla;
      } else {
        // H3-1: la misma regla que modificarPlantilla, sobre lo limpio (un espacio al final o «06» no son un cambio)
        if (!P.hayCambiosEnPlantilla(tabla, id, borrador, contexto)) {
          mostrarErrorCampo('plantilla-h-nombre', 'No cambió nada: cámbiela o cancele.');
          $('plantilla-h-nombre').focus();
          return;
        }
        const nueva = P.modificarPlantilla(tabla, id, borrador, firma, contexto);
        ctx.registrarCambioPlantillas(nueva);
        guardada = nueva.plantillas.find((p) => p.id === id);
      }
      estado.form = null;
      // Que la plantilla guardada se vea: si los filtros la esconden, pasan a su especialidad
      const visibles = P.filtrarPlantillas([guardada], contexto.cirugias, { especialidadId: especialidadElegida(), cirugiaId: estado.filtros.cirugiaId, texto: estado.filtros.texto }, D.ESPECIALIDADES);
      if (visibles.length === 0) estado.filtros = { especialidadId: P.derivarEspecialidad(guardada, armarContexto().cirugias) || TODAS, cirugiaId: TODAS, texto: '' };
      pintar(`[data-plantilla-modificar="${guardada.id}"]`);
      ctx.mostrarAvisoBreve(modo === 'agregar' ? `Se creó la plantilla «${guardada.nombre}».` : `Se guardó el cambio de la plantilla «${guardada.nombre}». Las hojas ya armadas no cambian.`);
    }

    function pedirEliminar(id) {
      const plantilla = obtenerTabla().plantillas.find((p) => p.id === id);
      if (!plantilla) return;
      ctx.pedirConfirmacion({
        titulo: `¿Eliminar la plantilla «${plantilla.nombre}»?`,
        texto: 'Se borra de la tabla del hospital y deja de ofrecerse en las hojas. Las hojas ya armadas no cambian: copiaron sus materiales. No se deshace.',
        accion: 'Eliminar',
        alConfirmar: () => {
          const { tabla } = P.eliminarPlantilla(obtenerTabla(), id, deTablas.crearFirma());
          ctx.registrarCambioPlantillas(tabla);
          estado.form = null;
          pintar();
          ctx.mostrarAvisoBreve(`Se eliminó la plantilla «${plantilla.nombre}».`);
          return $('tablas-titulo');
        },
      });
    }

    function quitarMaterial(indice) {
      const { items } = estado.form.borrador;
      const [quitado] = items.splice(indice, 1);
      repintarMateriales();
      const destino = $(`plantilla-h-quienPone-${Math.min(indice, items.length - 1)}`) || $('plantilla-h-material');
      destino.focus();
      ctx.mostrarAvisoBreve(`Se quitó ${quitado.nombre} de la plantilla. Queda al guardar.`);
    }

    function abrirCsv() {
      Object.assign(estado, { form: null, csv: { archivo: '', error: null, renglones: null, ignoradas: [], clasificados: null } });
      pintar('#plantillas-csv-archivo');
    }

    function cancelarCsv() {
      estado.csv = null;
      pintar('#plantillas-csv');
    }

    function mostrarErrorCsv(nombre, error) {
      Object.assign(estado.csv, { archivo: nombre, error, renglones: null, ignoradas: [], clasificados: null });
      pintar('#plantillas-csv-archivo');
      mostrarErrorCampo('plantillas-csv-archivo', `«${nombre}»: ${error}`);
    }

    async function leerArchivo(control) {
      const archivo = control.files && control.files[0];
      if (!archivo) return;
      const error = CSV.validarArchivo({ nombre: archivo.name, tamano: archivo.size });
      if (error) {
        mostrarErrorCsv(archivo.name, error);
        return;
      }
      const lectura = CSV.leerCsv(await archivo.text(), columnasCsv());
      if (!estado.csv) return; // se canceló mientras se leía
      if (!lectura.ok) {
        mostrarErrorCsv(archivo.name, lectura.error);
        return;
      }
      const clasificados = P.clasificarRenglonesPlantillas(lectura.renglones, obtenerTabla(), armarContexto());
      Object.assign(estado.csv, { archivo: archivo.name, error: null, renglones: lectura.renglones, ignoradas: lectura.ignoradas, clasificados });
      pintar('#plantillas-csv-previa-titulo');
    }

    function confirmarCsv() {
      const { tabla, cargadas } = P.confirmarCargaPlantillas(obtenerTabla(), estado.csv.clasificados, deTablas.crearFirma(), armarContexto());
      ctx.registrarCambioPlantillas(tabla);
      Object.assign(estado, { csv: null, filtros: { especialidadId: TODAS, cirugiaId: TODAS, texto: '' } });
      pintar('#tablas-titulo');
      ctx.mostrarAvisoBreve(`Se ${cargadas === 1 ? 'cargó 1 plantilla' : `cargaron ${cargadas} plantillas`} en el hospital.`);
    }

    // ---------- Eventos: vista_tablas.js los recibe en Ajustes y le pasa los suyos (devuelve si los atendió) ----------
    // H-QA4-6: cada acción de edición vuelve a mirar el permiso. Lo que el papel no puede hacer no se dibuja, y un botón
    // fabricado en la página se atiende sin hacer nada. En el producto, el servidor impone el permiso (§12.14).
    const puedeEditar = () => deTablas.obtenerPermisos().editarHospital;
    const ACCIONES_DE_EDICION_POR_ID = Object.freeze({
      'plantillas-agregar': () => (estado.form && estado.form.modo === 'agregar' ? pedirCerrarForm() : abrirForm('agregar')),
      'plantillas-cancelar-form': () => pedirCerrarForm(),
      'plantillas-csv': () => (estado.csv ? cancelarCsv() : abrirCsv()),
      'plantillas-csv-cancelar': cancelarCsv,
      'plantillas-csv-confirmar': confirmarCsv,
    });

    function elegirAccionDeEdicion(objetivo) {
      const d = objetivo.dataset;
      if (Object.hasOwn(ACCIONES_DE_EDICION_POR_ID, objetivo.id)) return ACCIONES_DE_EDICION_POR_ID[objetivo.id];
      if (d.plantillaModificar) return () => abrirForm('modificar', d.plantillaModificar);
      if (d.plantillaEliminar) return () => pedirEliminar(d.plantillaEliminar);
      if (d.plantillaQuitarMaterial !== undefined) return () => quitarMaterial(Number(d.plantillaQuitarMaterial));
      return null;
    }

    function atenderClic(objetivo) {
      if (objetivo.id === 'plantillas-quitar-filtros') quitarFiltros();
      else if (objetivo.dataset.plantillasEspecialidad) elegirEspecialidad(objetivo.dataset.plantillasEspecialidad);
      else {
        const accion = elegirAccionDeEdicion(objetivo);
        if (!accion) return false;
        if (puedeEditar()) accion();
      }
      return true;
    }

    function atenderEnvio(formulario) {
      if (formulario.id !== 'form-plantilla-hospital') return false;
      if (puedeEditar()) guardarForm();
      return true;
    }

    function anotarEnBorrador(control) {
      if (!estado.form) return;
      const { borrador } = estado.form;
      if (control.id === 'plantilla-h-nombre') borrador.nombre = control.value;
      else if (control.id === 'plantilla-h-cirugia') {
        borrador.cirugiaId = control.value;
        $('plantilla-h-especialidad').textContent = describirEspecialidadBorrador();
      } else if (control.dataset.campoPlantilla) borrador.items[Number(control.dataset.plantillaRenglon)][control.dataset.campoPlantilla] = control.value;
    }

    function atenderCambio(control) {
      if (control.id === 'plantillas-csv-archivo') {
        if (puedeEditar()) leerArchivo(control);
      } else if (control.name === 'plantillas-cirugia') {
        // loop_034 (E19): botones o desplegable, los dos con name = id
        estado.filtros.cirugiaId = control.value;
        repintarResultados();
      } else if (control.name === 'plantillas-especialidad') {
        elegirEspecialidad(control.value, '#plantillas-especialidad');
      } else if (control.closest('#form-plantilla-hospital')) {
        anotarEnBorrador(control);
        I.atenderCorreccion({ target: control }, VALIDADORES); // loop_033 (D-126): vista_tablas le pasa los eventos de su formulario
      } else return false;
      return true;
    }

    function atenderEntrada(control) {
      if (control.id === 'plantillas-buscar') {
        estado.filtros.texto = control.value;
        repintarResultados();
      } else if (control.closest('#form-plantilla-hospital')) {
        anotarEnBorrador(control);
        I.atenderCorreccion({ target: control }, VALIDADORES);
      } else return false;
      return true;
    }

    // Al cambiar de lista, de papel o de tabla: lo abierto se cierra y los filtros vuelven a la especialidad de la lista.
    function reiniciar() {
      Object.assign(estado, { filtros: { especialidadId: null, cirugiaId: TODAS, texto: '' }, form: null, csv: null });
    }

    function cerrarAbierto() {
      Object.assign(estado, { form: null, csv: null });
    }

    return Object.freeze({ crearSeccion, atenderClic, atenderEnvio, atenderCambio, atenderEntrada, reiniciar, cerrarAbierto, validadores: VALIDADORES });
  }

  raiz.QuiroVistaPlantillas = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
