'use strict';
// Página «Mi cuenta» (decisiones 1 y 2 de loop_018; catálogo C.8 y C.9; D-10, D-19, D-59, D-66): datos de la persona,
// «Entrada y seguridad» (sesiones y contraseña, vista_entrada_seguridad.js), «Mis acciones» (lo que firmó y lo que cambió en
// su cuenta) y «Acerca de QUIRO» con el papel de la IA. Sus listas están en «Mis listas» (vista_mis_listas.js; loop_034,
// D-120 (1): un solo lugar).
// Entrada con correo y contraseña (D-133): la contraseña se guarda solo como huella (D-034-1). «Mis datos» (loop_034,
// DISENO_CAMBIOS_DE_FLUJO.md §4.2 y §4.3): el nombre se cambia sin código; celular, correo y registro, con un código al
// correo actual (y uno al nuevo si cambia el correo). Las reglas viven en cuenta.js; la escritura, en app.js.
// loop_036, tanda 2e (DISENO_EQUIPO_QUIRO.md §2.4): el hospital que administra se nombra con los vigentes (ctx.obtenerHospitales).
// loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8.1): «Sus pedidos a QUIRO» (vista_sus_pedidos.js), entre «Entrada y seguridad» y «Mi plan».
// loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §1): «Mi plan» son dos enlaces, «Mi plan y facturas» (vista_mi_plan.js) y «Descargar mis datos».
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaCuenta).

(function iniciarVistaCuenta(raiz) {
  const ACCIONES_A_LA_VISTA = 15;
  const TEXTO_DECLARO = 'Declaro que este registro profesional es mío';
  const AVISO_SUS_DATOS = 'Al correo anterior le llega el aviso «Sus datos cambiaron; si no fue usted, avise».';
  const DONDE_AUDITORIA = 'Su cuenta';

  function crear(ctx) {
    const { D, Q, A, I, CU, R, $ } = ctx;
    const { crearElemento, crearBotonAyuda, crearIcono, crearBotonIconoTexto, crearCampo, crearGrupoOpciones, mostrarErrorCampo } = I;
    const REGLAS_CUENTA = ctx.reglasCuenta;
    const limpiar = R.limpiarTexto;
    // corrigiendo (loop_027): el formulario «Corregir mis datos» está abierto. borrador (loop_034): lo escrito en él, que
    // sobrevive a los redibujos de los códigos. cambio: los códigos que pide lo escrito (§4.3) =
    // { fila, pedidos: [propósito], para, codigos: { propósito: código }, repetidos: { campo: error } }.
    const estado = { todasLasAcciones: false, corrigiendo: false, borrador: null, cambio: null };

    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearSeccion = (id, titulo, hijos, ayuda) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1' }, [titulo, ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
      ...hijos,
    ]);
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));

    // ---------- Mis datos (§4.2; C-10: el celular es un dato de contacto, no la entrada; D-134 (5): el registro se declara) ----------
    const IDS_MIS_DATOS = Object.freeze({ nombre: 'mis-datos-nombre', telefono: 'mis-datos-telefono', correo: 'mis-datos-correo', registro: 'mis-datos-registro',
      declaro: 'mis-datos-declaro' });
    const PREFIJOS = Object.freeze({ cambioDatos: 'mis-datos-cambio', correoNuevo: 'mis-datos-correo-nuevo' });
    const LEYENDAS = Object.freeze({ cambioDatos: 'Confirmar el cambio', correoNuevo: 'Confirmar el correo nuevo' });
    const PROPOSITO_DE = Object.freeze(Object.fromEntries(Object.entries(PREFIJOS).map(([proposito, prefijo]) => [prefijo, proposito])));

    function describirCorreo(cuenta) {
      if (limpiar(cuenta.correo) === '') return 'sin correo: agréguelo con «Corregir mis datos»';
      return `${cuenta.correo} · ${cuenta.correoConfirmado ? 'confirmado' : 'sin confirmar'}`;
    }

    // Un registro viejo sin la marca de declarado se muestra solo (§4.7)
    function describirRegistro(cuenta) {
      const registro = limpiar(cuenta.registroProfesional);
      if (registro === '') return 'sin anotar';
      return cuenta.registroDeclarado ? `${registro} · declarado como suyo` : registro;
    }

    const crearBorrador = (cuenta) => ({ nombre: cuenta.nombre, telefono: R.formatearCelular(cuenta.telefono), correo: cuenta.correo || '',
      registro: cuenta.registroProfesional || '', declaro: false });
    const esRegistroDistinto = (cuenta, registro) => CU.normalizarRegistro(registro) !== CU.normalizarRegistro(cuenta.registroProfesional);
    const estaConfirmado = (proposito) => Boolean(estado.cambio && estado.cambio.codigos[proposito] && estado.cambio.codigos[proposito].confirmadoPara);

    // A quién va cada código: al correo actual de la cuenta, o al nuevo que se escribió (§4.3)
    const obtenerDestino = (proposito, cuenta) => (proposito === CU.PROPOSITOS.cambioDatos ? cuenta.correo : estado.borrador.correo);

    // El grupo del correo nuevo aparece cuando el código al correo actual ya está confirmado y no hay repetidos (fila 4)
    function crearGruposCodigo(cuenta) {
      if (!estado.cambio) return [];
      const visibles = estado.cambio.pedidos.filter((proposito, i) => i === 0
        || (estaConfirmado(estado.cambio.pedidos[i - 1]) && Object.keys(estado.cambio.repetidos).length === 0));
      return visibles.map((proposito) => {
        const c = estado.cambio.codigos[proposito];
        return I.crearGrupoCodigo({ prefijo: PREFIJOS[proposito], leyenda: LEYENDAS[proposito], cifras: REGLAS_CUENTA.cifrasCodigo,
          estado: { enviado: c ? c.enviado : null, confirmado: Boolean(c && c.confirmadoPara) }, destinoVisible: CU.enmascararCorreo(obtenerDestino(proposito, cuenta)) });
      });
    }

    function crearFormMisDatos(cuenta) {
      const b = estado.borrador;
      return crearElemento('form', { id: 'form-mis-datos', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Corregir mis datos' }, [
        // §11.2: nombre 6 · celular 6 / correo 6 · registro 6 / casilla 12 / grupos de código
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'mis-datos-nombre', etiqueta: 'Nombres y apellidos', valor: b.nombre, atributos: { autocomplete: 'name' }, ancho: 'largo' }),
          // loop_033 (§5.5, P2): es el celular de la cuenta (D-131); se llena con el formato de pantalla (§4.6)
          crearCampo({ id: 'mis-datos-telefono', etiqueta: 'Celular', tipo: 'tel', valor: b.telefono, pista: I.PISTA_CELULAR_CUENTA,
            atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO, autocomplete: 'tel' }, ancho: 'largo' }),
          crearCampo({ id: 'mis-datos-correo', etiqueta: 'Correo', tipo: 'email', valor: b.correo, pista: 'Ahí le llegan los códigos y los avisos de QUIRO.',
            atributos: { autocomplete: 'email', spellcheck: 'false', autocapitalize: 'off' }, ancho: 'largo' }),
          crearCampo({ id: 'mis-datos-registro', etiqueta: 'Registro profesional', valor: b.registro, pista: 'Su número de registro profesional, tal como lo tiene.',
            atributos: { maxlength: REGLAS_CUENTA.maximoLetrasRegistro + 1 }, ancho: 'largo' }),
          // D-134 (2): aparece al escribir un registro distinto del guardado, sin error (§4.3)
          crearGrupoOpciones({ id: 'mis-datos-declaro', leyenda: 'Declaración', tipo: 'checkbox', ancho: 'completo', oculto: !esRegistroDistinto(cuenta, b.registro),
            opciones: [{ valor: 'si', texto: TEXTO_DECLARO, marcada: b.declaro }] }),
        ]),
        ctx.equipo.crearNotaCedula(cuenta.cedula, true),
        ...crearGruposCodigo(cuenta),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'cancelar-mis-datos', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'save', texto: estado.cambio ? 'Confirmar y guardar' : 'Guardar mis datos', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearMisDatos(cuenta) {
      return crearSeccion('cuenta-datos-titulo', 'Mis datos', [
        estado.corrigiendo ? crearFormMisDatos(cuenta) : crearDatos([
          ['Nombre', cuenta.nombre],
          ['Cédula (inventada)', cuenta.cedula],
          ['Celular', `${R.formatearCelular(cuenta.telefono)} (inventado)`],
          ['Correo', describirCorreo(cuenta)],
          ['Registro profesional', describirRegistro(cuenta)],
        ]),
        estado.corrigiendo ? null : crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'pencil', texto: 'Corregir mis datos', atributos: { id: 'cuenta-corregir-datos' } })]),
        crearAvisoInfo([crearElemento('strong', { texto: 'En la maqueta no hay entrada real.' }),
          ' No se envía ningún correo y la contraseña se guarda solo como huella en este navegador. En QUIRO cada persona entra con su propia cuenta y su contraseña: así cada anotación queda firmada por quien la hizo.']),
      ], { tema: 'cuenta', nombre: 'mi cuenta' });
    }

    // ---------- Mis acciones (C.8: lo que cada uno anota queda firmado y visible) ----------
    // loop_034 (§4.4; D-108 (4)): más la auditoría de su propia cuenta, que solo ve su dueño
    function armarEntradas(cuentaId) {
      const entradas = [];
      ctx.listarDefiniciones().forEach((l) => {
        const lista = ctx.registroCompleto.listas[l.id];
        lista.pacientes.forEach((p) => p.historial.forEach((e) => entradas.push(Object.assign({ donde: `${p.nombre} · ${l.nombre}` }, e))));
        lista.equipoHistorial.forEach((e) => entradas.push(Object.assign({ donde: `Equipo · ${l.nombre}` }, e)));
      });
      ctx.registroCompleto.cambiosAjustes.forEach((c) => {
        const definicion = D.CATALOGO_AJUSTES.find((d) => d.id === c.ajusteId);
        const que = c.resultado === 'frenado'
          ? `Intentó cambiar el ajuste ${c.ajusteId} (${definicion.titulo}): frenado por un límite de seguridad`
          : `${c.tipo === 'restablecimiento' ? 'Restableció' : 'Cambió'} el ajuste ${c.ajusteId} (${definicion.titulo}): ahora ${A.formatearValor(definicion, c.valorNuevo)}`;
        entradas.push({ que, papel: c.papel, nombre: c.nombre, cuando: c.cuando, donde: `Ajustes · ${c.nivelNombre}` });
      });
      (ctx.registroCompleto.auditoriaCuentas || []).filter((e) => e.cuentaId === cuentaId)
        .forEach((e) => entradas.push({ que: e.que, papel: e.papel, nombre: e.nombre, cuando: e.cuando, donde: DONDE_AUDITORIA }));
      return entradas;
    }

    // Paso 3b (H3-1): con todos los nombres de la cuenta, para que corregir el nombre no esconda lo ya firmado.
    function crearMisAcciones(cuenta, cuentaId) {
      const acciones = Q.listarAccionesDe(Q.listarNombresDeCuenta(cuenta), armarEntradas(cuentaId));
      const visibles = estado.todasLasAcciones ? acciones : acciones.slice(0, ACCIONES_A_LA_VISTA);
      return crearSeccion('cuenta-acciones-titulo', `Mis acciones (${acciones.length})`, [
        crearElemento('p', { clase: 'nota', texto: 'Todo lo que usted firmó, en todas sus listas, como en el historial de cada paciente. Nada se borra; lo más reciente, arriba.' }),
        acciones.length
          ? crearElemento('ol', { clase: 'historial', 'aria-labelledby': 'cuenta-acciones-titulo' }, visibles.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
            crearElemento('p', { clase: 'historial-que', texto: e.que }),
            crearElemento('p', { clase: 'historial-firma', texto: `${e.donde} · ${ctx.describirMomento(e.cuando)}` }),
          ])))
          : crearElemento('p', { clase: 'texto-bloque', texto: 'Todavía no firmó nada.' }),
        acciones.length > ACCIONES_A_LA_VISTA ? crearElemento('div', {}, [crearElemento('button', { type: 'button', clase: 'boton boton--terciario', id: 'cuenta-mostrar-acciones',
          'aria-expanded': estado.todasLasAcciones ? 'true' : 'false', texto: estado.todasLasAcciones ? `Mostrar solo las ${ACCIONES_A_LA_VISTA} más recientes` : `Mostrar las ${acciones.length}` })]) : null,
      ]);
    }

    // ---------- Acerca de QUIRO (decisión 2; D-66): las mismas palabras que el README de la maqueta ----------
    function crearAcercaDe() {
      return crearSeccion('cuenta-acerca-titulo', 'Acerca de QUIRO', [
        crearElemento('p', { clase: 'texto-bloque', texto: 'Papel de la IA en QUIRO y en esta maqueta.' }),
        crearElemento('ol', { clase: 'lista-acerca' }, D.ACERCA_DE_QUIRO.puntos.map((p) => crearElemento('li', {}, [crearElemento('strong', { texto: p.titulo }), ` ${p.texto}`]))),
        crearElemento('p', { clase: 'texto-bloque', texto: D.ACERCA_DE_QUIRO.reglasClinicas }),
      ]);
    }

    const crearNotaAdministrador = (persona) => crearElemento('p', { clase: 'texto-bloque', id: 'cuenta-nota-administrador',
      texto: `Usted administra ${ctx.obtenerHospitales()[persona.administraHospitalId].nombre}: el hospital paga sus listas.` });

    // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §1, M4): «Mi plan» pasa a dos enlaces; el plan, el precio y las facturas viven en «Mi plan y facturas»
    // (vista_mi_plan.js), también para quien no paga (lo lee ahí)
    const crearSeccionMiPlan = () => crearSeccion('cuenta-plan-titulo', 'Mi plan', [crearElemento('ul', { clase: 'enlaces-plan', id: 'cuenta-plan' }, [
      crearElemento('li', {}, [crearElemento('a', { clase: 'enlace-texto', href: '#plan', id: 'cuenta-ir-plan', texto: 'Mi plan y facturas' })]),
      crearElemento('li', {}, [crearElemento('a', { clase: 'enlace-texto', href: '#descargar', id: 'cuenta-ir-descargar', texto: 'Descargar mis datos' })]),
    ])], { tema: 'miPlan', nombre: 'mi plan' }); // loop_041, paso 3b (R-3): su ayuda vuelve a abrirse desde aquí

    function pintar() {
      const persona = ctx.obtenerPersona();
      const cuenta = ctx.obtenerCuentas()[persona.cuentaId];
      const desplazamiento = $('cuenta-cuerpo').scrollTop;
      $('banda-cuenta').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-cuenta', tabindex: '-1' }, ['Mi cuenta', crearBotonAyuda('cuenta', 'mi cuenta')]),
        crearElemento('p', { clase: 'nota-pagina', texto: `${persona.nombre} · ${persona.papelVisible}. Cada persona con su propia cuenta.` }),
      ])]));
      if (estado.corrigiendo && !estado.borrador) estado.borrador = crearBorrador(cuenta);
      // loop_033 (defecto 21): una sección que no aplica es null; null no es un nodo y el DOM lo escribiría como texto: se filtra aquí.
      $('cuenta-cuerpo').replaceChildren(...[
        crearMisDatos(cuenta),
        ctx.seguridad.crearSeccion(persona.cuentaId), // loop_034 (§3.8): entre «Mis datos» y «Mi plan»
        ctx.susPedidos.crearSeccion(persona.cuentaId), // loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8.1): después de «Entrada y seguridad»
        // loop_035 (§2.4): quien administra el hospital no paga nada (lo paga el hospital): en su lugar, una nota. loop_041, tanda 2b: los demás, los enlaces
        persona.esAdministrador ? crearNotaAdministrador(persona) : crearSeccionMiPlan(),
        crearMisAcciones(cuenta, persona.cuentaId),
        crearAcercaDe(),
      ].filter(Boolean));
      $('cuenta-cuerpo').scrollTop = desplazamiento;
      if (estado.corrigiendo) {
        avisarCelularViejo();
        // Solo los repetidos que haya: los demás campos conservan lo que ya muestran (el aviso del celular viejo)
        if (estado.cambio) Object.entries(estado.cambio.repetidos).forEach(([clave, error]) => mostrarErrorCampo(IDS_MIS_DATOS[clave], error));
      }
    }

    // loop_033 (D-033-3, §5.6): un celular guardado que no cumple la regla nueva se ve con su aviso al abrir el formulario.
    function avisarCelularViejo() {
      const casilla = $(IDS_MIS_DATOS.telefono);
      const error = casilla ? R.validarCelularCuenta(casilla.value) : null;
      if (error) mostrarErrorCampo(IDS_MIS_DATOS.telefono, error);
    }

    // ---------- loop_033 (D-126, F5): validador sin efectos de «Corregir mis datos» (forma y fila 6; sin repetidos: A4) ----------
    function leerMisDatos() {
      const declaro = $(IDS_MIS_DATOS.declaro);
      return { nombre: $(IDS_MIS_DATOS.nombre).value, telefono: $(IDS_MIS_DATOS.telefono).value, correo: $(IDS_MIS_DATOS.correo).value,
        registro: $(IDS_MIS_DATOS.registro).value, declaro: Boolean(declaro && declaro.querySelector('input:checked')) };
    }
    const cuentaPropia = () => ctx.obtenerPersona().cuentaId;
    const VALIDADORES = Object.freeze({
      'form-mis-datos': () => ({ ids: IDS_MIS_DATOS, errores: CU.validarCambiosCuenta(ctx.obtenerCuentas(), cuentaPropia(), leerMisDatos(), REGLAS_CUENTA) }),
    });

    // Muestra los errores de los campos de «Mis datos» (los que no tienen, los borra); enfoca el primero si se pide
    function mostrarErrores(errores, enfocar = true) {
      Object.entries(IDS_MIS_DATOS).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(IDS_MIS_DATOS).find((clave) => errores[clave]);
      if (!primero) return false;
      const control = $(IDS_MIS_DATOS[primero]);
      const destino = control && control.tagName && control.tagName.toLowerCase() === 'fieldset' ? control.querySelector('input') : control;
      if (enfocar && destino) destino.focus();
      return true;
    }

    // ---------- «Mis datos»: guardar, pedir y confirmar los códigos (§4.3, matriz cerrada) ----------

    function cerrarFormulario() {
      Object.assign(estado, { corrigiendo: false, borrador: null, cambio: null });
    }

    // Lo escrito pide otros códigos (o los pide por primera vez): se empieza de nuevo y, si ya había, se dice
    function pedirCodigos(decision, datos) {
      const habia = Boolean(estado.cambio);
      estado.cambio = { fila: decision.fila, pedidos: decision.codigos, para: CU.crearParaCambio(datos), codigos: {}, repetidos: {} };
      pintar();
      const primero = PREFIJOS[decision.codigos[0]];
      if (habia) $(`${primero}-confirmado`).textContent = 'Cambió sus datos: pida otro código.';
      $(`${primero}-confirmar`).querySelector('[data-enviar-codigo]').focus();
    }

    // ¿Sigue valiendo lo pedido? Si lo escrito cambió, los códigos ya no sirven (§4.3: «Cambió sus datos: pida otro código.»)
    function revisarPedido(cuenta, datos) {
      const decision = CU.decidirCodigosCambio(cuenta, datos);
      if (estado.cambio && estado.cambio.fila === decision.fila && CU.esMismoPara(estado.cambio.para, CU.crearParaCambio(datos))) return true;
      if (decision.codigos.length > 0) pedirCodigos(decision, datos);
      return false;
    }

    function guardarMisDatos() {
      const cuentaId = cuentaPropia();
      const cuentas = ctx.obtenerCuentas();
      const datos = leerMisDatos();
      estado.borrador = datos;
      if (mostrarErrores(CU.validarCambiosCuenta(cuentas, cuentaId, datos, REGLAS_CUENTA))) return;
      const decision = CU.decidirCodigosCambio(cuentas[cuentaId], datos);
      if (decision.fila === 1) {
        terminar('No había cambios en sus datos.', false);
        return;
      }
      if (decision.codigos.length === 0) {
        aplicar(cuentaId, datos);
        return;
      }
      if (!revisarPedido(cuentas[cuentaId], datos)) return;
      const falta = estado.cambio.pedidos.find((proposito) => !estaConfirmado(proposito));
      if (falta) {
        pedirConfirmacion(PREFIJOS[falta]);
        return;
      }
      // A4: los repetidos se miran recién con el código al correo actual confirmado
      if (mostrarErrores(CU.validarCambiosCuenta(cuentas, cuentaId, datos, REGLAS_CUENTA, { repetidos: true }))) return;
      aplicar(cuentaId, datos);
    }

    // Falta confirmar un código: si ya se envió, se confirma lo escrito (como Enter en su casilla); si no, se pide enviarlo
    function pedirConfirmacion(prefijo) {
      if ($(`${prefijo}-codigo`)) {
        confirmarCodigo(prefijo);
        return;
      }
      $(`${prefijo}-confirmar`).querySelector('[data-enviar-codigo]').focus();
    }

    function enviarCodigo(prefijo) {
      const cuenta = ctx.obtenerCuentas()[cuentaPropia()];
      const datos = leerMisDatos();
      estado.borrador = datos;
      if (!revisarPedido(cuenta, datos)) return;
      const proposito = PROPOSITO_DE[prefijo];
      estado.cambio.codigos[proposito] = CU.emitirCodigo({ proposito, destino: obtenerDestino(proposito, cuenta), para: estado.cambio.para }, ctx.azar, new Date(), REGLAS_CUENTA);
      pintar();
      $(`${prefijo}-codigo`).focus();
    }

    function confirmarCodigo(prefijo) {
      const cuentaId = cuentaPropia();
      const cuentas = ctx.obtenerCuentas();
      const datos = leerMisDatos();
      estado.borrador = datos;
      if (!revisarPedido(cuentas[cuentaId], datos)) return;
      const proposito = PROPOSITO_DE[prefijo];
      const r = CU.validarCodigo($(`${prefijo}-codigo`).value, estado.cambio.codigos[proposito], obtenerDestino(proposito, cuentas[cuentaId]), new Date(), REGLAS_CUENTA);
      estado.cambio.codigos[proposito] = r.codigo;
      mostrarErrorCampo(`${prefijo}-codigo`, r.error);
      if (r.error) {
        $(`${prefijo}-codigo`).focus();
        return;
      }
      if (proposito === CU.PROPOSITOS.cambioDatos) estado.cambio.repetidos = CU.validarCambiosCuenta(cuentas, cuentaId, datos, REGLAS_CUENTA, { repetidos: true });
      pintar();
      $(`${prefijo}-confirmado`).setAttribute('tabindex', '-1');
      $(`${prefijo}-confirmado`).focus();
    }

    // Lo ya firmado no se reescribe: «Mis acciones» lista lo firmado con el nombre actual (R-4). Q4-3 y A7: el equipo ve
    // «nombre» y «celular» sin números; correo y registro van solo a la auditoría de la cuenta.
    function aplicar(cuentaId, datos) {
      const cuentas = ctx.obtenerCuentas();
      const codigos = estado.cambio ? estado.cambio.codigos : {};
      const r = CU.aplicarCambiosCuenta(ctx.registroCompleto.cuentas, cuentas, cuentaId, datos, codigos, new Date(), REGLAS_CUENTA);
      ctx.guardarCuentas(r.registradas);
      ctx.anotarAuditoriaCuenta(r.auditoria);
      const despues = ctx.obtenerCuentas()[cuentaId];
      const cambiosEquipo = Q.describirCambiosCuenta(cuentas[cuentaId], despues);
      if (cambiosEquipo) ctx.anotarCambioDeCuenta(cuentaId, `${despues.nombre} corrigió sus datos: ${cambiosEquipo}`);
      ctx.guardarRegistro();
      terminar(`Quedaron sus datos.${r.avisoAlCorreoAnterior ? ` ${AVISO_SUS_DATOS}` : ''}`, true);
    }

    function terminar(aviso, repintarTodo) {
      cerrarFormulario();
      if (repintarTodo) ctx.repintarTodo();
      else pintar();
      $('cuenta-corregir-datos').focus();
      ctx.mostrarAvisoBreve(aviso);
    }

    // D-134 (2): «Declaro…» aparece al escribir un registro distinto del guardado (sin error: la marca de D-126 no se toca)
    function mostrarDeclaro(evento) {
      if (!evento.target || evento.target.id !== IDS_MIS_DATOS.registro || !$(IDS_MIS_DATOS.declaro)) return;
      $(IDS_MIS_DATOS.declaro).hidden = !esRegistroDistinto(ctx.obtenerCuentas()[cuentaPropia()], evento.target.value);
    }

    function conectarEventos() {
      $('pantalla-cuenta').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        // Los códigos de «Mis datos» (los de «Entrada y seguridad» los atiende su vista)
        if (boton.dataset.enviarCodigo && Object.hasOwn(PROPOSITO_DE, boton.dataset.enviarCodigo)) enviarCodigo(boton.dataset.enviarCodigo);
        else if (boton.dataset.confirmarCodigo && Object.hasOwn(PROPOSITO_DE, boton.dataset.confirmarCodigo)) confirmarCodigo(boton.dataset.confirmarCodigo);
        else if (boton.id === 'cuenta-mostrar-acciones') {
          estado.todasLasAcciones = !estado.todasLasAcciones;
          pintar();
          $('cuenta-mostrar-acciones').focus();
        } else if (boton.id === 'cuenta-corregir-datos') {
          estado.corrigiendo = true;
          pintar();
          $(IDS_MIS_DATOS.nombre).focus();
        } else if (boton.id === 'cancelar-mis-datos') {
          cerrarFormulario();
          pintar();
          $('cuenta-corregir-datos').focus();
        }
      });
      $('pantalla-cuenta').addEventListener('submit', (evento) => {
        if (evento.target.id !== 'form-mis-datos') return;
        evento.preventDefault();
        guardarMisDatos();
      });
      // Enter en la casilla de un código confirma ese código (no envía el formulario: medido en Chrome en loop_031, Q4-1)
      $('pantalla-cuenta').addEventListener('keydown', (evento) => {
        const id = evento.target ? evento.target.id || '' : '';
        const prefijo = id.replace(/-codigo$/, '');
        if (evento.key !== 'Enter' || prefijo === id || !Object.hasOwn(PROPOSITO_DE, prefijo)) return;
        evento.preventDefault();
        confirmarCodigo(prefijo);
      });
      // loop_033 (D-126): un error ya mostrado se borra en cuanto el campo vale
      const atenderCorreccion = (evento) => I.atenderCorreccion(evento, VALIDADORES);
      $('pantalla-cuenta').addEventListener('input', (evento) => {
        mostrarDeclaro(evento);
        atenderCorreccion(evento);
      });
      $('pantalla-cuenta').addEventListener('change', atenderCorreccion);
    }

    const reiniciar = () => {
      cerrarFormulario();
      ctx.seguridad.reiniciar();
      ctx.susPedidos.reiniciar(); // loop_039, tanda 2f (§8.2): lo escrito en «Pedir algo sobre sus datos personales» es de quien lo escribía
    };

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaCuenta = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
