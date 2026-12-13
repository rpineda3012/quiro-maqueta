'use strict';
// «Mi plan y facturas» (#plan), «Elegir plan y pagar» (#pagar) y «Cancelar el plan» (#cancelar) de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §4.2,
// §4.3, §5.1, matrices M1, M3 y M4; D-143 a D-147, D-154; P5, P6; amenazas T2, T3, T8). Bocetos (regla 5 de maquetas.md): textos llanos (D-144),
// una acción principal por pantalla, «Volver» arriba a la derecha (A4), deshacer en vez de «¿Está seguro?» (D-154).
// Solo DOM y foco: el estado del plan, el precio, las facturas, el cobro y los textos con números salen de app.js (ctx.obtenerPlanCuenta,
// ctx.describirPrecio, ctx.listarFacturas, ctx.armarPago); validar, pagar, cancelar y deshacer también (ctx.validarDatosFactura, ctx.validarTarjeta,
// ctx.pagarPro, ctx.cancelarPlan, ctx.deshacerCancelacion). La tarjeta vive solo en sus casillas: se vacían al pagar o al salir (T2) y nunca se
// guarda en esta vista. Todo texto entra por textContent (crearElemento), nunca como HTML (T3).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaMiPlan).

(function iniciarVistaMiPlan(raiz) {
  const CAMPOS = Object.freeze({ periodo: 'pagar-periodo', pais: 'pagar-pais' });
  // El orden es el de la pantalla: el foco va al primer error que se ve
  const IDS_PAGO = Object.freeze({ paisId: CAMPOS.pais, nombre: 'pagar-nombre', documento: 'pagar-documento', direccion: 'pagar-direccion', correo: 'pagar-correo',
    numero: 'pagar-numero', vence: 'pagar-vence', codigo: 'pagar-codigo' });
  const CLAVES_DATOS = Object.freeze(['nombre', 'documento', 'direccion', 'correo']);
  const CLAVES_TARJETA = Object.freeze(['numero', 'vence', 'codigo']);
  const TEXTOS = Object.freeze({
    titulo: 'Mi plan y facturas',
    tituloPagar: 'Elegir plan y pagar',
    tituloCancelar: 'Cancelar el plan',
    noPaga: Object.freeze({ equipo: 'Usted no paga: el plan de cada lista lo paga su tratante.', hospital: 'Usted no paga: sus listas las paga el hospital o la clínica.' }),
    sinEmpezar: (dias) => `Sus ${dias} días con todo empiezan cuando agrega su primera lista. No pedimos tarjeta.`,
    // A19: la prueba «termina» el día que dice la línea de cobertura (el primer día sin cobertura): una fecha, una lectura (D-144)
    prueba: (dias, fecha) => `Prueba gratis: le ${dias === 1 ? 'queda 1 día' : `quedan ${dias} días`}; termina el ${fecha}.`,
    pruebaAviso: (fecha) => `Su prueba termina el ${fecha}. Si no elige Pro, sus listas quedan en solo lectura; nada se borra.`,
    gratis: (fecha) => `Su prueba terminó el ${fecha}. Sus listas están en solo lectura: usted y su equipo ven todo, pero no anotan ni cambian nada. Nada se borra.`,
    // loop_044, CR-1: el nombre del plan («Pro al mes», «Pro al año», «Pro») sale de PC.nombrarPlan, la misma fuente que «Suscripciones»
    pro: (nombre, fecha) => `${nombre}. Se renueva el ${fecha}.`,
    proCancelado: (fecha) => `Canceló su plan Pro. Sigue hasta el ${fecha}.`,
    sinFacturas: 'Todavía no hay facturas.',
    sinListas: 'Ninguna todavía',
    cancelar: (fecha) => `Su plan Pro sigue hasta el ${fecha}. Después, usted y su equipo ven todo pero no anotan ni cambian nada. Nada se borra y puede volver a Pro cuando quiera.`,
    empieza: (fecha) => `Su Pro empieza el ${fecha}, cuando terminan sus días gratis: no pierde ninguno.`,
    renueva: (fecha) => `Se renueva el ${fecha} por el mismo monto. Cancela cuando quiera.`,
    sinPrecio: (pais) => `Todavía no vendemos Pro en ${pais}. Escríbanos en «Hablemos».`,
    pistaVence: 'Por ejemplo 08/29.',
    // D-134 (4), A17: la regla de la prueba que decía la sección «Mi plan» de antes (vista_plan.js) sigue a la vista donde la prueba importa
    reglaPrueba: (dias) => `La prueba gratis dura ${dias} días y es una sola por tratante titular, atada a su cédula, su correo confirmado y su registro profesional. Solo el equipo de QUIRO la extiende, una vez y con un motivo anotado.`,
  });
  // loop_044, CR-1 (DISENO_REVISION_NAVEGACION.md §4.2): el nombre y la fecha de la fila «Plan» viven en plan_cuenta.js (PC.nombrarPlan, PC.elegirFechaPlan)
  const ESTADOS_QUE_ELIGEN_PRO = Object.freeze(['sinEmpezar', 'prueba', 'gratis']);
  const COLUMNAS_FACTURAS = Object.freeze([['numero', 'Número'], ['fecha', 'Fecha'], ['cubre', 'Cubre'], ['impuestos', 'Impuestos'], ['total', 'Total']]);

  function crear(ctx) {
    const { D, C, I, R, PC, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, mostrarErrorCampo, crearIcono } = I;
    const estadoVacio = () => ({ aviso: null, recienCancelado: false, pago: { periodo: null, paisId: null, conPrecio: false, borrador: null } });
    let estado = estadoVacio();
    let trabajo = Promise.resolve();
    const legible = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
    const cuentaId = () => ctx.obtenerPersona().cuentaId;

    const crearBanda = (pantalla, titulo, volver) => $(`banda-${pantalla}`).replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
      crearElemento('div', {}, [crearElemento('h1', { id: `titulo-${pantalla}`, tabindex: '-1', texto: titulo })]),
      volver ? crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver', atributos: { id: `${pantalla}-volver` } }) : null,
    ]));
    const crearSeccion = (id, titulo, hijos) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto: titulo }), ...hijos.filter(Boolean)]);
    const crearDatos = (id, filas) => crearElemento('dl', { clase: 'datos', id }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    const crearAvisoInfo = (id, texto) => crearElemento('div', { clase: 'aviso-info', id, role: 'status' }, [crearIcono('info', 20), crearElemento('p', { clase: 'aviso-info-texto', texto })]);

    function irA(pantalla) {
      ctx.cambiarHash(pantalla);
      ctx.irAPantalla(pantalla, true);
    }

    // ---------- #plan ----------
    // loop_031 (§4.6; C-14 de loop_035): las listas que paga el plan son las del titular que no cubre el hospital (ni las por confirmar del piloto)
    const pagaElHospital = (listaId) => [C.TIPOS_COBERTURA.hospital, C.TIPOS_COBERTURA.porConfirmar].includes(ctx.obtenerCobertura(listaId).tipo);
    function describirListas(id) {
      const listas = ctx.listarDefiniciones().filter((l) => l.titularId === id && !pagaElHospital(l.id));
      // Q4-7: con el servicio, porque un titular puede tener varias listas en el mismo hospital
      return listas.length ? listas.map((l) => `${l.nombre} · ${D.ESPECIALIDADES[l.especialidadId]} · ${ctx.obtenerHospitales()[l.hospitalId].nombre}`).join('; ') : TEXTOS.sinListas;
    }

    function describirEstado(plan, id) {
      const textos = {
        noPaga: () => TEXTOS.noPaga[plan.motivo],
        sinEmpezar: () => TEXTOS.sinEmpezar(ctx.obtenerDiasPrueba(id)),
        prueba: () => (plan.avisar ? TEXTOS.pruebaAviso(legible(plan.venceEl)) : TEXTOS.prueba(plan.diasQuedan, legible(plan.venceEl))),
        gratis: () => TEXTOS.gratis(legible(plan.venceEl)),
        pro: () => TEXTOS.pro(PC.nombrarPlan(plan), legible(plan.renuevaEl)),
        proCancelado: () => TEXTOS.proCancelado(legible(plan.ultimoDiaPagado)),
        pagoFallido: () => `${ctx.describirGracia(id)}.`,
      };
      return textos[plan.estado]();
    }

    // La acción principal de cada estado (§5.1): «Elegir Pro», «Seguir con Pro» (o «Deshacer», recién cancelado) o ninguna
    function crearAccion(plan) {
      if (ESTADOS_QUE_ELIGEN_PRO.includes(plan.estado)) {
        return crearBotonIconoTexto({ icono: 'chevron-right', texto: 'Elegir Pro', clase: 'boton--principal', atributos: { id: 'plan-elegir-pro' } });
      }
      if (plan.estado !== 'proCancelado') return null;
      return estado.recienCancelado
        ? crearBotonIconoTexto({ icono: 'undo-2', texto: 'Deshacer', clase: 'boton--principal', atributos: { id: 'plan-deshacer' } })
        : crearBotonIconoTexto({ icono: 'undo-2', texto: 'Seguir con Pro', clase: 'boton--principal', atributos: { id: 'plan-seguir-pro' } });
    }

    function crearEstado(plan, id) {
      const parrafo = crearElemento('p', { clase: 'plan-estado-texto', id: 'plan-estado', tabindex: '-1', texto: describirEstado(plan, id) });
      // Nunca solo color: el ámbar lleva su ícono y su texto
      const caja = plan.avisar ? crearElemento('div', { clase: 'aviso aviso--caduca', role: 'status' }, [I.crearIconoEstado('caduca', 20), parrafo])
        : crearElemento('div', { clase: 'plan-estado' }, [parrafo]);
      const accion = crearAccion(plan);
      return [caja, accion ? crearElemento('div', { clase: 'acciones-bloque' }, [accion]) : null];
    }

    function crearFilas(plan, id) {
      const fecha = PC.elegirFechaPlan(plan);
      return [['Plan', PC.nombrarPlan(plan)], ['Precio', ctx.describirPrecio(id)], fecha ? [fecha.rotulo, legible(fecha.fecha)] : null,
        ['Listas que cubre', describirListas(id)], ['Puestos usados del equipo', ctx.describirPuestosPlan(id)]].filter(Boolean);
    }

    // loop_044, CR-1 (§4.2): la tabla de facturas, la misma para «Mi plan y facturas» y para «Suscripciones» del equipo de QUIRO (solo cambia el id)
    function crearTablaFacturas(facturas, idTabla) {
      return crearElemento('div', { clase: 'tabla-hospitales-marco' }, [crearElemento('table', { clase: 'tabla-hospitales tabla-facturas', id: idTabla }, [
        crearElemento('thead', {}, [crearElemento('tr', {}, COLUMNAS_FACTURAS.map(([, rotulo]) => crearElemento('th', { scope: 'col', texto: rotulo })))]),
        crearElemento('tbody', {}, facturas.map((f) => crearElemento('tr', {}, COLUMNAS_FACTURAS.map(([clave, rotulo], i) => (i === 0
          ? crearElemento('th', { scope: 'row', 'data-rotulo': rotulo, texto: `N.º ${f.numero}` })
          : crearElemento('td', { 'data-rotulo': rotulo, texto: f[clave] })))))),
      ])]);
    }

    function crearFacturas(id) {
      const facturas = ctx.listarFacturas(id);
      const contenido = facturas.length === 0 ? crearElemento('p', { clase: 'texto-bloque', id: 'plan-sin-facturas', texto: TEXTOS.sinFacturas })
        : crearTablaFacturas(facturas, 'plan-facturas');
      return crearSeccion('plan-facturas-titulo', 'Facturas', [contenido]);
    }

    function crearEnlaces(plan) {
      return crearElemento('ul', { clase: 'enlaces-plan' }, [
        plan.estado === 'pro' ? crearElemento('li', {}, [crearElemento('a', { clase: 'enlace-texto', href: '#cancelar', id: 'plan-cancelar', texto: 'Cancelar el plan' })]) : null,
        crearElemento('li', {}, [crearElemento('a', { clase: 'enlace-texto', href: '#descargar', id: 'plan-descargar', texto: 'Descargar mis datos' })]),
      ].filter(Boolean));
    }

    function pintarPlan() {
      const id = cuentaId();
      const plan = ctx.obtenerPlanCuenta(id);
      if (plan.estado !== 'proCancelado') estado.recienCancelado = false;
      crearBanda('plan', TEXTOS.titulo, true);
      const conPlan = plan.estado !== 'noPaga';
      $('plan-cuerpo').replaceChildren(...[
        estado.aviso ? crearAvisoInfo('plan-aviso', estado.aviso) : null,
        crearSeccion('plan-estado-titulo', 'Su plan', [...crearEstado(plan, id), conPlan ? crearDatos('plan-datos', crearFilas(plan, id)) : null,
          ESTADOS_QUE_ELIGEN_PRO.includes(plan.estado) ? crearElemento('p', { clase: 'nota', id: 'plan-regla-prueba', texto: TEXTOS.reglaPrueba(ctx.obtenerDiasPrueba(id)) }) : null]),
        conPlan ? crearFacturas(id) : null,
        crearEnlaces(plan),
      ].filter(Boolean));
    }

    // ---------- #pagar (una sola pantalla, D-144) ----------
    const leer = (id) => ($(id) ? $(id).value : '');
    const leerDatos = () => Object.assign({ paisId: I.leerEleccion(CAMPOS.pais) || estado.pago.paisId }, Object.fromEntries(CLAVES_DATOS.map((c) => [c, leer(IDS_PAGO[c])])));
    const leerTarjeta = () => Object.fromEntries(CLAVES_TARJETA.map((c) => [c, leer(IDS_PAGO[c])]));
    function vaciarTarjeta() {
      CLAVES_TARJETA.forEach((c) => { if ($(IDS_PAGO[c])) $(IDS_PAGO[c]).value = ''; });
    }
    // Lo escrito en los datos de la factura sobrevive a cambiar el periodo o el país (la tarjeta, no: T2)
    function guardarBorrador() {
      if ($(IDS_PAGO.nombre)) estado.pago.borrador = Object.fromEntries(CLAVES_DATOS.map((c) => [c, leer(IDS_PAGO[c])]));
    }

    function crearTarjeta(p) {
      return crearSeccion('pagar-tarjeta-titulo', 'Tarjeta', [
        crearElemento('div', { clase: 'aviso aviso--caduca aviso-tarjeta', id: 'pagar-aviso-tarjeta', role: 'note' }, [I.crearIconoEstado('caduca', 20),
          crearElemento('strong', { texto: p.avisoTarjeta })]),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: IDS_PAGO.numero, etiqueta: 'Número de la tarjeta', ancho: 'largo', atributos: { inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false' } }),
          crearCampo({ id: IDS_PAGO.vence, etiqueta: 'Vence (mes/año)', pista: TEXTOS.pistaVence, ancho: 'corto', atributos: { autocomplete: 'off' } }),
          crearCampo({ id: IDS_PAGO.codigo, etiqueta: 'Código de seguridad', ancho: 'corto', atributos: { inputmode: 'numeric', autocomplete: 'off' } }),
        ]),
        crearElemento('p', { clase: 'pagar-total', id: 'pagar-total', role: 'status', texto: p.textoPago }),
        p.empiezaEl ? crearElemento('p', { clase: 'texto-bloque', id: 'pagar-empieza', texto: TEXTOS.empieza(legible(p.empiezaEl)) }) : null,
        p.renuevaEl ? crearElemento('p', { clase: 'texto-bloque', id: 'pagar-renueva', texto: TEXTOS.renueva(legible(p.renuevaEl)) }) : null,
      ]);
    }

    function pintarPagar() {
      const p = ctx.armarPago(estado.pago.periodo, estado.pago.paisId);
      Object.assign(estado.pago, { periodo: p.periodo, paisId: p.paisId, conPrecio: p.conPrecio });
      const b = estado.pago.borrador || Object.assign({ direccion: '' }, p.precargados);
      crearBanda('pagar', TEXTOS.tituloPagar, true);
      $('pagar-cuerpo').replaceChildren(...[
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearEleccion({ id: CAMPOS.periodo, leyenda: '¿Cada cuánto paga?', opciones: p.periodos, valor: p.periodo, ancho: 'completo' }),
        ]),
        crearSeccion('pagar-factura-titulo', 'Datos de la factura', [crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearEleccion({ id: CAMPOS.pais, leyenda: 'País', opciones: p.paises, valor: p.paisId, ancho: 'completo' }),
          crearCampo({ id: IDS_PAGO.nombre, etiqueta: 'Nombre o razón social', valor: b.nombre, ancho: 'largo', atributos: { autocomplete: 'name' } }),
          crearCampo({ id: IDS_PAGO.documento, etiqueta: p.documento.rotulo, valor: b.documento, pista: p.documento.pista, ancho: 'largo', atributos: { spellcheck: 'false' } }),
          crearCampo({ id: IDS_PAGO.direccion, etiqueta: 'Dirección', valor: b.direccion, ancho: 'largo', atributos: { autocomplete: 'street-address' } }),
          crearCampo({ id: IDS_PAGO.correo, etiqueta: 'Correo para la factura', tipo: 'email', valor: b.correo, ancho: 'largo',
            atributos: { autocomplete: 'email', spellcheck: 'false', autocapitalize: 'off' } }),
        ])]),
        p.conPrecio ? crearTarjeta(p) : crearElemento('div', { clase: 'acciones-bloque' }, [
          crearElemento('p', { clase: 'texto-bloque', id: 'pagar-sin-precio', role: 'status', texto: TEXTOS.sinPrecio(p.nombrePais) }),
          crearBotonIconoTexto({ icono: 'mail-plus', texto: 'Hablemos', atributos: { id: 'pagar-hablemos' } }),
        ]),
      ].filter(Boolean));
      $('pagar-pie').replaceChildren(...(p.conPrecio
        ? [crearBotonIconoTexto({ icono: 'check', texto: `Pagar ${p.textoTotal}`, clase: 'boton--principal', atributos: { id: 'pagar-boton', type: 'submit' } })] : []));
    }

    // D-126: el validador sin efectos (lee la pantalla; no pinta ni enfoca)
    function validarPago() {
      const errores = Object.assign({}, ctx.validarDatosFactura(leerDatos()), estado.pago.conPrecio ? ctx.validarTarjeta(leerTarjeta()) : {});
      return { ids: IDS_PAGO, errores };
    }
    const VALIDADORES = Object.freeze({ 'form-pagar': validarPago });

    function mostrarErrores(errores) {
      Object.entries(IDS_PAGO).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(IDS_PAGO).find((clave) => errores[clave] && $(IDS_PAGO[clave]));
      if (!primero) return false;
      const control = $(IDS_PAGO[primero]);
      const destino = String(control.tagName).toLowerCase() === 'fieldset' ? control.querySelector('input') : control;
      if (destino) destino.focus();
      return true;
    }

    async function pagar() {
      guardarBorrador();
      const { errores } = validarPago();
      if (mostrarErrores(errores)) return;
      const pedido = { periodo: estado.pago.periodo, datosFactura: leerDatos(), tarjeta: leerTarjeta() };
      vaciarTarjeta();
      const r = await ctx.pagarPro(pedido);
      if (r && r.error) {
        mostrarErrores({ [r.campo]: r.error });
        return;
      }
      estado.pago = estadoVacio().pago;
      estado.aviso = r.aviso;
      irA('plan');
    }

    function cambiarEleccion(evento) {
      guardarBorrador();
      estado.pago.periodo = I.leerEleccion(CAMPOS.periodo) || estado.pago.periodo;
      estado.pago.paisId = I.leerEleccion(CAMPOS.pais) || estado.pago.paisId;
      const nombre = evento.target.name;
      pintarPagar();
      const control = $(nombre);
      const destino = control && String(control.tagName).toLowerCase() === 'fieldset' ? control.querySelector('input:checked') : control;
      if (destino) destino.focus();
    }

    // ---------- #cancelar (mismos pasos que contratar, sin preguntas ni ofertas: FTC «click to cancel») ----------
    function pintarCancelar() {
      const plan = ctx.obtenerPlanCuenta(cuentaId());
      crearBanda('cancelar', TEXTOS.tituloCancelar, true);
      $('cancelar-cuerpo').replaceChildren(
        crearElemento('p', { clase: 'texto-bloque', id: 'cancelar-texto', texto: TEXTOS.cancelar(legible(plan.ultimoDiaPagado)) }),
        crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'x', texto: 'Cancelar mi plan Pro', clase: 'boton--principal', atributos: { id: 'cancelar-boton' } }),
        ]),
      );
    }

    function cancelar() {
      const r = ctx.cancelarPlan();
      estado.recienCancelado = true;
      estado.aviso = null;
      irA('plan');
      I.mostrarAvisoBreve(r.aviso);
    }

    function deshacer() {
      const r = ctx.deshacerCancelacion();
      estado.recienCancelado = false;
      pintarPlan();
      $('plan-estado').focus();
      I.mostrarAvisoBreve(r.aviso);
    }

    function elegirPro() {
      estado.pago = estadoVacio().pago;
      estado.aviso = null;
      irA('pagar');
    }

    function conectarEventos() {
      const acciones = {
        'plan-volver': () => irA('cuenta'), 'plan-elegir-pro': elegirPro, 'plan-seguir-pro': deshacer, 'plan-deshacer': deshacer,
        'pagar-volver': () => { vaciarTarjeta(); irA('plan'); }, 'pagar-hablemos': () => irA('hablemos'),
        'cancelar-volver': () => irA('plan'), 'cancelar-boton': cancelar,
      };
      ['plan', 'pagar', 'cancelar'].forEach((pantalla) => {
        $(`pantalla-${pantalla}`).addEventListener('click', (evento) => {
          const boton = evento.target.closest('button');
          if (boton && Object.hasOwn(acciones, boton.id)) acciones[boton.id]();
        });
      });
      const seccion = $('pantalla-pagar');
      const atenderCambio = (evento) => {
        if (evento.type === 'change' && evento.target && [CAMPOS.periodo, CAMPOS.pais].includes(evento.target.name)) {
          cambiarEleccion(evento);
          return;
        }
        I.atenderCorreccion(evento, VALIDADORES);
      };
      seccion.addEventListener('input', atenderCambio);
      seccion.addEventListener('change', atenderCambio);
      $('form-pagar').addEventListener('submit', (evento) => {
        evento.preventDefault();
        trabajo = pagar();
      });
    }

    // Lo de la persona que estaba (T2, T13): al entrar o salir se descarta, también la tarjeta escrita
    function reiniciar() {
      vaciarTarjeta();
      estado = estadoVacio();
    }

    const esperar = () => trabajo;

    // loop_044, CR-5 (U-08; B-4): «Listo: tiene Pro…» se ve al llegar del pago y al repintar; app.js lo hace olvidar al salir de «Mi plan y facturas»
    function olvidarAviso() {
      estado.aviso = null;
    }

    return Object.freeze({ pintarPlan, pintarPagar, pintarCancelar, conectarEventos, reiniciar, vaciarTarjeta, olvidarAviso, esperar, crearTablaFacturas, validadores: VALIDADORES, TEXTOS });
  }

  raiz.QuiroVistaMiPlan = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
