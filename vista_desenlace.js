'use strict';
// Desenlace de cada fecha (paso 9 y «Primero, registrar»; decisiones 10 y 11 de loop_017), dentro de la ficha:
// «Anotar qué pasó» (operada, suspendida o movida, con el motivo del catálogo de causas y quién le avisó),
// los campos del motivo que también piden mover o devolver una fecha, y la lista de fechas anteriores.
// Nada se borra: cada fecha cerrada queda en `fechasCerradas` y en el historial, firmada.
// loop_022 (decisión 4): los motivos salen de la tabla de motivos del hospital. Para lo nuevo se ofrecen y validan los
// activos, agrupados por su marca; lo viejo se describe con todos, y lo retirado dice «(retirado)».
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaDesenlace).

(function iniciarVistaDesenlace(raiz) {
  const TITULOS_MARCA = Object.freeze({ evitable: 'Evitables', noEvitable: 'No evitables', porConfirmar: 'Por confirmar' });
  const ROTULO_QUIEN = 'Quién le avisó al paciente';

  function crear(ctx) {
    const { R, AJ, I, HOY, vista, $ } = ctx;
    const { crearElemento, crearCampo, crearGrupoOpciones, crearBotonIconoTexto, leerOpcionElegida, mostrarErrorCampo } = I;
    const { describirFecha } = ctx;
    const motivosActivos = () => ctx.obtenerMotivos();
    const todosLosMotivos = () => ctx.obtenerMotivos({ todos: true });
    // Lo viejo (fechas cerradas) con «(retirado)» en el motivo que ya no se ofrece.
    const describirMotivoViejo = (f) => R.describirMotivo(f, ctx.T.etiquetarElementos(todosLosMotivos()));

    // ---------- Campos del motivo (catálogo 9.1; decisión 11) ----------
    function crearOpcionesCausa(valor) {
      const grupos = Object.keys(TITULOS_MARCA).map((marca) => crearElemento('optgroup', { label: TITULOS_MARCA[marca] },
        motivosActivos().filter((c) => c.marca === marca).map((c) => crearElemento('option', {
          value: c.id,
          texto: c.nombre,
        }))));
      const select = [crearElemento('option', { value: '', texto: 'Elija el motivo' }), ...grupos];
      return { select, valor: valor || '' };
    }

    // prefijo: distingue los campos de cada formulario (desenlace, mover, devolver).
    function crearCamposMotivo(prefijo, etiqueta, pista) {
      const { select } = crearOpcionesCausa();
      return crearElemento('div', { clase: 'campos-motivo', id: `${prefijo}-campos-motivo` }, [
        crearCampo({ id: `${prefijo}-causa`, etiqueta, tipo: 'select', opcionesSelect: select, pista,
          ayuda: { tema: 'causas', nombre: 'el catálogo de causas' } }),
        // La marca de la causa elegida, a la vista (la lista desplegable la muestra en sus grupos).
        crearElemento('p', { clase: 'campo-lectura marca-causa', id: `${prefijo}-marca`, 'aria-live': 'polite' }),
        crearElemento('div', { id: `${prefijo}-otra-zona`, hidden: true }, [
          crearCampo({ id: `${prefijo}-otra`, etiqueta: 'Cuál fue el motivo' }),
        ]),
        crearGrupoOpciones({ id: `${prefijo}-supo`, leyenda: '¿Cuándo se supo del examen alterado?', tipo: 'radio', oculto: true,
          opciones: [{ valor: 'dia', texto: 'El día de la cirugía (no evitable)' }, { valor: 'antes', texto: 'Antes de la fecha (por confirmar)' }] }),
      ]);
    }

    function leerMotivo(prefijo) {
      return {
        causa: $(`${prefijo}-causa`).value,
        otraTexto: $(`${prefijo}-otra`).value.trim(),
        supo: leerOpcionElegida(`${prefijo}-supo`),
      };
    }

    // Muestra «Cuál fue el motivo» solo con «otra» y la pregunta del examen solo con «examen alterado».
    function ajustarCamposMotivo(prefijo) {
      const causa = $(`${prefijo}-causa`);
      if (!causa) return;
      $(`${prefijo}-otra-zona`).hidden = causa.value !== 'otra';
      $(`${prefijo}-supo`).hidden = causa.value !== 'examenAlterado';
      const elegida = motivosActivos().find((c) => c.id === causa.value);
      let marca = '';
      if (elegida && elegida.id === 'examenAlterado') marca = 'Marca: por confirmar; no evitable si se supo el día de la cirugía.';
      else if (elegida) marca = `Marca: ${R.MARCAS[elegida.marca]}.`;
      $(`${prefijo}-marca`).textContent = marca;
    }

    const ID_ERROR_MOTIVO = (prefijo) => ({ causa: `${prefijo}-causa`, otraTexto: `${prefijo}-otra`, supo: `${prefijo}-supo` });

    function convertirErroresMotivo(prefijo, errores) {
      const ids = ID_ERROR_MOTIVO(prefijo);
      return Object.fromEntries(Object.entries(errores).filter(([clave]) => Object.hasOwn(ids, clave)).map(([clave, texto]) => [ids[clave], texto]));
    }

    function crearRegistroDeFecha(paciente, datos) {
      const persona = ctx.obtenerPersona();
      const marca = datos.desenlace === 'operada' ? null : R.calcularMarcaCausa(datos.causa, datos.supo, todosLosMotivos());
      return {
        fecha: paciente.quirofano.fecha,
        aprobada: Boolean(paciente.quirofano.aprobada),
        desenlace: datos.desenlace,
        causa: datos.desenlace === 'operada' ? null : datos.causa,
        otraTexto: datos.otraTexto || '',
        supo: datos.supo || '',
        marca,
        quienAviso: datos.quienAviso || '',
        destino: datos.destino || '',
        nuevaFecha: datos.nuevaFecha || '',
        papel: persona.papel,
        nombre: persona.nombre,
        cuando: R.convertirMomentoATexto(new Date()),
      };
    }

    // ---------- Fechas anteriores: nada se borra ----------
    function describirFechaCerrada(f) {
      if (f.desenlace === 'operada') return `${describirFecha(f.fecha)} · Operada`;
      const destino = f.desenlace === 'movida' ? ` ${R.DESTINOS[f.destino] || ''}`.trimEnd() : '';
      const nueva = f.destino === 'otraFecha' && f.nuevaFecha ? ` (al ${describirFecha(f.nuevaFecha)})` : '';
      const aviso = f.quienAviso ? ` · Le avisó: ${R.QUIENES_AVISAN[f.quienAviso]}` : '';
      return `${describirFecha(f.fecha)} · ${R.DESENLACES[f.desenlace]}${destino}${nueva} · ${describirMotivoViejo(f)}${aviso}`;
    }

    function crearFechasAnteriores(paciente) {
      const fechas = [...(paciente.fechasCerradas || [])].reverse();
      if (fechas.length === 0) return null;
      return crearElemento('div', { clase: 'fechas-anteriores' }, [
        crearElemento('h4', { clase: 'subtitulo-bloque', id: 'ficha-fechas-anteriores', texto: 'Fechas anteriores (nada se borra)' }),
        crearElemento('ul', { clase: 'lista-simple', 'aria-labelledby': 'ficha-fechas-anteriores' }, fechas.map((f) => crearElemento('li', {}, [
          crearElemento('span', { texto: describirFechaCerrada(f) }),
          crearElemento('span', { clase: 'historial-firma', texto: ` · ${ctx.describirFirma(f)}` }),
        ]))),
      ]);
    }

    // ---------- Formulario «Anotar qué pasó» (decisión 10) ----------
    function crearForm(paciente) {
      const futuras = ctx.obtenerFechasTentativasFuturas(paciente.quirofano.fecha);
      const opcionesNueva = futuras.map((o) => ({ valor: o.fecha, texto: `${describirFecha(o.fecha)} · ${ctx.describirCuentaDia(o.total)}` }));
      const pistaNueva = ctx.obtenerPermisos().darFecha ? 'Queda autorizada.' : 'Queda propuesta, sin aprobar, hasta que la autorice el tratante.';
      // loop_030 (§4.2): cada zona que se muestra u oculta es una celda entera; «Quién le avisó» va corto, al final (E1).
      return crearElemento('form', { id: 'form-desenlace', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Anotar qué pasó con la fecha' }, [
        I.crearResumenErrores('desenlace-resumen'),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearGrupoOpciones({ id: 'desenlace-que', leyenda: `¿Qué pasó con la fecha del ${describirFecha(paciente.quirofano.fecha)}?`, tipo: 'radio',
            pista: 'Se anota siempre: sin el desenlace y el motivo no se puede medir (no se puede omitir).', ancho: 'completo',
            opciones: Object.entries(R.DESENLACES).map(([valor, texto]) => ({ valor, texto })) }),
          crearElemento('div', { id: 'desenlace-motivo-zona', clase: 'rejilla-campos', hidden: true }, [
            crearCamposMotivo('desenlace', 'Motivo', 'Del catálogo de causas, con su marca: evitable, no evitable o por confirmar.'),
            crearGrupoOpciones({ id: 'desenlace-destino', leyenda: '¿A dónde se movió?', tipo: 'radio', oculto: true, ancho: 'completo',
              opciones: [{ valor: 'otraFecha', texto: 'A otra fecha' }, { valor: 'derivada', texto: 'Derivada a otro prestador (sale de la lista)' }] }),
            crearElemento('div', { id: 'desenlace-nueva-zona', hidden: true }, [
              // loop_034 (E11, D-125): pocas fechas, botones; muchas, desplegable
              I.crearEleccion({ id: 'desenlace-nueva-fecha', leyenda: 'Nueva fecha', opciones: opcionesNueva, vacio: 'Elija la nueva fecha',
                pista: futuras.length ? pistaNueva : `No hay fechas tentativas próximas. ${pistaNueva}` }),
            ]),
            I.crearEleccion({ id: 'desenlace-quien', leyenda: ROTULO_QUIEN, vacio: 'Elija quién', opciones: listarQuienesAvisan(), ancho: 'completo' }),
          ]),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-modo': 'quirofano', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'clipboard-pen', texto: 'Anotar qué pasó', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function ajustarForm() {
      const que = leerOpcionElegida('desenlace-que');
      const conMotivo = que === 'suspendida' || que === 'movida';
      $('desenlace-motivo-zona').hidden = !conMotivo;
      $('desenlace-destino').hidden = que !== 'movida';
      $('desenlace-nueva-zona').hidden = !(que === 'movida' && leerOpcionElegida('desenlace-destino') === 'otraFecha');
      ajustarCamposMotivo('desenlace');
    }

    function alCambiar(evento) {
      const id = evento.target.id || '';
      if (evento.target.name === 'desenlace-que' || evento.target.name === 'desenlace-destino' || id === 'desenlace-causa') ajustarForm();
      ['mover', 'devolver'].forEach((prefijo) => { if (id === `${prefijo}-causa`) ajustarCamposMotivo(prefijo); });
    }

    function leerForm() {
      return Object.assign({ desenlace: leerOpcionElegida('desenlace-que') }, leerMotivo('desenlace'), {
        destino: leerOpcionElegida('desenlace-destino'),
        nuevaFecha: I.leerEleccion('desenlace-nueva-fecha'),
        quienAviso: I.leerEleccion('desenlace-quien'),
      });
    }

    const ID_ERROR_DESENLACE = Object.freeze({ desenlace: 'desenlace-que', destino: 'desenlace-destino', nuevaFecha: 'desenlace-nueva-fecha', quienAviso: 'desenlace-quien' });

    function validarForm(datos) {
      const errores = R.validarDesenlace(datos, HOY, motivosActivos());
      const porCampo = convertirErroresMotivo('desenlace', errores);
      Object.entries(errores).forEach(([clave, texto]) => { if (Object.hasOwn(ID_ERROR_DESENLACE, clave)) porCampo[ID_ERROR_DESENLACE[clave]] = texto; });
      return porCampo;
    }

    function describirConsecuencia(datos) {
      if (datos.desenlace === 'operada') return 'Pasa a Operados.';
      if (datos.desenlace === 'suspendida') return 'Vuelve a la lista con su antigüedad (catálogo 3.3).';
      if (datos.destino === 'derivada') return 'Sale de la lista: derivado a otro prestador.';
      return `Nueva fecha: ${describirFecha(datos.nuevaFecha)} (${ctx.obtenerPermisos().darFecha ? 'autorizada' : 'sin aprobar'}).`;
    }

    function enviar() {
      const datos = leerForm();
      const errores = validarForm(datos);
      const estadoForm = { enviado: true, tocados: new Set() };
      I.pintarErroresFormulario($('form-desenlace'), estadoForm, errores);
      if (Object.keys(errores).length > 0) {
        I.pintarResumenErrores('desenlace-resumen', errores);
        return;
      }
      $('desenlace-resumen').hidden = true;
      const id = vista.pacienteAbiertoId;
      const p = ctx.obtenerVista(id);
      const detalle = [`Fecha: ${describirFecha(p.quirofano.fecha)}`, `Qué pasó: ${R.DESENLACES[datos.desenlace]}`];
      if (datos.desenlace !== 'operada') {
        detalle.push(`Motivo: ${R.describirMotivo(datos, todosLosMotivos())}`, `Le avisó: ${R.QUIENES_AVISAN[datos.quienAviso]}`);
      }
      detalle.push(describirConsecuencia(datos), 'Queda en el historial y en la medición: no se borra.');
      // Asesoría de loop_017 (NIST IR 7804; ISO 9241-110): confirmar antes de cerrar una fecha, con paciente y fecha.
      ctx.pedirConfirmacion({
        titulo: `¿Cerrar la fecha del ${describirFecha(p.quirofano.fecha)}?`,
        texto: R.describirPacienteParaConfirmar(p, AJ),
        detalle,
        accion: 'Cerrar la fecha',
        alConfirmar: () => {
          aplicar(id, datos);
          return $('ficha-boton-hoja') || ctx.nodos.ficha;
        },
      });
    }

    function aplicar(id, datos) {
      const paciente = ctx.obtenerPaciente(id);
      const fecha = paciente.quirofano.fecha;
      const registroFecha = crearRegistroDeFecha(paciente, datos);
      paciente.fechasCerradas = [...(paciente.fechasCerradas || []), registroFecha];
      const motivo = datos.desenlace === 'operada' ? '' : ` Motivo: ${R.describirMotivo(datos, todosLosMotivos())}. Le avisó: ${R.QUIENES_AVISAN[datos.quienAviso]}.`;
      let aviso;
      if (datos.desenlace === 'operada') {
        paciente.operadoEl = fecha;
        ctx.firmar(paciente, `Fecha del ${describirFecha(fecha)}: operada. Pasa a Operados.`);
        aviso = `${paciente.nombre} quedó como operado el ${describirFecha(fecha)}.`;
      } else if (datos.desenlace === 'suspendida') {
        paciente.quirofano = { fecha: null, aprobada: false, propuestaPor: null };
        ctx.firmar(paciente, `Fecha del ${describirFecha(fecha)}: suspendida.${motivo} Vuelve a la lista con su antigüedad.`);
        aviso = `Se anotó la suspensión. ${paciente.nombre} vuelve a la lista con su antigüedad.`;
      } else if (datos.destino === 'derivada') {
        paciente.quirofano = { fecha: null, aprobada: false, propuestaPor: null };
        paciente.salidaEl = ctx.aTexto(HOY);
        paciente.salida = { motivo: `Derivado a otro prestador. ${R.describirMotivo(datos, todosLosMotivos())}` };
        ctx.firmar(paciente, `Fecha del ${describirFecha(fecha)}: derivada a otro prestador.${motivo} Sale de la lista.`);
        aviso = `${paciente.nombre} salió de la lista: derivado.`;
      } else {
        const autorizar = ctx.obtenerPermisos().darFecha;
        paciente.quirofano = {
          fecha: datos.nuevaFecha,
          aprobada: autorizar,
          propuestaPor: autorizar ? null : R.crearEntradaHistorial('Fecha propuesta', ctx.obtenerPersona(), new Date()),
        };
        ctx.firmar(paciente, `Fecha del ${describirFecha(fecha)}: movida al ${describirFecha(datos.nuevaFecha)} (${autorizar ? 'autorizada' : 'propuesta'}).${motivo}`);
        aviso = `Se movió la fecha al ${describirFecha(datos.nuevaFecha)}.`;
      }
      ctx.ficha.salirDeModo();
      ctx.guardarYRepintar();
      ctx.mostrarAvisoBreve(aviso);
    }

    // ---------- loop_033 (D-126, §2.3): validadores sin efectos. Las claves de ids y errores son los ids de los campos ----------
    const mapearIds = (ids) => Object.fromEntries(ids.map((id) => [id, id]));

    function revisarMotivo(prefijo) {
      const motivo = leerMotivo(prefijo);
      const errores = convertirErroresMotivo(prefijo, R.validarMotivo(motivo, motivosActivos()));
      return { ids: mapearIds(Object.values(ID_ERROR_MOTIVO(prefijo))), errores, motivo };
    }

    function revisarMovimiento(prefijo) {
      const datos = Object.assign(leerMotivo(prefijo), { quienAviso: I.leerEleccion(`${prefijo}-quien`) });
      const revision = R.validarMovimiento(datos, motivosActivos());
      const errores = convertirErroresMotivo(prefijo, revision);
      if (revision.quienAviso) errores[`${prefijo}-quien`] = revision.quienAviso;
      return { ids: mapearIds([...Object.values(ID_ERROR_MOTIVO(prefijo)), `${prefijo}-quien`]), errores, datos };
    }

    const revisarDesenlace = () => ({
      ids: mapearIds([...Object.values(ID_ERROR_DESENLACE), ...Object.values(ID_ERROR_MOTIVO('desenlace'))]),
      errores: validarForm(leerForm()), resumen: 'desenlace-resumen',
    });

    function revisarSalida() {
      const errores = R.validarSalidaSinFecha({ motivo: leerOpcionElegida('salida-motivo') }, ctx.obtenerPaciente(vista.pacienteAbiertoId));
      return { ids: { motivo: 'salida-motivo' }, errores };
    }

    // F14 a F16; la ficha (que tiene los oyentes) los reúne con los suyos y los de la llamada
    const VALIDADORES = Object.freeze({
      'form-devolver': () => revisarMotivo('devolver'),
      'form-desenlace': revisarDesenlace,
      'form-salida': revisarSalida,
    });

    // ---------- Motivo al mover o devolver una fecha (decisión 11; O1 de loop_016) ----------
    function validarMotivoDe(prefijo) {
      const { ids, errores, motivo } = revisarMotivo(prefijo);
      Object.values(ids).forEach((idCampo) => mostrarErrorCampo(idCampo, errores[idCampo] || null));
      const primero = Object.keys(errores)[0];
      if (primero) $(primero).focus();
      return primero ? null : motivo;
    }

    // ---------- Mover una fecha dada (decisión 11; O2 de la revisión): motivo y quién avisó, como «movida» ----------
    // loop_034 (E12, D-125): 5 opciones fijas, botones; a lo ancho (5 botones no caben a media rejilla). Las mismas en
    // «Anotar qué pasó» y al mover una fecha dada.
    const listarQuienesAvisan = () => Object.entries(R.QUIENES_AVISAN).map(([valor, texto]) => ({ valor, texto }));

    // Una rejilla (loop_030, §4.2): «Quién le avisó» cierra el grupo.
    function crearCamposMovimiento(prefijo, etiqueta, pista) {
      return crearElemento('div', { clase: 'rejilla-campos' }, [
        crearCamposMotivo(prefijo, etiqueta, pista),
        I.crearEleccion({ id: `${prefijo}-quien`, leyenda: ROTULO_QUIEN, vacio: 'Elija quién', opciones: listarQuienesAvisan(), ancho: 'completo' }),
      ]);
    }

    function validarMovimientoDe(prefijo) {
      const { ids, errores, datos } = revisarMovimiento(prefijo);
      Object.values(ids).forEach((idCampo) => mostrarErrorCampo(idCampo, errores[idCampo] || null));
      const primero = Object.keys(errores)[0];
      if (primero) $(primero).focus();
      return primero ? null : datos;
    }

    // ---------- Sacar de la lista a un paciente SIN fecha (O3 de la revisión; «Primero, registrar» punto 4) ----------
    function crearFormSalida(paciente) {
      return crearElemento('form', { id: 'form-salida', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Sacar de la lista' }, [
        crearElemento('p', { clase: 'texto-bloque', texto: `${paciente.nombre} no tiene fecha de cirugía: sale de la lista con su motivo y queda en «Salieron». No cuenta en la medición de fechas (M1).` }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearGrupoOpciones({ id: 'salida-motivo', leyenda: '¿Por qué sale de la lista?', tipo: 'radio', ancho: 'completo',
            opciones: Object.entries(R.MOTIVOS_SALIDA).map(([valor, texto]) => ({ valor, texto })) }),
          crearCampo({ id: 'salida-detalle', etiqueta: 'Detalle', tipo: 'textarea', opcional: true, pista: 'Por ejemplo, quién avisó y cuándo.', ancho: 'completo' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-modo': 'salida', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'user-minus', texto: 'Sacar de la lista', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function enviarSalida() {
      const id = vista.pacienteAbiertoId;
      const paciente = ctx.obtenerPaciente(id);
      const motivo = leerOpcionElegida('salida-motivo');
      const { errores } = revisarSalida();
      mostrarErrorCampo('salida-motivo', errores.motivo || null);
      if (errores.motivo) {
        $('salida-motivo').focus();
        return;
      }
      const detalle = $('salida-detalle').value.trim();
      const texto = `${R.MOTIVOS_SALIDA[motivo]}${detalle ? `: ${detalle}` : ''}`;
      // Como las demás salidas: confirmar con el nombre y el documento del paciente; el foco empieza en «Cancelar».
      ctx.pedirConfirmacion({
        titulo: `¿Sacar de la lista a ${paciente.nombre}?`,
        texto: R.describirPacienteParaConfirmar(paciente, AJ),
        detalle: [`Motivo: ${texto}.`, 'No tiene fecha de cirugía: no cuenta en la medición de fechas (M1).', 'Queda en «Salieron» y en el historial: no se borra.'],
        accion: 'Sacar de la lista',
        alConfirmar: () => {
          const p = ctx.obtenerPaciente(id);
          R.validarSalidaSinFecha({ motivo }, p);
          p.salidaEl = ctx.aTexto(HOY);
          p.salida = { motivo: `${texto} (sin fecha de cirugía)` };
          ctx.firmar(p, `Sale de la lista sin fecha de cirugía. Motivo: ${texto}.`);
          ctx.ficha.salirDeModo();
          ctx.guardarYRepintar();
          ctx.mostrarAvisoBreve(`${p.nombre} salió de la lista: ${R.MOTIVOS_SALIDA[motivo].toLowerCase()}.`);
          return ctx.nodos.ficha;
        },
      });
    }

    // Una fecha DADA (autorizada) que se mueve queda cerrada como «movida a otra fecha», con su motivo.
    function cerrarFechaMovida(paciente, motivo, nuevaFecha) {
      paciente.fechasCerradas = [...(paciente.fechasCerradas || []),
        crearRegistroDeFecha(paciente, Object.assign({ desenlace: 'movida', destino: 'otraFecha', nuevaFecha }, motivo))];
    }

    return Object.freeze({
      crearForm, enviar, alCambiar, ajustarForm, crearCamposMotivo, leerMotivo, validarMotivoDe, cerrarFechaMovida,
      crearFechasAnteriores, describirFechaCerrada, crearRegistroDeFecha,
      crearCamposMovimiento, validarMovimientoDe, revisarMovimiento, crearFormSalida, enviarSalida, validadores: VALIDADORES,
    });
  }

  raiz.QuiroVistaDesenlace = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
