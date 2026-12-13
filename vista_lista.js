'use strict';
// Vista «Lista de espera»: filas, grupos (puestos primero, pendientes, operados, salieron), menú «Más
// acciones», cuentas del filtro, recordatorio de lista sin novedades, «Poner primero» y los avisos «Para hoy»
// de loop_017 (fechas sin desenlace, pedir antes de la hora límite, llamar para confirmar). Desde loop_018, los avisos del
// equipo (fin de rotación, «¿Sigue en este servicio?», inactividad) y, en una lista solo para mirar, sin «Poner primero».
// Desde loop_019 (decisiones 1 y 2): el aviso rojo de fechas sin desenlace siempre a la vista, los demás avisos en una
// franja que se abre al tocarla, y los títulos de columna justo encima de la primera fila, fijos al desplazar.
// Recibe el contexto de app.js (estado, registro y piezas comunes) al crearse (globalThis.QuiroVistaLista).

(function iniciarVistaLista(raiz) {
  const ETIQUETA_FILTRO = Object.freeze({
    todos: 'en total',
    listo: 'listos',
    caduca: 'con algo que caduca pronto',
    falta: 'a los que les falta algo',
  });

  function crear(ctx) {
    const { E, R, M, AJ, I, HOY, vista, nodos, $, RESUMEN_GENERAL } = ctx;
    const { crearElemento, crearIconoEstado, crearEtiquetaEstado, crearEtiqueta, crearIcono, crearBotonIconoTexto, crearBotonIcono } = I;

    function crearIndicadorFila(clave, resultado) {
      return crearElemento('span', { clase: 'indicador' }, [
        crearElemento('span', { clase: 'indicador-nombre', texto: E.NOMBRES_INDICADOR[clave] }),
        crearEtiquetaEstado(resultado),
        crearElemento('span', { clase: 'indicador-detalle', texto: resultado.detalle }),
      ]);
    }

    // loop_027 (§3.5): la etiqueta con ícono y palabra, y el primer motivo en palabras; la ficha los muestra todos.
    function crearLineaRiesgo(riesgo) {
      const mas = riesgo.motivos.length - 1;
      const resto = mas === 0 ? '' : ` y ${mas === 1 ? '1 motivo más' : `${mas} motivos más`}`;
      return crearElemento('span', { clase: 'fila-riesgo' }, [
        crearElemento('span', { clase: 'etiqueta etiqueta--falta' }, [crearIcono('calendar-x'), 'Fecha en riesgo']),
        crearElemento('span', { clase: 'fila-riesgo-motivo', texto: `${riesgo.motivos[0]}${resto}` }),
      ]);
    }

    function crearFila(paciente) {
      const general = paciente.estadoGeneral;
      const salido = Boolean(paciente.salidaEl) && !paciente.operadoEl;
      const operado = Boolean(paciente.operadoEl) || salido;
      const riesgo = paciente.fechaEnRiesgo && paciente.fechaEnRiesgo.enRiesgo ? paciente.fechaEnRiesgo : null;
      // Decisión 21 de loop_015: dos datos de identidad en cada fila; la espera, al lado. loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): los
      // dos identificadores son el nombre y la fecha de nacimiento, más el documento
      const lineaIdentidad = crearElemento('span', { clase: 'fila-nombre-linea' }, [
        crearElemento('span', { clase: 'fila-identidad', texto: `${paciente.identidad.nacimiento} · ${paciente.identidad.documento}` }),
        operado ? null : crearElemento('span', { clase: 'fila-espera', texto: `Espera ${E.describirTiempoEspera(paciente.ingresoHaceDias)}` }),
      ]);
      const datosPaciente = crearElemento('span', { clase: 'fila-paciente' }, [
        crearElemento('span', { clase: riesgo ? 'fila-nombre fila-nombre--riesgo' : 'fila-nombre', texto: paciente.nombre }),
        riesgo ? crearLineaRiesgo(riesgo) : null,
        lineaIdentidad,
        // loop_027 (§4.4): la alergia junto a la cirugía; envuelve, nunca se recorta. loop_029 (§4, fila 1): con su lado
        crearElemento('span', { clase: 'fila-cirugia-linea' }, [
          I.crearCirugiaConLado(R.describirCirugiaConLado({ cirugia: paciente.cirugia, lado: paciente.lado }, AJ),
            { clase: 'fila-cirugia', cerrado: R.estaCerrado(paciente) }),
          R.describirAlergias(paciente) ? I.crearLineaAlergia(paciente.alergias, 'fila-alergia') : null,
        ]),
        paciente.puestoPrimero
          ? crearElemento('span', { clase: 'fila-puesto', texto: `Puesto primero por ${paciente.puestoPrimero.nombre}, ${ctx.describirMomento(paciente.puestoPrimero.cuando)}` })
          : null,
        operado ? null : crearElemento('span', { clase: `fila-resumen fila-resumen--${general}` },
          [crearIconoEstado(general), RESUMEN_GENERAL[general]]),
      ]);
      let desenlace = null;
      if (salido) {
        desenlace = crearElemento('span', { clase: 'fila-desenlace' }, [crearElemento('strong', { texto: `Salió el ${ctx.describirFecha(paciente.salidaEl)}` }),
          crearElemento('span', { texto: paciente.salida ? paciente.salida.motivo : '' })]);
      } else if (operado) {
        desenlace = crearElemento('span', { clase: 'fila-desenlace' },
          [crearEtiqueta('listo', 'Operado'), crearElemento('span', { texto: `el ${ctx.describirFecha(paciente.operadoEl)}` })]);
      }
      const contenido = operado
        ? [datosPaciente, desenlace]
        : [datosPaciente,
          crearIndicadorFila('chequeo', paciente.indicadores.chequeo),
          crearIndicadorFila('materiales', paciente.indicadores.materiales),
          crearIndicadorFila('quirofano', paciente.indicadores.quirofano)];
      const boton = crearElemento('button', {
        type: 'button',
        clase: operado ? 'fila fila--operado' : 'fila',
        'data-paciente': paciente.id,
        'aria-haspopup': 'dialog',
        'aria-expanded': vista.pacienteAbiertoId === paciente.id ? 'true' : 'false',
        'aria-controls': 'ficha',
      }, contenido);
      return crearElemento('li', { clase: operado ? 'fila-contenedor fila-contenedor--sin-menu' : 'fila-contenedor' },
        [boton, operado ? null : crearMenuFila(paciente)].filter(Boolean));
    }

    // «Más acciones» de cada fila (decisión 11 de loop_016): poner o quitar de primero y abrir la ficha.
    function crearMenuFila(paciente) {
      const idMenu = `menu-fila-${paciente.id}`;
      // Única excepción solo símbolo de la maqueta (D-77 enmendada; DISENO_ESCRITORIO.md §3.1, fila 16 del inventario)
      const boton = crearBotonIcono({
        icono: 'ellipsis-vertical', nombre: `Más acciones: ${paciente.nombre}`, clase: 'fila-mas',
        atributos: { 'data-menu-fila': paciente.id, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': idMenu },
      });
      // loop_025 (O2): cada ítem con su ícono y su texto, como la misma acción en la ficha (§7, fila 17)
      const primero = paciente.puestoPrimero
        ? [crearIcono('arrow-down-to-line'), 'Quitar de primero'] : [crearIcono('arrow-up-to-line'), 'Poner primero'];
      const menu = crearElemento('div', { clase: 'menu-fila', id: idMenu, role: 'menu', 'aria-label': `Acciones de ${paciente.nombre}`, hidden: true }, [
        ctx.obtenerPermisos().ponerPrimero ? crearElemento('button', { type: 'button', role: 'menuitem', tabindex: '-1', clase: 'menu-fila-item', 'data-accion-fila': 'primero', 'data-paciente-menu': paciente.id },
          primero) : null,
        crearElemento('button', { type: 'button', role: 'menuitem', tabindex: '-1', clase: 'menu-fila-item', 'data-accion-fila': 'ficha', 'data-paciente-menu': paciente.id },
          [crearIcono('file-user'), 'Abrir ficha']),
      ]);
      return crearElemento('div', { clase: 'fila-menu-zona' }, [boton, menu]);
    }

    function abrirMenuFila(boton) {
      cerrarMenuFila(false);
      const menu = $(boton.getAttribute('aria-controls'));
      vista.menuFilaId = boton.dataset.menuFila;
      menu.hidden = false;
      boton.setAttribute('aria-expanded', 'true');
      menu.querySelector('[role="menuitem"]').focus();
    }

    function cerrarMenuFila(devolverFoco) {
      if (!vista.menuFilaId) return;
      const boton = document.querySelector(`[data-menu-fila="${vista.menuFilaId}"]`);
      vista.menuFilaId = null;
      if (!boton) return;
      $(boton.getAttribute('aria-controls')).hidden = true;
      boton.setAttribute('aria-expanded', 'false');
      if (devolverFoco) boton.focus();
    }

    function moverFocoEnMenu(menu, paso) {
      const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
      const actual = items.indexOf(document.activeElement);
      items[(actual + paso + items.length) % items.length].focus();
    }

    function contarCuentas(pendientes, operados, salidos) {
      const cuentas = E.contarPorEstado(E.filtrarPacientes(pendientes, { texto: vista.texto, filtro: 'todos' }));
      document.querySelectorAll('[data-cuenta]').forEach((nodo) => { nodo.textContent = cuentas[nodo.dataset.cuenta]; });
      const porDesenlace = {
        pendientes: cuentas.todos,
        operados: E.filtrarPacientes(operados, { texto: vista.texto, filtro: 'todos' }).length,
        salidos: E.filtrarPacientes(salidos, { texto: vista.texto, filtro: 'todos' }).length,
      };
      document.querySelectorAll('[data-cuenta-desenlace]').forEach((nodo) => { nodo.textContent = porDesenlace[nodo.dataset.cuentaDesenlace]; });
      nodos.filtro.querySelectorAll('[data-filtro]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtro === vista.filtro)));
      document.querySelectorAll('[data-desenlace]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.desenlace === vista.desenlace)));
      document.querySelectorAll('[data-orden]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.orden === 'listos') === vista.listosPrimero)));
    }

    function describirResultado(cantidad, total) {
      if (vista.desenlace === 'operados') {
        return vista.texto ? `Se muestran ${cantidad} de ${total} operados` : `${total} operados, del más reciente al más antiguo`;
      }
      if (vista.desenlace === 'salidos') {
        return vista.texto ? `Se muestran ${cantidad} de ${total} que salieron` : `${total} salieron de la lista, del más reciente al más antiguo`;
      }
      if (!vista.texto && vista.filtro === 'todos') return `${total} pacientes pendientes`;
      const que = vista.filtro === 'todos' ? '' : ` ${ETIQUETA_FILTRO[vista.filtro]}`;
      return `Se muestran ${cantidad} de ${total} pendientes${que}`;
    }

    // titulo: un texto o una lista de piezas (loop_027: ícono, texto y «?» del grupo «Fecha en riesgo»).
    function crearGrupo(id, titulo, nota, pacientes, claseTitulo) {
      const piezas = Array.isArray(titulo) ? titulo : [titulo];
      return crearElemento('section', { clase: 'grupo', 'aria-labelledby': titulo ? id : null, 'aria-label': titulo ? null : 'Pacientes' }, [
        titulo ? crearElemento('h2', { clase: claseTitulo ? `grupo-titulo ${claseTitulo}` : 'grupo-titulo', id },
          [...piezas, nota ? crearElemento('span', { clase: 'grupo-nota', texto: nota }) : null]) : null,
        crearElemento('ul', { clase: 'filas', role: 'list' }, pacientes.map(crearFila)),
      ]);
    }

    // ---------- Avisos de la lista (loop_019, decisión 1: divulgación progresiva, patrón Disclosure de la APG) ----------
    // El aviso rojo de fechas sin desenlace exige una acción: queda siempre a la vista, fuera de la franja. Los demás
    // (pedir, llamar, avisos del equipo de loop_018 y el recordatorio «sin novedades») van en una franja delgada con sus
    // cifras, que se abre al tocarla. Lo abierto se ve al inicio de la región que se desplaza, sobre los títulos de columna.
    const formatearHora = (fecha) => `${String(fecha.getHours()).padStart(2, '0')}:${String(fecha.getMinutes()).padStart(2, '0')}`;

    function armarAvisos() {
      const pacientes = ctx.registro.pacientes;
      const sinDesenlace = R.listarFechasSinDesenlace(pacientes, HOY);
      const porPedir = M.listarPorPedirHoy(pacientes, new Date(), AJ);
      const porLlamar = R.listarPorLlamar(pacientes, HOY, AJ);
      const pasada = porPedir.some((x) => x.horaPasada);
      const recordatorio = R.calcularRecordatorio(ctx.registro.ultimaNovedad, HOY, ctx.registro.recordatorioCerradoEl, AJ);
      const tareas = [
        { clave: 'pedido', icono: 'clock', corto: 'Pedir hoy', cuantos: porPedir.length,
          texto: `Pedir antes de las ${String(AJ.horaLimitePedido).padStart(2, '0')}:00 de hoy: ${porPedir.length}${pasada ? ' (la hora ya pasó)' : ''}`,
          items: porPedir.map((x) => ({ id: x.id, abrir: 'data-abrir-hoja',
            texto: `${x.nombre} · cirugía el ${ctx.describirFecha(x.fecha)} · pedir antes del ${R.formatearFechaConDia(x.limite)}, ${formatearHora(x.limite)}` })) },
        { clave: 'llamada', icono: 'phone', corto: 'Llamar', cuantos: porLlamar.length,
          texto: `Llamar para confirmar: ${porLlamar.length}`,
          items: porLlamar.map((x) => ({ id: x.id, abrir: 'data-abrir-ficha',
            texto: `${x.nombre} · cirugía el ${ctx.describirFecha(x.fecha)} (${x.dias === 0 ? 'hoy' : x.dias === 1 ? 'mañana' : `en ${x.dias} días`})${x.intentos ? ` · no contesta: ${x.intentos === 1 ? '1 intento' : `${x.intentos} intentos`}` : ''}` })) },
      ].filter((t) => t.cuantos > 0);
      return {
        desenlace: sinDesenlace.length ? { cuantos: sinDesenlace.length, texto: `Fechas que pasaron sin anotar qué pasó: ${sinDesenlace.length}`,
          items: sinDesenlace.map((p) => ({ id: p.id, abrir: 'data-abrir-ficha', texto: `${p.nombre} · fecha del ${ctx.describirFecha(p.quirofano.fecha)}` })) } : null,
        tareas,
        equipo: ctx.equipo.crearAvisosLista(),
        // loop_031 (§6.2): el recordatorio no aplica a una lista congelada por su cobertura
        recordatorio: recordatorio.mostrar && ctx.obtenerQuien().causaSoloMirar !== ctx.Q.CAUSA_COBERTURA ? recordatorio : null,
      };
    }

    const crearListaQuienes = (texto, items) => crearElemento('ul', { clase: 'lista-simple', 'aria-label': texto }, items.map((x) => crearElemento('li', {}, [
      crearElemento('button', { type: 'button', clase: 'boton boton--terciario tarea-paciente', [x.abrir]: x.id, texto: x.texto }),
    ])));

    function crearRecordatorio(recordatorio) {
      return crearElemento('div', { clase: 'recordatorio' }, [
        // Icono propio (reloj), no el triángulo de «Caduca pronto»: nada vence aquí (H3; decisión 13 de loop_015)
        crearIcono('clock', 20),
        crearElemento('p', { clase: 'recordatorio-texto' }, [
          crearElemento('strong', { texto: `Sin novedades hace ${recordatorio.dias} días: ` }),
          'póngala al día.',
          I.crearBotonAyuda('recordatorio', 'recordatorio de lista sin novedades'),
        ]),
        crearBotonIconoTexto({ icono: 'x', texto: 'Cerrar por hoy', atributos: { id: 'boton-cerrar-recordatorio' } }),
      ]);
    }

    // Las cifras de la franja: lo mismo que se ve al abrirla, en corto.
    function describirFranja(avisos) {
      const partes = avisos.tareas.map((t) => `${t.corto} ${t.cuantos}`);
      if (avisos.equipo.length) partes.push(`Equipo ${avisos.equipo.length}`);
      if (avisos.recordatorio) partes.push('Sin novedades');
      return partes;
    }

    function crearDetalleAvisos(avisos) {
      return [
        ...avisos.tareas.map((t) => crearElemento('div', { clase: 'aviso-grupo' }, [
          crearElemento('p', { clase: 'aviso-grupo-titulo' }, [crearIcono(t.icono, 20), crearElemento('span', { texto: t.texto })]),
          crearListaQuienes(t.texto, t.items),
        ])),
        ...avisos.equipo,
        avisos.recordatorio ? crearRecordatorio(avisos.recordatorio) : null,
      ];
    }

    function pintarAvisos() {
      const franja = $('franja-avisos');
      const detalle = $('avisos-detalle');
      const avisos = vista.desenlace === 'pendientes' ? armarAvisos() : { desenlace: null, tareas: [], equipo: [], recordatorio: null };
      const cifras = describirFranja(avisos);
      if (vista.tareaAbierta === 'desenlace' && !avisos.desenlace) vista.tareaAbierta = null;
      if (vista.tareaAbierta === 'avisos' && cifras.length === 0) vista.tareaAbierta = null;
      const botonDisclosure = (clave, clase, hijos) => crearElemento('button', {
        type: 'button', clase, 'data-tarea': clave, 'aria-expanded': vista.tareaAbierta === clave ? 'true' : 'false', 'aria-controls': 'avisos-detalle',
      }, hijos);
      franja.hidden = !avisos.desenlace && cifras.length === 0;
      franja.replaceChildren(...[
        avisos.desenlace ? botonDisclosure('desenlace', 'tarea tarea--falta', [crearIconoEstado('falta'), crearElemento('span', { texto: avisos.desenlace.texto })]) : null,
        cifras.length ? botonDisclosure('avisos', 'franja', [
          crearElemento('span', { clase: 'franja-titulo', texto: 'Avisos:' }),
          crearElemento('span', { clase: 'franja-cifras', texto: cifras.join(' · ') }),
          crearIcono('chevron-down'),
        ]) : null,
      ].filter(Boolean));
      detalle.hidden = !vista.tareaAbierta;
      if (vista.tareaAbierta === 'desenlace') {
        detalle.replaceChildren(crearElemento('div', { clase: 'aviso-grupo aviso-grupo--falta' }, [
          crearElemento('p', { clase: 'aviso-grupo-titulo' }, [crearIconoEstado('falta'), crearElemento('span', { texto: avisos.desenlace.texto })]),
          crearListaQuienes(avisos.desenlace.texto, avisos.desenlace.items),
        ]));
      } else if (vista.tareaAbierta === 'avisos') {
        detalle.replaceChildren(...crearDetalleAvisos(avisos).filter(Boolean));
      } else {
        detalle.replaceChildren();
      }
    }

    function alternarTarea(clave) {
      vista.tareaAbierta = vista.tareaAbierta === clave ? null : clave;
      pintarAvisos();
      if (vista.tareaAbierta) nodos.lista.scrollTop = 0;
      const boton = document.querySelector(`[data-tarea="${clave}"]`);
      if (boton) boton.focus();
    }

    function pintar() {
      cerrarMenuFila(false);
      const { pendientes, operados } = R.separarPorDesenlace(ctx.vistaPacientes);
      const salidos = R.listarSalidos(ctx.vistaPacientes);
      const enOperados = vista.desenlace === 'operados' || vista.desenlace === 'salidos';
      const base = { pendientes, operados, salidos }[vista.desenlace] || pendientes;
      const visibles = E.filtrarPacientes(base, { texto: vista.texto, filtro: enOperados ? 'todos' : vista.filtro });
      // loop_027 (§3.4): los de «Fecha en riesgo» van primero, en su grupo y con el orden elegido; es solo cómo se ve:
      // ordenarLista (el lugar por antigüedad de la ficha) no cambia. Paso 3b (H-QA4-1): el armado es la regla pura
      // R.agruparPendientes; aquí solo se dibuja cada grupo con su título.
      const dibujarGrupo = ({ id, cantidad, pacientes }) => ({
        'grupo-riesgo': () => crearGrupo(id, [crearIcono('calendar-x'), `Fecha en riesgo (${cantidad})`, I.crearBotonAyuda('riesgo', 'fecha en riesgo')],
          'Tienen fecha de quirófano y algo puede hacer que la pierdan', pacientes, 'grupo-titulo--riesgo'),
        'grupo-puestos': () => crearGrupo(id, `Puestos primero (${cantidad})`, 'Los puso una persona del equipo', pacientes),
        'grupo-resto': () => crearGrupo(id, vista.listosPrimero ? 'El resto, listos primero' : 'El resto, del que más espera', null, pacientes),
        'grupo-todos': () => crearGrupo(id, null, null, pacientes),
      })[id]();
      const grupos = enOperados
        ? [crearGrupo(`grupo-${vista.desenlace}`, null, null, visibles)]
        : R.agruparPendientes(visibles, { listosPrimero: vista.listosPrimero }).map(dibujarGrupo);
      nodos.grupos.replaceChildren(...(visibles.length > 0 ? grupos : []));
      nodos.resultado.textContent = describirResultado(visibles.length, base.length);
      $('bloque-estado').hidden = enOperados;
      $('bloque-orden').hidden = enOperados;
      // D-81: el buscador del encabezado también filtra operados y salidos; solo sobran las columnas de estado
      document.querySelectorAll('#lista-encabezado .col-indicador').forEach((columna) => { columna.hidden = enOperados; });
      nodos.lista.setAttribute('aria-label', { operados: 'Pacientes operados', salidos: 'Pacientes que salieron de la lista' }[vista.desenlace] || 'Pacientes pendientes');
      nodos.vacio.hidden = visibles.length > 0;
      if (visibles.length === 0) {
        nodos.vacioTexto.textContent = vista.texto
          ? `Ningún paciente coincide con «${vista.texto}» en este filtro.`
          : 'No hay pacientes en este filtro.';
      }
      pintarAvisos();
      contarCuentas(pendientes, operados, salidos);
      acomodarTarjetaFiltros($('tarjeta-filtros'));
    }

    function enfocarFila(id) {
      const fila = nodos.grupos.querySelector(`.fila[data-paciente="${id}"]`);
      if (fila) {
        fila.focus();
        return fila;
      }
      return null;
    }

    // ---------- Poner primero (decisión 11 de loop_016) ----------
    function alternarPrimero(id) {
      if (!ctx.obtenerPermisos().ponerPrimero) throw new Error('En una lista solo para mirar nadie pone primero a un paciente');
      const paciente = ctx.obtenerPaciente(id);
      if (paciente.operadoEl) throw new Error('Un paciente operado no se pone primero');
      if (paciente.puestoPrimero) {
        paciente.puestoPrimero = null;
        ctx.firmar(paciente, 'Quitado de «Puestos primero»: vuelve a su lugar por antigüedad');
        ctx.mostrarAvisoBreve(`${paciente.nombre} volvió a su lugar por antigüedad.`);
      } else {
        const entrada = ctx.firmar(paciente, 'Puesto primero en la lista');
        paciente.puestoPrimero = { papel: entrada.papel, nombre: entrada.nombre, cuando: entrada.cuando };
        ctx.mostrarAvisoBreve(`${paciente.nombre} quedó en «Puestos primero». Puede quitarlo cuando quiera.`);
      }
      ctx.guardarYRepintar();
    }

    // Las filas marcan qué ficha está abierta (estado «seleccionada» del MASTER).
    function marcarFilaAbierta() {
      nodos.grupos.querySelectorAll('.fila').forEach((fila) => {
        fila.setAttribute('aria-expanded', fila.dataset.paciente === vista.pacienteAbiertoId ? 'true' : 'false');
      });
    }

    function conectarEventos() {
      observarTarjetaFiltros($('tarjeta-filtros'), [$('orden'), nodos.filtro]);
      nodos.busqueda.addEventListener('input', () => {
        vista.texto = nodos.busqueda.value;
        pintar();
      });
      nodos.filtro.addEventListener('click', (evento) => {
        const boton = evento.target.closest('[data-filtro]');
        if (!boton) return;
        vista.filtro = boton.dataset.filtro;
        pintar();
      });
      $('desenlace').addEventListener('click', (evento) => {
        const boton = evento.target.closest('[data-desenlace]');
        if (!boton) return;
        vista.desenlace = boton.dataset.desenlace;
        pintar();
      });
      $('orden').addEventListener('click', (evento) => {
        const boton = evento.target.closest('[data-orden]');
        if (!boton) return;
        vista.listosPrimero = boton.dataset.orden === 'listos';
        pintar();
      });
      $('boton-limpiar').addEventListener('click', () => {
        Object.assign(vista, { texto: '', filtro: 'todos' });
        nodos.busqueda.value = '';
        pintar();
        nodos.busqueda.focus();
      });
      $('franja-avisos').addEventListener('click', (evento) => {
        const tarea = evento.target.closest('[data-tarea]');
        if (tarea) alternarTarea(tarea.dataset.tarea);
      });
      nodos.lista.addEventListener('click', (evento) => {
        if (evento.target.closest('#boton-cerrar-recordatorio')) {
          ctx.registro.recordatorioCerradoEl = ctx.aTexto(HOY);
          ctx.guardarRegistro();
          pintar();
          $('titulo-lista').focus();
          ctx.mostrarAvisoBreve('Recordatorio cerrado por hoy.');
          return;
        }
        const mas = evento.target.closest('[data-menu-fila]');
        if (mas) {
          if (vista.menuFilaId === mas.dataset.menuFila) cerrarMenuFila(true);
          else abrirMenuFila(mas);
          return;
        }
        const item = evento.target.closest('[data-accion-fila]');
        if (item) {
          const id = item.dataset.pacienteMenu;
          cerrarMenuFila(false);
          if (item.dataset.accionFila === 'ficha') {
            ctx.ficha.abrir(id, document.querySelector(`.fila[data-paciente="${id}"]`));
          } else {
            alternarPrimero(id);
            enfocarFila(id);
          }
          return;
        }
        const fila = evento.target.closest('.fila');
        if (fila) ctx.ficha.abrir(fila.dataset.paciente, fila);
      });
      nodos.lista.addEventListener('keydown', (evento) => {
        const menu = evento.target.closest('[role="menu"]');
        if (menu && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(evento.key)) {
          evento.preventDefault();
          const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
          if (evento.key === 'Home') items[0].focus();
          else if (evento.key === 'End') items.at(-1).focus();
          else moverFocoEnMenu(menu, evento.key === 'ArrowDown' ? 1 : -1);
        } else if (menu && evento.key === 'Tab') {
          cerrarMenuFila(false);
        }
      });
    }

    // ---------- loop_034 (§5.4; D-129): la lista que espera a su titular ----------
    // «Anotar paciente» (la banda y el menú) se ve desactivado con su razón: sin enlace, pero se llega con el teclado y el
    // lector lee la razón (aria-describedby). titular = el nombre de quien tiene que aceptar, o null para volver a la normalidad.
    const ENLACE_ANOTAR = '#anotar';
    function pintarAnotarEnEspera(titular) {
      document.querySelectorAll('.boton-anotar, .nav-item[data-pantalla="anotar"]').forEach((enlace) => {
        if (titular) {
          enlace.removeAttribute('href');
          enlace.setAttribute('aria-disabled', 'true');
          enlace.setAttribute('aria-describedby', 'anotar-razon');
          enlace.setAttribute('tabindex', '0');
        } else {
          enlace.setAttribute('href', ENLACE_ANOTAR);
          ['aria-disabled', 'aria-describedby', 'tabindex'].forEach((atributo) => enlace.removeAttribute(atributo));
        }
      });
      const razon = $('anotar-razon');
      razon.textContent = titular ? `Se habilita cuando ${titular} acepte la lista.` : '';
      razon.hidden = !titular;
    }

    return Object.freeze({ pintar, enfocarFila, alternarPrimero, cerrarMenuFila, marcarFilaAbierta, conectarEventos, pintarAnotarEnEspera });
  }

  // D-81: Orden y Mostrar comparten renglón solo si caben enteros; si no (lista angosta, cuentas de tres cifras, zoom),
  // la tarjeta se apila: Orden arriba y Mostrar abajo, sin el divisor. Se decide midiendo el contenido, no el ancho de la
  // ventana, y se mide sin la clase puesta (apilada, siempre cabe).
  function acomodarTarjetaFiltros(tarjeta) {
    if (!tarjeta) return;
    tarjeta.classList.remove('tarjeta--apilada');
    tarjeta.classList.toggle('tarjeta--apilada', tarjeta.scrollWidth > tarjeta.clientWidth);
  }

  // Lo que cabe en la tarjeta de filtros cambia con el ancho, la letra cargada y el zoom (las cuentas las acomoda pintar).
  // Acomodar dentro del aviso cambia el alto de lo observado en el mismo cuadro y el navegador lanza «ResizeObserver loop
  // completed with undelivered notifications» (H3c-1): por eso solo se actúa si cambió un ancho, y en el cuadro siguiente.
  function observarTarjetaFiltros(tarjeta, piezas, entorno = raiz) {
    if (!tarjeta || typeof entorno.ResizeObserver !== 'function') return null;
    const anchos = new WeakMap();
    let cuadroPedido = false;
    const observador = new entorno.ResizeObserver((entradas) => {
      const cambioAncho = entradas.filter((e) => anchos.get(e.target) !== e.contentRect.width);
      cambioAncho.forEach((e) => anchos.set(e.target, e.contentRect.width));
      if (cambioAncho.length === 0 || cuadroPedido) return;
      cuadroPedido = true;
      entorno.requestAnimationFrame(() => {
        cuadroPedido = false;
        acomodarTarjetaFiltros(tarjeta);
      });
    });
    [tarjeta, ...piezas].forEach((nodo) => observador.observe(nodo));
    return observador;
  }

  raiz.QuiroVistaLista = Object.freeze({ crear, acomodarTarjetaFiltros, observarTarjetaFiltros, ETIQUETA_FILTRO });
})(typeof globalThis !== 'undefined' ? globalThis : this);
