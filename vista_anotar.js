'use strict';
// Vista «Anotar paciente» (paso 1; decisiones 2 a 7 de loop_016): formulario, tipo de cirugía local,
// repetido por cédula, errores junto al campo y resumen, y guardado.
// loop_022 (decisión 10): las cirugías salen de la tabla de referencia (hospital, luego «De esta lista»); lo retirado no
// se ofrece. El tratante titular agrega un tipo local a la tabla de la lista; los demás escriben la cirugía a mano para
// ese paciente (queda como texto del paciente, sin vínculo, y no entra a la tabla). Se guarda el texto y su cirugiaId.
// loop_022, paso 4 (decisión 6; §8): «Código CIE-10 (opcional)» junto a «Diagnóstico», con el buscador (combobox) por
// palabras o por código; se guarda paciente.cie = { codigo, version } o null. El borrador guarda lo escrito (cieEscrito) y lo
// elegido (cieCodigo), los dos como texto, para que «hayAlgoEscrito» y volver a la pantalla sigan funcionando.
// loop_022, paso 5b (H2 y H3 de la revisión): «refrescar» la vuelve a dibujar con las tablas y el papel vigentes cada vez
// que se muestra, sin perder el borrador; lo elegido que se retiró sale del borrador con aviso.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAnotar).

(function iniciarVistaAnotar(raiz) {
  const ID_CAMPO_PACIENTE = Object.freeze({ nombre: 'pac-nombre', cedula: 'pac-cedula', edad: 'pac-edad', diagnostico: 'pac-diagnostico', cirugia: 'pac-cirugia' });
  const ID_CAMPO_CIE = 'pac-cie';
  const ID_CAMPO_LADO = 'pac-lado';
  // loop_027 (§4.2): los teléfonos van al final del orden (son los últimos campos con error posible de la pantalla).
  // loop_029 (§5): «Lado» va justo después de «Cirugía», en la pantalla, en el foco y en el resumen de errores.
  const ORDEN_CAMPOS = Object.freeze(['pac-nombre', 'pac-cedula', 'pac-edad', 'pac-diagnostico', ID_CAMPO_CIE, 'pac-cirugia', ID_CAMPO_LADO, 'pac-telefono',
    'pac-telefono-familiar']);
  const ID_CAMPO_CONTACTO = Object.freeze({ telefono: 'pac-telefono', telefonoFamiliar: 'pac-telefono-familiar' });

  function crear(ctx) {
    const { R, D, AJ, I, HOY, vista, nodos, $ } = ctx;
    const { crearElemento, crearCampo, crearBotonIconoTexto, crearBotonAyuda, mostrarErrorCampo } = I;

    const crearBorrador = () => ({ nombre: '', cedula: '', edad: '', diagnostico: '', cieEscrito: '', cieCodigo: '', cirugia: '', lado: '', observaciones: '',
      telefono: '', telefonoFamiliar: '', alergias: '' });

    const { T, CIE } = ctx;
    const obtenerCirugias = () => ctx.obtenerTablas('cirugias');
    const nombreTitular = () => ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId);
    // ¿Quien mira edita la tabla de la lista? (solo el tratante titular: decisión 2; §4 de la design note)
    const puedeAgregarALaTabla = () => T.calcularPermisosTablas(ctx.obtenerQuien(), { nombreTitular: nombreTitular() }).editarLista;

    function crearOpcionesCirugia() {
      const ofrecibles = T.listarOfrecibles(obtenerCirugias());
      const opcion = (e) => crearElemento('option', { value: e.nombre, texto: e.nivel === 'lista' ? `${e.nombre} (local)` : e.nombre });
      const deNivel = (nivel) => ofrecibles.filter((e) => e.nivel === nivel);
      const opciones = [crearElemento('option', { value: '', texto: 'Elija la cirugía' }),
        crearElemento('optgroup', { label: `Del hospital (${D.CONTEXTO.servicio.toLowerCase()})` }, deNivel('hospital').map(opcion))];
      if (deNivel('lista').length > 0) opciones.push(crearElemento('optgroup', { label: 'De esta lista' }, deNivel('lista').map(opcion)));
      // Una cirugía escrita a mano para este paciente (sin vínculo con la tabla) se ofrece mientras siga en el borrador.
      const escrita = vista.borradorAnotar ? vista.borradorAnotar.cirugia : '';
      if (escrita && !T.buscarPorNombre(ofrecibles, escrita)) {
        opciones.push(crearElemento('optgroup', { label: 'Escrita a mano para este paciente' }, [crearElemento('option', { value: escrita, texto: escrita })]));
      }
      return opciones;
    }

    function crearZonaTipoLocal() {
      const titular = puedeAgregarALaTabla();
      // loop_029 (§5): si la lista usa el lado, lo escrito no lo trae (D-L6)
      const sinLado = R.usaLado(AJ) ? ' Sin el lado: el lado se elige aparte.' : '';
      // El botón va en su propia celda (a lo ancho de la rejilla) para que conserve su ancho natural, a la izquierda.
      return [
        crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'plus', texto: titular ? 'Agregar tipo local' : 'Escribir otra cirugía',
          atributos: { id: 'boton-tipo-local', 'aria-expanded': 'false', 'aria-controls': 'tipo-local-zona' } })]),
        crearElemento('div', { clase: 'tipo-local', id: 'tipo-local-zona', hidden: true }, [
          titular
            ? crearCampo({ id: 'tipo-local', etiqueta: 'Nombre del tipo local', pista: `Se agrega a la tabla de cirugías de esta lista, marcado «local». Lo del hospital no cambia.${sinLado}` })
            : crearCampo({ id: 'tipo-local', etiqueta: 'Cirugía de este paciente', pista: `Queda solo en este paciente: no entra a la tabla. Para que se ofrezca a todos, pídale a ${nombreTitular()} que la agregue.${sinLado}` }),
          crearElemento('div', { clase: 'acciones-form' }, [
            crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'boton-cancelar-tipo', texto: 'Cancelar' }),
            crearBotonIconoTexto({ icono: 'check', texto: titular ? 'Agregar a la lista' : 'Usar para este paciente', clase: 'boton--principal', atributos: { id: 'boton-agregar-tipo' } }),
          ]),
        ]),
      ];
    }

    // ---------- Código CIE (combobox; §7 de la design note) ----------
    const nombreVersionCie = () => T.VERSIONES_CIE[ctx.obtenerTablasHospital().versionCie].nombre;

    const buscarEnMuestraCie = (texto) => CIE.armarOpcionesCie(texto, D.MUESTRA_CIE10);

    function crearElegidoCie(codigo) {
      const elegido = codigo ? CIE.describirCie(codigo, D.MUESTRA_CIE10) : null;
      return elegido
        ? [crearElemento('span', { texto: 'Elegido: ' }), crearElemento('strong', { texto: elegido.codigo }), ` · ${elegido.descripcion}`,
          crearBotonIconoTexto({ icono: 'x', texto: 'Quitar el código', textoOculto: ` ${elegido.codigo}`, atributos: { id: 'pac-cie-quitar' } })]
        : [];
    }

    function pintarElegidoCie() {
      const nodo = $('pac-cie-elegido');
      const hijos = crearElegidoCie(vista.borradorAnotar.cieCodigo);
      nodo.replaceChildren(...hijos);
      nodo.hidden = hijos.length === 0;
    }

    const revisarSiYaSeMostro = () => {
      const f = vista.formularios.anotar;
      if (f.tocados.has(ID_CAMPO_CIE) || f.enviado) pintarErrores(validar().errores);
    };

    function crearCampoCie(b) {
      return I.crearCombobox({
        id: ID_CAMPO_CIE, etiqueta: `Código ${nombreVersionCie()} del diagnóstico`, opcional: true, valor: b.cieEscrito, ancho: 'largo',
        pista: `Busque por palabras o por código (s820 encuentra S82.0). ${D.ROTULO_MUESTRA_CIE10}.`,
        atributos: { 'data-dato': 'cieEscrito' },
        despues: [crearElemento('p', { clase: 'combobox-elegido', id: 'pac-cie-elegido', hidden: !b.cieCodigo }, crearElegidoCie(b.cieCodigo))],
        buscar: buscarEnMuestraCie,
        // Escribir después de elegir borra la elección (§7).
        alEscribir: (texto) => {
          vista.borradorAnotar.cieEscrito = texto;
          if (vista.borradorAnotar.cieCodigo) {
            vista.borradorAnotar.cieCodigo = '';
            pintarElegidoCie();
          }
        },
        alElegir: (c) => {
          Object.assign(vista.borradorAnotar, { cieEscrito: c.codigo, cieCodigo: c.codigo });
          vista.formularios.anotar.editados.add(ID_CAMPO_CIE);
          pintarElegidoCie();
          revisarSiYaSeMostro();
        },
      });
    }

    function quitarCie() {
      Object.assign(vista.borradorAnotar, { cieEscrito: '', cieCodigo: '' });
      $(ID_CAMPO_CIE).value = '';
      pintarElegidoCie();
      revisarSiYaSeMostro();
      $(ID_CAMPO_CIE).focus();
      ctx.mostrarAvisoBreve('Se quitó el código. Es opcional: puede dejarlo vacío.');
    }

    // loop_029 (§5): obligatorio y sin valor por defecto; a la derecha de «Cirugía» (el recuadro que marcó el dueño).
    // loop_030 (§4.1): en la rejilla compacta baja entero, debajo de «Cirugía» (a medias dejaría medio renglón vacío).
    function crearCampoLado(b) {
      const opciones = [crearElemento('option', { value: '', texto: 'Elija el lado' }),
        ...R.LADOS.map((lado) => crearElemento('option', { value: lado, texto: lado }))];
      return crearCampo({ id: ID_CAMPO_LADO, etiqueta: 'Lado', tipo: 'select', valor: b.lado, opcionesSelect: opciones,
        pista: 'Derecho, izquierdo o bilateral. Si la cirugía no tiene lado, elija «No aplica».', ayuda: { tema: 'lado', nombre: 'lado de la cirugía' },
        atributos: { 'data-dato': 'lado' }, ancho: 'medio', enCompacto: 'entero' });
    }

    // Sin el lado, «Cirugía» cierra sola su renglón (loop_030, §4.1).
    function crearCamposCirugiaYLado(b) {
      const cirugia = crearCampo({ id: 'pac-cirugia', etiqueta: 'Cirugía', tipo: 'select', valor: b.cirugia, opcionesSelect: crearOpcionesCirugia(),
        ayuda: { tema: 'tipoLocal', nombre: 'tipos de cirugía' }, ancho: R.usaLado(AJ) ? 'amplio' : 'completo' });
      return R.usaLado(AJ) ? [cirugia, crearCampoLado(b)] : [cirugia];
    }

    // loop_030 (§4.1): «Datos básicos» es UNA rejilla de 12 columnas: 6·3·3 · 6·6 · 8·4 · 12, en el orden de siempre.
    function pintar() {
      const b = vista.borradorAnotar;
      const cuerpo = $('anotar-cuerpo');
      cuerpo.replaceChildren(
        I.crearResumenErrores('anotar-resumen'),
        crearElemento('fieldset', { clase: 'grupo-campos' }, [
          crearElemento('legend', { texto: 'Datos básicos' }),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            crearCampo({ id: 'pac-nombre', etiqueta: 'Nombres y apellidos', valor: b.nombre, atributos: { 'data-dato': 'nombre' }, ancho: 'largo' }),
            crearCampo({ id: 'pac-cedula', etiqueta: 'Cédula', valor: b.cedula, pista: `${AJ.digitosCedula} números, sin guiones (valor de prueba)`,
              ayuda: { tema: 'cedula', nombre: 'cédula' }, atributos: { inputmode: 'numeric', 'data-dato': 'cedula' }, ancho: 'corto' }),
            // Mínimo por su dato; corto para cerrar el renglón con nombre y cédula
            crearCampo({ id: 'pac-edad', etiqueta: 'Edad', valor: b.edad, pista: 'En años', atributos: { inputmode: 'numeric', 'data-dato': 'edad' }, ancho: 'corto' }),
            crearCampo({ id: 'pac-diagnostico', etiqueta: 'Diagnóstico', valor: b.diagnostico, atributos: { 'data-dato': 'diagnostico' }, ancho: 'largo' }),
            crearCampoCie(b),
            ...crearCamposCirugiaYLado(b),
            ...crearZonaTipoLocal(),
            // loop_027 (D-84; D-10): dato de seguridad, en los datos básicos
            I.crearCampoAlergias('pac-alergias', b.alergias),
          ]),
        ]),
        crearElemento('fieldset', { clase: 'grupo-campos' }, [
          crearElemento('legend', {}, ['Datos que usa esta lista', crearBotonAyuda('camposLista', 'datos que usa esta lista')]),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            ...I.crearCamposTelefonos({ telefono: 'pac-telefono', telefonoFamiliar: 'pac-telefono-familiar' }, b),
            crearCampo({ id: 'pac-observaciones', etiqueta: 'Observaciones', tipo: 'textarea', valor: b.observaciones, opcional: true, ancho: 'completo' }),
          ]),
        ]),
      );
      $('pac-cirugia').dataset.dato = 'cirugia';
      $('pac-observaciones').dataset.dato = 'observaciones';
    }

    const pintarErrores = (errores, acciones) => I.pintarErroresFormulario($('form-paciente'), vista.formularios.anotar, errores, acciones);

    function validar() {
      const errores = {};
      const acciones = {};
      const encontrados = R.validarPaciente(vista.borradorAnotar, AJ);
      Object.entries(encontrados).forEach(([dato, mensaje]) => { errores[ID_CAMPO_PACIENTE[dato]] = mensaje; });
      const b = vista.borradorAnotar;
      const errorCie = CIE.validarEleccionCie(b.cieEscrito, b.cieCodigo ? { codigo: b.cieCodigo } : null);
      if (errorCie) errores[ID_CAMPO_CIE] = errorCie;
      const errorLado = R.validarLado(b.lado, AJ);
      if (errorLado) errores[ID_CAMPO_LADO] = errorLado;
      Object.entries(R.validarDatosContacto(b)).forEach(([dato, mensaje]) => { errores[ID_CAMPO_CONTACTO[dato]] = mensaje; });
      if (!errores['pac-cedula']) {
        const repetido = R.buscarRepetidoPorCedula(ctx.registro.pacientes, vista.borradorAnotar.cedula);
        if (repetido) {
          // Decisión 5: avisar y no guardar dos veces; se dice quién es y se ofrece su ficha.
          errores['pac-cedula'] = `Esta cédula ya está en la lista: ${repetido.nombre}${repetido.operadoEl ? ' (operado)' : ''}. No se anota dos veces.`;
          acciones['pac-cedula'] = crearBotonIconoTexto({ icono: 'file-user', texto: `Abrir la ficha de ${repetido.nombre}`, atributos: { 'data-abrir-ficha': repetido.id } });
        }
      }
      // El resumen sigue el orden de la pantalla (el código CIE va justo después del diagnóstico).
      const enOrden = Object.fromEntries(ORDEN_CAMPOS.filter((id) => errores[id]).map((id) => [id, errores[id]]));
      return { errores: enOrden, acciones };
    }

    function guardarPaciente() {
      vista.formularios.anotar.enviado = true;
      const { errores, acciones } = validar();
      pintarErrores(errores, acciones);
      if (Object.keys(errores).length > 0) {
        I.pintarResumenErrores('anotar-resumen', errores);
        return;
      }
      const b = vista.borradorAnotar;
      const numero = ctx.registro.siguienteNumero;
      ctx.registro.siguienteNumero += 1;
      const paciente = ctx.crearPacienteNuevo({
        id: `p${numero}`,
        nombre: b.nombre.trim(),
        cedula: b.cedula.trim(),
        edad: Number(b.edad.trim()),
        diagnostico: b.diagnostico.trim(),
        cie: b.cieCodigo ? { codigo: b.cieCodigo, version: ctx.obtenerTablasHospital().versionCie } : null,
        cirugia: b.cirugia,
        cirugiaId: T.vincularTexto(obtenerCirugias(), b.cirugia).id,
        lado: R.usaLado(AJ) ? b.lado : '',
        observaciones: b.observaciones.trim(),
        telefono: b.telefono.trim(),
        telefonoFamiliar: b.telefonoFamiliar.trim(),
        alergias: b.alergias.trim(),
        ingresoEl: ctx.aTexto(HOY),
      });
      ctx.firmar(paciente, 'Anotado en la lista');
      ctx.registro.pacientes.push(paciente);
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      reiniciar();
      Object.assign(vista, { texto: '', filtro: 'todos', desenlace: 'pendientes' });
      nodos.busqueda.value = '';
      ctx.cambiarHash('lista');
      ctx.irAPantalla('lista', false);
      if (!ctx.lista.enfocarFila(paciente.id)) $('titulo-lista').focus();
      ctx.mostrarAvisoBreve(`Se anotó a ${paciente.nombre}. Le falta el chequeo, el material y la fecha.`);
    }

    // Lo elegido en el borrador que se retiró de la tabla mientras tanto sale del borrador (no se anota a nadie con algo
    // retirado: criterio 2). Devuelve su nombre para decirlo, o null.
    function quitarCirugiaRetirada() {
      const b = vista.borradorAnotar;
      const { estado, elemento } = T.clasificarTextoElegido(obtenerCirugias(), b ? b.cirugia : '');
      if (estado !== 'retirado') return null;
      b.cirugia = '';
      vista.formularios.anotar.tocados.add(ID_CAMPO_PACIENTE.cirugia);
      return elemento.nombre;
    }

    // Cada vez que se muestra (y al cambiar de papel estando en ella) se vuelve a dibujar con las tablas y el papel de ese
    // momento (H2 y H3 de la revisión de loop_022), sin perder el borrador: lo escrito, la zona «otra cirugía» abierta con
    // su texto y los errores que ya se veían.
    // Redibujar no mueve el foco (N1 de la re-revisión de loop_022): si lo tenía algo de Anotar, que el redibujo reemplaza,
    // se devuelve a su equivalente (el mismo id o, sin id, el mismo lugar entre los enfocables); si estaba fuera, no se toca.
    function recordarFocoEnAnotar() {
      const cuerpo = $('anotar-cuerpo');
      const activo = document.activeElement;
      if (!cuerpo || !activo || !cuerpo.contains(activo)) return null;
      return { id: activo.id, posicion: I.obtenerEnfocables(cuerpo).indexOf(activo) };
    }

    function devolverFocoEnAnotar(recordado) {
      if (!recordado || $('anotar-cuerpo').contains(document.activeElement)) return;
      const equivalente = recordado.id ? $(recordado.id) : I.obtenerEnfocables($('anotar-cuerpo'))[recordado.posicion];
      if (equivalente) equivalente.focus();
    }

    function refrescar() {
      const focoRecordado = recordarFocoEnAnotar();
      const zona = $('tipo-local-zona');
      const abierta = Boolean(zona) && !zona.hidden;
      const tipoEscrito = abierta ? $('tipo-local').value : '';
      const retirada = quitarCirugiaRetirada();
      pintar();
      if (abierta) {
        $('tipo-local-zona').hidden = false;
        $('boton-tipo-local').setAttribute('aria-expanded', 'true');
        $('tipo-local').value = tipoEscrito;
      }
      const f = vista.formularios.anotar;
      if (f.enviado || f.tocados.size > 0) {
        const { errores, acciones } = validar();
        pintarErrores(errores, acciones);
        if (f.enviado) I.pintarResumenErrores('anotar-resumen', errores, { enfocar: false });
      }
      devolverFocoEnAnotar(focoRecordado);
      if (retirada) ctx.mostrarAvisoBreve(`«${retirada}» se retiró de la tabla de cirugías: elija otra.`);
    }

    function reiniciar() {
      vista.borradorAnotar = crearBorrador();
      vista.formularios.anotar = ctx.crearEstadoFormulario();
      pintar();
    }

    function hayAlgoEscrito(borrador) {
      return Object.values(borrador).some((valor) => String(valor).trim() !== '');
    }

    function cancelar() {
      const volver = () => {
        reiniciar();
        globalThis.location.hash = '#lista';
      };
      if (!hayAlgoEscrito(vista.borradorAnotar)) {
        volver();
        return;
      }
      ctx.pedirConfirmacion({
        titulo: '¿Descartar lo escrito?',
        texto: 'Se borra lo que escribió en este formulario y el paciente no se anota.',
        accion: 'Descartar',
        alConfirmar: () => { volver(); return null; },
      });
    }

    function alternarTipoLocal(abrir) {
      const zona = $('tipo-local-zona');
      const boton = $('boton-tipo-local');
      zona.hidden = !abrir;
      boton.setAttribute('aria-expanded', String(abrir));
      if (abrir) {
        $('tipo-local').focus();
      } else {
        $('tipo-local').value = '';
        mostrarErrorCampo('tipo-local', null);
        boton.focus();
      }
    }

    // El titular agrega el tipo a la tabla de la lista (firmado en su historial); quien no edita tablas lo escribe solo
    // para este paciente. En los dos casos, si ya hay una cirugía activa con ese nombre, se elige esa; una retirada no se
    // usa para un paciente nuevo (el titular la reactiva en Tablas; los demás se lo piden).
    function revisarTipoEscrito(escrito, titular) {
      const { estado, elemento } = T.clasificarTextoElegido(obtenerCirugias(), escrito);
      if (estado === 'activo') return { existente: elemento, error: null };
      if (estado === 'retirado' && !titular) {
        return { existente: null, error: `«${elemento.nombre}» se retiró de la tabla: no se usa para pacientes nuevos. Elija otra o pídale a ${nombreTitular()} que la reactive.` };
      }
      // loop_029 (M4, A5): lo escrito no trae el lado si la lista lo usa (el lado se elige en «Lado»)
      const conLado = R.validarCirugiaSinLado(escrito, AJ);
      if (conLado) return { existente: null, error: conLado };
      const errores = T.validarElemento('cirugias', { nombre: escrito }, titular ? ctx.obtenerChoques('cirugias', 'lista') : []);
      return { existente: null, error: errores ? errores.nombre : null };
    }

    function agregarTipoLocal() {
      const escrito = $('tipo-local').value.trim();
      const titular = puedeAgregarALaTabla();
      const { existente, error } = revisarTipoEscrito(escrito, titular);
      mostrarErrorCampo('tipo-local', error);
      if (error) {
        $('tipo-local').focus();
        return;
      }
      const nombre = existente ? existente.nombre : escrito;
      if (titular && !existente) {
        const persona = ctx.obtenerPersona();
        const firma = { papel: persona.papel, nombre: persona.nombre, cuando: R.convertirMomentoATexto(new Date()) };
        const { tabla } = T.agregarElemento(ctx.registro.tablas.cirugias, 'cirugias', ctx.obtenerDefinicionLista().id, { nombre }, firma, 'manual');
        ctx.anotarNovedadDeLista();
        ctx.registrarCambioTabla('cirugias', 'lista', tabla); // guarda el registro
      }
      vista.borradorAnotar.cirugia = nombre;
      const select = $('pac-cirugia');
      select.replaceChildren(...crearOpcionesCirugia());
      select.value = nombre;
      vista.formularios.anotar.tocados.add('pac-cirugia');
      pintarErrores(validar().errores);
      $('tipo-local-zona').hidden = true;
      $('tipo-local').value = '';
      $('boton-tipo-local').setAttribute('aria-expanded', 'false');
      select.focus();
      let aviso = `Se escribió «${nombre}» para este paciente y quedó elegida. No entra a la tabla.`;
      if (existente) aviso = `«${nombre}» ya estaba en la tabla y quedó elegida.`;
      else if (titular) aviso = `Se agregó el tipo local «${nombre}» y quedó elegido.`;
      ctx.mostrarAvisoBreve(aviso);
    }

    function conectarEventos() {
      const formulario = $('form-paciente');
      formulario.addEventListener('input', (evento) => {
        const dato = evento.target.dataset.dato;
        if (dato) vista.borradorAnotar[dato] = evento.target.value;
        const id = evento.target.id;
        vista.formularios.anotar.editados.add(id);
        // Si el campo ya mostraba un error, se revisa mientras se corrige (no antes: nada de errores al escribir por primera vez).
        if (vista.formularios.anotar.tocados.has(id) || vista.formularios.anotar.enviado) {
          const { errores, acciones } = validar();
          pintarErrores(errores, acciones);
        }
      });
      formulario.addEventListener('focusout', (evento) => {
        const campo = evento.target.closest('[data-campo]');
        if (!campo || !evento.target.dataset.dato || !vista.formularios.anotar.editados.has(campo.dataset.campo)) return;
        vista.formularios.anotar.tocados.add(campo.dataset.campo);
        const { errores, acciones } = validar();
        pintarErrores(errores, acciones);
      });
      formulario.addEventListener('submit', (evento) => {
        evento.preventDefault();
        guardarPaciente();
      });
      formulario.addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter' && evento.target.id === 'tipo-local') {
          evento.preventDefault();
          agregarTipoLocal();
        }
      });
      formulario.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button, a');
        if (!objetivo) return;
        if (objetivo.id === 'boton-tipo-local') alternarTipoLocal($('tipo-local-zona').hidden);
        else if (objetivo.id === 'boton-cancelar-tipo') alternarTipoLocal(false);
        else if (objetivo.id === 'boton-agregar-tipo') agregarTipoLocal();
        else if (objetivo.id === 'boton-cancelar-anotar') cancelar();
        else if (objetivo.id === 'pac-cie-quitar') quitarCie();
      });
    }

    return Object.freeze({ crearBorrador, pintar, refrescar, reiniciar, guardarPaciente, conectarEventos });
  }

  raiz.QuiroVistaAnotar = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
