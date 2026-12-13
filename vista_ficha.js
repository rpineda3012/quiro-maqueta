'use strict';
// Vista «Ficha del paciente» (diálogo lateral modal): aviso general, datos, lugar en la lista, chequeo
// editable (decisiones 8 y 9 de loop_016), materiales con su hoja (loop_017), quirófano según el papel
// (decisión 13 de loop_016) con el desenlace de cada fecha y el motivo al moverla (decisiones 10 y 11 de
// loop_017), llamada de confirmación (decisión 9 de loop_017) e historial firmado.
// loop_022: la cirugía y las autorizaciones dicen «(retirado)» si su elemento se retiró; las autorizaciones nuevas salen
// de la tabla de tipos de examen (con su tipoId) o se escriben a mano para este paciente (texto, sin vínculo); los
// motivos se describen con la tabla de motivos del hospital; los datos muestran el código CIE del paciente.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaFicha).

(function iniciarVistaFicha(raiz) {
  function crear(ctx) {
    const { E, R, M, D, T, CIE, AJ, I, HOY, vista, nodos, $, RESUMEN_GENERAL } = ctx;
    const { crearElemento, crearCampo, crearEtiquetaEstado, crearIconoEstado, crearBotonAyuda, capitalizar, mostrarErrorCampo, crearIcono, crearBotonIconoTexto } = I;
    const { aTexto, leerFecha, describirFecha, describirMomento } = ctx;
    const focoPrevio = { ficha: null };
    const obtenerTiposExamen = () => ctx.obtenerTablas('tiposExamen');
    // Lo viejo se describe con todos los motivos (también los retirados); lo nuevo ya se validó con los activos.
    const describirMotivo = (motivo) => R.describirMotivo(motivo, ctx.obtenerMotivos({ todos: true }));
    // loop_043, tanda 2b (DISENO_IDENTIDAD_PACIENTE.md §7.2): el teléfono con su código, como se lee, o «sin anotar»
    const IP = ctx.IP;
    const contextoIdentidad = () => ctx.obtenerContextoIdentidad();
    const describirTelefono = (e164) => (e164 ? IP.formatearTelefono(e164, contextoIdentidad().paises) : 'sin anotar');

    // El código guardado con su descripción si está en la muestra; un texto traído de la versión 4, tal cual.
    function describirCiePaciente(paciente) {
      if (!paciente.cie) return 'sin anotar (no es obligatorio)';
      const encontrado = CIE.describirCie(paciente.cie.codigo, D.MUESTRA_CIE10);
      return encontrado ? `${encontrado.codigo} · ${encontrado.descripcion}` : paciente.cie.codigo;
    }

    // ---------- Piezas de la ficha ----------
    function crearParte(nombre, resultado, detalle) {
      // loop_019 (decisión 4): en un caso cerrado lo que faltaba ya no es un pendiente: texto neutro, sin etiqueta roja.
      if (resultado.estado === 'neutro') {
        return crearElemento('li', { clase: 'parte parte--neutra' }, [
          crearElemento('span', { clase: 'parte-nombre', texto: nombre }),
          crearElemento('span', { clase: 'parte-neutra', texto: capitalizar(detalle || resultado.detalle) }),
        ]);
      }
      return crearElemento('li', { clase: 'parte' }, [
        crearElemento('span', { clase: 'parte-nombre', texto: nombre }),
        crearEtiquetaEstado(resultado),
        crearElemento('span', { clase: 'parte-detalle', texto: detalle || resultado.detalle }),
      ]);
    }

    function crearBloque(clave, titulo, ayuda, hijos) {
      return crearElemento('section', { clase: 'bloque-indicador', 'aria-labelledby': `ficha-${clave}` }, [
        crearElemento('div', { clase: 'bloque-indicador-titulo' }, [
          crearElemento('h3', { id: `ficha-${clave}` }, [titulo, ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
        ]),
        ...hijos,
      ]);
    }

    function crearAvisoGeneral(paciente) {
      if (paciente.salidaEl && !paciente.operadoEl) {
        return crearElemento('div', { clase: 'aviso aviso-info', role: 'status' }, [crearIcono('info', 20),
          crearElemento('p', {}, [crearElemento('strong', { texto: `Salió de la lista el ${describirFecha(paciente.salidaEl)}: ` }), paciente.salida ? paciente.salida.motivo : 'sin motivo anotado'])]);
      }
      if (paciente.operadoEl) {
        return crearElemento('div', { clase: 'aviso aviso--listo', role: 'status' }, [crearIconoEstado('listo', 20),
          crearElemento('p', {}, [crearElemento('strong', { texto: `Operado el ${describirFecha(paciente.operadoEl)}` })])]);
      }
      const general = paciente.estadoGeneral;
      const pendientes = Object.keys(E.NOMBRES_INDICADOR)
        .filter((clave) => paciente.indicadores[clave].estado !== 'listo')
        .map((clave) => crearElemento('li', {}, [
          crearIconoEstado(paciente.indicadores[clave].estado),
          crearElemento('span', {}, [crearElemento('strong', { texto: `${E.NOMBRES_INDICADOR[clave]}: ` }), paciente.indicadores[clave].detalle]),
        ]));
      return crearElemento('div', { clase: `aviso aviso--${general}`, role: 'status' }, [
        crearIconoEstado(general, 20),
        crearElemento('div', {}, [
          crearElemento('p', {}, [crearElemento('strong', { texto: RESUMEN_GENERAL[general] })]),
          pendientes.length === 0
            ? crearElemento('p', { clase: 'aviso-texto', texto: E.describirQueFalta(paciente.indicadores) })
            : crearElemento('ul', { clase: 'aviso-lista', 'aria-label': 'Qué le falta' }, pendientes),
        ]),
      ]);
    }

    // loop_027 (§3.5): primer bloque del cuerpo; todos los motivos (la fila muestra solo el primero).
    function crearAvisoRiesgo(paciente) {
      const riesgo = paciente.fechaEnRiesgo;
      if (!riesgo || !riesgo.enRiesgo) return null;
      return crearElemento('div', { clase: 'aviso aviso--falta aviso--riesgo' }, [
        crearIcono('calendar-x', 20),
        crearElemento('div', {}, [
          // Paso 3b (H3-4): una fecha tentativa no se lee como confirmada (la hoja impresa ya lo aclara)
          crearElemento('p', {}, [crearElemento('strong', { texto: 'Fecha en riesgo:' }),
            ` ${paciente.quirofano.aprobada ? 'Tiene fecha de quirófano el ' : 'Tiene fecha tentativa de quirófano (sin aprobar) el '}${describirFecha(paciente.quirofano.fecha)} y algo puede hacer que la pierda:`]),
          crearElemento('ul', { clase: 'aviso-lista', 'aria-label': 'Por qué está en riesgo' }, riesgo.motivos.map((motivo) => crearElemento('li', { texto: motivo }))),
        ]),
      ]);
    }

    // loop_027 (§4.3): teléfonos y alergia en los datos; «Modificar datos» cambia solo esos y las observaciones (D-5).
    function crearDatosFicha(paciente) {
      if (vista.fichaModo === 'datos') return crearFormDatos();
      const filas = [
        // loop_043 (§7.2; P3): la nacionalidad se ve aquí; la identidad no se corrige en «Modificar datos»
        ['Nacionalidad', paciente.identidad.nacionalidad],
        ['Diagnóstico', paciente.diagnostico],
        ['Código CIE-10', describirCiePaciente(paciente)],
        ['En la lista desde', `${E.formatearFecha(paciente.ingresoFecha)} · espera ${E.describirTiempoEspera(paciente.ingresoHaceDias)}`],
        // loop_029 (D-L7): el lado ya no va aquí; vive con la cirugía en la cabecera fija (A1)
        // loop_043, tanda 2b (§7.2): con su código, como se lee («+593 99 123 4567»)
        ['Teléfono del paciente', describirTelefono(paciente.telefono)],
        ['Teléfono de un familiar', describirTelefono(paciente.telefonoFamiliar)],
        ['Alérgico a', paciente.alergias || 'sin anotar'],
        // Paso 3b (H-QA4-4): la clase conserva los saltos de línea que se escribieron
        ['Observaciones (de esta lista)', paciente.observaciones || 'sin anotar', 'dato-observaciones'],
      ];
      const puedeModificar = R.puedeModificarDatosPaciente(paciente, ctx.obtenerPermisos());
      return crearElemento('div', { clase: 'datos-ficha' }, [
        crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd, clase]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { clase, texto: dd })])),
        puedeModificar ? crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'pencil', texto: 'Modificar datos', atributos: { id: 'ficha-boton-datos' } })]) : null,
      ]);
    }

    // loop_043, tanda 2b (§7.2): el teléfono guardado (E.164) se separa en el código del país y el número; vacío, el código puesto
    function crearBorradorDatos(paciente) {
      const contexto = contextoIdentidad();
      const telefono = IP.separarTelefono(paciente.telefono || '', contexto);
      const familiar = IP.separarTelefono(paciente.telefonoFamiliar || '', contexto);
      return { pacienteId: paciente.id, lado: paciente.lado || '', motivoLado: '', telefonoCodigo: telefono.codigo, telefono: telefono.numero,
        telefonoFamiliarCodigo: familiar.codigo, telefonoFamiliar: familiar.numero, alergias: paciente.alergias || '', observaciones: paciente.observaciones || '' };
    }

    // loop_029 (§6): el resumen de errores sigue el orden de la pantalla: lado, motivo, teléfonos (loop_043: el código antes del número).
    const ID_CAMPO_DATOS = Object.freeze({ lado: 'dat-lado', motivoLado: 'dat-lado-motivo',
      telefonoCodigo: 'dat-telefono-codigo', telefono: 'dat-telefono', telefonoFamiliarCodigo: 'dat-telefono-familiar-codigo', telefonoFamiliar: 'dat-telefono-familiar' });
    const TELEFONOS = Object.freeze(['telefono', 'telefonoFamiliar']);
    const codigoDe = (dato) => `${dato}Codigo`;
    const ladoGuardado = (pacienteId) => ctx.obtenerPaciente(pacienteId).lado || '';
    const cambioElLado = (b) => (b.lado || '') !== ladoGuardado(b.pacienteId);
    const enfocarAlModificarDatos = () => (R.usaLado(AJ) ? ID_CAMPO_DATOS.lado : ID_CAMPO_DATOS.telefono);
    // El campo de un control: el grupo si es un botón de opciones (loop_034, E6), el control mismo si no
    const idDelCampo = (objetivo) => {
      const campo = objetivo.closest('[data-campo]');
      return campo ? campo.getAttribute('data-campo') : objetivo.id;
    };

    // loop_029 (§6): el lado de la cirugía con su motivo, que aparece solo al cambiarlo (como «llamada-toma-datos»).
    // loop_030 (§4.2): la línea «Cirugía: …» va arriba, fuera de la rejilla; el lado y su motivo, dentro.
    function crearLineaCirugiaDatos(b) {
      if (!R.usaLado(AJ)) return null;
      return crearElemento('p', { clase: 'texto-bloque', texto: `Cirugía: ${ctx.obtenerVista(b.pacienteId).cirugiaEtiqueta}` });
    }

    function crearCamposLado(b) {
      if (!R.usaLado(AJ)) return [];
      // loop_034 (E6, D-125): 4 opciones fijas, botones (sin anotar = ninguno marcado), a lo ancho de la ficha
      return [
        I.crearEleccion({ id: ID_CAMPO_DATOS.lado, leyenda: 'Lado de la cirugía', valor: b.lado, vacio: 'Sin anotar', opciones: R.LADOS.map((lado) => ({ valor: lado, texto: lado })),
          ayuda: { tema: 'lado', nombre: 'lado de la cirugía' }, atributos: { 'data-dato': 'lado' }, ancho: 'completo' }),
        crearElemento('div', { id: 'dat-lado-motivo-zona', hidden: !cambioElLado(b) }, [
          crearCampo({ id: ID_CAMPO_DATOS.motivoLado, etiqueta: 'Motivo del cambio de lado', valor: b.motivoLado,
            pista: 'Por ejemplo: «se anotó mal» o «lo confirmó el paciente en la llamada».',
            atributos: { maxlength: R.MAXIMO_LETRAS_MOTIVO_LADO, 'data-dato': 'motivoLado' } }),
        ]),
      ];
    }

    // loop_043, tanda 2b (§7.2): cada teléfono, el código del país y el número, a lo ancho de la ficha (código · número lado a lado)
    function crearCampoTelefonoDatos(dato, b) {
      return I.crearCampoTelefono({ id: ID_CAMPO_DATOS[dato], leyenda: R.CAMPOS_DATOS_PACIENTE[dato], codigos: IP.listarCodigosTelefono(contextoIdentidad().paises),
        codigo: b[codigoDe(dato)], numero: b[dato], datos: { codigo: codigoDe(dato), numero: dato }, ancho: 'completo' });
    }

    // Lo que se guarda: los teléfonos con su código (E.164; sin número, ''), el resto tal cual
    function armarDatosGuardados(b) {
      const paises = contextoIdentidad().paises;
      return Object.assign({}, b, { telefono: IP.armarTelefono(b.telefonoCodigo, b.telefono, paises),
        telefonoFamiliar: IP.armarTelefono(b.telefonoFamiliarCodigo, b.telefonoFamiliar, paises) });
    }

    function crearFormDatos() {
      const b = vista.borradorDatos;
      return crearElemento('form', { id: 'form-datos', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Modificar datos del paciente' }, [
        I.crearResumenErrores('datos-resumen'),
        crearLineaCirugiaDatos(b),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          ...crearCamposLado(b),
          crearCampoTelefonoDatos('telefono', b),
          crearCampoTelefonoDatos('telefonoFamiliar', b),
          I.crearCampoAlergias('dat-alergias', b.alergias),
          crearCampo({ id: 'dat-observaciones', etiqueta: 'Observaciones', tipo: 'textarea', valor: b.observaciones, opcional: true, atributos: { 'data-dato': 'observaciones' },
            ancho: 'completo' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'boton-cancelar-datos', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'save', texto: 'Guardar datos', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function validarFormDatos() {
      const b = vista.borradorDatos;
      const encontrados = R.validarCambioLado({ anterior: ladoGuardado(b.pacienteId), nuevo: b.lado, motivo: b.motivoLado }, AJ);
      // loop_043, tanda 2b: cada teléfono con su código (identidad_paciente.js); el error del código, en el código
      TELEFONOS.forEach((dato) => {
        const telefono = IP.validarTelefonoPaciente(b[codigoDe(dato)], b[dato], contextoIdentidad().paises);
        if (telefono.codigo) encontrados[codigoDe(dato)] = telefono.codigo;
        if (telefono.numero) encontrados[dato] = telefono.numero;
      });
      // En el orden de la pantalla (WCAG 3.3.1): el resumen y el foco siguen este orden.
      return Object.fromEntries(Object.keys(ID_CAMPO_DATOS).filter((dato) => encontrados[dato]).map((dato) => [ID_CAMPO_DATOS[dato], encontrados[dato]]));
    }

    // §7.2: la entrada del historial del paciente cuando su hoja vuelve a borrador por el cambio de lado.
    function describirHojaVueltaPorLado(cambio, hojaAntes) {
      const pedido = hojaAntes && hojaAntes.pedido ? `. El material ya se había pedido el ${describirMomento(hojaAntes.pedido.cuando)}` : '';
      return `Hoja de materiales vuelta a borrador porque cambió el lado de la cirugía (${cambio.anterior || 'sin anotar'} → ${cambio.nuevo}): hay que revisarla y enviarla otra vez${pedido}`;
    }

    const pintarErroresDatos = (errores) => I.pintarErroresFormulario($('form-datos'), vista.formularios.datos, errores);

    function guardarDatos() {
      vista.formularios.datos.enviado = true;
      const errores = validarFormDatos();
      pintarErroresDatos(errores);
      if (Object.keys(errores).length > 0) {
        I.pintarResumenErrores('datos-resumen', errores);
        return;
      }
      const b = vista.borradorDatos;
      const paciente = ctx.obtenerPaciente(b.pacienteId);
      const permisos = ctx.obtenerPermisos();
      // Paso 3d (H3c-1): si el paciente ya no admite cambios, el borrador se descarta sin tocarlo
      if (!R.puedeModificarDatosPaciente(paciente, permisos)) {
        cancelarModo(null);
        return;
      }
      // loop_029 (§6): atómico. Primero lo que puede fallar (el cambio de lado y la hoja); si algo lanza aquí, el paciente y
      // la hoja quedan como estaban. Después se escribe.
      const cambio = R.prepararCambioLado(paciente, b, permisos, AJ);
      const persona = ctx.obtenerPersona();
      const firma = { papel: persona.papel, nombre: persona.nombre, cuando: R.convertirMomentoATexto(new Date()) };
      const hojaAntes = paciente.materiales ? paciente.materiales.hoja : null;
      const devuelta = cambio ? M.devolverHojaPorCambioDeLado(hojaAntes, cambio, permisos, firma, AJ) : null;
      const cambios = R.aplicarDatosPaciente(paciente, armarDatosGuardados(b), permisos, { telefono: describirTelefono, telefonoFamiliar: describirTelefono });
      if (cambio) {
        paciente.lado = cambio.nuevo;
        ctx.firmar(paciente, cambio.que);
        if (paciente.materiales) paciente.materiales.hoja = devuelta.hoja;
        if (devuelta.volvioABorrador) ctx.firmar(paciente, describirHojaVueltaPorLado(cambio, hojaAntes));
      }
      cambios.forEach((que) => ctx.firmar(paciente, que));
      salirDeModo();
      ctx.guardarYRepintar();
      $('ficha-boton-datos').focus();
      let aviso = cambios.length || cambio ? `Se guardaron los datos de ${paciente.nombre}.` : 'No había cambios en los datos.';
      if (devuelta && devuelta.volvioABorrador) aviso = `${aviso} Cambió el lado: la hoja de materiales volvió a borrador para revisarla.`;
      ctx.mostrarAvisoBreve(aviso);
    }

    function calcularLugar(paciente) {
      const { pendientes } = R.separarPorDesenlace(ctx.vistaPacientes);
      const { puestos, resto } = R.ordenarLista(pendientes, { listosPrimero: false });
      const orden = [...puestos, ...resto];
      return { lugar: orden.findIndex((p) => p.id === paciente.id) + 1, total: orden.length };
    }

    function crearBloqueLugar(paciente) {
      const { lugar, total } = calcularLugar(paciente);
      const texto = paciente.puestoPrimero
        ? `Puesto primero por ${paciente.puestoPrimero.nombre} el ${describirMomento(paciente.puestoPrimero.cuando)}. Lugar ${lugar} de ${total} pendientes.`
        : `Por antigüedad: lugar ${lugar} de ${total} pendientes.`;
      // En una lista solo para mirar (loop_018, D-9) no se pone primero a nadie.
      return crearBloque('lugar', 'Lugar en la lista', { tema: 'orden', nombre: 'el orden de la lista' }, [
        crearElemento('p', { clase: 'texto-bloque', texto }),
        ctx.obtenerPermisos().ponerPrimero ? crearElemento('div', {}, [crearBotonIconoTexto({
          icono: paciente.puestoPrimero ? 'arrow-down-to-line' : 'arrow-up-to-line',
          texto: paciente.puestoPrimero ? 'Quitar de primero' : 'Poner primero', atributos: { id: 'ficha-boton-primero' } })]) : null,
      ]);
    }

    function crearBloqueChequeo(paciente) {
      if (vista.fichaModo === 'chequeo') return crearBloque('chequeo', 'Chequeo', { tema: 'chequeo', nombre: 'chequeo antes de la cirugía' }, [crearFormChequeo(paciente)]);
      const chequeo = paciente.indicadores.chequeo;
      const partes = chequeo.partes.map((parte) => crearParte(capitalizar(parte.nombre), parte,
        parte.estado === 'falta' ? 'no está anotado' : parte.detalle));
      const permisos = ctx.obtenerPermisos();
      return crearBloque('chequeo', 'Chequeo', { tema: 'chequeo', nombre: 'chequeo antes de la cirugía' }, [
        crearElemento('ul', { clase: 'partes' }, partes),
        crearElemento('p', { clase: 'nota', texto: `Manda lo que vence primero. Aviso ${AJ.diasAvisoCaduca} días antes (valor de prueba).` }),
        R.puedeAnotarChequeo(paciente, permisos)
          ? crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'clipboard-check', texto: 'Anotar chequeo', atributos: { id: 'ficha-boton-chequeo' } })]) : null,
      ]);
    }

    // ----- Chequeo editable (decisiones 8 y 9) -----
    function crearBorradorChequeo(paciente) {
      const c = paciente.chequeo;
      return {
        pacienteId: paciente.id,
        examenes: { tomadosEl: (c.examenes && c.examenes.tomadosEl) || '', venceEl: (c.examenes && c.examenes.venceEl) || '' },
        autorizaciones: c.autorizaciones.map((a) => ({ quien: a.quien, tipoId: a.tipoId || null, emitidaEl: a.emitidaEl || '', venceEl: a.venceEl || '' })),
        coberturaVenceEl: c.coberturaVenceEl || '',
      };
    }

    function describirSugerenciaExamenes(b) {
      const sugerida = R.sugerirVenceExamenes(leerFecha(b.examenes.tomadosEl), AJ);
      return sugerida
        ? `Escriba la fecha que dice el examen. Si la deja vacía, se sugiere ${AJ.mesesVigenciaExamenes} meses desde la toma: hasta el ${R.formatearFechaConDia(sugerida)} (valor de prueba).`
        : `Escriba la fecha que dice el examen. Si la deja vacía, se sugiere ${AJ.mesesVigenciaExamenes} meses desde la toma (valor de prueba).`;
    }

    function describirTopeAutorizacion(autorizacion) {
      const emitida = leerFecha(autorizacion.emitidaEl);
      if (!emitida) return `Si el papel no trae fecha, vale ${AJ.mesesMaximoAutorizacion} meses desde la emisión; nunca más.`;
      const tope = E.sumarMeses(emitida, AJ.mesesMaximoAutorizacion);
      return `Si el papel no trae fecha, vale hasta el ${R.formatearFechaConDia(tope)} (${AJ.mesesMaximoAutorizacion} meses desde la emisión); nunca más.`;
    }

    function crearFieldsetAutorizacion(autorizacion, indice) {
      return crearElemento('fieldset', { clase: 'grupo-campos grupo-campos--interno', 'data-autorizacion': indice }, [
        crearElemento('legend', { texto: `Autorización de ${T.etiquetarRegistro(autorizacion.quien, autorizacion.tipoId, obtenerTiposExamen())}` }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: `chq-au-${indice}-emitida`, etiqueta: 'Fecha de emisión del papel', tipo: 'date', valor: autorizacion.emitidaEl,
            ayuda: { tema: 'emision', nombre: 'fecha de emisión de la autorización' }, atributos: { max: aTexto(HOY) }, ancho: 'corto' }),
          crearCampo({ id: `chq-au-${indice}-vence`, etiqueta: 'Vale hasta', tipo: 'date', valor: autorizacion.venceEl, opcional: true,
            pista: describirTopeAutorizacion(autorizacion), ancho: 'corto' }),
        ]),
      ]);
    }

    // Los tipos de examen activos de la tabla (hospital y lista) que este paciente todavía no tiene.
    // loop_034 (E7, D-125): pocas, botones; muchas, desplegable. Se vuelve a crear entera al agregar una (puede cambiar de forma).
    function crearEleccionAutorizacionNueva(b) {
      const usadas = b.autorizaciones.map((a) => R.normalizarTexto(a.quien));
      const libres = T.listarOfrecibles(obtenerTiposExamen()).filter((e) => !usadas.includes(R.normalizarTexto(e.nombre)));
      return I.crearEleccion({ id: 'chq-nueva-autorizacion', leyenda: 'Agregar una autorización que pide su médico', opcional: true, vacio: 'Elija cuál',
        opciones: libres.map((e) => ({ valor: e.nombre, texto: e.nombre })), pista: libres.length ? null : 'Ya están todas las de la tabla: si pide otra, escríbala.' });
    }

    function crearFormChequeo() {
      const b = vista.borradorChequeo;
      return crearElemento('form', { id: 'form-chequeo', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Anotar chequeo' }, [
        I.crearResumenErrores('chequeo-resumen'),
        crearElemento('fieldset', { clase: 'grupo-campos grupo-campos--interno' }, [
          crearElemento('legend', { texto: 'Exámenes de sangre' }),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            // Paso 3b (regla de los 3 renglones): la pista de «Valen hasta» no cabe a media ficha; las dos fechas van enteras
            crearCampo({ id: 'chq-ex-tomados', etiqueta: 'Se tomaron el', tipo: 'date', valor: b.examenes.tomadosEl, opcional: true, atributos: { max: aTexto(HOY) },
              ancho: 'corto', enCompacto: 'entero' }),
            crearCampo({ id: 'chq-ex-vence', etiqueta: 'Valen hasta', tipo: 'date', valor: b.examenes.venceEl, opcional: true, pista: describirSugerenciaExamenes(b),
              ancho: 'corto', enCompacto: 'entero' }),
          ]),
        ]),
        crearElemento('div', { id: 'chq-autorizaciones', clase: 'lista-autorizaciones' }, b.autorizaciones.map(crearFieldsetAutorizacion)),
        crearElemento('div', { clase: 'agregar-autorizacion' }, [
          crearEleccionAutorizacionNueva(b),
          crearCampo({ id: 'chq-otra-autorizacion', etiqueta: 'O escriba otra', opcional: true,
            pista: 'Queda solo en este paciente: no entra a la tabla de tipos de examen.' }),
          crearBotonIconoTexto({ icono: 'plus', texto: 'Agregar', atributos: { id: 'boton-agregar-autorizacion' } }),
        ]),
        // E1 (§5): único campo de su grupo; la casilla corta dice que el dato es una fecha
        crearElemento('fieldset', { clase: 'grupo-campos grupo-campos--interno' }, [
          crearElemento('legend', { texto: 'Cobertura del seguro' }),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            crearCampo({ id: 'chq-cobertura', etiqueta: 'Vence el', tipo: 'date', valor: b.coberturaVenceEl, opcional: true,
              pista: 'Puede quedar vacía: solo algunos pacientes la tienen.', ancho: 'corto' }),
          ]),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'boton-cancelar-chequeo', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'save', texto: 'Guardar chequeo', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function leerCampoChequeo(id, valor) {
      const b = vista.borradorChequeo;
      if (id === 'chq-ex-tomados') b.examenes.tomadosEl = valor;
      else if (id === 'chq-ex-vence') b.examenes.venceEl = valor;
      else if (id === 'chq-cobertura') b.coberturaVenceEl = valor;
      else {
        const partes = /^chq-au-(\d+)-(emitida|vence)$/.exec(id);
        if (!partes) return;
        b.autorizaciones[Number(partes[1])][partes[2] === 'emitida' ? 'emitidaEl' : 'venceEl'] = valor;
      }
      actualizarPistasChequeo();
    }

    function actualizarPistasChequeo() {
      const b = vista.borradorChequeo;
      const pistaExamenes = $('chq-ex-vence-pista');
      if (pistaExamenes) pistaExamenes.textContent = describirSugerenciaExamenes(b);
      b.autorizaciones.forEach((a, i) => {
        const pista = $(`chq-au-${i}-vence-pista`);
        if (pista) pista.textContent = describirTopeAutorizacion(a);
      });
    }

    function validarFormChequeo() {
      const b = vista.borradorChequeo;
      const errores = {};
      const ex = R.validarExamenes({ tomadosEl: leerFecha(b.examenes.tomadosEl), venceEl: leerFecha(b.examenes.venceEl) }, HOY);
      if (ex.tomadosEl) errores['chq-ex-tomados'] = ex.tomadosEl;
      if (ex.venceEl) errores['chq-ex-vence'] = ex.venceEl;
      b.autorizaciones.forEach((a, i) => {
        if (!a.emitidaEl && !a.venceEl) return; // sin anotar: queda como «falta», no es un error
        const au = R.validarAutorizacion({ emitidaEl: leerFecha(a.emitidaEl), venceEl: leerFecha(a.venceEl) }, HOY, AJ);
        if (au.emitidaEl) errores[`chq-au-${i}-emitida`] = au.emitidaEl;
        if (au.venceEl) errores[`chq-au-${i}-vence`] = au.venceEl;
      });
      return errores;
    }

    const pintarErroresChequeo = (errores) => I.pintarErroresFormulario($('form-chequeo'), vista.formularios.chequeo, errores);

    function guardarChequeo() {
      vista.formularios.chequeo.enviado = true;
      const errores = validarFormChequeo();
      pintarErroresChequeo(errores);
      if (Object.keys(errores).length > 0) {
        I.pintarResumenErrores('chequeo-resumen', errores);
        return;
      }
      const b = vista.borradorChequeo;
      const paciente = ctx.obtenerPaciente(b.pacienteId);
      // Paso 3d (nota de H3c-1): igual que «Modificar datos», un paciente cerrado no recibe el chequeo del borrador
      if (!R.puedeAnotarChequeo(paciente, ctx.obtenerPermisos())) {
        cancelarModo(null);
        return;
      }
      const cambios = R.describirCambiosChequeo(paciente.chequeo, b, AJ);
      paciente.chequeo = {
        examenes: { tomadosEl: b.examenes.tomadosEl || null, venceEl: b.examenes.venceEl || null },
        autorizaciones: b.autorizaciones.map((a) => ({ quien: a.quien, tipoId: a.tipoId || null, emitidaEl: a.emitidaEl || null, venceEl: a.venceEl || null })),
        coberturaVenceEl: b.coberturaVenceEl || null,
      };
      cambios.forEach((que) => ctx.firmar(paciente, que));
      salirDeModo();
      ctx.guardarYRepintar();
      $('ficha-boton-chequeo').focus();
      const estado = ctx.obtenerVista(paciente.id).indicadores.chequeo;
      ctx.mostrarAvisoBreve(cambios.length ? `Se anotó el chequeo: ${estado.detalle}.` : 'No había cambios en el chequeo.');
    }

    // Lo elegido de la tabla entra con su tipoId; lo escrito a mano, como texto (con tipoId solo si coincide con un tipo
    // activo). Precisión del Director en loop_022: escribirlo a mano no lo agrega a la tabla.
    function revisarAutorizacionNueva(b, elegida, escrita) {
      if (!elegida && !escrita) return { campo: 'chq-nueva-autorizacion', error: 'Elija qué autorización pide su médico o escríbala.' };
      if (elegida && escrita) return { campo: 'chq-otra-autorizacion', error: 'Elija de la lista o escriba otra, no las dos.' };
      const errores = escrita ? T.validarElemento('tiposExamen', { nombre: escrita }, []) : null;
      if (errores) return { campo: 'chq-otra-autorizacion', error: errores.nombre };
      const repetida = b.autorizaciones.some((a) => R.normalizarTexto(a.quien) === R.normalizarTexto(escrita || elegida));
      return repetida ? { campo: escrita ? 'chq-otra-autorizacion' : 'chq-nueva-autorizacion', error: 'Ese paciente ya tiene esa autorización.' } : null;
    }

    function agregarAutorizacionAlBorrador() {
      const elegida = I.leerEleccion('chq-nueva-autorizacion');
      const texto = $('chq-otra-autorizacion');
      const b = vista.borradorChequeo;
      const problema = revisarAutorizacionNueva(b, elegida, texto.value.trim());
      mostrarErrorCampo('chq-nueva-autorizacion', problema && problema.campo === 'chq-nueva-autorizacion' ? problema.error : null);
      mostrarErrorCampo('chq-otra-autorizacion', problema && problema.campo === 'chq-otra-autorizacion' ? problema.error : null);
      if (problema) {
        $(problema.campo).focus();
        return;
      }
      const vinculo = T.vincularTexto(obtenerTiposExamen(), elegida || texto.value);
      b.autorizaciones.push({ quien: vinculo.texto, tipoId: vinculo.id, emitidaEl: '', venceEl: '' });
      const indice = b.autorizaciones.length - 1;
      $('chq-autorizaciones').append(crearFieldsetAutorizacion(b.autorizaciones[indice], indice));
      $('chq-nueva-autorizacion').closest('[data-campo]').replaceWith(crearEleccionAutorizacionNueva(b));
      texto.value = '';
      $(`chq-au-${indice}-emitida`).focus();
    }

    // ----- Quirófano según el papel (decisión 13 de loop_016) -----
    function crearFormFecha(paciente, modo) {
      const opciones = ctx.obtenerFechasTentativasFuturas(paciente.quirofano.fecha);
      // Decisión 11 de loop_017 (O1 de loop_016): mover una fecha ya dada pide el motivo del catálogo.
      const pideMotivo = Boolean(paciente.quirofano.fecha && paciente.quirofano.aprobada);
      const textoBoton = modo === 'proponer' ? 'Proponer fecha' : 'Dar fecha';
      if (opciones.length === 0) {
        return crearElemento('div', { clase: 'formulario-ficha' }, [
          crearElemento('p', { clase: 'texto-bloque', texto: 'No hay fechas tentativas próximas. Anótelas en el calendario con las que dio quien reparte el quirófano.' }),
          crearElemento('div', { clase: 'acciones-form' }, [
            crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-modo': 'quirofano', texto: 'Cancelar' }),
            crearElemento('a', { clase: 'boton boton--principal', href: '#calendario', 'data-ir-calendario': 'si' }, [crearIcono('calendar'), 'Ir al calendario']),
          ]),
        ]);
      }
      return crearElemento('form', { id: 'form-fecha', clase: 'formulario-ficha', novalidate: true, 'data-modo': modo, 'aria-label': textoBoton }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          // loop_034 (E8, D-125): pocas fechas, botones; muchas, desplegable
          I.crearEleccion({ id: 'ficha-fecha', leyenda: 'Fecha tentativa de quirófano',
            pista: 'Son las fechas que dio quien reparte el quirófano, con las cirugías que ya lleva cada día (sin tope).', vacio: 'Elija la fecha',
            opciones: opciones.map((o) => ({ valor: o.fecha, texto: `${describirFecha(o.fecha)} · ${ctx.describirCuentaDia(o.total)}` })),
            ancho: 'completo' }),
          pideMotivo ? ctx.desenlace.crearCamposMovimiento('mover', `Motivo para mover la fecha del ${describirFecha(paciente.quirofano.fecha)}`,
            'La fecha anterior no se borra: queda como «movida», con este motivo.') : null,
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-modo': 'quirofano', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'calendar-plus', texto: textoBoton, clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearFormDevolver() {
      return crearElemento('form', { id: 'form-devolver', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Devolver con motivo' }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          ctx.desenlace.crearCamposMotivo('devolver', 'Motivo para devolver la fecha', 'Del catálogo de causas (decisión 11). Queda en el historial con su nombre.'),
          crearCampo({ id: 'devolver-motivo', etiqueta: 'Detalle', tipo: 'textarea', opcional: true,
            pista: 'Lo que deba saber quien la propuso.', ancho: 'completo' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-modo': 'quirofano', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'corner-up-left', texto: 'Devolver fecha', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearAccionesQuirofano(paciente) {
      const permisos = ctx.obtenerPermisos();
      const q = paciente.quirofano;
      const vencida = paciente.indicadores.quirofano.estado === 'vencido';
      if (vista.fichaModo === 'proponer' || vista.fichaModo === 'dar') return [crearFormFecha(paciente, vista.fichaModo)];
      if (vista.fichaModo === 'devolver') return [crearFormDevolver()];
      if (vista.fichaModo === 'desenlace') return [ctx.desenlace.crearForm(paciente)];
      if (vista.fichaModo === 'salida') return [ctx.desenlace.crearFormSalida(paciente)];
      // Catálogo 9.2: una fecha que pasó pide su desenlace; no se puede omitir.
      if (vencida) {
        return permisos.anotarDesenlace
          ? [crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'clipboard-pen', texto: 'Anotar qué pasó', clase: 'boton--principal', atributos: { id: 'ficha-desenlace' } })])]
          : [];
      }
      const boton = (id, icono, texto, clase) => crearBotonIconoTexto({ icono, texto, clase, atributos: { id } });
      const acciones = [];
      if (permisos.proponerFecha) {
        let texto = 'Proponer fecha';
        if (q.fecha && !q.aprobada) texto = 'Cambiar la fecha propuesta';
        else if (q.fecha) texto = 'Proponer otra fecha';
        acciones.push(boton('ficha-proponer', 'calendar-plus', texto));
      }
      if (q.fecha && !q.aprobada && permisos.autorizarFecha) {
        acciones.push(boton('ficha-autorizar', 'calendar-check', 'Autorizar fecha', 'boton--principal'));
        acciones.push(boton('ficha-devolver', 'corner-up-left', 'Devolver con motivo'));
      }
      if (permisos.darFecha) acciones.push(boton('ficha-dar', 'calendar-plus', q.fecha ? 'Dar otra fecha' : 'Dar fecha'));
      // O3 de la revisión: sin fecha, el paciente que ya no desea operarse sale de la lista desde aquí.
      // Antes terciario: pasa a contorno al ganar ícono (DISENO_ESCRITORIO.md §3.2).
      if (!q.fecha && permisos.sacarDeLaLista) acciones.push(boton('ficha-sacar', 'user-minus', 'Sacar de la lista'));
      return [crearElemento('div', { clase: 'acciones-bloque' }, acciones)];
    }

    function crearBloqueQuirofano(paciente) {
      const q = paciente.indicadores.quirofano;
      const crudo = paciente.quirofano;
      const notas = [];
      if (crudo.fecha && !crudo.aprobada && crudo.propuestaPor) {
        notas.push(`Propuesta por ${crudo.propuestaPor.nombre} el ${describirMomento(crudo.propuestaPor.cuando)}; espera la autorización de ${D.CONTEXTO.tratante}.`);
      }
      notas.push('QUIRO no reparte el quirófano: las fechas tentativas las da quien lo reparte.');
      const cerrado = paciente.operadoEl || paciente.salidaEl;
      let partes = [crearParte('Fecha de cirugía', q, q.detalle)];
      if (paciente.operadoEl) partes = [crearParte('Fecha de cirugía', { estado: 'listo', palabra: 'Operado', detalle: '' }, `el ${describirFecha(paciente.operadoEl)}`)];
      else if (paciente.salidaEl) partes = [];
      return crearBloque('quirofano', 'Quirófano', { tema: 'quirofano', nombre: 'quirófano' }, [
        partes.length ? crearElemento('ul', { clase: 'partes' }, partes) : null,
        ...(cerrado ? [] : notas.map((texto) => crearElemento('p', { clase: 'nota', texto }))),
        ...(cerrado ? [] : crearAccionesQuirofano(paciente)),
        ctx.desenlace.crearFechasAnteriores(paciente),
      ]);
    }

    // ----- Materiales: resumen y la página de la hoja (decisiones 2 a 8 de loop_017) -----
    // loop_018 (decisión 9): sin hoja revisada (ajuste 5.1 = no), la página es «Pedido de materiales».
    // loop_019 (decisión 4): quien salió o se operó tiene «Ver …», de solo lectura, y lo que faltaba va en texto neutro.
    function crearBloqueMateriales(paciente) {
      const compartidos = M.buscarMismoMaterialMismoDia(ctx.registro.pacientes, paciente.id);
      const hoja = paciente.materiales.hoja;
      const nombre = AJ.usaHojaMateriales ? 'hoja de materiales' : 'pedido de materiales';
      const soloLectura = M.esHojaDeSoloLectura(paciente);
      const yaExiste = hoja || !ctx.obtenerPermisos().armarHoja;
      let textoBoton = AJ.usaHojaMateriales ? 'Armar hoja de materiales' : 'Anotar el pedido de materiales';
      if (soloLectura) textoBoton = `Ver ${nombre}`;
      else if (yaExiste) textoBoton = `Abrir ${nombre}`;
      return crearBloque('materiales', 'Materiales', { tema: 'materiales', nombre: 'materiales' }, [
        crearElemento('ul', { clase: 'partes' }, M.evaluarMaterialesDePaciente(paciente, AJ).partes.map((parte) => crearParte(parte.nombre, parte))),
        compartidos.length ? crearElemento('p', { clase: 'nota nota--info', texto: `Mismo material, mismo día: ${compartidos.map((c) => `${c.material}, también lo pide ${c.otros.map((o) => o.nombre).join(' y ')}`).join('; ')}. El equipo decide.` }) : null,
        crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'package', texto: textoBoton, atributos: { id: 'ficha-boton-hoja' } })]),
      ]);
    }

    function crearBloqueHistorial(paciente) {
      const entradas = [...paciente.historial].reverse().map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
      ]));
      return crearBloque('historial', 'Historial', null, [
        crearElemento('p', { clase: 'nota', texto: 'Cada cambio, con quién y cuándo. Nada se borra ni se sobrescribe; lo más reciente, arriba.' }),
        crearElemento('ol', { clase: 'historial', 'aria-labelledby': 'ficha-historial' }, entradas),
      ]);
    }

    function pintar(paciente) {
      const desplazamiento = nodos.fichaCuerpo.scrollTop;
      nodos.fichaTitulo.textContent = paciente.nombre;
      // Dos identificadores y la cirugía en la cabecera fija: nunca se pierde de qué paciente es la ficha.
      // loop_029 (§4, fila 2): la cirugía con su lado; no se pierde al desplazar.
      // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): nació el … (edad calculada) y el documento; sin documento, nada inventado que avisar
      const identidad = paciente.identidad;
      $('ficha-identidad').replaceChildren(`${identidad.nacimiento} (${identidad.edad}) · ${identidad.documento}${identidad.tieneNumero ? ' (dato inventado)' : ''} · `,
        I.crearCirugiaConLado(R.describirCirugiaConLado({ cirugia: paciente.cirugiaEtiqueta, lado: paciente.lado }, AJ), { cerrado: R.estaCerrado(paciente) }));
      // loop_027 (§4.4): la alergia en la cabecera fija; en blanco, no se ve nada
      I.pintarAlergiaCabecera($('ficha-alergia'), paciente);
      // Los bloques que no aplican llegan como null: se filtran (replaceChildren pintaría «null»).
      nodos.fichaCuerpo.replaceChildren(...[
        crearAvisoRiesgo(paciente),
        crearAvisoGeneral(paciente),
        crearDatosFicha(paciente),
        paciente.operadoEl || paciente.salidaEl ? null : crearBloqueLugar(paciente),
        crearBloqueChequeo(paciente),
        crearBloqueMateriales(paciente),
        crearBloqueQuirofano(paciente),
        paciente.operadoEl || paciente.salidaEl ? null : ctx.llamada.crearBloque(paciente, crearBloque),
        crearBloqueHistorial(paciente),
      ].filter(Boolean));
      nodos.fichaCuerpo.scrollTop = desplazamiento;
      if (vista.fichaModo === 'chequeo') pintarErroresChequeo(validarFormChequeo());
      if (vista.fichaModo === 'datos') pintarErroresDatos(validarFormDatos());
    }

    function entrarEnModo(modo, enfocarId) {
      vista.fichaModo = modo;
      // Paso 3b (H-QA4-5): como el chequeo, el borrador de «Modificar datos» del mismo paciente se retoma, no se pisa
      if (modo === 'datos' && (!vista.borradorDatos || vista.borradorDatos.pacienteId !== vista.pacienteAbiertoId)) {
        vista.borradorDatos = crearBorradorDatos(ctx.obtenerPaciente(vista.pacienteAbiertoId));
        vista.formularios.datos = ctx.crearEstadoFormulario();
      }
      if (modo === 'chequeo') {
        const paciente = ctx.obtenerPaciente(vista.pacienteAbiertoId);
        if (!vista.borradorChequeo || vista.borradorChequeo.pacienteId !== paciente.id) {
          vista.borradorChequeo = crearBorradorChequeo(paciente);
          vista.formularios.chequeo = ctx.crearEstadoFormulario();
        }
      }
      pintar(ctx.obtenerVista(vista.pacienteAbiertoId));
      const destino = $(enfocarId);
      if (destino) destino.focus();
    }

    function salirDeModo() {
      if (vista.fichaModo === 'chequeo') vista.borradorChequeo = null;
      if (vista.fichaModo === 'datos') vista.borradorDatos = null;
      vista.fichaModo = null;
    }

    function cancelarModo(idEnfocar) {
      salirDeModo();
      pintar(ctx.obtenerVista(vista.pacienteAbiertoId));
      const destino = $(idEnfocar) || nodos.ficha;
      destino.focus();
    }

    function describirFechaAnterior(q) {
      return `${describirFecha(q.fecha)} (${q.aprobada ? 'autorizada' : 'propuesta'})`;
    }

    function aplicarFecha(id, fecha, autorizar, motivo) {
      const paciente = ctx.obtenerPaciente(id);
      const anterior = paciente.quirofano.fecha ? describirFechaAnterior(paciente.quirofano) : null;
      const persona = ctx.obtenerPersona();
      const accion = autorizar ? 'dada y autorizada' : 'propuesta';
      // Nada se sobrescribe: la fecha anterior queda en el historial con su desenlace («se movió») y, si
      // estaba dada (autorizada), también en las fechas cerradas, con el motivo del catálogo (decisión 11).
      if (motivo) ctx.desenlace.cerrarFechaMovida(paciente, motivo, fecha);
      const textoMotivo = motivo ? `. Motivo: ${describirMotivo(motivo)}. Le avisó: ${R.QUIENES_AVISAN[motivo.quienAviso]}` : '';
      ctx.firmar(paciente, anterior
        ? `La fecha del ${anterior} se movió al ${describirFecha(fecha)}: ${accion}${textoMotivo}`
        : `Fecha ${accion}: ${describirFecha(fecha)}`);
      paciente.quirofano = {
        fecha,
        aprobada: autorizar,
        propuestaPor: autorizar ? null : R.crearEntradaHistorial('Fecha propuesta', persona, new Date()),
      };
    }

    // ---------- loop_033 (D-126, F13): validador sin efectos de «Dar / Proponer / Mover la fecha» ----------
    const SIN_FECHA = 'Elija una fecha de la lista.';

    function revisarFormFecha() {
      const ids = { 'ficha-fecha': 'ficha-fecha' };
      const errores = I.leerEleccion('ficha-fecha') ? {} : { 'ficha-fecha': SIN_FECHA };
      if ($('mover-causa')) {
        const movimiento = ctx.desenlace.revisarMovimiento('mover');
        Object.assign(ids, movimiento.ids);
        Object.assign(errores, movimiento.errores);
      }
      return { ids, errores };
    }

    const VALIDADORES = Object.freeze({ 'form-fecha': revisarFormFecha });
    // La ficha tiene los oyentes de sus formularios: reúne los suyos con los de desenlace (F14 a F16) y llamada (F17)
    const reunirValidadores = () => Object.assign({}, VALIDADORES, ctx.desenlace.validadores, ctx.llamada.validadores);

    function enviarFormFecha(formulario) {
      const fecha = I.leerEleccion('ficha-fecha');
      if (!fecha) {
        mostrarErrorCampo('ficha-fecha', SIN_FECHA);
        $('ficha-fecha').focus();
        return;
      }
      const id = vista.pacienteAbiertoId;
      const vistaPaciente = ctx.obtenerVista(id);
      let motivo = null;
      if ($('mover-causa')) {
        motivo = ctx.desenlace.validarMovimientoDe('mover');
        if (!motivo) return;
      }
      if (formulario.dataset.modo === 'proponer') {
        aplicarFecha(id, fecha, false, motivo);
        salirDeModo();
        ctx.guardarYRepintar();
        $('ficha-proponer').focus();
        // loop_029 (§4, 7a; DV-2): proponer no tiene diálogo; el aviso breve dice la cirugía con su lado
        const cirugia = R.describirCirugiaConLado({ cirugia: vistaPaciente.cirugia, lado: vistaPaciente.lado }, AJ).texto;
        ctx.mostrarAvisoBreve(`Se propuso el ${describirFecha(fecha)} para ${vistaPaciente.nombre} (${cirugia}). Falta la autorización.`);
        return;
      }
      ctx.pedirConfirmacion({
        titulo: '¿Dar y autorizar esta fecha de cirugía?',
        texto: R.describirPacienteParaConfirmar(vistaPaciente, AJ),
        detalle: [`Fecha: ${describirFecha(fecha)}`, ...(motivo ? [`Fecha anterior: ${describirFecha(vistaPaciente.quirofano.fecha)}, movida. Motivo: ${describirMotivo(motivo)}`] : []),
          ...describirEstadoParaConfirmar(vistaPaciente)],
        accion: 'Dar y autorizar',
        alConfirmar: () => {
          aplicarFecha(id, fecha, true, motivo);
          salirDeModo();
          ctx.guardarYRepintar();
          ctx.mostrarAvisoBreve(`Fecha autorizada: ${describirFecha(fecha)} para ${vistaPaciente.nombre}.`);
          return $('ficha-dar');
        },
      });
    }

    // Quien da la fecha ve antes si al paciente le falta algo (paso 3 de la situación propuesta).
    function describirEstadoParaConfirmar(paciente) {
      if (paciente.estadoGeneral === 'listo') return ['Tiene todo para operarse: chequeo, material y quirófano.'];
      const lineas = [`Estado: ${RESUMEN_GENERAL[paciente.estadoGeneral]}.`];
      ['chequeo', 'materiales'].forEach((clave) => {
        const indicador = paciente.indicadores[clave];
        if (indicador.estado !== 'listo') lineas.push(`${E.NOMBRES_INDICADOR[clave]}: ${indicador.detalle}.`);
      });
      return lineas;
    }

    function autorizarFechaPropuesta() {
      const id = vista.pacienteAbiertoId;
      const p = ctx.obtenerVista(id);
      const fecha = p.quirofano.fecha;
      ctx.pedirConfirmacion({
        titulo: '¿Autorizar la fecha de cirugía?',
        texto: R.describirPacienteParaConfirmar(p, AJ),
        detalle: [`Fecha: ${describirFecha(fecha)}`, `Propuesta por ${p.quirofano.propuestaPor ? p.quirofano.propuestaPor.nombre : 'el equipo'}.`, ...describirEstadoParaConfirmar(p)],
        accion: 'Autorizar',
        alConfirmar: () => {
          const paciente = ctx.obtenerPaciente(id);
          paciente.quirofano.aprobada = true;
          ctx.firmar(paciente, `Fecha autorizada: ${describirFecha(fecha)}`);
          ctx.guardarYRepintar();
          ctx.mostrarAvisoBreve(`Fecha autorizada: ${describirFecha(fecha)} para ${p.nombre}.`);
          return $('ficha-dar') || nodos.ficha;
        },
      });
    }

    function devolverFecha() {
      const motivo = ctx.desenlace.validarMotivoDe('devolver');
      if (!motivo) return;
      const detalle = $('devolver-motivo').value.trim();
      const paciente = ctx.obtenerPaciente(vista.pacienteAbiertoId);
      const fecha = paciente.quirofano.fecha;
      ctx.firmar(paciente, `Fecha propuesta del ${describirFecha(fecha)} devuelta. Motivo: ${describirMotivo(motivo)}${detalle ? `. Detalle: ${detalle}` : ''}`);
      paciente.quirofano = { fecha: null, aprobada: false, propuestaPor: null };
      salirDeModo();
      ctx.guardarYRepintar();
      ($('ficha-dar') || nodos.ficha).focus();
      ctx.mostrarAvisoBreve(`Se devolvió la fecha de ${paciente.nombre}. El motivo quedó en su historial.`);
    }

    // ----- Abrir y cerrar la ficha -----
    function abrir(id, origen) {
      const paciente = ctx.obtenerVista(id);
      if (!paciente) throw new Error(`No existe el paciente ${id}`);
      ctx.cerrarAyuda(false);
      ctx.lista.cerrarMenuFila(false);
      focoPrevio.ficha = origen || document.activeElement;
      vista.pacienteAbiertoId = id;
      // Un borrador sin guardar de este paciente se retoma (WCAG 2.2, 3.3.7); el del chequeo tiene prioridad. Paso 3d
      // (H3c-1): si el paciente ya salió, fue operado o la lista no deja editar, el borrador se descarta.
      const elegido = R.elegirBorradorAlAbrir(paciente, ctx.obtenerPermisos(), { chequeo: vista.borradorChequeo, datos: vista.borradorDatos });
      vista.borradorChequeo = elegido.chequeo;
      vista.borradorDatos = elegido.datos;
      vista.fichaModo = elegido.modo;
      nodos.fichaCuerpo.scrollTop = 0;
      pintar(paciente);
      nodos.fondoFicha.hidden = false;
      nodos.ficha.hidden = false;
      I.fijarFondoInerte(ctx.FONDO_DE_LA_FICHA(), true);
      ctx.lista.marcarFilaAbierta();
      nodos.ficha.focus();
    }

    function cerrar(devolverFoco) {
      if (nodos.ficha.hidden) return;
      ctx.cerrarAyuda(false);
      const id = vista.pacienteAbiertoId;
      nodos.ficha.hidden = true;
      nodos.fondoFicha.hidden = true;
      I.fijarFondoInerte(ctx.FONDO_DE_LA_FICHA(), false);
      vista.pacienteAbiertoId = null;
      // Los borradores del chequeo y de «Modificar datos» se conservan (WCAG 2.2, 3.3.7; paso 3b, H-QA4-5): abrir() los
      // retoma. Los demás modos se cierran.
      if (vista.fichaModo !== 'chequeo' && vista.fichaModo !== 'datos') vista.fichaModo = null;
      ctx.lista.marcarFilaAbierta();
      if (devolverFoco === false) return;
      const previo = focoPrevio.ficha && document.contains(focoPrevio.ficha) ? focoPrevio.ficha : null;
      const sustituto = document.querySelector(`.fila[data-paciente="${id}"], [data-abrir-ficha="${id}"]`);
      (previo || sustituto || $(`titulo-${vista.pantalla}`)).focus();
    }

    function conectarEventos() {
      nodos.ficha.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button, a');
        if (!objetivo || objetivo.disabled) return;
        const acciones = {
          'ficha-boton-primero': () => {
            ctx.lista.alternarPrimero(vista.pacienteAbiertoId);
            $('ficha-boton-primero').focus();
          },
          'ficha-boton-chequeo': () => entrarEnModo('chequeo', 'chq-ex-tomados'),
          'boton-cancelar-chequeo': () => cancelarModo('ficha-boton-chequeo'),
          'ficha-boton-datos': () => entrarEnModo('datos', enfocarAlModificarDatos()),
          'boton-cancelar-datos': () => cancelarModo('ficha-boton-datos'),
          'boton-agregar-autorizacion': agregarAutorizacionAlBorrador,
          'ficha-proponer': () => entrarEnModo('proponer', 'ficha-fecha'),
          'ficha-dar': () => entrarEnModo('dar', 'ficha-fecha'),
          'ficha-devolver': () => entrarEnModo('devolver', 'devolver-causa'),
          'ficha-autorizar': autorizarFechaPropuesta,
          'ficha-desenlace': () => entrarEnModo('desenlace', 'desenlace-que-0'),
          'ficha-llamar': () => entrarEnModo('llamada', 'llamada-dicho-material'),
          'ficha-boton-hoja': () => ctx.materiales.abrir(vista.pacienteAbiertoId),
          'ficha-sacar': () => entrarEnModo('salida', 'salida-motivo-0'),
        };
        if (Object.hasOwn(acciones, objetivo.id)) {
          acciones[objetivo.id]();
          return;
        }
        if (objetivo.dataset.cancelarModo === 'llamada') {
          cancelarModo('ficha-llamar');
        } else if (objetivo.dataset.cancelarModo === 'salida') {
          cancelarModo('ficha-sacar');
        } else if (objetivo.dataset.cancelarModo && vista.fichaModo === 'desenlace') {
          cancelarModo('ficha-desenlace');
        } else if (objetivo.dataset.cancelarModo) {
          cancelarModo(ctx.obtenerPermisos().proponerFecha ? 'ficha-proponer' : 'ficha-dar');
        } else if (objetivo.dataset.irCalendario) {
          salirDeModo();
          cerrar(false);
          if (vista.pantalla === 'calendario') {
            evento.preventDefault();
            ctx.irAPantalla('calendario', true);
          }
        } else if (objetivo.dataset.irCampo) {
          evento.preventDefault();
          $(objetivo.dataset.irCampo).focus();
        }
      });
      nodos.ficha.addEventListener('input', (evento) => {
        if (evento.target.closest('#form-chequeo')) {
          leerCampoChequeo(evento.target.id, evento.target.value);
          vista.formularios.chequeo.editados.add(evento.target.id);
          I.pintarLecturaFecha(evento.target);
          if (vista.formularios.chequeo.tocados.has(evento.target.id) || vista.formularios.chequeo.enviado) pintarErroresChequeo(validarFormChequeo());
        }
        // loop_027: «Modificar datos». Como en Anotar, el error se ve al dejar el campo o al guardar, no al escribir por primera vez.
        if (evento.target.closest('#form-datos') && evento.target.dataset.dato && vista.borradorDatos) {
          vista.borradorDatos[evento.target.dataset.dato] = evento.target.value;
          // loop_029 (§6): el motivo aparece al cambiar el lado y se oculta si vuelve al guardado; el foco no se mueve solo.
          // loop_034 (E6): el lado son botones: se reconocen por name y cuenta el grupo, no la casilla
          if (evento.target.name === ID_CAMPO_DATOS.lado) $('dat-lado-motivo-zona').hidden = !cambioElLado(vista.borradorDatos);
          const idCampo = idDelCampo(evento.target);
          vista.formularios.datos.editados.add(idCampo);
          // loop_043, tanda 2b: cambiar el código del país revisa también su número (cuántas cifras lleva depende del código)
          const telefono = TELEFONOS.find((d) => codigoDe(d) === evento.target.dataset.dato);
          const tocado = (id) => vista.formularios.datos.tocados.has(id);
          if (tocado(idCampo) || (telefono && tocado(ID_CAMPO_DATOS[telefono])) || vista.formularios.datos.enviado) pintarErroresDatos(validarFormDatos());
        }
        // loop_033 (D-126): fecha, devolver, desenlace, salida y llamada (chequeo y datos ya revisan arriba, F19)
        I.atenderCorreccion(evento, reunirValidadores());
      });
      nodos.ficha.addEventListener('focusout', (evento) => {
        // Paso 3b: al guardar, el repintado quita el campo con foco y dispara focusout cuando el borrador ya se descartó
        if (evento.target.closest('#form-datos') && vista.borradorDatos && vista.formularios.datos.editados.has(idDelCampo(evento.target))) {
          vista.formularios.datos.tocados.add(idDelCampo(evento.target));
          pintarErroresDatos(validarFormDatos());
          return;
        }
        if (!evento.target.closest('#form-chequeo') || !evento.target.closest('[data-campo]')) return;
        if (!vista.formularios.chequeo.editados.has(evento.target.id)) return;
        vista.formularios.chequeo.tocados.add(evento.target.id);
        pintarErroresChequeo(validarFormChequeo());
      });
      nodos.ficha.addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-chequeo') guardarChequeo();
        else if (evento.target.id === 'form-datos') guardarDatos();
        else if (evento.target.id === 'form-fecha') enviarFormFecha(evento.target);
        else if (evento.target.id === 'form-devolver') devolverFecha();
        else if (evento.target.id === 'form-desenlace') ctx.desenlace.enviar();
        else if (evento.target.id === 'form-llamada') ctx.llamada.enviar();
        else if (evento.target.id === 'form-salida') ctx.desenlace.enviarSalida();
      });
      // Campos que aparecen según lo elegido (motivo «otra», examen alterado, destino, antiagregante).
      nodos.ficha.addEventListener('change', (evento) => {
        ctx.desenlace.alCambiar(evento);
        ctx.llamada.alCambiar(evento);
        I.atenderCorreccion(evento, reunirValidadores());
      });
    }

    return Object.freeze({ pintar, abrir, cerrar, entrarEnModo, salirDeModo, conectarEventos, validadores: VALIDADORES });
  }

  raiz.QuiroVistaFicha = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
