'use strict';
// Sección «Tablas de referencia» dentro de Ajustes (loop_022, decisiones 2 a 6 y 10; §4 y §8 de
// DISENO_TABLAS_REFERENCIA.md): materiales, cirugías, tipos de examen y motivos de suspensión, con la herencia
// hospital → lista (cada fila dice de dónde viene). Crear, modificar, borrar lo nunca usado (con «Deshacer» 8 s, regla
// del MASTER), retirar lo usado diciendo ANTES cuántos registros lo usan, reactivar, y cargar desde un CSV con vista
// previa. La muestra CIE-10 se mira y no se edita. Lo que el papel no puede hacer no se dibuja.
// Solo dibuja y llama funciones puras (tablas_referencia.js, lector_csv.js, buscador_cie.js, materiales.js); el texto
// leído de un archivo entra al DOM siempre como texto (crearElemento con «texto»), nunca como HTML.
// Paso 4: en Materiales, «Propuestos por el equipo (N)»: lo que la postgradista escribió en una hoja y no está en la tabla;
// el titular lo acepta (entra a la tabla de la lista y queda vinculado) o lo rechaza; los demás solo ven la lista. La
// regla de aceptar y rechazar vive en vista_materiales.js (ctx.materiales), que también la usa desde la hoja.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaTablas); vista_ajustes.js la pinta en su segmento.
// loop_025: el segmento «Plantillas por cirugía» lo dibuja vista_plantillas.js (esta vista le pasa sus eventos); las
// tablas muestran todo el hospital (ctx.obtenerTablasCompletas), Cirugías suma la columna «Especialidad» y la pide al
// agregar o cargar en el hospital; «Usos» pasa a «Lo usan» con su «?»; una fila sin acciones dice por qué; los títulos
// de columna quedan fijos; el formato de cada CSV (ayuda «?», ejemplo y «Descargar plantilla») sale de una sola fuente.

(function iniciarVistaTablas(raiz) {
  const SEGMENTO_CIE = 'cie';
  const SEGMENTO_PLANTILLAS = 'plantillas';
  const NOMBRES_NIVEL = Object.freeze({ hospital: 'Hospital', lista: 'Lista' });
  const DONDE_NIVEL = Object.freeze({ lista: 'En esta lista (solo la ve esta lista)', hospital: 'En el hospital (la ven todas sus listas)' });
  const PROPIOS = Object.freeze({ materiales: 'materiales propios', cirugias: 'cirugías propias', tiposExamen: 'tipos de examen propios' });
  const ESTADO_RENGLON = Object.freeze({
    seCarga: { palabra: 'Se carga', clase: 'listo' },
    yaExiste: { palabra: 'Ya existe', clase: null },
    conError: { palabra: 'Con error', clase: 'falta' },
  });
  const ESPERA_LIBERAR_DESCARGA_MS = 1000;

  function crear(ctx) {
    const { T, P, CSV, CIE, D, R, M, I, $ } = ctx;
    const { crearElemento, crearCampo, crearGrupoOpciones, crearBotonAyuda, crearIcono, crearBotonIconoTexto, mostrarErrorCampo } = I;
    const TIPOS = Object.keys(T.TABLAS);
    const SEGMENTOS = Object.freeze([TIPOS[0], TIPOS[1], SEGMENTO_PLANTILLAS, ...TIPOS.slice(2), SEGMENTO_CIE]);
    // form: { modo: 'agregar' | 'modificar', id }. csv: { nivel, archivo, error, renglones, ignoradas, clasificados }.
    // deshacer: el elemento recién borrado que todavía se puede devolver (no se guarda: dura 8 segundos).
    const estado = { tabla: 'materiales', filtro: 'activos', gestion: false, form: null, csv: null, deshacer: null, busquedaCie: '' };
    let temporizadorDeshacer = null;
    let plazoDeshacer = M.crearPlazoDeshacer();

    // Solo «Cancelar» queda sin ícono (DISENO_ESCRITORIO.md §7, fila 119); el resto usa crearBotonIconoTexto.
    const botonCancelar = (id) => crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id, texto: 'Cancelar' });
    // Acción repetida en cada fila: texto corto visible y el objeto en texto oculto (filas 108 a 111).
    const botonFila = (icono, texto, atributos, nombre) => crearBotonIconoTexto({ icono, texto, clase: 'boton--fila', atributos, textoOculto: ` «${nombre}»` });
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const nombreTitular = () => ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId);
    // El interruptor de la maqueta solo existe en un hospital que adoptó QUIRO, y no se le muestra a la postgradista:
    // con él vería controles de edición, y ella no edita tablas (criterio 1 del objetivo).
    const puedeGestionar = () => ctx.obtenerHospital().adoptoQuiro && ctx.obtenerPersona().papel === 'tratante';
    // loop_032 (D-032-1): un solo estado del modo; Ajustes lo lee por aquí (ctx.tablas.estaGestionando).
    const estaGestionando = () => estado.gestion && puedeGestionar();
    const obtenerPermisos = () => T.calcularPermisosTablas(ctx.obtenerQuien(), { gestionHospital: estaGestionando(), nombreTitular: nombreTitular() });
    const nivelIdDe = (nivel) => (nivel === 'hospital' ? ctx.obtenerDefinicionLista().hospitalId : ctx.obtenerDefinicionLista().id);
    const tablaDeNivel = (tipo, nivel) => (nivel === 'hospital' ? ctx.obtenerTablasHospital()[tipo] : ctx.registro.tablas[tipo]);
    const nombreTabla = (tipo) => (tipo === SEGMENTO_PLANTILLAS ? 'plantillas por cirugía' : T.TABLAS[tipo].titulo.toLowerCase());
    // En Tablas de referencia se ve todo lo del hospital (las dos especialidades); lo que se ofrece en la lista va filtrado.
    const obtenerVisibles = (tipo) => ctx.obtenerTablasCompletas(tipo);
    const especialidadDeLaLista = () => ctx.obtenerDefinicionLista().especialidadId;
    // Una cirugía del hospital lleva su especialidad (§12.10): se pide al crearla o cargarla en el hospital.
    const opcionesDeAlta = (tipo, nivel) => (tipo === 'cirugias' && nivel === 'hospital' ? { especialidades: D.ESPECIALIDADES } : undefined);

    function crearFirma() {
      const cuando = R.convertirMomentoATexto(new Date());
      if (estaGestionando()) return { papel: 'administrador', nombre: ctx.nombreDeCuenta(ctx.obtenerHospital().administraId), cuando };
      const persona = ctx.obtenerPersona();
      return { papel: persona.papel, nombre: persona.nombre, cuando };
    }

    const plantillas = raiz.QuiroVistaPlantillas.crear(ctx, { crearFirma, obtenerPermisos, pintar, puedeGestionar });

    // ---------- Encabezado: qué son las tablas y qué puede hacer este papel ----------
    function describirQuePuede(permisos) {
      if (permisos.editarLista && permisos.editarHospital) return 'Usted edita lo de esta lista y, como este hospital no adoptó QUIRO, también lo del hospital (D-56).';
      if (permisos.editarLista) return `Usted edita lo de esta lista. ${permisos.motivoHospital}`;
      if (permisos.editarHospital) return 'Está gestionando como el hospital: edita lo del hospital, motivos incluidos; lo de la lista solo se mira.';
      return [...new Set([permisos.motivoLista, permisos.motivoHospital].filter(Boolean))].join(' ');
    }

    function crearInterruptor() {
      if (!puedeGestionar()) return null;
      return crearElemento('div', { clase: 'interruptor-maqueta' }, [
        crearElemento('p', { clase: 'interruptor-maqueta-rotulo', id: 'tablas-gestion-rotulo' }, ['Control de la maqueta', crearBotonAyuda('gestionHospital', 'gestionar como el hospital')]),
        crearElemento('div', { clase: 'segmentado', role: 'group', 'aria-labelledby': 'tablas-gestion-rotulo' }, [
          crearElemento('button', { type: 'button', clase: 'segmento', id: 'tablas-gestion', 'aria-pressed': estado.gestion ? 'true' : 'false', texto: 'Gestionar como el hospital' }),
        ]),
        crearElemento('p', { clase: 'nota', texto: estado.gestion
          ? `Encendido: cada cambio queda firmado por ${ctx.nombreDeCuenta(ctx.obtenerHospital().administraId)}, que administra QUIRO en este hospital.`
          : 'Apagado: usted mira y edita como el tratante titular de la lista.' }),
      ]);
    }

    // D-81: las pestañas de tablas van en su tarjeta de sombra suave, como los controles de arriba de las demás pantallas.
    function crearSegmentoTablas() {
      return crearElemento('div', { clase: 'tarjeta tarjeta--pestanas' }, [
        crearElemento('div', { clase: 'segmentado', role: 'group', 'aria-label': 'Qué tabla ver' }, SEGMENTOS.map((tipo) => {
          const pulsado = estado.tabla === tipo ? 'true' : 'false';
          if (tipo === SEGMENTO_CIE) return crearElemento('button', { type: 'button', clase: 'segmento', 'data-tabla-ver': tipo, 'aria-pressed': pulsado, texto: 'CIE-10 (muestra)' });
          if (tipo === SEGMENTO_PLANTILLAS) {
            const n = ctx.obtenerTablaPlantillas().plantillas.length;
            return crearElemento('button', { type: 'button', clase: 'segmento', 'data-tabla-ver': tipo, 'aria-pressed': pulsado }, [
              'Plantillas por cirugía', crearElemento('span', { clase: 'cuenta', texto: String(n) }), I.oculto(n === 1 ? ' plantilla' : ' plantillas')]);
          }
          const cuantos = T.listarOfrecibles(obtenerVisibles(tipo)).length;
          return crearElemento('button', { type: 'button', clase: 'segmento', 'data-tabla-ver': tipo, 'aria-pressed': pulsado }, [
            T.TABLAS[tipo].titulo, crearElemento('span', { clase: 'cuenta', texto: String(cuantos) }), I.oculto(cuantos === 1 ? ' activo' : ' activos'),
          ]);
        })),
      ]);
    }

    // ---------- Una tabla ----------
    // La especialidad de una cirugía: la suya si es del hospital; la de la lista si es de la lista.
    const nombreEspecialidad = (e) => {
      const id = e.nivel === 'hospital' ? e.especialidadId : especialidadDeLaLista();
      return id && Object.hasOwn(D.ESPECIALIDADES, id) ? D.ESPECIALIDADES[id] : 'Sin especialidad';
    };

    function crearCeldaExtra(tipo, e) {
      if (tipo === 'materiales') return crearElemento('td', { 'data-rotulo': 'Quién lo pone', texto: M.QUIENES_PONEN[e.quienPone] });
      if (tipo === 'cirugias') return crearElemento('td', { 'data-rotulo': 'Especialidad', texto: nombreEspecialidad(e) });
      if (tipo === 'motivos') return crearElemento('td', { 'data-rotulo': 'Marca', texto: `${R.MARCAS[e.marca]}${e.fijo ? ' (de fábrica)' : ''}` });
      return null;
    }

    function crearCeldaEstado(e) {
      if (e.estado === 'activo') return crearElemento('td', { 'data-rotulo': 'Estado', texto: T.ESTADOS.activo });
      // Un solo hijo por celda: en tarjeta (bajo 900 px) la celda es una rejilla de rótulo + contenido.
      return crearElemento('td', { 'data-rotulo': 'Estado' }, [crearElemento('span', {}, [crearElemento('strong', { texto: T.ESTADOS.retirado }),
        e.retiro ? crearElemento('span', { clase: 'tabla-ref-detalle', texto: ` por ${e.retiro.nombre}, ${ctx.describirMomento(e.retiro.cuando)}` }) : null])]);
    }

    function crearAcciones(e, acciones) {
      return [
        acciones.modificar ? botonFila('pencil', 'Modificar', { 'data-tabla-modificar': e.id }, e.nombre) : null,
        acciones.retirar ? botonFila('archive', 'Retirar', { 'data-tabla-retirar': e.id }, e.nombre) : null,
        acciones.reactivar ? botonFila('archive-restore', 'Reactivar', { 'data-tabla-reactivar': e.id }, e.nombre) : null,
        acciones.borrar ? botonFila('trash-2', 'Borrar', { 'data-tabla-borrar': e.id }, e.nombre) : null,
      ].filter(Boolean);
    }

    // Sin acciones, la celda dice por qué (loop_025, §12.9): texto, no botón. Si no hay motivo, queda vacía.
    function crearCeldaAcciones(botones, motivo) {
      let contenido = [];
      if (botones.length) contenido = [crearElemento('div', { clase: 'acciones-fila' }, botones)];
      else if (motivo) contenido = [crearElemento('span', { clase: 'tabla-ref-motivo', texto: motivo })];
      return crearElemento('td', { clase: 'tabla-ref-acciones', 'data-rotulo': 'Acciones' }, contenido);
    }

    const describirMotivo = (e, acciones) => T.describirPorQueNoSeEdita(e, acciones, {
      quien: ctx.obtenerQuien(), gestionHospital: estaGestionando(), puedeGestionar: puedeGestionar(), nombreTitular: nombreTitular(),
    });

    function crearFila(tipo, { e, usos, acciones }, conAcciones) {
      return crearElemento('tr', { 'data-elemento': e.id, clase: e.estado === 'retirado' ? 'fila-retirada' : null }, [
        crearElemento('th', { scope: 'row', 'data-rotulo': 'Nombre', texto: e.nombre }),
        crearCeldaExtra(tipo, e),
        crearElemento('td', { 'data-rotulo': 'De dónde viene', texto: `${NOMBRES_NIVEL[e.nivel]} · ${T.ORIGENES[e.origen].toLowerCase()}` }),
        crearCeldaEstado(e),
        crearElemento('td', { clase: 'cifra', 'data-rotulo': 'Lo usan', texto: String(usos.total) }),
        conAcciones ? crearCeldaAcciones(crearAcciones(e, acciones), describirMotivo(e, acciones)) : null,
      ]);
    }

    // «Lo usan» con su «?» (§12.9). Bajo 900 px el encabezado está oculto: el «?» va en una línea sobre las tarjetas.
    const crearTituloColumna = (t) => {
      if (t === 'Lo usan') return crearElemento('th', { scope: 'col', clase: 'cifra' }, ['Lo usan', crearBotonAyuda('loUsan', '«Lo usan»')]);
      return crearElemento('th', { scope: 'col', texto: t });
    };
    const crearLineaLoUsan = () => crearElemento('p', { clase: 'nota solo-en-tarjetas' }, ['Lo usan: cuántos registros tienen cada elemento', crearBotonAyuda('loUsan', '«Lo usan»')]);

    // Aviso «Se borró X. Deshacer» en el lugar de la fila borrada, durante 8 s (regla del tacho de MASTER).
    function crearFilaBorrada(columnas) {
      return crearElemento('tr', { clase: 'fila-borrada', id: 'tablas-aviso-borrado' }, [crearElemento('td', { colspan: columnas }, [
        crearElemento('div', { clase: 'material-quitado-estado', role: 'status' }, [
          crearIcono('trash-2'),
          crearElemento('span', { id: 'tablas-borrado-texto', texto: `Se borró «${estado.deshacer.quitado.elemento.nombre}».` }),
          crearBotonIconoTexto({ icono: 'undo-2', texto: 'Deshacer', atributos: { id: 'tablas-deshacer', 'aria-describedby': 'tablas-borrado-texto' } }),
        ]),
      ])]);
    }

    function crearTabla(tipo, elementos, permisos) {
      const filasDatos = elementos.map((e) => {
        const usos = ctx.contarUsos(tipo, e);
        return { e, usos, acciones: T.calcularAccionesElemento(tipo, e, permisos, usos) };
      });
      // La columna «Acciones» solo existe si algún elemento tiene una acción para este papel.
      const conAcciones = filasDatos.some(({ acciones: a }) => a.modificar || a.retirar || a.reactivar || a.borrar);
      const titulos = ['Nombre', tipo === 'materiales' ? 'Quién lo pone' : null, tipo === 'cirugias' ? 'Especialidad' : null, tipo === 'motivos' ? 'Marca' : null,
        'De dónde viene', 'Estado', 'Lo usan', conAcciones ? 'Acciones' : null].filter(Boolean);
      const filas = filasDatos.map((datos) => crearFila(tipo, datos, conAcciones));
      const pendiente = estado.deshacer && estado.deshacer.tipo === tipo ? estado.deshacer : null;
      if (pendiente) filas.splice(Math.min(pendiente.posicion, filas.length), 0, crearFilaBorrada(titulos.length));
      if (filas.length === 0) return [crearElemento('p', { clase: 'texto-bloque', id: 'tablas-vacia', texto: describirVacio() })];
      return [crearLineaLoUsan(), crearElemento('table', { clase: 'tabla-ref', id: 'tablas-tabla' }, [
        crearElemento('caption', { texto: `${T.TABLAS[tipo].titulo}: ${T.FILTROS_ESTADO[estado.filtro].toLowerCase()}` }),
        crearElemento('thead', {}, [crearElemento('tr', {}, titulos.map(crearTituloColumna))]),
        crearElemento('tbody', {}, filas),
      ])];
    }

    function describirVacio() {
      const vacios = { activos: 'No hay elementos activos en esta tabla.', retirados: 'No hay elementos retirados.', todos: 'La tabla está vacía.' };
      return vacios[estado.filtro];
    }

    function crearBarra(tipo, permisos, visibles) {
      const niveles = T.listarNivelesEditables(tipo, permisos);
      const conteo = Object.fromEntries(Object.keys(T.FILTROS_ESTADO).map((f) => [f, T.filtrarPorEstado(visibles, f).length]));
      return crearElemento('div', { clase: 'barra-tabla' }, [
        niveles.length ? crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'plus', texto: 'Agregar', atributos: { id: 'tablas-agregar', 'aria-expanded': estado.form && estado.form.modo === 'agregar' ? 'true' : 'false' } }),
          crearBotonIconoTexto({ icono: 'upload', texto: 'Cargar desde CSV', atributos: { id: 'tablas-csv', 'aria-expanded': estado.csv ? 'true' : 'false' } }),
        ]) : null,
        crearElemento('div', { clase: 'segmentado segmentado--chico', role: 'group', 'aria-label': 'Qué elementos ver' }, Object.entries(T.FILTROS_ESTADO).map(([clave, texto]) =>
          crearElemento('button', { type: 'button', clase: 'segmento', 'data-tabla-filtro': clave, 'aria-pressed': estado.filtro === clave ? 'true' : 'false' }, [
            texto, crearElemento('span', { clase: 'cuenta', texto: String(conteo[clave]) })]))),
      ]);
    }

    // ---------- Formulario en línea: agregar o modificar ----------
    function crearCampoNivel(id, leyenda, niveles, elegido) {
      if (niveles.length > 1) {
        const valor = niveles.includes(elegido) ? elegido : niveles[0];
        return crearGrupoOpciones({ id, leyenda, tipo: 'radio', valor, opciones: niveles.map((n) => ({ valor: n, texto: DONDE_NIVEL[n] })) });
      }
      return crearElemento('p', { clase: 'nota', texto: niveles[0] === 'hospital' ? 'Va al hospital: la ven todas sus listas.' : 'Va a esta lista: solo la ve esta lista.' });
    }

    function crearCamposMarca(tipo, elemento, acciones) {
      if (tipo !== 'motivos') return null;
      if (!elemento) return crearElemento('p', { clase: 'nota', texto: 'Marca: por confirmar (todo motivo nuevo nace así).' });
      if (acciones.marcaEditable) {
        return crearGrupoOpciones({ id: 'tabla-marca', leyenda: 'Marca', tipo: 'radio', valor: elemento.marca,
          pista: 'Se puede cambiar mientras ninguna fecha use este motivo.', opciones: Object.entries(R.MARCAS).map(([valor, texto]) => ({ valor, texto })) });
      }
      return crearElemento('p', { clase: 'nota', texto: `Marca: ${R.MARCAS[elemento.marca]}. No cambia porque ya hay fechas con este motivo: retírelo y cree otro con la marca nueva.` });
    }

    // Cirugías del hospital (§12.10): la especialidad se elige al crear o cargar en el hospital (de inicio, la de la lista); en
    // la lista no se pregunta, así que el grupo se oculta si el nivel elegido es la lista. No se modifica después (D5).
    function crearCampoEspecialidad(id, tipo, niveles, nivelElegido, elegida) {
      if (tipo !== 'cirugias' || !niveles.includes('hospital')) return null;
      const nivel = niveles.includes(nivelElegido) ? nivelElegido : niveles[0];
      return crearGrupoOpciones({ id, leyenda: 'Especialidad', tipo: 'radio', valor: elegida || especialidadDeLaLista(), oculto: nivel !== 'hospital',
        pista: 'La de las cirugías del hospital. No se cambia después: si está mal, se retira y se crea otra.',
        opciones: Object.entries(D.ESPECIALIDADES).map(([valor, texto]) => ({ valor, texto })) });
    }

    function crearForm(tipo, permisos) {
      const visibles = obtenerVisibles(tipo);
      const elemento = estado.form.modo === 'modificar' ? T.buscarElemento(visibles, estado.form.id) : null;
      const acciones = elemento ? T.calcularAccionesElemento(tipo, elemento, permisos, ctx.contarUsos(tipo, elemento)) : null;
      const opcionesQuien = [crearElemento('option', { value: '', texto: 'Elija quién' }),
        ...Object.entries(M.QUIENES_PONEN).map(([valor, texto]) => crearElemento('option', { value: valor, texto }))];
      const titulo = elemento ? `Modificar «${elemento.nombre}»` : `Agregar a ${nombreTabla(tipo)}`;
      const niveles = T.listarNivelesEditables(tipo, permisos);
      return crearElemento('form', { id: 'form-tabla', clase: 'formulario-ficha hoja-seccion', novalidate: true, 'aria-labelledby': 'form-tabla-titulo' }, [
        crearElemento('h3', { id: 'form-tabla-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1', texto: titulo }),
        elemento ? crearElemento('p', { clase: 'nota', texto: `${NOMBRES_NIVEL[elemento.nivel]}. Lo ya anotado guarda el nombre con que se escribió: cambiarlo aquí no cambia lo viejo.` })
          : crearCampoNivel('tabla-nivel', '¿Dónde se agrega?', niveles),
        elemento ? null : crearCampoEspecialidad('tabla-especialidad', tipo, niveles, niveles[0]),
        elemento && tipo === 'cirugias' ? crearElemento('p', { clase: 'nota', texto: `Especialidad: ${nombreEspecialidad(elemento)}. No se cambia: si está mal, retírela y cree otra.` }) : null,
        // loop_030 (§4.6): en materiales, nombre y quién lo pone a medias; en las demás tablas el nombre va solo, a lo ancho
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'tabla-nombre', etiqueta: 'Nombre', valor: elemento ? elemento.nombre : '', ancho: tipo === 'materiales' ? 'largo' : 'completo',
            pista: tipo === 'materiales' ? 'Nombre genérico, sin marcas.' : `Hasta ${T.MAXIMO_LETRAS_NOMBRE} letras; no se repite en el hospital ni en sus listas.` }),
          tipo === 'materiales' ? crearCampo({ id: 'tabla-quien', etiqueta: 'Quién lo pone', tipo: 'select', valor: elemento ? elemento.quienPone : '',
            opcionesSelect: opcionesQuien, ayuda: { tema: 'quienPone', nombre: 'quién pone cada material' }, ancho: 'largo' }) : null,
        ]),
        crearCamposMarca(tipo, elemento, acciones),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar('tablas-cancelar-form'),
          crearBotonIconoTexto({ icono: elemento ? 'save' : 'plus', texto: elemento ? 'Guardar el cambio' : 'Agregar', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    // ---------- Carga desde CSV (decisión 5; §6 y §8 punto 8) ----------
    function crearVistaPrevia(tipo) {
      const { clasificados, ignoradas, archivo } = estado.csv;
      const cuenta = (e) => clasificados.filter((c) => c.estado === e).length;
      const validos = cuenta('seCarga');
      const columnas = T.TABLAS[tipo].columnasCsv;
      return crearElemento('div', { clase: 'vista-previa-csv' }, [
        crearElemento('h4', { id: 'csv-previa-titulo', clase: 'subtitulo-bloque', tabindex: '-1', texto: `Vista previa de «${archivo}»` }),
        crearElemento('p', { clase: 'csv-resumen', texto: `${validos} se cargan · ${cuenta('yaExiste')} ya existen · ${cuenta('conError')} con error` }),
        ignoradas.length ? crearElemento('p', { clase: 'nota', texto: `Columnas que no se usan: ${ignoradas.join(', ')}.` }) : null,
        crearElemento('div', { clase: 'tabla-ref-marco' }, [crearElemento('table', { clase: 'tabla-ref tabla-csv' }, [
          crearElemento('caption', { texto: 'Cada renglón del archivo y qué pasa con él' }),
          crearElemento('thead', {}, [crearElemento('tr', {}, ['Renglón', ...columnas, 'Resultado'].map((t) => crearElemento('th', { scope: 'col', texto: t })))]),
          crearElemento('tbody', {}, clasificados.map((c) => crearElemento('tr', {}, [
            crearElemento('th', { scope: 'row', clase: 'cifra', 'data-rotulo': 'Renglón', texto: String(c.numero) }),
            ...columnas.map((col) => crearElemento('td', { 'data-rotulo': col, texto: c.valores[col] || '' })),
            crearElemento('td', { 'data-rotulo': 'Resultado' }, [crearElemento('span', { clase: 'resultado-renglon' }, [
              ESTADO_RENGLON[c.estado].clase ? I.crearEtiqueta(ESTADO_RENGLON[c.estado].clase, ESTADO_RENGLON[c.estado].palabra)
                : crearElemento('span', { clase: 'etiqueta etiqueta-neutra', texto: ESTADO_RENGLON[c.estado].palabra }),
              c.motivo ? crearElemento('span', { clase: 'tabla-ref-detalle', texto: c.motivo }) : null,
            ])]),
          ]))),
        ])]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar('csv-cancelar'),
          crearBotonIconoTexto({
            icono: 'upload', clase: 'boton--principal',
            texto: validos === 0 ? 'Cargar (no hay renglones válidos)' : validos === 1 ? 'Cargar el renglón válido' : `Cargar los ${validos} renglones válidos`,
            atributos: { id: 'csv-confirmar', disabled: validos === 0 },
          }),
        ]),
      ]);
    }

    function crearSeccionCsv(tipo, permisos) {
      const niveles = T.listarNivelesEditables(tipo, permisos);
      const formato = CSV.armarFormatoCsv(T.TABLAS[tipo].formatoCsv);
      const columnas = formato.columnas.map((c) => c.nombre);
      const pista = `La primera fila lleva los títulos: ${columnas.join(', ')}. Hasta ${CSV.TOPE_RENGLONES} renglones y 1 MB. Guárdelo como «CSV UTF-8».`;
      return crearElemento('section', { clase: 'hoja-seccion seccion-csv', 'aria-labelledby': 'csv-titulo' }, [
        crearElemento('h3', { id: 'csv-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1' }, [`Cargar ${nombreTabla(tipo)} desde CSV`, crearBotonAyuda('csv', 'cargar desde CSV')]),
        crearCampoNivel('csv-nivel', '¿Dónde se cargan?', niveles, estado.csv.nivel),
        crearCampoEspecialidad('csv-especialidad', tipo, niveles, estado.csv.nivel || niveles[0], estado.csv.opciones && estado.csv.opciones.especialidadId),
        crearElemento('div', { clase: 'csv-ejemplo' }, [
          crearElemento('p', { clase: 'nota', id: 'csv-ejemplo-titulo', texto: `Columnas: ${columnas.join(', ')}${tipo === 'materiales' ? ' (casa comercial, hospital o paciente)' : ''}. Ejemplo:` }),
          crearElemento('pre', { clase: 'csv-ejemplo-texto', 'aria-labelledby': 'csv-ejemplo-titulo', texto: formato.ejemplo }),
          tipo === 'motivos' ? crearElemento('p', { clase: 'nota', texto: 'No hay columna de marca: cada motivo cargado nace «por confirmar».' }) : null,
        ]),
        crearCampo({ id: 'csv-archivo', etiqueta: 'Archivo CSV', tipo: 'file', pista, atributos: { accept: '.csv,text/csv' } }),
        estado.csv && estado.csv.clasificados ? crearVistaPrevia(tipo) : crearElemento('div', { clase: 'acciones-form' }, [botonCancelar('csv-cancelar')]),
      ]);
    }

    // ---------- Ayuda «?» del CSV (§12.8): columnas en orden, obligatorias, ejemplo y «Descargar plantilla» ----------
    // La lee app.js al abrir el tema «csv»: siempre de la tabla elegida y de la MISMA fuente que recibe el lector.
    const formatoDeLaTabla = () => (estado.tabla === SEGMENTO_PLANTILLAS ? P.FORMATO_CSV : T.TABLAS[estado.tabla].formatoCsv);
    const describirTituloCsv = () => `Cargar ${nombreTabla(estado.tabla)} desde CSV`;

    // Un Blob local y un enlace con «download»: ningún pedido de red; la URL se libera después.
    function descargarPlantilla(formato) {
      const url = globalThis.URL.createObjectURL(new Blob([formato.plantilla], { type: 'text/csv;charset=utf-8' }));
      const enlace = crearElemento('a', { href: url, download: formato.archivo, hidden: true });
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), ESPERA_LIBERAR_DESCARGA_MS);
      ctx.mostrarAvisoBreve(`Se descargó «${formato.archivo}».`);
    }

    function crearAyudaFormatoCsv() {
      if (estado.tabla === SEGMENTO_CIE) return [];
      const formato = CSV.armarFormatoCsv(formatoDeLaTabla());
      const boton = crearBotonIconoTexto({ icono: 'download', texto: 'Descargar plantilla', atributos: { id: 'csv-descargar', 'aria-describedby': 'csv-descargar-nota' } });
      boton.addEventListener('click', () => descargarPlantilla(formato));
      return [
        crearElemento('h3', { clase: 'ayuda-subtitulo', texto: 'Columnas, en este orden' }),
        crearElemento('ol', { clase: 'ayuda-columnas' }, formato.columnas.map((c) => crearElemento('li', {}, [
          crearElemento('code', { texto: c.nombre }), ` — ${c.obligatoria ? 'obligatoria' : 'opcional'} — ${c.explica}`]))),
        crearElemento('p', { texto: 'Todas las columnas van en la primera fila; las opcionales pueden quedar vacías. Si cambia el orden, QUIRO reconoce cada columna por su título.' }),
        crearElemento('p', { texto: 'Ejemplo (títulos y un renglón):' }),
        crearElemento('pre', { clase: 'csv-ejemplo-texto', texto: formato.ejemplo }),
        boton,
        crearElemento('p', { clase: 'nota', id: 'csv-descargar-nota', texto: `Archivo «${formato.archivo}» con solo la fila de títulos, en UTF-8.` }),
      ];
    }

    // ---------- Historial de la tabla ----------
    function crearHistorial(tipo) {
      const entradas = T.unirHistoriales(tipo, ctx.obtenerTablasHospital(), ctx.registro.tablas);
      return crearElemento('details', { clase: 'de-donde historial-tabla' }, [
        crearElemento('summary', {}, [`Cambios de esta tabla (${entradas.length})`]),
        entradas.length
          ? crearElemento('ol', { clase: 'historial' }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
            crearElemento('p', { clase: 'historial-que', texto: `${NOMBRES_NIVEL[e.nivel]}: ${e.que}` }),
            crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
          ])))
          : crearElemento('p', { clase: 'nota', texto: 'Todavía no hay cambios: es la tabla de fábrica.' }),
      ]);
    }

    // ---------- Propuestos por el equipo (paso 4; §8, punto 9) ----------
    function crearSeccionPropuestos(permisos) {
      const pendientes = M.listarPropuestosPendientes(ctx.registro.pacientes);
      const resuelve = permisos.resolverPropuesto;
      return crearElemento('section', { clase: 'propuestos', 'aria-labelledby': 'tablas-propuestos-titulo' }, [
        crearElemento('h3', { clase: 'subtitulo-bloque', id: 'tablas-propuestos-titulo', tabindex: '-1', texto: `Propuestos por el equipo (${pendientes.length})` }),
        pendientes.length === 0
          ? crearElemento('p', { clase: 'nota', texto: 'No hay materiales propuestos. Si falta uno, quien arma la hoja lo escribe ahí y queda aquí hasta que el titular lo acepte o lo rechace.' })
          : crearElemento('ul', { clase: 'propuestos-lista' }, pendientes.map((x) => crearElemento('li', { clase: 'propuesto', 'data-propuesto': `${x.pacienteId}:${x.renglonId}` }, [
            crearElemento('p', { clase: 'propuesto-que' }, [crearElemento('strong', { texto: x.nombre }), ` · en la hoja de ${x.pacienteNombre}`]),
            crearElemento('p', { clase: 'historial-firma', texto: `Lo propuso ${ctx.describirFirma(x.propuestaPor)}` }),
            resuelve ? crearElemento('div', { clase: 'acciones-fila' }, [
              crearBotonIconoTexto({ icono: 'check', texto: 'Aceptar en la tabla', textoOculto: `: «${x.nombre}» (${x.pacienteNombre})`,
                atributos: { 'data-propuesto-aceptar': x.renglonId, 'data-paciente': x.pacienteId } }),
              crearBotonIconoTexto({ icono: 'x', texto: 'Rechazar', textoOculto: `: «${x.nombre}» (${x.pacienteNombre})`,
                atributos: { 'data-propuesto-rechazar': x.renglonId, 'data-paciente': x.pacienteId } }),
            ]) : null,
          ]))),
        pendientes.length && !resuelve ? crearElemento('p', { clase: 'nota', texto: `Los acepta o los rechaza ${nombreTitular()}.` }) : null,
      ]);
    }

    function resolverPropuesto(resultado) {
      if (resultado.error) {
        ctx.mostrarAvisoBreve(resultado.error);
        return;
      }
      pintar('#tablas-propuestos-titulo');
      ctx.mostrarAvisoBreve(resultado.aviso);
    }

    function crearSeccionTabla(tipo, permisos) {
      const visibles = obtenerVisibles(tipo);
      const elementos = T.filtrarPorEstado(visibles, estado.filtro);
      const deLaLista = visibles.filter((e) => e.nivel === 'lista').length;
      const delHospital = visibles.length - deLaLista;
      return crearElemento('section', { clase: 'hoja-seccion seccion-tabla', 'aria-labelledby': 'tablas-titulo' }, [
        crearElemento('h2', { id: 'tablas-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1' }, [T.TABLAS[tipo].titulo, crearBotonAyuda(tipo === 'motivos' ? 'causas' : 'tablas', tipo === 'motivos' ? 'motivos de suspensión' : 'tablas de referencia')]),
        tipo === 'motivos' ? crearElemento('p', { clase: 'nota', texto: 'Solo del hospital: de su marca sale la Medición. Retirar un motivo no cambia lo ya medido.' }) : null,
        tipo !== 'motivos' && deLaLista === 0 ? crearElemento('p', { clase: 'nota', texto: `Esta lista no tiene ${PROPIOS[tipo]}: usa los ${delHospital} del hospital.` }) : null,
        crearBarra(tipo, permisos, visibles),
        estado.form ? crearForm(tipo, permisos) : null,
        estado.csv ? crearSeccionCsv(tipo, permisos) : null,
        tipo === 'materiales' ? crearSeccionPropuestos(permisos) : null,
        crearElemento('div', { clase: 'tabla-ref-marco' }, crearTabla(tipo, elementos, permisos)),
        crearHistorial(tipo),
      ]);
    }

    // ---------- CIE-10: solo lectura (decisión 6) ----------
    function crearVersionCie(permisos) {
      const enUso = ctx.obtenerTablasHospital().versionCie;
      if (permisos.editarHospital) {
        const grupo = crearGrupoOpciones({ id: 'cie-version', leyenda: 'Versión del CIE en este hospital', tipo: 'radio', valor: enUso,
          opciones: Object.entries(T.VERSIONES_CIE).map(([valor, v]) => ({ valor, texto: v.elegible ? v.nombre : `${v.nombre} (${v.nota})` })) });
        Object.values(T.VERSIONES_CIE).forEach((v, i) => { if (!v.elegible) grupo.querySelectorAll('input')[i].disabled = true; });
        return grupo;
      }
      return crearElemento('dl', { clase: 'datos' }, Object.entries(T.VERSIONES_CIE).flatMap(([valor, v]) => [
        crearElemento('dt', { texto: v.nombre }), crearElemento('dd', { texto: valor === enUso ? 'en uso en este hospital' : v.nota || 'disponible' })]));
    }

    function crearFilasCie() {
      const muestra = D.MUESTRA_CIE10;
      const filas = estado.busquedaCie.trim() === '' ? muestra : CIE.buscarCie(estado.busquedaCie, muestra, muestra.length).resultados;
      return filas.map((c) => crearElemento('tr', {}, [crearElemento('th', { scope: 'row', 'data-rotulo': 'Código', texto: c.codigo }), crearElemento('td', { 'data-rotulo': 'Descripción', texto: c.descripcion })]));
    }

    function describirBusquedaCie() {
      const texto = estado.busquedaCie.trim();
      if (texto === '') return `${D.MUESTRA_CIE10.length} códigos en la muestra.`;
      const { total } = CIE.buscarCie(texto, D.MUESTRA_CIE10, D.MUESTRA_CIE10.length);
      return total === 0 ? CIE.describirAnuncio(0, 0, texto) : `${total === 1 ? '1 código' : `${total} códigos`} con «${CIE.acortarConsulta(texto)}».`;
    }

    function crearSeccionCie(permisos) {
      return crearElemento('section', { clase: 'hoja-seccion seccion-tabla', 'aria-labelledby': 'tablas-titulo' }, [
        crearElemento('h2', { id: 'tablas-titulo', clase: 'hoja-seccion-titulo', tabindex: '-1' }, ['CIE-10 (muestra)', crearBotonAyuda('cie', 'códigos CIE')]),
        crearAvisoInfo([crearElemento('strong', { texto: `${D.ROTULO_MUESTRA_CIE10}. ` }), 'La tabla la mantiene QUIRO: aquí se mira, no se edita.']),
        crearVersionCie(permisos),
        crearCampo({ id: 'cie-buscar', etiqueta: 'Buscar en la muestra', tipo: 'search', valor: estado.busquedaCie, opcional: true, pista: 'Por palabras o por código (s820 encuentra S82.0), sin tildes ni mayúsculas.' }),
        crearElemento('p', { clase: 'nota', id: 'cie-resultado', role: 'status', texto: describirBusquedaCie() }),
        crearElemento('div', { clase: 'tabla-ref-marco' }, [crearElemento('table', { clase: 'tabla-ref tabla-cie' }, [
          crearElemento('caption', { texto: 'Muestra CIE-10 de traumatología' }),
          crearElemento('thead', {}, [crearElemento('tr', {}, ['Código', 'Descripción'].map((t) => crearElemento('th', { scope: 'col', texto: t })))]),
          crearElemento('tbody', { id: 'cie-filas' }, crearFilasCie()),
        ])]),
      ]);
    }

    // ---------- Lo que pinta vista_ajustes.js en su segmento ----------
    function crearVista() {
      const permisos = obtenerPermisos();
      return [
        crearAvisoInfo([crearElemento('strong', { texto: 'Las tablas dan las opciones de los desplegables. ' }),
          'Lo del hospital lo ven todas sus listas; lo de la lista, solo esta. ', describirQuePuede(permisos), crearBotonAyuda('tablas', 'tablas de referencia')], { id: 'tablas-aviso' }),
        crearInterruptor(),
        crearSegmentoTablas(),
        crearSeccionElegida(permisos),
      ].filter(Boolean);
    }

    function crearSeccionElegida(permisos) {
      if (estado.tabla === SEGMENTO_CIE) return crearSeccionCie(permisos);
      if (estado.tabla === SEGMENTO_PLANTILLAS) return plantillas.crearSeccion(permisos);
      return crearSeccionTabla(estado.tabla, permisos);
    }

    function pintar(enfocar) {
      ctx.ajustes.pintar(enfocar);
      sincronizarPlazoConPantalla();
    }

    // ---------- Acciones ----------
    function elegirTabla(tipo) {
      if (!SEGMENTOS.includes(tipo)) return;
      olvidarDeshacer();
      // La ayuda del CSV habla de la tabla elegida: si estaba abierta, se cierra (su «?» desaparece con la sección)
      if (ctx.vista.ayudaAbierta === 'csv') ctx.cerrarAyuda(false);
      plantillas.cerrarAbierto();
      Object.assign(estado, { tabla: tipo, form: null, csv: null });
      pintar(`[data-tabla-ver="${tipo}"]`);
    }

    function elegirFiltro(filtro) {
      if (!Object.hasOwn(T.FILTROS_ESTADO, filtro)) return;
      estado.filtro = filtro;
      pintar(`[data-tabla-filtro="${filtro}"]`);
    }

    function alternarGestion() {
      if (!puedeGestionar()) return;
      olvidarDeshacer();
      plantillas.cerrarAbierto();
      Object.assign(estado, { gestion: !estado.gestion, form: null, csv: null });
      pintar('#tablas-gestion');
      ctx.mostrarAvisoBreve(estado.gestion ? 'Gestiona como el hospital: edita lo del hospital.' : 'Volvió a mirar como el tratante titular de la lista.');
    }

    function abrirForm(modo, id) {
      olvidarDeshacer();
      Object.assign(estado, { form: { modo, id: id || null }, csv: null });
      pintar('#tabla-nombre');
    }

    function cerrarForm() {
      const previo = estado.form;
      estado.form = null;
      pintar(previo && previo.modo === 'modificar' ? `[data-tabla-modificar="${previo.id}"]` : '#tablas-agregar');
    }

    function leerNivel(idGrupo, tipo) {
      const elegido = $(idGrupo) ? I.leerOpcionElegida(idGrupo) : '';
      return elegido || T.listarNivelesEditables(tipo, obtenerPermisos())[0];
    }

    // El grupo «Especialidad» de cirugías se ve solo con el nivel hospital elegido.
    function mostrarEspecialidadSegunNivel(idNivel, idEspecialidad) {
      const grupo = $(idEspecialidad);
      if (grupo) grupo.hidden = leerNivel(idNivel, estado.tabla) !== 'hospital';
    }

    function mostrarErrores(errores) {
      const ids = { nombre: 'tabla-nombre', quienPone: 'tabla-quien', marca: 'tabla-marca', especialidadId: 'tabla-especialidad' };
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) $(ids[primero]).focus();
    }

    function leerDatosForm(tipo) {
      const datos = { nombre: $('tabla-nombre').value.trim() };
      if (tipo === 'materiales') datos.quienPone = $('tabla-quien').value;
      if ($('tabla-marca')) datos.marca = I.leerOpcionElegida('tabla-marca');
      if ($('tabla-especialidad') && !$('tabla-especialidad').hidden) datos.especialidadId = I.leerOpcionElegida('tabla-especialidad');
      return datos;
    }

    function guardarForm() {
      const tipo = estado.tabla;
      const datos = leerDatosForm(tipo);
      if (estado.form.modo === 'agregar') agregar(tipo, datos);
      else modificar(tipo, datos);
    }

    function agregar(tipo, datos) {
      const nivel = leerNivel('tabla-nivel', tipo);
      const opciones = opcionesDeAlta(tipo, nivel);
      const errores = T.validarElemento(tipo, datos, ctx.obtenerChoques(tipo, nivel), undefined, opciones);
      if (errores) {
        mostrarErrores(errores);
        return;
      }
      const { tabla, elemento } = T.agregarElemento(tablaDeNivel(tipo, nivel), tipo, nivelIdDe(nivel), datos, crearFirma(), 'manual', opciones);
      ctx.registrarCambioTabla(tipo, nivel, tabla);
      Object.assign(estado, { form: null, filtro: estado.filtro === 'retirados' ? 'activos' : estado.filtro });
      pintar(`[data-elemento="${elemento.id}"] [data-tabla-modificar]`);
      ctx.mostrarAvisoBreve(`Se agregó «${elemento.nombre}» ${nivel === 'hospital' ? 'al hospital' : 'a esta lista'}.`);
    }

    function modificar(tipo, datos) {
      const elemento = T.buscarElemento(obtenerVisibles(tipo), estado.form.id);
      const errores = T.validarElemento(tipo, datos, ctx.obtenerChoques(tipo, elemento.nivel), elemento.id);
      if (errores) {
        mostrarErrores(errores);
        return;
      }
      const cambia = datos.nombre !== elemento.nombre || (tipo === 'materiales' && datos.quienPone !== elemento.quienPone) || (datos.marca !== undefined && datos.marca !== elemento.marca);
      if (!cambia) {
        mostrarErrores({ nombre: 'No cambió nada: cámbielo o cancele.' });
        return;
      }
      const tabla = T.modificarElemento(tablaDeNivel(tipo, elemento.nivel), tipo, elemento.id, datos, crearFirma(), ctx.contarUsos(tipo, elemento));
      ctx.registrarCambioTabla(tipo, elemento.nivel, tabla);
      estado.form = null;
      pintar(`[data-tabla-modificar="${elemento.id}"]`);
      ctx.mostrarAvisoBreve(`Se guardó el cambio de «${datos.nombre}». Lo ya anotado no cambia.`);
    }

    function pedirRetirar(id) {
      const tipo = estado.tabla;
      const elemento = T.buscarElemento(obtenerVisibles(tipo), id);
      const usos = ctx.contarUsos(tipo, elemento);
      olvidarDeshacer();
      ctx.pedirConfirmacion({
        titulo: `¿Retirar «${elemento.nombre}»?`,
        texto: `${T.describirUsos(tipo, usos)} Retirado, no se ofrece para lo nuevo y sigue visible con su marca en lo viejo. Se puede reactivar.`,
        detalle: [`${T.TABLAS[tipo].titulo} · ${NOMBRES_NIVEL[elemento.nivel]}`, 'No se borra nada: queda en «Cambios de esta tabla».'],
        accion: 'Retirar',
        alConfirmar: () => {
          ctx.registrarCambioTabla(tipo, elemento.nivel, T.retirarElemento(tablaDeNivel(tipo, elemento.nivel), id, crearFirma()));
          estado.form = null;
          pintar();
          ctx.mostrarAvisoBreve(`Se retiró «${elemento.nombre}». Está en «Retirados» y se puede reactivar.`);
          return $('tablas-titulo');
        },
      });
    }

    function reactivar(id) {
      const tipo = estado.tabla;
      const elemento = T.buscarElemento(obtenerVisibles(tipo), id);
      olvidarDeshacer();
      ctx.registrarCambioTabla(tipo, elemento.nivel, T.reactivarElemento(tablaDeNivel(tipo, elemento.nivel), id, crearFirma()));
      estado.form = null;
      pintar();
      const destino = document.querySelector(`[data-tabla-retirar="${id}"]`) || $('tablas-titulo');
      destino.focus();
      ctx.mostrarAvisoBreve(`Se reactivó «${elemento.nombre}»: se ofrece otra vez para lo nuevo.`);
    }

    // ---------- Borrar lo nunca usado y deshacer (regla del tacho de MASTER, loop_019) ----------
    function detenerCuenta() {
      globalThis.clearTimeout(temporizadorDeshacer);
      temporizadorDeshacer = null;
    }

    function empezarCuenta() {
      detenerCuenta();
      temporizadorDeshacer = globalThis.setTimeout(vencerDeshacer, M.DURACION_DESHACER_MS);
    }

    function olvidarDeshacer() {
      detenerCuenta();
      plazoDeshacer = M.crearPlazoDeshacer();
      estado.deshacer = null;
    }

    function actualizarPlazo(presencia) {
      if (!estado.deshacer) return;
      const r = M.actualizarPlazoDeshacer(plazoDeshacer, presencia);
      plazoDeshacer = r.plazo;
      if (r.accion === 'pausar') detenerCuenta();
      if (r.accion === 'reanudar') empezarCuenta();
    }

    const estaEnAviso = (nodo) => Boolean(nodo && typeof nodo.closest === 'function' && nodo.closest('#tablas-aviso-borrado'));

    function sincronizarPlazoConPantalla() {
      const aviso = $('tablas-aviso-borrado');
      if (!aviso) return;
      actualizarPlazo({ focoDentro: aviso.contains(document.activeElement), punteroDentro: aviso.matches(':hover') });
    }

    // Al vencer se quita solo el aviso: la tabla no se redibuja y el foco no se mueve, salvo que estuviera dentro.
    function vencerDeshacer() {
      const posicion = estado.deshacer ? estado.deshacer.posicion : 0;
      olvidarDeshacer();
      const aviso = $('tablas-aviso-borrado');
      if (!aviso) return;
      const teniaFoco = aviso.contains(document.activeElement);
      const cuerpo = aviso.parentElement;
      aviso.remove();
      if (cuerpo.children.length === 0) $('tablas-tabla').replaceWith(crearElemento('p', { clase: 'texto-bloque', id: 'tablas-vacia', texto: describirVacio() }));
      if (!teniaFoco) return;
      const filas = document.querySelectorAll('#tablas-tabla tbody tr[data-elemento]');
      const lugar = M.elegirFocoTrasCerrarAviso(posicion, filas.length);
      const destino = lugar === null ? null : filas[lugar].querySelector('button');
      (destino || $('tablas-titulo')).focus();
    }

    function borrar(id) {
      const tipo = estado.tabla;
      const visibles = T.filtrarPorEstado(obtenerVisibles(tipo), estado.filtro);
      const elemento = T.buscarElemento(visibles, id);
      const { tabla, quitado } = T.borrarElemento(tablaDeNivel(tipo, elemento.nivel), id, ctx.contarUsos(tipo, elemento), crearFirma());
      olvidarDeshacer();
      ctx.registrarCambioTabla(tipo, elemento.nivel, tabla);
      Object.assign(estado, { form: null, deshacer: { tipo, nivel: elemento.nivel, quitado, posicion: visibles.findIndex((e) => e.id === id) } });
      empezarCuenta();
      pintar('#tablas-deshacer');
    }

    function deshacerBorrar() {
      const pendiente = estado.deshacer;
      if (!pendiente) return;
      const tabla = T.deshacerBorrar(tablaDeNivel(pendiente.tipo, pendiente.nivel), pendiente.quitado, crearFirma());
      olvidarDeshacer();
      ctx.registrarCambioTabla(pendiente.tipo, pendiente.nivel, tabla);
      pintar(`[data-tabla-borrar="${pendiente.quitado.elemento.id}"]`);
      ctx.mostrarAvisoBreve(`«${pendiente.quitado.elemento.nombre}» volvió a la tabla.`);
    }

    // ---------- CSV: leer, clasificar y confirmar ----------
    function abrirCsv() {
      olvidarDeshacer();
      Object.assign(estado, { form: null, csv: { nivel: null, opciones: null, archivo: '', error: null, renglones: null, ignoradas: [], clasificados: null } });
      pintar('#csv-archivo');
    }

    // La especialidad elegida en pantalla para las cirugías del hospital (el CSV de cirugías no la trae).
    const leerOpcionesCsv = (tipo, nivel) => {
      const opciones = opcionesDeAlta(tipo, nivel);
      return opciones ? Object.assign({ especialidadId: I.leerOpcionElegida('csv-especialidad') || especialidadDeLaLista() }, opciones) : undefined;
    };

    function clasificar() {
      const tipo = estado.tabla;
      const nivel = leerNivel('csv-nivel', tipo);
      estado.csv.nivel = nivel;
      estado.csv.opciones = leerOpcionesCsv(tipo, nivel);
      estado.csv.clasificados = estado.csv.renglones ? T.clasificarRenglonesCsv(tipo, estado.csv.renglones, ctx.obtenerChoques(tipo, nivel), estado.csv.opciones) : null;
    }

    function mostrarErrorCsv(nombre, error) {
      Object.assign(estado.csv, { archivo: nombre, error, renglones: null, ignoradas: [], clasificados: null });
      pintar('#csv-archivo');
      mostrarErrorCampo('csv-archivo', `«${nombre}»: ${error}`);
    }

    async function leerArchivo(control) {
      const archivo = control.files && control.files[0];
      if (!archivo) return;
      const nivel = leerNivel('csv-nivel', estado.tabla);
      const error = CSV.validarArchivo({ nombre: archivo.name, tamano: archivo.size });
      estado.csv.nivel = nivel;
      if (error) {
        mostrarErrorCsv(archivo.name, error);
        return;
      }
      const lectura = CSV.leerCsv(await archivo.text(), T.TABLAS[estado.tabla].columnasCsv);
      if (!estado.csv) return; // se canceló mientras se leía
      if (!lectura.ok) {
        mostrarErrorCsv(archivo.name, lectura.error);
        return;
      }
      Object.assign(estado.csv, { archivo: archivo.name, error: null, renglones: lectura.renglones, ignoradas: lectura.ignoradas });
      clasificar();
      pintar('#csv-previa-titulo');
    }

    // Con otro nivel cambian los choques (y si se pide la especialidad): la vista previa se vuelve a clasificar.
    function cambiarNivelCsv() {
      mostrarEspecialidadSegunNivel('csv-nivel', 'csv-especialidad');
      clasificar();
      if (estado.csv.clasificados) pintar(`#csv-nivel input[value="${estado.csv.nivel}"]`);
    }

    function cambiarEspecialidadCsv() {
      const elegida = I.leerOpcionElegida('csv-especialidad');
      clasificar();
      if (estado.csv.clasificados) pintar(`#csv-especialidad input[value="${elegida}"]`);
    }

    function confirmarCsv() {
      const tipo = estado.tabla;
      const { nivel, clasificados, opciones } = estado.csv;
      const { tabla, cargados } = T.confirmarCarga(tablaDeNivel(tipo, nivel), tipo, nivelIdDe(nivel), clasificados, crearFirma(), opciones);
      ctx.registrarCambioTabla(tipo, nivel, tabla);
      Object.assign(estado, { csv: null, filtro: 'activos' });
      pintar('#tablas-titulo');
      ctx.mostrarAvisoBreve(`Se ${cargados === 1 ? 'cargó 1 renglón' : `cargaron ${cargados} renglones`} en ${nombreTabla(tipo)} ${nivel === 'hospital' ? 'del hospital' : 'de esta lista'}.`);
    }

    function cancelarCsv() {
      estado.csv = null;
      pintar('#tablas-csv');
    }

    function buscarEnCie(texto) {
      estado.busquedaCie = texto;
      $('cie-filas').replaceChildren(...crearFilasCie());
      $('cie-resultado').textContent = describirBusquedaCie();
    }

    // ---------- Eventos (en la página de Ajustes; solo atienden lo de esta sección) ----------
    const ACCIONES_POR_ID = Object.freeze({
      'tablas-gestion': alternarGestion,
      'tablas-agregar': () => (estado.form && estado.form.modo === 'agregar' ? cerrarForm() : abrirForm('agregar')),
      'tablas-cancelar-form': cerrarForm,
      'tablas-csv': () => (estado.csv ? cancelarCsv() : abrirCsv()),
      'csv-cancelar': cancelarCsv,
      'csv-confirmar': confirmarCsv,
      'tablas-deshacer': deshacerBorrar,
    });

    function atenderClic(objetivo) {
      const d = objetivo.dataset;
      if (estado.tabla === SEGMENTO_PLANTILLAS && plantillas.atenderClic(objetivo)) return;
      if (Object.hasOwn(ACCIONES_POR_ID, objetivo.id)) ACCIONES_POR_ID[objetivo.id]();
      else if (d.tablaVer) elegirTabla(d.tablaVer);
      else if (d.tablaFiltro) elegirFiltro(d.tablaFiltro);
      else if (d.tablaModificar) abrirForm('modificar', d.tablaModificar);
      else if (d.tablaRetirar) pedirRetirar(d.tablaRetirar);
      else if (d.tablaReactivar) reactivar(d.tablaReactivar);
      else if (d.tablaBorrar) borrar(d.tablaBorrar);
      else if (d.propuestoAceptar) resolverPropuesto(ctx.materiales.aceptarPropuesto(d.paciente, d.propuestoAceptar));
      else if (d.propuestoRechazar) resolverPropuesto(ctx.materiales.rechazarPropuesto(d.paciente, d.propuestoRechazar));
    }

    function conectarEventos() {
      const pantalla = $('pantalla-ajustes');
      pantalla.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button');
        if (objetivo && !objetivo.disabled) atenderClic(objetivo);
      });
      pantalla.addEventListener('submit', (evento) => {
        if (evento.target.id === 'form-plantilla-hospital') {
          evento.preventDefault();
          plantillas.atenderEnvio(evento.target);
          return;
        }
        if (evento.target.id !== 'form-tabla') return;
        evento.preventDefault();
        guardarForm();
      });
      pantalla.addEventListener('change', (evento) => {
        if (estado.tabla === SEGMENTO_PLANTILLAS && plantillas.atenderCambio(evento.target)) return;
        if (evento.target.id === 'csv-archivo') leerArchivo(evento.target);
        else if (evento.target.name === 'csv-nivel' && estado.csv) cambiarNivelCsv();
        else if (evento.target.name === 'csv-especialidad' && estado.csv) cambiarEspecialidadCsv();
        else if (evento.target.name === 'tabla-nivel') mostrarEspecialidadSegunNivel('tabla-nivel', 'tabla-especialidad');
      });
      pantalla.addEventListener('input', (evento) => {
        if (estado.tabla === SEGMENTO_PLANTILLAS && plantillas.atenderEntrada(evento.target)) return;
        if (evento.target.id === 'cie-buscar') buscarEnCie(evento.target.value);
      });
      // El aviso «Deshacer» no vence con el foco o el puntero dentro (WCAG 2.2.1; regla pura de materiales.js).
      pantalla.addEventListener('focusin', (evento) => actualizarPlazo({ focoDentro: estaEnAviso(evento.target), punteroDentro: plazoDeshacer.punteroDentro }));
      pantalla.addEventListener('focusout', (evento) => actualizarPlazo({ focoDentro: estaEnAviso(evento.relatedTarget), punteroDentro: plazoDeshacer.punteroDentro }));
      pantalla.addEventListener('pointerover', (evento) => actualizarPlazo({ focoDentro: plazoDeshacer.focoDentro, punteroDentro: estaEnAviso(evento.target) }));
      pantalla.addEventListener('pointerout', (evento) => actualizarPlazo({ focoDentro: plazoDeshacer.focoDentro, punteroDentro: estaEnAviso(evento.relatedTarget) }));
    }

    // Atajo de URL (?ver=tablas&tabla=…&estado=…&gestion=1#ajustes) para revisar sin clics.
    function aplicarAtajo(opciones) {
      const o = opciones || {};
      if (SEGMENTOS.includes(o.tabla)) estado.tabla = o.tabla;
      if (o.filtro && Object.hasOwn(T.FILTROS_ESTADO, o.filtro)) estado.filtro = o.filtro;
      if (o.gestion && puedeGestionar()) estado.gestion = true;
      pintar();
    }

    // Al cambiar de lista, de papel o reiniciar: el interruptor se apaga y lo abierto se cierra.
    function reiniciar() {
      olvidarDeshacer();
      plantillas.reiniciar();
      Object.assign(estado, { gestion: false, form: null, csv: null, busquedaCie: '' });
    }

    // loop_032 (§0 L4): Ajustes pinta el mismo interruptor, lee el mismo modo y firma con la misma regla.
    return Object.freeze({ crearVista, conectarEventos, aplicarAtajo, reiniciar, crearAyudaFormatoCsv, describirTituloCsv, estaGestionando, crearInterruptor, crearFirma });
  }

  raiz.QuiroVistaTablas = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
