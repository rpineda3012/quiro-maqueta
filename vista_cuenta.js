'use strict';
// Página «Mi cuenta» (decisiones 1 y 2 de loop_018; catálogo C.8 y C.9; D-10, D-19, D-59, D-66): datos de la persona,
// sesiones abiertas por tipo de equipo con «Cerrar» y aviso de equipo nuevo, sus listas, «Mis acciones» (lo que firmó)
// y «Acerca de QUIRO» con el papel de la IA. También el selector de lista de la barra lateral (decisión 7).
// La entrada real con teléfono no se simula: no hay contraseña (decisión 14).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaCuenta).

(function iniciarVistaCuenta(raiz) {
  const ACCIONES_A_LA_VISTA = 15;

  function crear(ctx) {
    const { D, Q, A, I, HOY, vista, $ } = ctx;
    const { crearElemento, crearBotonAyuda, crearIcono, crearBotonIconoTexto, crearCampo, mostrarErrorCampo } = I;
    // corrigiendo (loop_027): el formulario «Corregir mis datos» está abierto
    const estado = { todasLasAcciones: false, corrigiendo: false };

    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearSeccion = (id, titulo, hijos, ayuda) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1' }, [titulo, ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
      ...hijos,
    ]);
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    const obtenerSesiones = (cuentaId) => (Object.hasOwn(ctx.registroCompleto.sesiones, cuentaId) ? ctx.registroCompleto.sesiones[cuentaId] : []);

    // ---------- Mis datos (C.9: cédula; registro profesional opcional; entrada ligada al teléfono) ----------
    // loop_027 (§5.4): cada persona corrige su nombre y su teléfono; la cédula no se cambia (D-12).
    function crearFormMisDatos(cuenta) {
      return crearElemento('form', { id: 'form-mis-datos', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Corregir mis datos' }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          // loop_030 (§4.7, D-O9): el mismo reparto que «Corregir datos» de Equipo (paso 3b: 6 · 6, por el error del teléfono)
          crearCampo({ id: 'mis-datos-nombre', etiqueta: 'Nombres y apellidos', valor: cuenta.nombre, ancho: 'largo' }),
          crearCampo({ id: 'mis-datos-telefono', etiqueta: 'Teléfono', tipo: 'tel', valor: cuenta.telefono, atributos: { inputmode: 'tel', maxlength: ctx.R.MAXIMO_LETRAS_TELEFONO },
            ancho: 'largo' }),
        ]),
        ctx.equipo.crearNotaCedula(cuenta.cedula, true),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'cancelar-mis-datos', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'save', texto: 'Guardar mis datos', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearMisDatos(cuenta) {
      return crearSeccion('cuenta-datos-titulo', 'Mis datos', [
        estado.corrigiendo ? crearFormMisDatos(cuenta) : crearDatos([
          ['Nombre', cuenta.nombre],
          ['Cédula (inventada)', cuenta.cedula],
          ['Registro profesional', `${cuenta.registroProfesional || 'sin anotar (es opcional)'}${cuenta.registroPorValidar ? ' · por validar por QUIRO' : ''}`],
          ['Teléfono de la entrada', `${cuenta.telefono} (inventado)${cuenta.telefonoConfirmado ? ' · confirmado' : ' · sin confirmar'}`],
        ]),
        estado.corrigiendo ? null : crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'pencil', texto: 'Corregir mis datos', atributos: { id: 'cuenta-corregir-datos' } })]),
        crearAvisoInfo([crearElemento('strong', { texto: 'En la maqueta no hay contraseña ni entrada real.' }),
          ' En QUIRO la entrada va ligada a su teléfono, y cada persona entra con su propia cuenta: así cada anotación queda firmada por quien la hizo.']),
      ], { tema: 'cuenta', nombre: 'mi cuenta' });
    }

    // ---------- Sesiones (C.8: una por tipo de equipo; aviso de equipo nuevo; sin bloqueo automático) ----------
    function crearSesiones(cuentaId) {
      const sesiones = obtenerSesiones(cuentaId);
      const nueva = sesiones.find((s) => s.equipoNuevo && !s.reconocida);
      // Informa, no vence: aviso informativo, nunca el ámbar de «Caduca pronto» (decisión 13 de loop_015).
      const aviso = nueva ? crearAvisoInfo([
        crearElemento('strong', { texto: `Se entró a su cuenta desde un equipo nuevo: ${Q.TIPOS_EQUIPO[nueva.tipo].toLowerCase()}, el ${ctx.describirMomento(nueva.desde)}.` }),
        ' Si no fue usted, cierre esa sesión.',
        crearElemento('span', { clase: 'acciones-aviso' }, [
          crearBotonIconoTexto({ icono: 'check', texto: 'Sí, fui yo', atributos: { 'data-sesion-reconocer': nueva.tipo } }),
          crearBotonIconoTexto({ icono: 'log-out', texto: 'Cerrar esa sesión', atributos: { 'data-sesion-cerrar': nueva.tipo } }),
        ]),
      ], { role: 'status' }) : null;
      const filas = sesiones.map((s) => crearElemento('li', { clase: 'material' }, [
        crearElemento('span', { clase: 'material-nombre', texto: Q.TIPOS_EQUIPO[s.tipo] }),
        crearElemento('span', { clase: 'material-dato', texto: `Abierta desde el ${ctx.describirMomento(s.desde)}` }),
        crearElemento('span', { clase: 'material-dato', texto: s.actual ? 'Este equipo' : (s.equipoNuevo && !s.reconocida ? 'Equipo nuevo' : 'Otro equipo') }),
        s.actual ? null : crearElemento('span', { clase: 'material-acciones' }, [
          crearBotonIconoTexto({ icono: 'log-out', texto: 'Cerrar', clase: 'boton--fila', textoOculto: ` ${Q.nombrarSesion(s.tipo)}`, atributos: { 'data-sesion-cerrar': s.tipo } }),
        ]),
      ]));
      return crearSeccion('cuenta-sesiones-titulo', 'Sesiones abiertas', [
        aviso,
        filas.length ? crearElemento('ul', { clase: 'materiales' }, filas) : crearElemento('p', { clase: 'texto-bloque', texto: 'No hay sesiones abiertas.' }),
        crearElemento('p', { clase: 'nota', texto: 'Una sesión por tipo de equipo: computador, tablet o teléfono. QUIRO no bloquea la cuenta por sí solo; usted ve sus sesiones y las cierra.' }),
      ]);
    }

    // ---------- Mis listas (decisión 7) ----------
    function crearMisListas(cuentaId) {
      const filas = ctx.listarDefiniciones().map((l) => {
        const lista = ctx.registroCompleto.listas[l.id];
        const miembro = lista.equipo.filter((m) => m.cuentaId === cuentaId).at(-1);
        if (!miembro) return null;
        const abierta = l.id === ctx.registroCompleto.listaActiva;
        const desc = Q.describirMiembro(miembro, HOY, ctx.AJ);
        return crearElemento('li', { clase: 'material' }, [
          crearElemento('span', { clase: 'material-nombre', texto: l.nombre }),
          crearElemento('span', { clase: 'material-dato', texto: D.HOSPITALES[l.hospitalId].nombre }),
          crearElemento('span', { clase: 'material-dato', texto: `${Q.PAPELES[miembro.papel]}${miembro.titular ? ' titular' : ''} · desde el ${ctx.describirFecha(miembro.desde)} · ${desc.texto}` }),
          // loop_031 (§4.5): la cobertura de cada lista, en corto
          crearElemento('span', { clase: 'material-dato', texto: ctx.describirCoberturaLista(l.id, cuentaId).corto }),
          crearElemento('span', { clase: 'material-acciones' }, [abierta
            ? crearElemento('span', { clase: 'nota nota--info', texto: 'Es la lista abierta.' })
            : crearBotonIconoTexto({ icono: 'folder-open', texto: 'Abrir', clase: 'boton--fila', textoOculto: `: ${l.nombre}`, atributos: { 'data-abrir-lista': l.id } })]),
        ]);
      }).filter(Boolean);
      return crearSeccion('cuenta-listas-titulo', 'Mis listas', [crearElemento('ul', { clase: 'materiales' }, filas)], { tema: 'cambiarLista', nombre: 'sus listas' });
    }

    // ---------- Mis acciones (C.8: lo que cada uno anota queda firmado y visible) ----------
    function armarEntradas() {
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
      return entradas;
    }

    // Paso 3b (H3-1): con todos los nombres de la cuenta, para que corregir el nombre no esconda lo ya firmado.
    function crearMisAcciones(cuenta) {
      const acciones = Q.listarAccionesDe(Q.listarNombresDeCuenta(cuenta), armarEntradas());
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

    function pintar() {
      const persona = ctx.obtenerPersona();
      const cuenta = ctx.obtenerCuentas()[persona.cuentaId];
      const desplazamiento = $('cuenta-cuerpo').scrollTop;
      $('banda-cuenta').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-cuenta', tabindex: '-1' }, ['Mi cuenta', crearBotonAyuda('cuenta', 'mi cuenta')]),
        crearElemento('p', { clase: 'nota-pagina', texto: `${persona.nombre} · ${persona.papelVisible}. Cada persona con su propia cuenta.` }),
      ])]));
      $('cuenta-cuerpo').replaceChildren(
        crearMisDatos(cuenta),
        ctx.plan.crearSeccionPlan(persona), // loop_031 (§4.6): solo para quien es titular de una lista sin contrato
        crearSesiones(persona.cuentaId),
        crearMisListas(persona.cuentaId),
        crearMisAcciones(cuenta),
        crearAcercaDe(),
      );
      $('cuenta-cuerpo').scrollTop = desplazamiento;
    }

    // ---------- Sesiones: cerrar y reconocer ----------
    function cambiarSesiones(tipo, cambiar, aviso) {
      const cuentaId = ctx.obtenerPersona().cuentaId;
      ctx.registroCompleto.sesiones[cuentaId] = cambiar(obtenerSesiones(cuentaId));
      ctx.guardarRegistro();
      pintar();
      $('cuenta-sesiones-titulo').focus();
      ctx.mostrarAvisoBreve(aviso);
    }

    // ---------- Selector de lista de la barra lateral (decisión 7): un botón que despliega las listas ----------
    function pintarSelectorLista() {
      const activa = ctx.registroCompleto.listaActiva;
      $('selector-lista-opciones').replaceChildren(...ctx.listarDefiniciones().map((l) => crearElemento('li', {}, [
        crearElemento('button', { type: 'button', clase: 'selector-lista-opcion', 'data-abrir-lista': l.id, 'aria-current': l.id === activa ? 'true' : null }, [
          crearElemento('span', { clase: 'selector-lista-nombre', texto: l.nombre }),
          crearElemento('span', { clase: 'selector-lista-hospital', texto: `${D.HOSPITALES[l.hospitalId].nombre}${l.id === activa ? ' · abierta' : ''}` }),
          // loop_031 (§4.5): la cobertura de la lista, en corto
          crearElemento('span', { clase: 'selector-lista-cobertura', texto: ctx.describirCoberturaLista(l.id).corto }),
        ]),
      ])));
    }

    function cerrarSelectorLista(devolverFoco) {
      const boton = $('boton-selector-lista');
      if (boton.getAttribute('aria-expanded') !== 'true') return false;
      boton.setAttribute('aria-expanded', 'false');
      $('selector-lista-opciones').hidden = true;
      if (devolverFoco) boton.focus();
      return true;
    }

    function conectarSelectorLista() {
      $('boton-selector-lista').addEventListener('click', () => {
        if (cerrarSelectorLista(false)) return;
        pintarSelectorLista();
        $('boton-selector-lista').setAttribute('aria-expanded', 'true');
        $('selector-lista-opciones').hidden = false;
        const primera = $('selector-lista-opciones').querySelector('[aria-current="true"]') || $('selector-lista-opciones').querySelector('button');
        primera.focus();
      });
    }

    function conectarEventos() {
      document.addEventListener('click', (evento) => {
        const abrirLista = evento.target.closest('[data-abrir-lista]');
        if (abrirLista) {
          const id = abrirLista.dataset.abrirLista;
          const desdeSelector = Boolean(abrirLista.closest('#selector-lista-opciones'));
          cerrarSelectorLista(false);
          if (id === ctx.registroCompleto.listaActiva) {
            if (desdeSelector) $('boton-selector-lista').focus();
            return;
          }
          ctx.cambiarDeLista(id, desdeSelector ? $('boton-selector-lista') : abrirLista);
          if (!$('confirmar').hidden) return; // pidió confirmar (paciente a medio anotar): el foco está en el diálogo
          if (desdeSelector) $('boton-selector-lista').focus();
          else if (vista.pantalla === 'cuenta') $('cuenta-listas-titulo').focus();
        }
      });
      $('pantalla-cuenta').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.dataset.sesionCerrar) {
          const tipo = boton.dataset.sesionCerrar;
          cambiarSesiones(tipo, (sesiones) => Q.cerrarSesion(sesiones, tipo), `Se cerró ${Q.nombrarSesion(tipo)}.`);
        } else if (boton.dataset.sesionReconocer) {
          const tipo = boton.dataset.sesionReconocer;
          cambiarSesiones(tipo, (sesiones) => sesiones.map((s) => (s.tipo === tipo ? Object.assign({}, s, { reconocida: true }) : s)), 'Quedó anotado que esa entrada fue suya.');
        } else if (boton.id === 'cuenta-mostrar-acciones') {
          estado.todasLasAcciones = !estado.todasLasAcciones;
          pintar();
          $('cuenta-mostrar-acciones').focus();
        } else if (boton.id === 'cuenta-corregir-datos') {
          estado.corrigiendo = true;
          pintar();
          $('mis-datos-nombre').focus();
        } else if (boton.id === 'cancelar-mis-datos') {
          estado.corrigiendo = false;
          pintar();
          $('cuenta-corregir-datos').focus();
        }
      });
      $('pantalla-cuenta').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-mis-datos') guardarMisDatos();
      });
    }

    // Lo ya firmado no se reescribe: «Mis acciones» lista lo firmado con el nombre actual (R-4).
    function guardarMisDatos() {
      const cuentaId = ctx.obtenerPersona().cuentaId;
      const cuentas = ctx.obtenerCuentas();
      const datos = { nombre: $('mis-datos-nombre').value, telefono: $('mis-datos-telefono').value };
      const errores = Q.validarDatosCuenta(datos);
      const ids = { nombre: 'mis-datos-nombre', telefono: 'mis-datos-telefono' };
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) {
        $(ids[primero]).focus();
        return;
      }
      const registradas = Q.corregirCuenta(ctx.registroCompleto.cuentas, cuentas, cuentaId, datos);
      const cambios = Q.describirCambiosCuenta(cuentas[cuentaId], registradas[cuentaId]);
      estado.corrigiendo = false;
      if (cambios) {
        ctx.guardarCuentas(registradas);
        ctx.anotarCambioDeCuenta(cuentaId, `${registradas[cuentaId].nombre} corrigió sus datos: ${cambios}`);
        ctx.guardarRegistro();
        ctx.repintarTodo();
      } else {
        pintar();
      }
      $('cuenta-corregir-datos').focus();
      ctx.mostrarAvisoBreve(cambios ? 'Quedaron sus datos.' : 'No había cambios en sus datos.');
    }

    const reiniciar = () => { estado.corrigiendo = false; };

    return Object.freeze({ pintar, pintarSelectorLista, cerrarSelectorLista, conectarSelectorLista, conectarEventos, reiniciar });
  }

  raiz.QuiroVistaCuenta = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
