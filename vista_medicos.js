'use strict';
// Pantalla #medicos, «Médicos y listas» de quien administra el hospital (loop_035, DISENO_ADMINISTRADOR_HOSPITAL.md §4.4, §4.3
// y §5; D-120 (3), D-121 (4), D-122): los pedidos de ingreso, el alta de un tratante por su cédula, las listas por confirmar,
// las listas del hospital con su equipo (dar de baja, revertir, nombrar a quien queda a cargo) y los tratantes del hospital.
// Solo DOM y foco: qué filas se ven lo decide medicos_hospital.js (armarPantallaMedicos, solo del hospital que la persona
// administra: B1); cada acción la escribe app.js (ctx), que llama a la regla con su permiso. De cada cuenta, solo su
// nombre (B8). Un solo formulario «Nombrar tratante» abierto a la vez, dentro de la tarjeta de su lista.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaMedicos).

(function iniciarVistaMedicos(raiz) {
  const CAMPOS = Object.freeze({ cedula: 'alta-tratante-cedula', nombrar: 'nombrar-tratante' });
  const COMO = Object.freeze({ catalogo: 'del catálogo', ingreso: 'aprobó su ingreso', alta: 'lo dio de alta' });
  const TITULOS = Object.freeze({ pedidos: 'medicos-pedidos-titulo', alta: 'medicos-alta-titulo', porConfirmar: 'medicos-por-confirmar-titulo',
    listas: 'medicos-listas-titulo', tratantes: 'medicos-tratantes-titulo' });
  // Paso 4b (Q-6, D-035-6 opción (a)): cómo siguen sus listas si no se aprueba el ingreso, por quién las sostiene
  // (pantalla.hospital.pagoSinIngreso, de MH.describirPagoSinIngreso: la misma regla del piloto que la cobertura; D-121 (3) y (6))
  const SIGUEN_SIN_INGRESO = Object.freeze({
    piloto: (hospital) => `Mientras dure el piloto, sus listas por confirmar en ${hospital} siguen sin gastar la prueba de nadie; al terminar, pasan a su prueba o su plan.`,
    tratante: (hospital) => `Sus listas en ${hospital} siguen con su prueba o su plan; el hospital no las paga.`,
  });
  const SIN_CANDIDATOS ='Ningún tratante del hospital puede quedar a cargo de esta lista: apruebe un ingreso o dé de alta a uno.';

  function crear(ctx) {
    const { R, Q, I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, crearIcono, mostrarErrorCampo } = I;
    // cedula: lo escrito en «Dar de alta» (sobrevive al repintar); nombrarListaId: la lista con «Nombrar tratante» abierto
    const estado = { cedula: '', nombrarListaId: null, pantalla: null };
    const fecha = (texto) => R.formatearFechaConDia(R.leerFechaTexto(String(texto).slice(0, 10)));
    const plural = (n, una, varias) => (n === 1 ? una : varias.replace('{n}', String(n)));
    const boton = (icono, texto, atributos, textoOculto, clase) => crearBotonIconoTexto({ icono, texto, clase: clase || 'boton--fila', textoOculto, atributos });
    const crearTituloSeccion = (id, texto) => crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto });
    const crearSeccion = (id, texto, hijos) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [crearTituloSeccion(id, texto), ...hijos]);
    const crearVacio = (texto) => crearElemento('p', { clase: 'texto-bloque', texto });
    const buscarLista = (listaId) => estado.pantalla.listas.find((l) => l.listaId === listaId) || null;

    // ---------- Banda: título, «?» y el convenio (la cuenta regresiva del piloto solo aquí y en Administración, D-121 (4)) ----------
    function describirConvenio(hospital) {
      const c = hospital.convenio;
      if (c.tipo === 'piloto') return `${hospital.nombre} · Piloto: termina el ${fecha(c.terminaEl)} (${plural(c.diasQuedan, 'queda 1 día', 'quedan {n} días')})`;
      return `${hospital.nombre} · Contrato con QUIRO`;
    }

    function crearAvisos(p) {
      const lineas = [];
      if (p.pedidos.length) lineas.push(plural(p.pedidos.length, '1 pedido de ingreso espera su respuesta.', '{n} pedidos de ingreso esperan su respuesta.'));
      const porConfirmar = p.porConfirmar.filter((l) => l.estado === 'porConfirmar').length;
      if (porConfirmar) lineas.push(plural(porConfirmar, '1 lista espera que la confirme.', '{n} listas esperan que las confirme.'));
      // D-122 (3) «recordatorio diario»: en la maqueta sale cada día que se abre la pantalla
      p.recordatorios.forEach((r) => lineas.push(`${r.nombre} lleva ${r.dias} días sin tratante a cargo: nombre a uno.`));
      if (!lineas.length) return null;
      return crearElemento('div', { clase: 'aviso-info', id: 'medicos-avisos', role: 'status' }, [crearIcono('info', 20),
        crearElemento('div', { clase: 'aviso-info-texto' }, lineas.map((texto) => crearElemento('p', { texto })))]);
    }

    // ---------- «Pedidos de ingreso» (§4.2) ----------
    function crearPedido(f) {
      return crearElemento('li', { clase: 'material medicos-fila', 'data-ingreso': f.ingresoId }, [
        crearElemento('span', { clase: 'material-nombre' }, [crearElemento('strong', { texto: f.nombre })]),
        crearElemento('span', { clase: 'material-dato', texto: `Registro profesional ${f.registroProfesional} (declarado)` }),
        crearElemento('span', { clase: 'material-dato', texto: `Pidió el ingreso el ${fecha(f.pedidoEl)}` }),
        crearElemento('span', { clase: 'material-dato', texto: `Listas en este hospital: ${f.listasEnHospital}` }),
        crearElemento('span', { clase: 'material-acciones' }, [
          boton('check', 'Aprobar el ingreso', { 'data-aprobar-ingreso': f.ingresoId }, `: ${f.nombre}`),
          boton('x', 'No aprobar', { 'data-rechazar-ingreso': f.ingresoId }, `: ${f.nombre}`),
        ]),
      ]);
    }

    // ---------- «Dar de alta a un tratante» (§4.2, D-122 (1)(b)): cédula primero; con cuenta válida, solo su nombre (B8) ----------
    function crearNotaCuenta(cedula) {
      if (R.limpiarTexto(cedula) === '') return null;
      const v = ctx.validarAltaTratanteHospital(cedula);
      return v.error === null ? crearElemento('p', { clase: 'nota nota--info', id: 'alta-tratante-cuenta', texto: `Ya tiene cuenta: ${v.cuenta.nombre}.` }) : null;
    }

    function crearFormAlta() {
      const campo = crearCampo({ id: CAMPOS.cedula, etiqueta: 'Cédula del tratante', valor: estado.cedula, ancho: 'corto',
        atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula } });
      // loop_035, tanda 2f (§11.2, E1): la casilla corta; rótulo, zona y error a lo ancho del renglón (estilos.css, campo-solo)
      campo.setAttribute('class', `${campo.getAttribute('class')} campo-solo`);
      campo.append(crearElemento('div', { id: 'alta-tratante-zona', 'aria-live': 'polite' }, [crearNotaCuenta(estado.cedula)].filter(Boolean)));
      return crearElemento('form', { id: 'form-alta-tratante', clase: 'formulario-ficha', novalidate: true, 'aria-labelledby': TITULOS.alta }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [campo]),
        crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'user-plus', texto: 'Dar de alta', clase: 'boton--principal', atributos: { type: 'submit' } })]),
      ]);
    }

    function revisarCedula() {
      estado.cedula = $(CAMPOS.cedula).value;
      $('alta-tratante-zona').replaceChildren(...[crearNotaCuenta(estado.cedula)].filter(Boolean));
    }

    // ---------- «Listas por confirmar» (§4.3): el botón desactivado lleva su razón al lado ----------
    function crearAccionesConfirmar(l) {
      if (l.estado === 'esperando') return null;
      const razonId = `confirmar-razon-${l.listaId}`;
      return crearElemento('span', { clase: 'material-acciones' }, [
        boton('check', 'Confirmar la lista', { 'data-confirmar-lista': l.listaId, 'aria-disabled': l.error ? 'true' : null, 'aria-describedby': l.error ? razonId : null },
          `: ${l.nombre}`),
        l.error ? crearElemento('span', { clase: 'nota', id: razonId, texto: l.error }) : null,
        l.estado === 'porConfirmar' ? boton('x', 'No confirmar', { 'data-no-confirmar-lista': l.listaId }, `: ${l.nombre}`) : null,
      ]);
    }

    function crearPorConfirmar(l) {
      const estadoTexto = { esperando: 'Esperando que el tratante acepte', rechazada: l.desde ? `No confirmada el ${fecha(l.desde)}` : null }[l.estado] || null;
      return crearElemento('li', { clase: 'material medicos-fila', 'data-lista-por-confirmar': l.listaId }, [
        crearElemento('span', { clase: 'material-nombre' }, [crearElemento('strong', { texto: l.servicio }), ` · ${l.nombre}`]),
        crearElemento('span', { clase: 'material-dato', texto: `Titular: ${l.titular}` }),
        crearElemento('span', { clase: 'material-dato', texto: `Creada el ${fecha(l.creadaEl)}` }),
        crearElemento('span', { clase: 'material-dato', texto: `Por ahora la paga: ${ctx.describirCoberturaLista(l.listaId).corto}` }),
        estadoTexto ? crearElemento('span', { clase: 'material-dato nota nota--info', texto: estadoTexto }) : null,
        crearAccionesConfirmar(l),
      ]);
    }

    // ---------- «Listas del hospital» (§4.4, §5.1, §5.3): el cargo, el equipo y nombrar ----------
    function describirCargo(l) {
      const c = l.cargo;
      if (c.estado === 'sinTratante') return `Sin tratante a cargo desde el ${fecha(c.desde)} (${plural(c.dias, '1 día', '{n} días')})`;
      if (c.estado === 'nombrado') return `Nombrado: ${c.nombrado}, espera que acepte (desde el ${fecha(c.nombradoEl)})`;
      return `Titular: ${l.titular}`;
    }

    function describirMiembro(m) {
      const hasta = m.hasta ? ` · hasta ${fecha(m.hasta)}` : '';
      const baja = m.activo ? '' : ` · de baja desde el ${fecha(m.bajaEl)}`;
      return `${Q.PAPELES[m.papel]}${m.titular ? ' titular' : ''} · desde ${fecha(m.desde)}${hasta}${baja}`;
    }

    function crearMiembro(l, m) {
      const acciones = [];
      if (m.activo && !m.errorBaja) acciones.push(boton('user-x', 'Dar de baja', { 'data-dar-baja-hospital': l.listaId, 'data-miembro': m.id }, `: ${m.nombre}, ${l.nombre}`));
      if (m.activo && m.errorBaja) acciones.push(crearElemento('span', { clase: 'nota', texto: m.errorBaja }));
      if (m.revertible) acciones.push(boton('undo-2', 'Revertir la baja', { 'data-revertir-baja': l.listaId, 'data-miembro': m.id }, `: ${m.nombre}, ${l.nombre}`));
      return crearElemento('li', { clase: 'material medicos-miembro', 'data-miembro': m.id }, [
        crearElemento('span', { clase: 'material-nombre', texto: m.nombre }),
        crearElemento('span', { clase: 'material-dato', texto: describirMiembro(m) }),
        acciones.length ? crearElemento('span', { clase: 'material-acciones' }, acciones) : null,
      ]);
    }

    function crearFormNombrar(l) {
      const opciones = l.candidatos.map((c) => ({ valor: c.cuentaId, texto: c.nombre }));
      return crearElemento('form', { id: 'form-nombrar', clase: 'formulario-ficha', novalidate: true, 'aria-label': `Nombrar tratante a cargo de ${l.nombre}` }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [opciones.length
          ? I.crearEleccion({ id: CAMPOS.nombrar, leyenda: 'Tratante que queda a cargo', opciones, valor: '', vacio: 'Elija el tratante', ancho: 'completo' })
          : crearElemento('p', { clase: 'nota nota--info', texto: SIN_CANDIDATOS })]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-nombrar': l.listaId, texto: 'Cancelar' }),
          opciones.length ? crearBotonIconoTexto({ icono: 'check', texto: 'Nombrar', clase: 'boton--principal', atributos: { type: 'submit' } }) : null,
        ]),
      ]);
    }

    function crearAccionesCargo(l) {
      const c = l.cargo;
      if (c.estado === 'aCargo') return null;
      return crearElemento('div', { clase: 'acciones-bloque' }, [
        boton('user-plus', c.estado === 'nombrado' ? 'Nombrar a otro' : 'Nombrar tratante', { 'data-abrir-nombrar': l.listaId }, `: ${l.nombre}`),
        c.anteriorMiembroId ? boton('undo-2', `Revertir la baja de ${c.anterior}`, { 'data-revertir-baja': l.listaId, 'data-miembro': c.anteriorMiembroId }) : null,
      ]);
    }

    function crearListaDelHospital(l) {
      const idTitulo = `medicos-lista-${l.listaId}`;
      return crearElemento('li', { clase: 'tarjeta medicos-lista', 'data-lista': l.listaId, 'aria-labelledby': idTitulo }, [
        crearElemento('h3', { clase: 'medicos-lista-titulo', id: idTitulo, tabindex: '-1' }, [crearElemento('strong', { texto: l.servicio }), ` · ${l.nombre}`]),
        crearElemento('p', { clase: 'texto-bloque', texto: describirCargo(l) }),
        crearAccionesCargo(l),
        estado.nombrarListaId === l.listaId ? crearFormNombrar(l) : null,
        crearElemento('ul', { clase: 'materiales', 'aria-label': `Equipo de ${l.nombre}` }, l.equipo.map((m) => crearMiembro(l, m))),
      ]);
    }

    // ---------- Pintar ----------
    function pintar() {
      const p = ctx.armarPantallaMedicos();
      estado.pantalla = p;
      if (estado.nombrarListaId && !buscarLista(estado.nombrarListaId)) estado.nombrarListaId = null;
      $('banda-medicos').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-medicos', tabindex: '-1' }, ['Médicos y listas', crearBotonAyuda('medicos', 'médicos y listas')]),
        crearElemento('p', { clase: 'nota-pagina', id: 'medicos-convenio', texto: describirConvenio(p.hospital) }),
      ])]));
      const lista = (filas, crearFila, vacio) => (filas.length ? crearElemento('ul', { clase: 'materiales' }, filas.map(crearFila)) : crearVacio(vacio));
      $('medicos-cuerpo').replaceChildren(...[
        crearAvisos(p),
        crearSeccion(TITULOS.pedidos, `Pedidos de ingreso (${p.pedidos.length})`, [lista(p.pedidos, crearPedido, 'No hay pedidos de ingreso.')]),
        crearSeccion(TITULOS.alta, 'Dar de alta a un tratante', [crearFormAlta()]),
        crearSeccion(TITULOS.porConfirmar, `Listas por confirmar (${p.porConfirmar.length})`, [lista(p.porConfirmar, crearPorConfirmar, 'No hay listas por confirmar.')]),
        crearSeccion(TITULOS.listas, `Listas del hospital (${p.listas.length})`, [p.listas.length
          ? crearElemento('ul', { clase: 'medicos-listas' }, p.listas.map(crearListaDelHospital)) : crearVacio('Todavía no hay listas confirmadas.')]),
        crearSeccion(TITULOS.tratantes, `Tratantes del hospital (${p.tratantes.length})`, [lista(p.tratantes,
          (t) => crearElemento('li', { clase: 'material' }, [crearElemento('span', { clase: 'material-dato', texto: `${t.nombre} · desde ${fecha(t.desde)} · ${COMO[t.como]}` })]),
          'Todavía no hay tratantes del hospital.')]),
      ].filter(Boolean));
    }

    // Cada acción la hace app.js con la regla; si la regla la rechaza (otra pestaña, un dato que cambió), se dice y se repinta
    function ejecutar(accion, destinoFoco) {
      try {
        accion();
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      pintar();
      const destino = typeof destinoFoco === 'function' ? destinoFoco() : $(destinoFoco);
      if (destino) destino.focus();
      return destino;
    }

    // ---------- Errores de los dos formularios (D-126) ----------
    function validarAlta() {
      const v = ctx.validarAltaTratanteHospital($(CAMPOS.cedula).value);
      return { ids: { cedula: CAMPOS.cedula }, errores: v.error ? { cedula: v.error } : {} };
    }

    function validarNombrar() {
      const error = ctx.validarNombramientoHospital(estado.nombrarListaId, I.leerEleccion(CAMPOS.nombrar));
      return { ids: { nombrar: CAMPOS.nombrar }, errores: error ? { nombrar: error } : {} };
    }

    const VALIDADORES = Object.freeze({ 'form-alta-tratante': validarAlta, 'form-nombrar': validarNombrar });

    function mostrarErrores({ ids, errores }) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (!primero) return false;
      const control = $(ids[primero]);
      const destino = control && String(control.tagName).toLowerCase() === 'fieldset' ? control.querySelector('input') : control;
      if (destino) destino.focus();
      return true;
    }

    function enviarAlta() {
      if (mostrarErrores(validarAlta())) return;
      const cedula = $(CAMPOS.cedula).value;
      ejecutar(() => {
        ctx.darDeAltaTratanteHospital(cedula);
        estado.cedula = '';
      }, TITULOS.tratantes);
    }

    function enviarNombrar() {
      if (mostrarErrores(validarNombrar())) return;
      const listaId = estado.nombrarListaId;
      const elegido = I.leerEleccion(CAMPOS.nombrar);
      ejecutar(() => {
        ctx.nombrarTratanteHospital(listaId, elegido);
        estado.nombrarListaId = null;
      }, `medicos-lista-${listaId}`);
    }

    // ---------- Confirmaciones (§4.4 y §5.1) ----------
    function pedirNoAprobar(ingresoId) {
      const f = estado.pantalla.pedidos.find((x) => x.ingresoId === ingresoId);
      if (!f) return;
      const hospital = estado.pantalla.hospital;
      if (!Object.hasOwn(SIGUEN_SIN_INGRESO, hospital.pagoSinIngreso)) throw new Error(`Quién paga sin ingreso «${hospital.pagoSinIngreso}» no existe`);
      ctx.pedirConfirmacion({
        titulo: '¿No aprobar el ingreso?',
        texto: `¿No aprobar el ingreso de ${f.nombre}? ${SIGUEN_SIN_INGRESO[hospital.pagoSinIngreso](hospital.nombre)}`,
        accion: 'No aprobar',
        alConfirmar: () => ejecutar(() => ctx.resolverIngresoHospital(ingresoId, 'rechazar'), TITULOS.pedidos),
      });
    }

    function pedirDarDeBaja(listaId, miembroId) {
      const l = buscarLista(listaId);
      const m = l ? l.equipo.find((x) => x.id === miembroId) : null;
      if (!m) return;
      const sigue = m.titular
        ? `sus otras listas no cambian. La lista y sus pacientes se quedan en ${estado.pantalla.hospital.nombre}, sin tratante a cargo hasta que usted nombre a otro.`
        : 'lo que anotó sigue en la lista.';
      ctx.pedirConfirmacion({
        titulo: '¿Dar de baja?',
        texto: `¿Dar de baja a ${m.nombre} de ${l.nombre}? Pierde el acceso a esta lista en el acto; ${sigue}`,
        accion: 'Dar de baja',
        alConfirmar: () => ejecutar(() => ctx.darDeBajaHospital(listaId, miembroId), `medicos-lista-${listaId}`),
      });
    }

    function abrirNombrar(listaId) {
      estado.nombrarListaId = listaId;
      pintar();
      const control = $(CAMPOS.nombrar);
      const destino = control && String(control.tagName).toLowerCase() === 'fieldset' ? control.querySelector('input') : control || $('form-nombrar');
      if (destino) destino.focus();
    }

    function cerrarNombrar(listaId) {
      estado.nombrarListaId = null;
      pintar();
      const abrir = $(`medicos-lista-${listaId}`);
      if (abrir) abrir.focus();
    }

    function atenderClic(evento) {
      const b = evento.target.closest('button');
      if (!b) return;
      const d = (nombre) => b.getAttribute(nombre);
      if (d('data-aprobar-ingreso')) ejecutar(() => ctx.resolverIngresoHospital(d('data-aprobar-ingreso'), 'aprobar'), TITULOS.pedidos);
      else if (d('data-rechazar-ingreso')) pedirNoAprobar(d('data-rechazar-ingreso'));
      // Desactivado: no hace nada; su razón ya se lee junto al botón (aria-describedby)
      else if (d('data-confirmar-lista') && d('aria-disabled') !== 'true') ejecutar(() => ctx.resolverConfirmacionLista(d('data-confirmar-lista'), 'confirmar'), TITULOS.listas);
      else if (d('data-no-confirmar-lista')) ejecutar(() => ctx.resolverConfirmacionLista(d('data-no-confirmar-lista'), 'rechazar'), TITULOS.porConfirmar);
      else if (d('data-dar-baja-hospital')) pedirDarDeBaja(d('data-dar-baja-hospital'), d('data-miembro'));
      else if (d('data-revertir-baja')) ejecutar(() => ctx.revertirBajaHospital(d('data-revertir-baja'), d('data-miembro')), `medicos-lista-${d('data-revertir-baja')}`);
      else if (d('data-abrir-nombrar')) abrirNombrar(d('data-abrir-nombrar'));
      else if (d('data-cancelar-nombrar')) cerrarNombrar(d('data-cancelar-nombrar'));
    }

    function conectarEventos() {
      const pantalla = $('pantalla-medicos');
      pantalla.addEventListener('click', atenderClic);
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.id === CAMPOS.cedula) revisarCedula();
        I.atenderCorreccion(evento, VALIDADORES);
      });
      // Las elecciones no siempre disparan «input»: también «change» (idempotente si llegan los dos)
      pantalla.addEventListener('change', (evento) => {
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-alta-tratante') enviarAlta();
        else if (evento.target.id === 'form-nombrar') enviarNombrar();
      });
    }

    function reiniciar() {
      Object.assign(estado, { cedula: '', nombrarListaId: null, pantalla: null });
    }

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaMedicos = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
