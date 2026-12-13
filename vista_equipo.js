'use strict';
// Página «Equipo de esta lista» (decisiones 3 a 6 de loop_018; catálogo C.1 a C.7; D-7 a D-14, D-56, D-59; loop_034: D-127,
// D-132): cada miembro con papel, desde y hasta; las bajas con su fecha, a la vista de todos; dar de baja cierra el acceso
// y no borra nada; invitar y el relevo «Compartir el acceso con quien llega» piden primero la cédula («cédula primero»: si
// tiene cuenta se usa la suya; si no, en el mismo formulario se piden nombre, celular y correo y QUIRO la crea), con
// confirmación que nombra a quién, hasta cuándo y de qué lista; avisos de rotación, «¿Sigue en este servicio?» e
// inactividad; lista solo para mirar con «Pedir el acceso» (con la lista solo para mirar, el acceso lo comparte solo el
// tratante titular: decisión del Director sobre H3 de la revisión); y el modo de gestión, que solo cambia el titular.
// loop_036, tanda 2f (DISENO_EQUIPO_QUIRO.md §5.5): «Invitar» frena por el tope de equipo del plan y por un tratante en una lista
// que no es suya (ctx.validarIngresoAlEquipo al revisar, ctx.exigirIngresoAlEquipo al confirmar), con la nota de puestos.
// loop_038, tanda 2d (DISENO_HOSPITALES_Y_CLINICAS.md §8.1; D-036-6): el relevo tampoco pasa el tope (ctx.validarRelevoAlEquipo
// al revisar, ctx.exigirRelevoAlEquipo al confirmar), con la misma nota de puestos.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaEquipo).

(function iniciarVistaEquipo(raiz) {
  function crear(ctx) {
    const { D, Q, A, I, HOY, vista, $ } = ctx;
    const { crearElemento, crearCampo, crearGrupoOpciones, crearBotonAyuda, crearIcono, crearBotonIconoTexto, mostrarErrorCampo } = I;
    const DESTINOS_FORM = Object.freeze({ relevo: 'relevo-cedula', invitar: 'invitar-cedula', modo: 'modo-nuevo-0' });
    // datosId (loop_027): el miembro cuyos datos (nombre y teléfono) se están corrigiendo
    const estado = { form: null, hastaId: null, datosId: null, bajaError: null, prellenado: null };
    const R = ctx.R;

    const aTexto = (fecha) => ctx.aTexto(fecha);
    const fechaLegible = (texto) => ctx.describirFecha(texto);
    const nombreTitular = () => ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId);
    // loop_035, tanda 2f (C-66; §5.3, D-122 (3)): sin tratante a cargo (o con un nombrado que no aceptó), nadie de la lista es
    // «el tratante titular»: los textos no nombran al anterior y dicen quién lo resuelve
    const hayTratanteACargo = () => ctx.obtenerCargo().estado === 'aCargo';
    function describirSinTratante() {
      const cargo = ctx.obtenerCargo();
      return cargo.estado === 'nombrado' && cargo.nombradoId
        ? `Esta lista no tiene tratante a cargo hasta que ${ctx.nombreDeCuenta(cargo.nombradoId)} la acepte.`
        : `Esta lista no tiene tratante a cargo hasta que ${ctx.obtenerHospital().nombre} nombre a uno.`;
    }
    // A quién se avisa de un pedido o un relevo: al titular o, sin tratante a cargo, a quien administra el hospital
    const nombrarAvisado = () => (hayTratanteACargo() ? nombreTitular() : `quien administra ${ctx.obtenerHospital().nombre}`);
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearSeccion = (id, titulo, hijos, ayuda) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1' }, [titulo, ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
      ...hijos,
    ]);
    // Filas 88 a 99 de §7: toda acción con ícono y texto; solo «Cancelar» queda con texto (fila 100).
    const boton = (icono, texto, atributos, clase, textoOculto) => crearBotonIconoTexto({ icono, texto, clase, atributos, textoOculto });
    const botonCancelar = (atributos) => crearElemento('button', Object.assign({ type: 'button', clase: 'boton boton--secundario', texto: 'Cancelar' }, atributos));
    const enviar = (icono, texto) => crearBotonIconoTexto({ icono, texto, clase: 'boton--principal', atributos: { type: 'submit' } });
    const enlaceEquipo = () => crearElemento('a', { clase: 'boton boton--secundario', href: '#equipo' }, [crearIcono('users'), 'Ir a Equipo']);

    function guardarYPintar(enfocar, aviso) {
      ctx.guardarRegistro();
      ctx.repintarTodo();
      if (vista.pantalla === 'equipo') {
        const destino = enfocar ? document.querySelector(enfocar) : null;
        (destino || $('titulo-equipo')).focus();
      }
      if (aviso) ctx.mostrarAvisoBreve(aviso);
    }

    // ---------- Avisos (C.2 a C.5): no se cierran; se atienden ----------
    function armarAvisos(enLista) {
      const quien = ctx.obtenerQuien();
      const avisos = [];
      // loop_031 (§6.2): con la lista en solo lectura por cobertura no hay avisos que atender (la salida es el plan)
      if (quien.causaSoloMirar === Q.CAUSA_COBERTURA) return avisos;
      const lista = ctx.registro;
      if (quien.miembro) {
        const rotacion = Q.calcularAvisoRotacion(quien.miembro, HOY, ctx.AJ);
        if (rotacion.mostrar) {
          const cuando = rotacion.dias === 0 ? 'hoy' : `en ${rotacion.dias === 1 ? '1 día' : `${rotacion.dias} días`}`;
          avisos.push({ clave: 'rotacion', texto: [crearElemento('strong', { texto: `Termina su rotación ${cuando}: deje a alguien a cargo.` }),
            ` Su fecha de fin es el ${fechaLegible(quien.miembro.hasta)}.`, crearBotonAyuda('relevo', 'relevo al terminar una rotación')],
            acciones: [Q.puedeCompartirAcceso(quien) ? boton('key-round', 'Compartir el acceso con quien llega', { 'data-abrir-relevo': 'propio' }) : null] });
        }
        const sigue = Q.calcularAvisoSigue(quien.miembro, HOY, ctx.AJ);
        if (sigue.mostrar) {
          avisos.push({ clave: 'sigue', texto: [crearElemento('strong', { texto: '¿Sigue en este servicio?' }),
            ` No tiene fecha de fin y no lo confirma hace ${sigue.dias} días.`, crearBotonAyuda('sigue', '¿sigue en este servicio?')],
            acciones: [boton('check', 'Sí, sigo', { 'data-sigue': 'si' }),
              quien.esTitular || !Q.puedeCompartirAcceso(quien) ? null : boton('key-round', 'Ya no: dejar a alguien a cargo', { 'data-abrir-relevo': 'propio' })] });
        }
      }
      if (quien.esTitular) {
        Q.listarInactivos(lista.equipo, HOY, ctx.AJ).filter((x) => x.id !== quien.miembro?.id).forEach((x) => {
          avisos.push({ clave: `inactivo-${x.id}`, texto: [crearElemento('strong', { texto: `${x.nombre} no entra hace ${x.dias} días.` }),
            ' Si ya no está en el servicio, dele de baja o pida que deje a alguien a cargo.', crearBotonAyuda('sigue', 'avisos del equipo')],
            acciones: [enLista ? enlaceEquipo() : null] });
        });
        lista.pedidosAcceso.filter((p) => !p.atendidoEl).forEach((p) => {
          avisos.push({ clave: `pedido-${p.cuentaId}`, texto: [crearElemento('strong', { texto: `${p.nombre} pidió el acceso a la lista` }), ` el ${ctx.describirMomento(p.cuando)}.`],
            acciones: [boton('key-round', 'Compartir el acceso', { 'data-abrir-relevo': p.cuentaId }, undefined, ` con ${p.nombre}`)] });
        });
      }
      return avisos;
    }

    function crearAviso(aviso) {
      return crearElemento('div', { clase: 'recordatorio aviso-equipo', 'data-aviso': aviso.clave }, [
        crearIcono('clock', 20),
        crearElemento('p', { clase: 'recordatorio-texto' }, aviso.texto),
        crearElemento('span', { clase: 'acciones-aviso' }, aviso.acciones.filter(Boolean)),
      ]);
    }

    const crearAvisosLista = () => armarAvisos(true).map(crearAviso);

    // ---------- Lista solo para mirar (D-9; decisión 4): aviso fijo con «Pedir el acceso» ----------
    function crearAvisoSoloMirar(acceso) {
      const quien = ctx.obtenerQuien();
      const ultimo = acceso.ultimoResponsable;
      const motivo = ultimo
        ? `${ultimo.nombre} terminó su rotación${ultimo.hasta ? ` el ${fechaLegible(ultimo.hasta)}` : ''} sin dejar a nadie a cargo.`
        : 'Nadie está a cargo de la lista.';
      const pendiente = ctx.registro.pedidosAcceso.find((p) => p.cuentaId === quien.cuentaId && !p.atendidoEl);
      // Decisión del Director (H3): solo el titular comparte el acceso; los demás, miembros o no, lo piden (H4: nunca «null»).
      let accion;
      if (quien.esTitular) accion = boton('key-round', 'Compartir el acceso con quien llega', { 'data-abrir-relevo': 'titular' });
      else if (pendiente) accion = crearElemento('span', { clase: 'nota nota--info', texto: `Pidió el acceso el ${ctx.describirMomento(pendiente.cuando)}: espera que ${hayTratanteACargo() ? nombreTitular() : 'quien lleva la lista'} se lo comparta.` });
      else accion = boton('key-round', 'Pedir el acceso', { 'data-pedir-acceso': 'si' }, 'boton--principal');
      return [crearIcono('info', 20), crearElemento('p', { clase: 'aviso-solo-mirar-texto', id: 'aviso-solo-mirar-texto', tabindex: '-1' }, [
        crearElemento('strong', { texto: 'Esta lista está solo para mirar. ' }), motivo, crearBotonAyuda('soloMirar', 'lista solo para mirar'),
      ]), accion];
    }

    // ---------- Banda (loop_034, §2.6; D-127: siempre dice de qué lista es el equipo) ----------
    const describirLista = () => {
      const def = ctx.obtenerDefinicionLista();
      return { servicio: D.ESPECIALIDADES[def.especialidadId], hospital: ctx.obtenerHospital().nombre, lista: def.nombre };
    };

    function pintarBanda() {
      const l = describirLista();
      $('banda-equipo').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-equipo', tabindex: '-1' }, ['Equipo de esta lista', crearBotonAyuda('equipo', 'equipo de esta lista')]),
        crearElemento('p', { clase: 'nota-pagina', id: 'equipo-de-la-lista', texto: `${l.hospital} · ${l.servicio} · ${l.lista}` }),
        crearElemento('p', { clase: 'nota-pagina', texto: 'Todos los del equipo ven a todos, con sus fechas y las bajas. Dar de baja cierra el acceso y no borra nada.' }),
      ])]));
    }

    // ---------- loop_034 (§6.2; D-132, P5): «cédula primero», una pieza para invitar y para el relevo ----------
    // Los campos de la cuenta nueva (nombre, celular y correo) nacen ocultos y aparecen, sin error, con una cédula válida
    // sin cuenta. Con cuenta, solo su nombre en la zona de la cédula: ni su celular ni su correo (amenaza A7).
    // correoAlAncho (§11.2): cuando nada lo acompaña en su renglón (relevo de quien sale), el correo va a lo ancho
    function crearCamposCuentaNueva(prefijo, correoAlAncho) {
      const campos = [
        crearCampo({ id: `${prefijo}-nombre`, etiqueta: 'Nombres y apellidos', ancho: 'largo' }),
        crearCampo({ id: `${prefijo}-telefono`, etiqueta: 'Celular', tipo: 'tel', pista: I.PISTA_CELULAR_CUENTA,
          atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO }, ancho: 'largo' }),
        crearCampo({ id: `${prefijo}-correo`, etiqueta: 'Correo', tipo: 'email', pista: 'Ahí le llega el aviso para entrar a QUIRO.',
          atributos: { spellcheck: 'false', autocapitalize: 'off' }, ancho: correoAlAncho ? 'completo' : 'largo' }),
      ];
      campos.forEach((campo) => campo.setAttribute('hidden', ''));
      return campos;
    }

    const crearZonaCuenta = (prefijo) => crearElemento('div', { id: `${prefijo}-cuenta-zona`, 'aria-live': 'polite' });

    // Al escribir la cédula: la zona y los campos de la cuenta nueva cambian sin redibujar (el foco no se mueve)
    function revisarCedula(prefijo) {
      const r = Q.describirCedulaEscrita(ctx.obtenerCuentas(), $(`${prefijo}-cedula`).value, ctx.AJ);
      $(`${prefijo}-cuenta-zona`).replaceChildren(...(r.estado === Q.ESTADOS_CEDULA.existente
        ? [crearElemento('p', { clase: 'nota nota--info', id: `${prefijo}-cuenta-existente`, texto: `Ya tiene cuenta: ${r.cuenta.nombre}.` })] : []));
      ['nombre', 'telefono', 'correo'].forEach((dato) => {
        const campo = $(`${prefijo}-${dato}`).closest('[data-campo]');
        if (r.estado === Q.ESTADOS_CEDULA.nueva) campo.removeAttribute('hidden');
        else campo.setAttribute('hidden', '');
      });
    }

    // ---------- Modo de gestión (C.1, D-56, D-59) ----------
    // «A cargo»: quien lleva la lista; si nadie y la lista tiene tratante a cargo, está solo para mirar (D-9); si no tiene
    // tratante a cargo (loop_035, C-66), se sigue trabajando y se dice quién lo resuelve
    function describirACargo(responsable) {
      if (responsable) return `A cargo: ${responsable.nombre}${responsable.titular ? ' (tratante titular)' : ''}.`;
      return hayTratanteACargo() ? 'A cargo: nadie (la lista está solo para mirar).' : `A cargo: nadie. ${describirSinTratante()}`;
    }

    function crearSeccionModo(quien, modo, acceso) {
      const responsable = acceso.responsable;
      const explicacion = modo === 'dirigida'
        ? 'El postgradista propone las fechas y arma la hoja; el tratante autoriza, aprueba o devuelve.'
        : 'El postgradista elige y da las fechas; el tratante ve y puede revisar cada elección, sin que se le pida permiso antes.';
      const hijos = [
        crearElemento('p', { clase: 'texto-bloque' }, [crearElemento('strong', { texto: `${A.formatearValor(D.CATALOGO_AJUSTES.find((d) => d.id === 'C.1'), modo)}. ` }), explicacion]),
        crearElemento('p', { clase: 'texto-bloque', texto: describirACargo(responsable) }),
      ];
      if (estado.form === 'modo') hijos.push(crearFormModo(modo));
      else if (quien.esTitular && !acceso.soloMirar) hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [boton('pencil', 'Cambiar el modo', { id: 'equipo-cambiar-modo' })]));
      else if (!quien.esTitular) {
        hijos.push(crearElemento('p', { clase: 'nota', texto: hayTratanteACargo()
          ? `Lo cambia solo el tratante titular (${nombreTitular()}). Para probarlo, cambie «Ver como» a Tratante.`
          : 'Lo cambia solo el tratante a cargo.' })); // por qué no hay uno ya lo dice «A cargo», justo arriba
      }
      return crearSeccion('equipo-modo-titulo', 'Modo de gestión', hijos, { tema: 'modo', nombre: 'modo de gestión' });
    }

    function postgradistasActivos() {
      return ctx.obtenerEquipo().filter((m) => m.papel === 'postgradista' && Q.estaActivo(m, HOY));
    }

    function crearFormModo(modo) {
      const nuevo = modo === 'dirigida' ? 'autogestionada' : 'dirigida';
      const opciones = postgradistasActivos().map((m) => ({ valor: m.id, texto: m.nombre }));
      return crearElemento('form', { id: 'form-modo', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Cambiar el modo de gestión' }, [
        crearGrupoOpciones({ id: 'modo-nuevo', leyenda: 'Nuevo modo', tipo: 'radio', valor: nuevo,
          opciones: [{ valor: 'dirigida', texto: 'Dirigida por el tratante' }, { valor: 'autogestionada', texto: 'Autogestionada' }] }),
        crearElemento('div', { id: 'modo-lleva-zona', hidden: nuevo !== 'autogestionada' }, [
          // loop_034 (E13, D-125): pocos postgradistas, botones; muchos, desplegable
          I.crearEleccion({ id: 'modo-lleva', leyenda: 'Quién la lleva', pista: 'Un postgradista activo del equipo.', vacio: 'Elija un postgradista', opciones }),
        ]),
        crearCampo({ id: 'modo-porque', etiqueta: 'Por qué', tipo: 'textarea', opcional: true, pista: 'Queda en «Cambios de ajustes».' }),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar({ 'data-cancelar-equipo': 'modo' }),
          enviar('save', 'Cambiar el modo'),
        ]),
      ]);
    }

    // ---------- Relevo (C.5, D-59): en un paso, lo hace el titular o quien sale ----------
    function obtenerSalientesPosibles() {
      const hoyTexto = aTexto(HOY);
      return ctx.obtenerEquipo().filter((m) => !m.titular && !m.bajaEl && !m.relevo && (Q.estaActivo(m, HOY) || (m.hasta && m.hasta < hoyTexto)));
    }

    function crearSeccionRelevo(quien) {
      const puede = Q.puedeCompartirAcceso(quien);
      const hijos = [crearElemento('p', { clase: 'texto-bloque', texto: quien.soloMirar
        ? quien.motivoSoloMirar || 'Mientras la lista está solo para mirar, el acceso lo comparte solo el tratante titular; los demás lo piden con «Pedir el acceso». El relevo no se puede saltar.'
        : 'Cuando alguien termina su rotación, comparte el acceso de la lista con quien llega, en un paso. Lo hace el tratante titular o quien sale. El relevo no se puede saltar.' })];
      if (estado.form === 'relevo' && puede) hijos.push(crearFormRelevo(quien));
      else if (puede) hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [boton('key-round', 'Compartir el acceso con quien llega', { 'data-abrir-relevo': quien.esTitular ? 'titular' : 'propio' }, 'boton--principal')]));
      else if (quien.miembro && quien.miembro.relevo) hijos.push(crearElemento('p', { clase: 'nota nota--info', texto: `Ya compartió el acceso con ${ctx.nombreDeCuenta(quien.miembro.relevo.a)} el ${fechaLegible(quien.miembro.relevo.cuando)}.` }));
      return crearSeccion('equipo-relevo-titulo', 'Relevo', hijos, { tema: 'relevo', nombre: 'relevo al terminar una rotación' });
    }

    function crearFormRelevo(quien) {
      const salientes = obtenerSalientesPosibles();
      const prellenado = estado.prellenado || {};
      // loop_030 (§4.5), paso 3b (regla de los 3 renglones: la pista y el error de la cédula piden media rejilla). loop_034
      // (tanda 2d): con «Quién sale» (botones con nombre y fecha), los dos a lo ancho y la fecha en un tercio (E1): a media
      // rejilla la pista de la cédula pasaba de 3 renglones a 1024 px; sin él (sale quien lee), cédula y fecha a medias
      const campoSale = quien.esTitular
        // loop_034 (E14, D-125): pocos, botones; muchos, desplegable
        ? I.crearEleccion({ id: 'relevo-sale', leyenda: 'Quién sale', valor: prellenado.saleId || '', ancho: 'completo', vacio: 'Elija quién sale',
          opciones: salientes.map((m) => ({ valor: m.id, texto: `${m.nombre}${m.hasta ? ` (hasta el ${fechaLegible(m.hasta)})` : ''}` })) })
        : crearElemento('p', { clase: 'texto-bloque', id: 'relevo-sale-fijo' }, [crearElemento('strong', { texto: 'Quién sale: ' }), `usted, ${quien.nombre}.`]);
      // loop_034 (§6.3; D-132): la cédula primero; la pista ofrece las de prueba con cuenta y una nueva válida (como «Invitar»)
      const campoCedula = crearCampo({ id: 'relevo-cedula', etiqueta: 'Cédula de quien llega', valor: prellenado.cedula || '', atributos: { inputmode: 'numeric', autocomplete: 'off' },
        pista: `${ctx.AJ.digitosCedula} números, sin guiones. Si ya tiene cuenta en QUIRO, se usa la suya. Para probar: ${D.CEDULAS_PARA_PROBAR.join(', ')} o una nueva válida (${D.CEDULAS_VALIDAS_PARA_PROBAR.at(-1)}), inventadas.`,
        ancho: quien.esTitular ? 'completo' : 'largo' });
      campoCedula.append(crearZonaCuenta('relevo'));
      // loop_038, tanda 2d (§8.1; D-036-6): la nota de puestos de «Invitar», solo si el tope aplica (la paga el plan o la prueba)
      const puestos = ctx.describirPuestosLista();
      return crearElemento('form', { id: 'form-relevo', clase: 'formulario-ficha', novalidate: true, 'aria-labelledby': 'relevo-form-titulo' }, [
        crearElemento('h3', { id: 'relevo-form-titulo', texto: 'Compartir el acceso con quien llega' }),
        puestos ? crearElemento('p', { clase: 'nota', id: 'relevo-puestos', texto: puestos }) : null,
        crearElemento('div', { clase: 'rejilla-campos' }, [
          campoSale,
          campoCedula,
          crearCampo({ id: 'relevo-hasta', etiqueta: 'Hasta', tipo: 'date', opcional: true, atributos: { min: aTexto(HOY) }, ancho: quien.esTitular ? 'medio' : 'largo',
            pista: `Si lo deja vacío: ${ctx.AJ.mesesRotacionPropuesta} meses desde hoy, hasta el ${fechaLegible(Q.proponerFinRotacion(aTexto(HOY), 'postgradista', ctx.AJ))}.` }),
          // Titular: quién sale 12 / cédula 12 / hasta 4 · nombre 6 / celular 6 · correo 6. Quien sale: cédula · hasta / nombre ·
          // celular / correo a lo ancho
          ...crearCamposCuentaNueva('relevo', !quien.esTitular),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar({ 'data-cancelar-equipo': 'relevo' }),
          enviar('key-round', 'Compartir el acceso'),
        ]),
      ]);
    }

    // ---------- Miembros, bajas e invitar (C.6, C.7) ----------
    function describirFechas(m) {
      const hasta = m.hasta ? `hasta el ${fechaLegible(m.hasta)}${m.hastaPropuesto ? ` (propuesto: ${ctx.AJ.mesesRotacionPropuesta} meses)` : ''}` : 'sin fecha de fin';
      return `Desde el ${fechaLegible(m.desde)} · ${hasta}`;
    }

    // loop_035, tanda 2e (C-9): tras aceptar el cargo, el titular anterior conserva su fila (titular, de baja): solo el
    // titular activo lleva la etiqueta
    function crearEtiquetas(m, quien, acceso) {
      const etiquetas = [Q.PAPELES[m.papel]];
      if (m.titular && Q.estaActivo(m, HOY)) etiquetas.push('titular');
      if (acceso.responsable && acceso.responsable.id === m.id && !m.titular) etiquetas.push('lleva la lista');
      if (m.cuentaId === quien.cuentaId) etiquetas.push('usted');
      return crearElemento('span', { clase: 'etiquetas-neutras' }, etiquetas.map((t) => crearElemento('span', { clase: 'etiqueta-neutra', texto: t })));
    }

    function crearMiembro(m, quien, acceso) {
      const desc = Q.describirMiembro(m, HOY, ctx.AJ);
      const ultimaEntrada = Q.describirUltimaEntrada(m, HOY);
      const activo = Q.estaActivo(m, HOY);
      const administra = Q.puedeAdministrarEquipo(quien);
      const cuenta = ctx.obtenerCuentas()[m.cuentaId];
      const acciones = [];
      if (activo && !m.titular && (administra || m.cuentaId === quien.cuentaId) && !quien.soloMirar) {
        acciones.push(boton('calendar-clock', 'Cambiar hasta cuándo', { 'data-cambiar-hasta': m.id }, 'boton--fila', `: ${m.nombre}`));
      }
      // loop_027 (D-85, D-11): quien administra el equipo corrige el nombre y el teléfono de un postgradista activo
      if (Q.puedeCorregirDatosMiembro(quien, m, HOY)) acciones.push(boton('pencil', 'Corregir datos', { 'data-corregir-datos': m.id }, 'boton--fila', `: ${m.nombre}`));
      if (activo && !m.titular && administra) acciones.push(boton('user-x', 'Dar de baja', { 'data-dar-baja': m.id }, 'boton--fila', `: ${m.nombre}`));
      const hijos = [
        crearElemento('span', { clase: 'material-nombre' }, [m.nombre, ' ', crearEtiquetas(m, quien, acceso)]),
        crearElemento('span', { clase: 'material-dato', texto: describirFechas(m) }),
        // loop_033 (§5.5, P2): el dato de la cuenta es su celular (D-131)
        // loop_034 (§4.6): con el formato de pantalla («0XX XXX XXXX»); un celular viejo se ve como está
        crearElemento('span', { clase: 'material-dato', texto: cuenta && cuenta.telefono ? `Celular ${R.formatearCelular(cuenta.telefono)}` : 'Celular sin anotar' }),
        crearElemento('span', { clase: `material-dato miembro-estado miembro-estado--${desc.estado}`, texto: desc.texto }),
        m.relevo ? crearElemento('span', { clase: 'material-dato', texto: `Compartió el acceso con ${ctx.nombreDeCuenta(m.relevo.a)} el ${fechaLegible(m.relevo.cuando)}.` }) : null,
        // loop_033 (§7; D-131 (2)): quien nunca entró dice «Todavía no ha entrado.»; la regla vive en equipo.js
        ultimaEntrada ? crearElemento('span', { clase: 'material-dato nota', texto: ultimaEntrada }) : null,
      ];
      if (estado.hastaId === m.id) hijos.push(crearFormHasta(m));
      else if (estado.datosId === m.id) hijos.push(crearFormDatosMiembro(m, cuenta));
      else if (acciones.length) hijos.push(crearElemento('span', { clase: 'material-acciones' }, acciones));
      if (estado.bajaError && estado.bajaError.id === m.id) {
        hijos.push(crearElemento('div', { clase: 'campo-error', id: `baja-error-${m.id}` }, [crearElemento('p', { clase: 'campo-error-texto', role: 'alert' },
          [I.crearIconoEstado('falta'), crearElemento('span', { texto: estado.bajaError.mensaje })])]));
      }
      return crearElemento('li', { clase: 'material miembro', 'data-miembro': m.id }, hijos);
    }

    function crearFormHasta(m) {
      // E1 (§4.5): único campo, una fecha. Paso 3b (Q4-4): medio, para que su error y su rótulo con el nombre no se amontonen
      return crearElemento('form', { id: 'form-hasta', clase: 'formulario-ficha material-acciones', novalidate: true, 'aria-label': `Hasta cuándo está ${m.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'miembro-hasta', etiqueta: `Hasta cuándo está ${m.nombre}`, tipo: 'date', valor: m.hasta || '', opcional: m.papel !== 'postgradista', ancho: 'medio',
            atributos: { min: m.desde > aTexto(HOY) ? m.desde : aTexto(HOY) }, pista: m.papel === 'postgradista' ? 'La fecha de fin es estimada: se puede cambiar.' : 'Si la deja vacía, no tiene fecha de fin.' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar({ 'data-cancelar-equipo': 'hasta' }),
          enviar('save', 'Guardar la fecha'),
        ]),
      ]);
    }

    // loop_027 (§5.3): nombre y teléfono, con la misma regla que «Mi cuenta». La cédula identifica la cuenta (D-12).
    // Paso 3b (H3-3): propia = «Mi cuenta», donde quien lee no siempre puede dar de baja: se le dice a quién pedírselo.
    const crearNotaCedula = (cedula, propia) => crearElemento('p', { clase: 'nota', texto: propia
      ? `Cédula ${cedula}: identifica la cuenta y no se cambia. Si está mal, pídale al tratante titular de su lista, o a quien lleva la lista, que lo dé de baja y lo vuelva a invitar con la correcta.`
      : `Cédula ${cedula}: identifica la cuenta y no se cambia. Si está mal, dé de baja y vuelva a invitar con la correcta.` });

    // loop_034 (P3, C-9; D-133 (3)): solo el nombre. El celular y el correo los cambia su dueño en «Mi cuenta», con un código a
    // su correo, que otra persona no puede recibir. El nombre a lo ancho: solo, a media rejilla dejaría medio renglón vacío.
    function crearFormDatosMiembro(m, cuenta) {
      return crearElemento('form', { id: 'form-datos-miembro', clase: 'formulario-ficha material-acciones', novalidate: true, 'aria-label': `Corregir los datos de ${m.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'miembro-nombre', etiqueta: 'Nombres y apellidos', valor: cuenta.nombre, ancho: 'completo' }),
        ]),
        crearElemento('p', { clase: 'nota', texto: 'El celular y el correo los cambia cada persona en «Mi cuenta», con un código a su correo.' }),
        crearNotaCedula(cuenta.cedula),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar({ 'data-cancelar-equipo': 'datos' }),
          enviar('save', 'Guardar los datos'),
        ]),
      ]);
    }

    function crearSeccionMiembros(quien, acceso) {
      const equipo = ctx.obtenerEquipo();
      const activos = equipo.filter((m) => Q.estaActivo(m, HOY));
      const otros = equipo.filter((m) => !Q.estaActivo(m, HOY));
      const administra = Q.puedeAdministrarEquipo(quien);
      return [
        crearSeccion('equipo-miembros-titulo', `En el equipo (${activos.length})`, [
          crearElemento('ul', { clase: 'materiales', 'aria-labelledby': 'equipo-miembros-titulo' }, activos.map((m) => crearMiembro(m, quien, acceso))),
          estado.form === 'invitar' ? crearFormInvitar() : null,
          estado.form !== 'invitar' && administra ? crearElemento('div', { clase: 'acciones-bloque' }, [boton('mail-plus', 'Invitar a alguien', { id: 'equipo-invitar' })]) : null,
          !administra ? crearElemento('p', { clase: 'nota', texto: quien.soloMirar
            ? quien.motivoSoloMirar || 'Mientras la lista está solo para mirar no se invita ni se da de baja: primero alguien tiene que recibirla.'
            : (hayTratanteACargo() ? `Invita y da de baja el tratante titular (${nombreTitular()}) o quien lleva la lista.`
              : `Invita y da de baja el tratante a cargo o quien lleva la lista. ${describirSinTratante()}`) }) : null,
        ], { tema: 'equipo', nombre: 'equipo de la lista' }),
        crearSeccion('equipo-bajas-titulo', `Bajas y rotaciones terminadas (${otros.length})`, [
          crearElemento('p', { clase: 'nota', texto: 'Se ven siempre, con su fecha. Lo que cada uno anotó sigue en la lista.' }),
          otros.length ? crearElemento('ul', { clase: 'materiales', 'aria-labelledby': 'equipo-bajas-titulo' }, otros.map((m) => crearMiembro(m, quien, acceso)))
            : crearElemento('p', { clase: 'texto-bloque', texto: 'Nadie.' }),
        ]),
      ];
    }

    function crearFormInvitar() {
      // loop_036, tanda 2f (§5.5; D-103 (3)): la nota de puestos, solo si el tope aplica (la lista la paga el plan o la prueba del
      // titular). Hallado en la matriz (§11.2): con el tope, su error no cabe en 3 renglones a media rejilla: la cédula va a lo ancho
      // y la fecha comparte renglón con el papel (estilos.css, .invitar-con-tope)
      const puestos = ctx.describirPuestosLista();
      // Paso 5c de loop_031 (D5b-2): una cuenta nueva pasa el dígito verificador (P-5), así que la pista ya no ofrece «una nueva,
      // inventada». Ofrece la última de P-6 (2424242424, la de la tarea 16): las otras crean las cuentas de las tareas 25 a 27
      const campoCedula = crearCampo({ id: 'invitar-cedula', etiqueta: 'Cédula', atributos: { inputmode: 'numeric' }, ancho: puestos ? 'completo' : 'largo', enCompacto: 'entero',
        pista: `${ctx.AJ.digitosCedula} números, sin guiones. Si ya tiene cuenta, se usa la suya. Para probar: ${D.CEDULAS_PARA_PROBAR.join(', ')} o una nueva válida (${D.CEDULAS_VALIDAS_PARA_PROBAR.at(-1)}).` });
      // Reconocer antes que recordar: al escribir una cédula con cuenta, se ve de quién es (y no se escribe otra vez).
      // Paso 3b (H3-2): el aviso va dentro del campo «Cédula», justo debajo de lo que lo causó.
      campoCedula.append(crearZonaCuenta('invitar'));
      return crearElemento('form', { id: 'form-invitar', clase: `formulario-ficha${puestos ? ' invitar-con-tope' : ''}`, novalidate: true, 'aria-labelledby': 'invitar-titulo' }, [
        crearElemento('h3', { id: 'invitar-titulo', texto: 'Invitar a alguien al equipo' }),
        puestos ? crearElemento('p', { clase: 'nota', id: 'invitar-puestos', texto: puestos }) : null,
        // loop_034 (§6.2, §11.2; D-132): «cédula primero». cédula 6 · hasta 6 / y, sin cuenta, nombre 6 · celular 6 / correo 6 ·
        // papel 6. Con los campos ocultos, el papel toma el renglón entero (estilos.css, :has): sin hueco en ningún caso
        crearElemento('div', { clase: 'rejilla-campos' }, [
          campoCedula,
          crearCampo({ id: 'invitar-hasta', etiqueta: 'Hasta', tipo: 'date', opcional: true, atributos: { min: aTexto(HOY) }, ancho: 'largo',
            pista: `Para un postgradista, si lo deja vacío: ${ctx.AJ.mesesRotacionPropuesta} meses desde hoy.` }),
          ...crearCamposCuentaNueva('invitar', false),
          crearGrupoOpciones({ id: 'invitar-papel', leyenda: 'Papel', tipo: 'radio', valor: 'postgradista', ancho: 'largo',
            opciones: [{ valor: 'postgradista', texto: 'Postgradista' }, { valor: 'tratante', texto: 'Tratante' }] }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          botonCancelar({ 'data-cancelar-equipo': 'invitar' }),
          enviar('mail-plus', 'Invitar'),
        ]),
      ]);
    }

    function crearSeccionHistorial() {
      const entradas = [...ctx.registro.equipoHistorial].reverse();
      return crearSeccion('equipo-historial-titulo', 'Movimientos del equipo', [
        crearElemento('p', { clase: 'nota', texto: 'Altas, relevos, bajas y cambios de modo, con quién y cuándo. Nada se borra; lo más reciente, arriba.' }),
        crearElemento('ol', { clase: 'historial', 'aria-labelledby': 'equipo-historial-titulo' }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
          crearElemento('p', { clase: 'historial-que', texto: e.que }),
          crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
        ]))),
      ]);
    }

    function pintar(enfocar) {
      const quien = ctx.obtenerQuien();
      const modo = ctx.obtenerModo();
      const acceso = ctx.obtenerAcceso();
      const desplazamiento = $('equipo-cuerpo').scrollTop;
      pintarBanda();
      const avisos = armarAvisos(false).map(crearAviso);
      $('equipo-cuerpo').replaceChildren(...[
        avisos.length ? crearElemento('div', { clase: 'hoja-avisos', role: 'region', 'aria-label': 'Avisos del equipo' }, avisos) : null,
        crearSeccionModo(quien, modo, acceso),
        crearSeccionRelevo(quien),
        ...crearSeccionMiembros(quien, acceso),
        crearSeccionHistorial(),
      ].filter(Boolean));
      $('equipo-cuerpo').scrollTop = desplazamiento;
      if (enfocar) {
        const destino = document.querySelector(enfocar);
        if (destino) destino.focus();
      }
    }

    // ---------- Acciones ----------
    function abrirFormulario(cual, prellenado) {
      const quien = ctx.obtenerQuien();
      const permitido = {
        relevo: Q.puedeCompartirAcceso(quien),
        invitar: Q.puedeAdministrarEquipo(quien),
        modo: quien.esTitular && !quien.soloMirar,
      };
      if (!Object.hasOwn(permitido, cual) || !permitido[cual]) return;
      Object.assign(estado, { form: cual, hastaId: null, datosId: null, bajaError: null, prellenado: prellenado || null });
      pintar(`#${DESTINOS_FORM[cual]}`);
      // Una cédula que llega escrita (pedido de acceso) ya dice si tiene cuenta (§6.2)
      if (cual === 'relevo' || cual === 'invitar') revisarCedula(cual);
      if (cual === 'relevo' && quien.esTitular && !(prellenado && prellenado.saleId)) $('relevo-sale').focus();
      const formulario = $(`form-${cual}`);
      if (formulario) formulario.scrollIntoView({ block: 'nearest' });
    }

    function irAlRelevo(origen) {
      const quien = ctx.obtenerQuien();
      let prellenado = null;
      if (origen !== 'propio' && origen !== 'titular') {
        const cuenta = ctx.obtenerCuentas()[origen];
        const acceso = ctx.obtenerAcceso();
        prellenado = { cedula: cuenta ? cuenta.cedula : '', saleId: acceso.ultimoResponsable ? acceso.ultimoResponsable.id : '' };
      } else if (origen === 'titular' && ctx.obtenerAcceso().ultimoResponsable) {
        prellenado = { saleId: ctx.obtenerAcceso().ultimoResponsable.id };
      }
      if (vista.pantalla !== 'equipo') {
        ctx.cambiarHash('equipo');
        ctx.irAPantalla('equipo', false);
      }
      if (quien.esTitular || origen === 'propio') abrirFormulario('relevo', prellenado);
    }

    function cerrarFormulario(enfocar) {
      Object.assign(estado, { form: null, hastaId: null, datosId: null, bajaError: null, prellenado: null });
      pintar(enfocar);
    }

    // loop_034 (§6.2): más los datos de la cuenta nueva (los valida validarRelevo solo si la cédula no tiene cuenta)
    function leerRelevo(quien) {
      return {
        saleId: quien.esTitular ? I.leerEleccion('relevo-sale') : quien.miembro.id,
        cedula: $('relevo-cedula').value.trim(),
        hasta: $('relevo-hasta').value,
        nombre: $('relevo-nombre').value.trim(), telefono: $('relevo-telefono').value.trim(), correo: $('relevo-correo').value.trim(),
      };
    }

    function mostrarErrores(errores, ids) {
      Object.entries(ids).forEach(([clave, idCampo]) => mostrarErrorCampo(idCampo, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) $(ids[primero]).focus();
      return Boolean(primero);
    }

    // ---------- loop_033 (D-126, F6 a F10): validadores sin efectos (leen la pantalla; no pintan ni enfocan) ----------
    // En el orden de la pantalla: el foco va al primer error que se ve
    const IDS_INVITAR = Object.freeze({ cedula: 'invitar-cedula', hasta: 'invitar-hasta', papel: 'invitar-papel', nombre: 'invitar-nombre', telefono: 'invitar-telefono',
      correo: 'invitar-correo' });
    const IDS_DATOS_MIEMBRO = Object.freeze({ nombre: 'miembro-nombre' });

    // loop_034 (C-9): con ctx.AJ (el dígito verificador de una cédula sin cuenta); sin él, validarRelevo lanzaba
    // loop_038, tanda 2d (§8.1; D-036-6): más el tope de equipo, que da app.js con los parámetros de QUIRO (Q.validarRelevo no
    // cambia). Gana la primera por campo: la del relevo (también la de «quién sale» que va a la cédula)
    function revisarRelevo() {
      const quien = ctx.obtenerQuien();
      const datos = leerRelevo(quien);
      const delRelevo = Q.validarRelevo(ctx.obtenerEquipo(), ctx.obtenerCuentas(), datos, quien, HOY, ctx.AJ);
      // Quien sale y no es titular no elige «Quién sale»: su error se ve en la cédula
      if (!quien.esTitular && delRelevo.saleId) delRelevo.cedula = delRelevo.cedula || delRelevo.saleId;
      const errores = Object.assign({}, ctx.validarRelevoAlEquipo(datos), delRelevo);
      return { ids: { saleId: quien.esTitular ? 'relevo-sale' : 'relevo-cedula', cedula: 'relevo-cedula', hasta: 'relevo-hasta', nombre: 'relevo-nombre',
        telefono: 'relevo-telefono', correo: 'relevo-correo' }, errores, datos, quien };
    }

    const leerInvitacion = () => ({ cedula: $('invitar-cedula').value.trim(), nombre: $('invitar-nombre').value.trim(), telefono: $('invitar-telefono').value.trim(),
      correo: $('invitar-correo').value.trim(), papel: I.leerOpcionElegida('invitar-papel'), hasta: $('invitar-hasta').value });

    // loop_036, tanda 2f (§5.5; D-103 (3), D-102 (2)): más el tope de equipo y el tratante en lista ajena, que da app.js con los
    // parámetros de QUIRO (Q.validarInvitacion no cambia). Gana la primera por campo: la de la invitación
    function revisarInvitacion() {
      const datos = leerInvitacion();
      const errores = Object.assign({}, ctx.validarIngresoAlEquipo(datos), Q.validarInvitacion(ctx.obtenerEquipo(), ctx.obtenerCuentas(), datos, HOY, ctx.AJ));
      return { ids: IDS_INVITAR, errores, datos };
    }

    // El error del modo va a «Quién la lleva» si es de ese dato; si no, al grupo del modo (mismo reparto que al enviar)
    function revisarModo() {
      const nuevo = I.leerOpcionElegida('modo-nuevo');
      const llevaId = nuevo === 'autogestionada' ? I.leerEleccion('modo-lleva') : null;
      const error = Q.validarCambioModo(ctx.obtenerModo(), nuevo, ctx.obtenerQuien(), ctx.obtenerEquipo(), llevaId, HOY);
      const clave = nuevo === 'autogestionada' && /postgradista/.test(error || '') ? 'lleva' : 'nuevo';
      return { ids: { nuevo: 'modo-nuevo', lleva: 'modo-lleva' }, errores: error ? { [clave]: error } : {}, nuevo, llevaId };
    }

    function revisarHasta() {
      const miembro = ctx.registro.equipo.find((m) => m.id === estado.hastaId);
      const error = miembro ? Q.validarHasta(miembro, $('miembro-hasta').value, HOY) : null;
      return { ids: { hasta: 'miembro-hasta' }, errores: error ? { hasta: error } : {}, miembro };
    }

    // loop_034 (P3): solo el nombre (Q.corregirCuenta no recibe celular desde Equipo)
    const leerDatosMiembro = () => ({ nombre: $(IDS_DATOS_MIEMBRO.nombre).value });
    function revisarDatosMiembro() {
      const { nombre } = Q.validarDatosCuenta(leerDatosMiembro());
      return { ids: IDS_DATOS_MIEMBRO, errores: nombre ? { nombre } : {} };
    }

    const VALIDADORES = Object.freeze({
      'form-invitar': revisarInvitacion,
      'form-relevo': revisarRelevo,
      'form-modo': revisarModo,
      'form-hasta': revisarHasta,
      'form-datos-miembro': revisarDatosMiembro,
    });


    // La cuenta nueva de quien llega o entra (§6.4): se crea justo antes de compartir o de agregarlo, nunca a medias
    // (la vista ya validó todo). El celular se guarda en E.164 y el correo sin confirmar (registrarCuentaNueva).
    const crearCuentaNueva = (datos) => ctx.guardarCuentas(Q.registrarCuentaNueva(ctx.registroCompleto.cuentas, ctx.obtenerCuentas(),
      { cedula: datos.cedula, nombre: datos.nombre, telefono: datos.telefono, correo: datos.correo }).registradas);
    const formatearCelular = (texto) => R.formatearCelular(R.normalizarCelular(texto) || R.limpiarCelular(texto));
    const SE_CREO_LA_CUENTA = '. Se le creó su cuenta';

    function enviarRelevo() {
      const { ids, errores, datos, quien } = revisarRelevo();
      if (mostrarErrores(errores, ids)) return;
      const sale = ctx.obtenerEquipo().find((m) => m.id === datos.saleId);
      const existente = Q.buscarCuentaPorCedula(ctx.obtenerCuentas(), datos.cedula);
      const nombre = existente ? existente.nombre : datos.nombre;
      const yaEsta = existente ? ctx.obtenerEquipo().find((m) => m.cuentaId === existente.cuentaId && Q.estaActivo(m, HOY)) : null;
      const hasta = yaEsta ? yaEsta.hasta : (datos.hasta || Q.proponerFinRotacion(aTexto(HOY), 'postgradista', ctx.AJ));
      ctx.pedirConfirmacion({
        titulo: '¿Compartir el acceso a la lista?',
        texto: `Se le comparte la lista a ${nombre}, en un paso. Revise que sea la persona correcta: verá los datos de los pacientes.`,
        detalle: [
          existente ? `Quién llega: ${nombre}, cédula ${existente.cedula}, con su propia cuenta`
            : `Quién llega: ${nombre}, cédula ${datos.cedula}, celular ${formatearCelular(datos.telefono)}: se le crea su cuenta en QUIRO`,
          `Hasta: ${hasta ? fechaLegible(hasta) : 'sin fecha de fin'}${yaEsta ? ' (ya estaba en el equipo)' : ''}`,
          `Quién sale: ${sale.nombre}${sale.responsable ? '; deja de llevar la lista' : ''}`,
          `Lista: ${ctx.obtenerDefinicionLista().nombre}, ${ctx.obtenerHospital().nombre}`,
          quien.esTitular ? 'Queda en los movimientos del equipo' : `Se avisa a ${nombrarAvisado()}`,
        ],
        accion: 'Compartir el acceso',
        alConfirmar: () => {
          // loop_038 (§8.1): la regla vuelve a mirar el tope al confirmar (otra pestaña pudo llenarlo): si lanza, lo dice y nada cambia
          try {
            ctx.exigirRelevoAlEquipo(datos);
          } catch (error) {
            ctx.mostrarAvisoBreve(error.message);
            return $('relevo-cedula') || $('titulo-equipo');
          }
          const lista = ctx.registro;
          if (!existente) crearCuentaNueva(datos);
          const r = Q.compartirAcceso(lista.equipo, ctx.obtenerCuentas(), datos, quien, ctx.obtenerModo(), HOY, ctx.AJ);
          const llega = Q.buscarCuentaPorCedula(ctx.obtenerCuentas(), datos.cedula);
          lista.equipo = r.miembros;
          lista.pedidosAcceso = Q.atenderPedidos(lista.pedidosAcceso, llega.cuentaId, ctx.R.convertirMomentoATexto(new Date()));
          const nuevo = r.miembros.find((m) => m.id === r.llegaId);
          const aviso = quien.esTitular ? '' : `. Se avisó a ${nombrarAvisado()}`;
          const creada = existente ? '' : SE_CREO_LA_CUENTA;
          const quienComparte = quien.esTitular && quien.cuentaId !== sale.cuentaId ? `${quien.nombre} (titular), por ${sale.nombre},` : sale.nombre;
          ctx.firmarEquipo(`${quienComparte} compartió el acceso con ${llega.nombre}, hasta el ${nuevo.hasta ? fechaLegible(nuevo.hasta) : 'sin fecha de fin'}${aviso}${creada}`);
          Object.assign(estado, { form: null, prellenado: null });
          guardarYPintar('#equipo-relevo-titulo', `Se compartió el acceso con ${llega.nombre}${aviso}${creada}.`);
          return document.activeElement;
        },
      });
    }

    // loop_034 (§2.6; D-127): la confirmación y el aviso dicen que entra solo al equipo de esta lista
    function enviarInvitacion() {
      const { ids, errores, datos } = revisarInvitacion();
      if (mostrarErrores(errores, ids)) return;
      const existente = Q.buscarCuentaPorCedula(ctx.obtenerCuentas(), datos.cedula);
      const nombre = existente ? existente.nombre : datos.nombre;
      const hasta = datos.hasta || Q.proponerFinRotacion(aTexto(HOY), datos.papel, ctx.AJ);
      const l = describirLista();
      const deEstaLista = `esta lista (${l.servicio}, ${l.hospital})`;
      ctx.pedirConfirmacion({
        titulo: '¿Dar acceso a la lista?',
        texto: `${nombre} entra solo al equipo de ${deEstaLista} y verá los datos de sus pacientes. Revise que sea la persona correcta.`,
        detalle: [existente ? `Quién: ${existente.nombre}, cédula ${existente.cedula}, con su propia cuenta (ya la tenía)`
          : `Quién: ${datos.nombre}, cédula ${datos.cedula}, celular ${formatearCelular(datos.telefono)}, correo ${R.normalizarCorreo(datos.correo)}: se le crea su cuenta en QUIRO`,
        `Papel: ${Q.PAPELES[datos.papel]}`, `Hasta: ${hasta ? fechaLegible(hasta) : 'sin fecha de fin'}`, `Lista: ${ctx.obtenerDefinicionLista().nombre}, ${ctx.obtenerHospital().nombre}`],
        accion: 'Dar acceso',
        alConfirmar: () => {
          // §5.5: la regla vuelve a mirar el tope al confirmar (otra pestaña pudo llenarlo): si lanza, lo dice y nada cambia
          try {
            ctx.exigirIngresoAlEquipo(datos);
          } catch (error) {
            ctx.mostrarAvisoBreve(error.message);
            return $('invitar-cedula') || $('titulo-equipo');
          }
          const lista = ctx.registro;
          if (!existente) crearCuentaNueva(datos);
          lista.equipo = Q.agregarMiembro(lista.equipo, ctx.obtenerCuentas(), datos, HOY, ctx.AJ);
          const creada = existente ? '' : SE_CREO_LA_CUENTA;
          ctx.firmarEquipo(`${nombre} entró al equipo como ${datos.papel}, hasta el ${hasta ? fechaLegible(hasta) : 'sin fecha de fin'}${creada}`);
          Object.assign(estado, { form: null });
          guardarYPintar('#equipo-miembros-titulo', `${nombre} ya está en el equipo de ${deEstaLista}${creada}.`);
          return document.activeElement;
        },
      });
    }

    // loop_027 (§5.3): corrige la cuenta (nombre y teléfono); guardarCuentas pone al día el nombre en todas las listas.
    function enviarDatosMiembro() {
      const miembro = ctx.obtenerEquipo().find((m) => m.id === estado.datosId);
      const cuentas = ctx.obtenerCuentas();
      const antes = cuentas[miembro.cuentaId];
      const datos = leerDatosMiembro();
      const { ids, errores } = revisarDatosMiembro();
      if (mostrarErrores(errores, ids)) return;
      const registradas = Q.corregirCuenta(ctx.registroCompleto.cuentas, cuentas, miembro.cuentaId, datos);
      const cambios = Q.describirCambiosCuenta(antes, registradas[miembro.cuentaId]);
      const volver = `[data-miembro="${miembro.id}"] [data-corregir-datos]`;
      estado.datosId = null;
      if (!cambios) {
        pintar(volver);
        ctx.mostrarAvisoBreve('No había cambios en los datos.');
        return;
      }
      ctx.guardarCuentas(registradas);
      ctx.firmarEquipo(`Corrigió los datos de ${antes.nombre}: ${cambios}`);
      guardarYPintar(volver, `Quedaron los datos de ${registradas[miembro.cuentaId].nombre}.`);
    }

    function enviarModo() {
      const quien = ctx.obtenerQuien();
      const actual = ctx.obtenerModo();
      const { ids, errores, nuevo, llevaId } = revisarModo();
      if (mostrarErrores(errores, ids)) return;
      const definicion = D.CATALOGO_AJUSTES.find((d) => d.id === 'C.1');
      const lleva = llevaId ? ctx.obtenerEquipo().find((m) => m.id === llevaId) : null;
      const porque = $('modo-porque').value.trim();
      ctx.pedirConfirmacion({
        titulo: '¿Cambiar el modo de la lista?',
        texto: 'Cambia quién propone y quién autoriza en esta lista. Queda en «Cambios de ajustes» y se avisa al equipo.',
        detalle: [`De: ${A.formatearValor(definicion, actual)}`, `A: ${A.formatearValor(definicion, nuevo)}`,
          lleva ? `La lleva: ${lleva.nombre}` : (hayTratanteACargo() ? `A cargo: ${nombreTitular()} (tratante titular)` : 'A cargo: nadie (sin tratante a cargo)'),
          'No se restablece: para volver, se cambia otra vez.'],
        accion: 'Cambiar el modo',
        alConfirmar: () => {
          const lista = ctx.registro;
          const persona = ctx.obtenerPersona();
          lista.equipo = Q.aplicarModoAMiembros(lista.equipo, nuevo, llevaId);
          ctx.registrarCambioAjuste(A.crearEntradaCambio({
            definicion, nivel: 'lista', nivelId: ctx.obtenerDefinicionLista().id, nivelNombre: ctx.obtenerDefinicionLista().nombre,
            valorAnterior: actual, valorNuevo: nuevo, tipo: 'cambio', resultado: 'aplicado', porque,
            firma: { papel: persona.papel, nombre: persona.nombre }, cuando: ctx.R.convertirMomentoATexto(new Date()),
          }));
          ctx.firmarEquipo(`Cambió el modo de la lista: de ${A.formatearValor(definicion, actual).toLowerCase()} a ${A.formatearValor(definicion, nuevo).toLowerCase()}${lleva ? `; la lleva ${lleva.nombre}` : ''}. Se avisó al equipo`);
          Object.assign(estado, { form: null });
          guardarYPintar('#equipo-modo-titulo', `La lista ahora es ${A.formatearValor(definicion, nuevo).toLowerCase()}. Se avisó al equipo.`);
          return document.activeElement;
        },
      });
    }

    function enviarHasta() {
      const lista = ctx.registro;
      const { ids, errores, miembro } = revisarHasta();
      const texto = $('miembro-hasta').value;
      if (mostrarErrores(errores, ids)) return;
      lista.equipo = lista.equipo.map((m) => (m.id === miembro.id ? Object.assign({}, m, { hasta: texto || null, hastaPropuesto: false }) : m));
      ctx.firmarEquipo(`Cambió hasta cuándo está ${miembro.nombre}: ${texto ? `hasta el ${fechaLegible(texto)}` : 'sin fecha de fin'}`);
      estado.hastaId = null;
      guardarYPintar(`[data-miembro="${miembro.id}"] [data-cambiar-hasta]`, `Quedó la fecha de fin de ${miembro.nombre}.`);
    }

    function pedirBaja(id) {
      const lista = ctx.registro;
      const miembro = lista.equipo.find((m) => m.id === id);
      const error = Q.validarBaja(lista.equipo, id, ctx.obtenerModo(), HOY);
      if (error) {
        estado.bajaError = { id, mensaje: error };
        pintar(`[data-miembro="${id}"] [data-dar-baja]`);
        return;
      }
      estado.bajaError = null;
      ctx.pedirConfirmacion({
        titulo: `¿Dar de baja a ${miembro.nombre}?`,
        texto: 'Se cierra su acceso a esta lista. No se borra nada de lo que anotó, y la baja queda a la vista de todos, con su fecha.',
        detalle: [`${Q.PAPELES[miembro.papel]} · ${describirFechas(miembro)}`, `Lista: ${ctx.obtenerDefinicionLista().nombre}, ${ctx.obtenerHospital().nombre}`],
        accion: 'Dar de baja',
        alConfirmar: () => {
          lista.equipo = Q.darDeBaja(lista.equipo, id, HOY);
          ctx.firmarEquipo(`${miembro.nombre} dado de baja: se cerró su acceso; lo que anotó sigue en la lista`);
          guardarYPintar('#equipo-bajas-titulo', `${miembro.nombre} quedó de baja. Lo que anotó sigue en la lista.`);
          return document.activeElement;
        },
      });
    }

    function pedirElAcceso() {
      const lista = ctx.registro;
      const persona = ctx.obtenerPersona();
      lista.pedidosAcceso = Q.pedirAcceso(lista.pedidosAcceso, persona.cuentaId, persona.nombre, ctx.R.convertirMomentoATexto(new Date()));
      ctx.firmarEquipo(`${persona.nombre} pidió el acceso a la lista. Se avisó a ${nombrarAvisado()}`);
      ctx.guardarRegistro();
      ctx.repintarTodo();
      $('aviso-solo-mirar-texto').focus();
      ctx.mostrarAvisoBreve(hayTratanteACargo() ? `Se le avisó a ${nombreTitular()}. Él, o quien sale, le comparte el acceso.`
        : `Se le avisó a ${nombrarAvisado()}. Quien sale le comparte el acceso.`);
    }

    function confirmarQueSigue() {
      const lista = ctx.registro;
      const quien = ctx.obtenerQuien();
      lista.equipo = Q.confirmarQueSigue(lista.equipo, quien.miembro.id, HOY);
      ctx.firmarEquipo(`${quien.nombre} confirmó que sigue en el servicio`);
      ctx.guardarRegistro();
      ctx.repintarTodo();
      const titulo = $(`titulo-${vista.pantalla}`);
      if (titulo) titulo.focus();
      ctx.mostrarAvisoBreve(`Gracias: se le vuelve a preguntar en ${ctx.describirAjuste('C.2')}.`);
    }

    function conectarEventos() {
      document.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button');
        if (!objetivo || objetivo.disabled) return;
        if (objetivo.dataset.abrirRelevo) irAlRelevo(objetivo.dataset.abrirRelevo);
        else if (objetivo.dataset.pedirAcceso) pedirElAcceso();
        else if (objetivo.dataset.sigue) confirmarQueSigue();
      });
      const pantalla = $('pantalla-equipo');
      pantalla.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button');
        if (!objetivo || objetivo.disabled) return;
        if (objetivo.id === 'equipo-cambiar-modo') abrirFormulario('modo');
        else if (objetivo.id === 'equipo-invitar') abrirFormulario('invitar');
        else if (objetivo.dataset.cambiarHasta) {
          Object.assign(estado, { hastaId: objetivo.dataset.cambiarHasta, datosId: null, form: null, bajaError: null });
          pintar('#miembro-hasta');
        } else if (objetivo.dataset.corregirDatos) {
          Object.assign(estado, { datosId: objetivo.dataset.corregirDatos, hastaId: null, form: null, bajaError: null });
          pintar('#miembro-nombre');
        } else if (objetivo.dataset.darBaja) pedirBaja(objetivo.dataset.darBaja);
        else if (objetivo.dataset.cancelarEquipo) {
          const volver = { modo: '#equipo-cambiar-modo', relevo: '#equipo-relevo-titulo', invitar: '#equipo-invitar', hasta: '#equipo-miembros-titulo',
            datos: `[data-miembro="${estado.datosId}"] [data-corregir-datos]` };
          cerrarFormulario(volver[objetivo.dataset.cancelarEquipo]);
        }
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        const formularios = { 'form-relevo': enviarRelevo, 'form-invitar': enviarInvitacion, 'form-modo': enviarModo, 'form-hasta': enviarHasta,
          'form-datos-miembro': enviarDatosMiembro };
        if (Object.hasOwn(formularios, evento.target.id)) formularios[evento.target.id]();
      });
      // loop_033 (D-126): un error ya mostrado se borra en cuanto el campo vale (opciones, listas y fechas: también «change»)
      pantalla.addEventListener('change', (evento) => {
        if (evento.target.name === 'modo-nuevo') $('modo-lleva-zona').hidden = evento.target.value !== 'autogestionada';
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
        if (evento.target.id === 'invitar-cedula') revisarCedula('invitar');
        if (evento.target.id === 'relevo-cedula') revisarCedula('relevo');
        I.atenderCorreccion(evento, VALIDADORES);
      });
    }

    const reiniciar = () => Object.assign(estado, { form: null, hastaId: null, datosId: null, bajaError: null, prellenado: null });

    return Object.freeze({ pintar, crearAvisosLista, crearAvisoSoloMirar, abrirFormulario, conectarEventos, reiniciar, crearNotaCedula, validadores: VALIDADORES });
  }

  raiz.QuiroVistaEquipo = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
