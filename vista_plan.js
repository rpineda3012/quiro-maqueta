'use strict';
// Cómo se ve la cobertura de cada lista de loop_031 (D-95, D-96, D-031-1, D-031-6; DISENO_ALTA_Y_PLAN.md §4.5, §4.6 y
// §6.3): la línea de cobertura arriba de toda pantalla, el aviso de solo lectura, la sección «Mi plan» de «Mi cuenta» y
// el simulador del aviso de maqueta. Todas pintan la misma cobertura, con las palabras de cobertura.js.
// «Contratar plan» no pide datos de pago ni muestra montos (PCI DSS v4.0.1, requisito 3; el precio no está decidido).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaPlan).

(function iniciarVistaPlan(raiz) {
  function crear(ctx) {
    const { D, C, I, HOY, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearIcono, crearIconoEstado } = I;
    const REGLAS = D.REGLAS_PLAN;
    const estado = { simuladorAbierto: false, ultimaSimulacion: null };
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));

    // Neutro (hospital, plan), informativo (prueba) o ámbar «caduca pronto» (gracia, o prueba que avisa): nunca solo color.
    function elegirEstilo(cobertura) {
      const T = C.TIPOS_COBERTURA;
      if (cobertura.tipo === T.gracia || (cobertura.tipo === T.prueba && cobertura.avisar)) return 'caduca';
      if (cobertura.tipo === T.prueba) return 'info';
      return 'neutro';
    }

    const ICONOS_ESTILO = Object.freeze({ caduca: () => crearIconoEstado('caduca'), info: () => crearIcono('info', 20), neutro: () => crearIconoEstado('listo') });

    // Lo que ve el titular nombrado que todavía no aceptó (§2.5): quién lo nombró y «Aceptar la lista». Una sola pieza
    // para la línea de cobertura y el aviso de solo lectura (R3-1). Q4-6: el nombre entre paréntesis, sin artículo ni género.
    function crearAceptarLista(def, claseBoton) {
      return [
        crearElemento('span', { clase: 'nota', texto: `Quien creó esta lista (${ctx.nombreDeCuenta(def.creadaPor)}) le nombró tratante titular.` }),
        crearBotonIconoTexto({ icono: 'check', texto: 'Aceptar la lista', clase: claseBoton, textoOculto: `: ${def.nombre}`, atributos: { 'data-aceptar-lista': def.id } }),
      ];
    }

    // ---------- Línea de cobertura (§4.5): debajo del hospital, en toda pantalla de la lista ----------
    function pintarLineaCobertura() {
      const nodo = $('cobertura-actual');
      const def = ctx.obtenerDefinicionLista();
      const cobertura = ctx.obtenerCobertura(def.id);
      const quien = ctx.obtenerQuien();
      // En solo lectura la línea cede su lugar al aviso de solo lectura (que dice lo mismo y cómo volver)
      if (cobertura.soloLectura) {
        nodo.hidden = true;
        nodo.replaceChildren();
        return;
      }
      const textos = ctx.describirCoberturaLista(def.id);
      const estilo = elegirEstilo(cobertura);
      const esperando = def.titularAceptoEl === null;
      const partes = [ICONOS_ESTILO[estilo](), crearElemento('span', { clase: 'cobertura-texto' }, [
        crearElemento('strong', { texto: textos.titulo }),
        textos.detalle ? ` · ${textos.detalle}` : null,
        textos.comoVolver ? ` · ${textos.comoVolver}.` : null,
        esperando ? ` · Esperando que el tratante acepte.` : null,
      ])];
      const acciones = [];
      if (esperando && quien.esTitular) acciones.push(...crearAceptarLista(def, 'boton--fila'));
      if (quien.esTitular && (cobertura.avisar || cobertura.tipo === C.TIPOS_COBERTURA.gracia)) {
        acciones.push(crearBotonIconoTexto({ icono: 'circle-user', texto: 'Ver el plan', clase: 'boton--fila', textoOculto: ` de ${def.nombre}`, atributos: { 'data-ver-plan': def.id } }));
      }
      if (acciones.length) partes.push(crearElemento('span', { clase: 'cobertura-acciones' }, acciones));
      nodo.dataset.estilo = estilo;
      nodo.replaceChildren(...partes);
      nodo.hidden = false;
    }

    // ---------- Aviso de solo lectura (§6.3): la región de «solo para mirar», con otra causa ----------
    function crearAvisoSoloLectura(acceso) {
      const def = ctx.obtenerDefinicionLista();
      const textos = ctx.describirCoberturaLista(def.id);
      const quien = ctx.obtenerQuien();
      // R3-1 (§6.2: «Aceptar la lista» sí, titular): la línea de cobertura cede su lugar a este aviso (desvío h), así que
      // aquí sigue la aceptación pendiente; los demás leen que se espera al titular.
      const esperando = def.titularAceptoEl === null;
      return [crearIcono('info', 20), crearElemento('p', { clase: 'aviso-solo-mirar-texto', id: 'aviso-solo-mirar-texto', tabindex: '-1' }, [
        crearElemento('strong', { texto: 'Esta lista está en solo lectura. ' }),
        `${textos.titulo}. Se ve todo y nada se borra; no se puede anotar ni cambiar nada. Para volver: ${textos.comoVolver}.`,
        esperando && !quien.esTitular ? ' Esperando que el tratante acepte.' : null,
        crearBotonAyuda('soloLectura', 'lista en solo lectura'),
      ]), ...(esperando && quien.esTitular ? crearAceptarLista(def, 'boton--secundario') : []),
      quien.esTitular && acceso.cobertura ? crearBotonIconoTexto({ icono: 'circle-user', texto: 'Ver el plan', atributos: { 'data-ver-plan': def.id } }) : null];
    }

    // ---------- «Mi cuenta › Mi plan» (§4.6) ----------
    function listarListasSinContrato(cuentaId) {
      return ctx.listarDefiniciones().filter((l) => l.titularId === cuentaId && !D.HOSPITALES[l.hospitalId].adoptoQuiro);
    }

    function crearSeccionPlan(persona) {
      const listas = listarListasSinContrato(persona.cuentaId);
      if (listas.length === 0) return null;
      const cobertura = ctx.obtenerCobertura(listas[0].id);
      const textos = ctx.describirCoberturaLista(listas[0].id, persona.cuentaId);
      const registro = ctx.registroCompleto;
      const puestos = C.contarPuestosUsados(ctx.listarDefiniciones().map((l) => ({ titularId: l.titularId, conContrato: D.HOSPITALES[l.hospitalId].adoptoQuiro,
        equipo: registro.listas[l.id].equipo })), persona.cuentaId, HOY);
      const vigente = cobertura.tipo === C.TIPOS_COBERTURA.plan;
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'cuenta-plan-titulo', id: 'cuenta-plan' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'cuenta-plan-titulo', tabindex: '-1' }, ['Mi plan', crearBotonAyuda('miPlan', 'mi plan')]),
        crearDatos([
          ['Cobertura', textos.titulo],
          ['Días que quedan', cobertura.diasQuedan === null ? '—' : String(cobertura.diasQuedan)],
          // Q4-7: con el servicio, porque un titular puede tener varias listas en el mismo hospital
          ['Listas que cubre', listas.map((l) => `${l.nombre} · ${D.ESPECIALIDADES[l.especialidadId]} · ${D.HOSPITALES[l.hospitalId].nombre}`).join('; ')],
          ['Puestos usados del equipo', String(puestos)],
          ['Precio', D.TEXTO_PRECIO],
        ]),
        crearElemento('p', { clase: 'nota', texto: 'Cuántos puestos incluye el plan: por definir (D-95).' }),
        crearElemento('p', { clase: 'nota', texto: `La prueba gratis dura ${REGLAS.diasPrueba} días y es una sola por tratante titular, atada a su cédula, su celular confirmado y su registro profesional. Solo el equipo de QUIRO la extiende, una vez y con un motivo anotado.` }),
        crearElemento('p', { clase: 'nota', texto: 'Una cuenta no se comparte: una sesión por tipo de equipo y aviso de equipo nuevo (vea «Sesiones abiertas»).' }),
        vigente ? null : crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'check', texto: 'Contratar plan', clase: 'boton--principal', atributos: { id: 'cuenta-contratar-plan' } }),
        ]),
      ]);
    }

    function pedirContratarPlan() {
      ctx.pedirConfirmacion({
        titulo: '¿Contratar el plan?',
        texto: `En QUIRO real aquí se paga con la pasarela de pago. La maqueta no pide datos de pago y no muestra precios (${D.TEXTO_PRECIO}). Su plan cubre todas sus listas sin hospital con contrato y los puestos de su equipo.`,
        accion: 'Contratar',
        alConfirmar: () => {
          ctx.contratarPlan();
          return $('cuenta-plan-titulo') || $(`titulo-${ctx.vista.pantalla}`);
        },
      });
    }

    function irAlPlan() {
      ctx.cambiarHash('cuenta');
      ctx.irAPantalla('cuenta', false);
      const titulo = $('cuenta-plan-titulo');
      if (titulo) {
        titulo.scrollIntoView({ block: 'start' });
        titulo.focus();
      } else $('titulo-cuenta').focus();
    }

    // ---------- Simulador (D-031-1): en el aviso de maqueta, junto a «Ver como» ----------
    function pintarSimulador() {
      const panel = $('panel-simular');
      $('boton-simular').setAttribute('aria-expanded', estado.simuladorAbierto ? 'true' : 'false');
      panel.hidden = !estado.simuladorAbierto;
      if (!estado.simuladorAbierto) return;
      const def = ctx.obtenerDefinicionLista();
      const conContrato = D.HOSPITALES[def.hospitalId].adoptoQuiro;
      panel.replaceChildren(
        crearElemento('span', { clase: 'ver-como-titulo', id: 'simular-titulo', texto: 'Simular la cobertura de la lista abierta' }),
        crearElemento('div', { clase: 'segmentado segmentado--chico', role: 'group', 'aria-labelledby': 'simular-titulo' }, Object.keys(D.SIMULACIONES).map((clave) => crearElemento('button', {
          type: 'button', clase: 'segmento', 'data-simular': clave, 'aria-pressed': estado.ultimaSimulacion === clave ? 'true' : 'false', disabled: conContrato || null,
          texto: D.SIMULACIONES[clave].rotulo(REGLAS),
        }))),
        crearElemento('p', { clase: 'nota', id: 'simular-nota', texto: conContrato
          ? `A la lista abierta la cubre el ${D.HOSPITALES[def.hospitalId].nombre}: la simulación no cambia nada aquí. Abra una lista del hospital sin contrato.`
          : 'Pone la prueba y el plan del tratante titular en ese estado, para ver las pantallas sin esperar. Es solo de la maqueta.' }),
      );
    }

    function alternarSimulador() {
      estado.simuladorAbierto = !estado.simuladorAbierto;
      pintarSimulador();
      if (estado.simuladorAbierto) {
        const primero = $('panel-simular').querySelector('button:not([disabled])');
        if (primero) primero.focus();
      }
    }

    function simular(clave) {
      estado.ultimaSimulacion = clave;
      ctx.simularCobertura(clave);
      pintarSimulador();
      const boton = $('panel-simular').querySelector(`[data-simular="${clave}"]`);
      if (boton) boton.focus();
    }

    function conectarEventos() {
      $('boton-simular').addEventListener('click', alternarSimulador);
      $('panel-simular').addEventListener('click', (evento) => {
        const boton = evento.target.closest('[data-simular]');
        if (boton && !boton.disabled) simular(boton.dataset.simular);
      });
      document.addEventListener('click', (evento) => {
        if (evento.target.closest('[data-ver-plan]')) irAlPlan();
        else if (evento.target.closest('[data-aceptar-lista]')) ctx.alta.abrir('aceptar');
        else if (evento.target.closest('#cuenta-contratar-plan')) pedirContratarPlan();
      });
    }

    // Al cambiar de lista el simulador sigue abierto, con lo que dice de la nueva lista
    const olvidarSimulacion = () => { estado.ultimaSimulacion = null; pintarSimulador(); };

    function reiniciar() {
      Object.assign(estado, { simuladorAbierto: false, ultimaSimulacion: null });
      pintarSimulador();
    }

    return Object.freeze({ pintarLineaCobertura, crearAvisoSoloLectura, crearSeccionPlan, pintarSimulador, olvidarSimulacion, conectarEventos, reiniciar });
  }

  raiz.QuiroVistaPlan = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
