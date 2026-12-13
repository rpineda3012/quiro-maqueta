'use strict';
// Cómo se ve la cobertura de cada lista de loop_031 (D-95, D-96, D-031-1, D-031-6; DISENO_ALTA_Y_PLAN.md §4.5, §4.6 y
// §6.3): la línea de cobertura arriba de toda pantalla, el aviso de solo lectura y el simulador del aviso de maqueta. Todas
// pintan la misma cobertura, con las palabras de cobertura.js. loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §1): la sección
// «Mi plan» y su pago salieron a vista_mi_plan.js (#plan, con el pago de ejemplo); «Ver el plan» lleva ahí.
// loop_036 (D-104): el precio era el parámetro de QUIRO que rige para el titular. Tanda 2e (§2.4, K5): los hospitales son los vigentes
// (ctx.obtenerHospitales), también los nuevos que validó el equipo de QUIRO. Tanda 2f (§5.5, §6): la franja de D-111
// (ctx.describirFranja), los puestos por hospital y los días de la prueba que rigen para el titular (ctx.describirPuestosPlan,
// ctx.obtenerDiasPrueba) y el rótulo del simulador con la prueba que rige (ctx.armarReglasPlan).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaPlan).

(function iniciarVistaPlan(raiz) {
  const PANTALLAS_DEL_PLAN = Object.freeze(['plan', 'pagar', 'cancelar']);

  function crear(ctx) {
    const { D, C, I, HOY, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearIcono, crearIconoEstado } = I;
    const estado = { simuladorAbierto: false, ultimaSimulacion: null };
    // loop_044, CR-6 (U-09; B-24; matriz 4.4-d): en las pantallas del plan ya se está en el plan: «Ver el plan» no se ofrece ahí (un dato: una pantalla = una fila)
    const estaEnElPlan = () => PANTALLAS_DEL_PLAN.includes(ctx.obtenerPantallaActual());

    // Neutro (hospital, plan), informativo (prueba) o ámbar «caduca pronto» (gracia, o prueba que avisa): nunca solo color.
    // loop_034 (§5.5): esperar al titular no es «listo»: informativo, como la prueba
    function elegirEstilo(cobertura) {
      const T = C.TIPOS_COBERTURA;
      if (cobertura.tipo === T.gracia || (cobertura.tipo === T.prueba && cobertura.avisar)) return 'caduca';
      if (cobertura.tipo === T.prueba || cobertura.tipo === T.espera) return 'info';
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

    // ---------- loop_034 (§5.4; D-129): lo que dice y deja hacer una lista que espera a su titular ----------
    const fechaLegible = (texto) => ctx.R.formatearFechaConDia(ctx.R.leerFechaTexto(texto));
    const YA_REENVIADO = 'Ya se reenvió hoy; se puede reenviar mañana.';

    // «Reenviar aviso al tratante»: quien no es titular, una vez por día (si ya se reenvió hoy, desactivado con su nota)
    function crearReenviarAviso(def, quien) {
      const yaReenviado = ctx.AL.validarReenvioAviso(def, quien.cuentaId, HOY, ctx.reglasCuenta) === YA_REENVIADO;
      return [
        crearBotonIconoTexto({ icono: 'send', texto: 'Reenviar aviso al tratante', clase: 'boton--fila', textoOculto: `: ${def.nombre}`,
          atributos: { 'data-reenviar-aviso': def.id, 'aria-disabled': yaReenviado ? 'true' : null, 'aria-describedby': yaReenviado ? 'reenviar-nota' : null } }),
        yaReenviado ? crearElemento('span', { clase: 'nota', id: 'reenviar-nota', texto: YA_REENVIADO }) : null,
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
      // loop_036, tanda 2f (§6; D-111, D-121 (4)): con hospital con contrato o plan vigente, la franja de D-111 (textos y días del
      // equipo de QUIRO; en el piloto, «Pagada por el hospital»): su texto reemplaza título y detalle, y pasa a ámbar en sus últimos días
      const franja = ctx.describirFranja(def.id);
      const estilo = franja && franja.avisar ? 'caduca' : elegirEstilo(cobertura);
      const espera = ctx.obtenerEspera(def.id);
      const esperando = espera.estado === ctx.AL.ESTADOS_ESPERA.esperando;
      const porEspera = cobertura.tipo === C.TIPOS_COBERTURA.espera;
      const pacientesDeAntes = esperando && ctx.registro.pacientes.length > 0;
      const partes = [ICONOS_ESTILO[estilo](), crearElemento('span', { clase: 'cobertura-texto' }, [
        crearElemento('strong', { texto: franja ? franja.texto : textos.titulo }),
        textos.detalle && !franja ? ` · ${textos.detalle}${porEspera ? '.' : ''}` : null,
        textos.comoVolver && !franja ? ` · ${textos.comoVolver}.` : null,
        esperando && !porEspera ? ' · Esperando que el tratante acepte.' : null,
        esperando ? ` Si nadie la acepta, se cierra sola el ${fechaLegible(espera.cierraEl)}.` : null,
        // §8.2 (K6): la 7 dejaba anotar en una lista sin aceptar; esos pacientes se ven y no se cambian
        // Q4-6: el nombre entre paréntesis tras «quien es titular» (sin artículo ni género)
        pacientesDeAntes ? ` Esta lista tiene pacientes anotados antes de esperar la aceptación: se ven y no se cambian hasta que la acepte quien es titular (${ctx.nombreDeCuenta(def.titularId)}).` : null,
      ])];
      // loop_035 (§3.2; D-113 (4)): el aviso único al confirmarse la lista, hasta que alguien pulse «Entendido»
      const c = def.confirmacion;
      const avisoContrato = Boolean(c && c.estado === 'confirmada' && c.avisoCerradoEl === null);
      if (avisoContrato) {
        partes.push(crearElemento('span', { clase: 'cobertura-texto cobertura-aviso-contrato' },
          [` Desde el ${fechaLegible(c.desde)}, las tablas y ajustes los mantiene ${ctx.obtenerHospitales()[def.hospitalId].nombre}.`]));
      }
      // loop_035, tanda 2e (§5.3; D-122 (3)): la lista sin tratante a cargo se sigue trabajando y lo dice; nombrado, a quién
      const cargo = ctx.obtenerCargo(def.id);
      const nombreHospital = ctx.obtenerHospitales()[def.hospitalId].nombre;
      if (cargo.estado === 'sinTratante') {
        partes.push(crearElemento('span', { clase: 'cobertura-texto cobertura-cargo' }, [' ', crearElemento('strong', { texto: `Sin tratante a cargo desde el ${fechaLegible(cargo.desde)}.` }),
          ` Se sigue trabajando; lo que necesita la aprobación del tratante espera a que ${nombreHospital} nombre a uno.`]));
      } else if (cargo.estado === 'nombrado') {
        // Q4-6 (loop_034): el nombre entre paréntesis, sin artículo ni género («nombró a <nombre>» pediría «a la Dra.»)
        const nombradoEl = cargo.nombradoEl || cargo.desde;
        partes.push(crearElemento('span', { clase: 'cobertura-texto cobertura-cargo' }, [' ',
          crearElemento('strong', { texto: `${nombreHospital} nombró tratante a cargo (${ctx.nombreDeCuenta(cargo.nombradoId)})` }),
          ` el ${fechaLegible(nombradoEl)}. Espera que acepte.`]));
      }
      const acciones = [];
      // B5: «Aceptar la lista» solo para el nombrado (app.js vuelve a comprobar que quien acepta es él)
      if (cargo.estado === 'nombrado' && quien.cuentaId === cargo.nombradoId) {
        acciones.push(crearBotonIconoTexto({ icono: 'check', texto: 'Aceptar la lista', clase: 'boton--fila', textoOculto: `: ${def.nombre}`,
          atributos: { 'data-aceptar-cargo': def.id } }));
      }
      if (avisoContrato) {
        acciones.push(crearBotonIconoTexto({ icono: 'check', texto: 'Entendido', clase: 'boton--fila', textoOculto: `: ${def.nombre}`,
          atributos: { 'data-cerrar-aviso-contrato': def.id } }));
      }
      if (esperando && quien.esTitular) acciones.push(...crearAceptarLista(def, 'boton--fila'));
      if (esperando && !quien.esTitular) acciones.push(...crearReenviarAviso(def, quien).filter(Boolean));
      // §6: el plan del titular en sus últimos días también lleva «Ver el plan» (la franja de un contrato, no: es del hospital)
      const planPorRenovar = Boolean(franja && franja.avisar) && cobertura.tipo === C.TIPOS_COBERTURA.plan;
      if (quien.esTitular && (cobertura.avisar || cobertura.tipo === C.TIPOS_COBERTURA.gracia || planPorRenovar) && !estaEnElPlan()) {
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
      quien.esTitular && acceso.cobertura && !estaEnElPlan() ? crearBotonIconoTexto({ icono: 'circle-user', texto: 'Ver el plan', atributos: { 'data-ver-plan': def.id } }) : null];
    }

    // ---------- loop_034 (§5.4; D-129): aviso de la lista cerrada (la región de «solo para mirar», con otra causa) ----------
    // Sin «Pedir el acceso»: nadie la recibe; se ve todo y no se cambia nada.
    function crearAvisoCerrada() {
      const def = ctx.obtenerDefinicionLista();
      const espera = ctx.obtenerEspera(def.id);
      return [crearIcono('info', 20), crearElemento('p', { clase: 'aviso-solo-mirar-texto', id: 'aviso-solo-mirar-texto', tabindex: '-1' }, [
        crearElemento('strong', { texto: `Esta lista se cerró el ${fechaLegible(espera.cierraEl)}. ` }),
        `${ctx.nombreDeCuenta(def.titularId)} no la aceptó en ${ctx.reglasCuenta.diasParaAceptar} días. Se ve todo y no se cambia nada.`,
      ])];
    }

    // loop_035, tanda 2e (C-14): la paga el hospital la lista que él cubre (convenio y confirmada) o la que está por confirmar
    // en el piloto (no gasta la prueba de nadie); las demás las paga su titular. El simulador no aplica a las del hospital.
    const pagaElHospital = (listaId) => [C.TIPOS_COBERTURA.hospital, C.TIPOS_COBERTURA.porConfirmar].includes(ctx.obtenerCobertura(listaId).tipo);

    // loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §1): «Mi plan» salió a vista_mi_plan.js (#plan); «Ver el plan» lleva ahí, con el foco en su título
    function irAlPlan() {
      ctx.cambiarHash('plan');
      ctx.irAPantalla('plan', true);
    }

    // ---------- Simulador (D-031-1): en el aviso de maqueta, junto a «Ver como» ----------
    function pintarSimulador() {
      const panel = $('panel-simular');
      $('boton-simular').setAttribute('aria-expanded', estado.simuladorAbierto ? 'true' : 'false');
      panel.hidden = !estado.simuladorAbierto;
      if (!estado.simuladorAbierto) return;
      const def = ctx.obtenerDefinicionLista();
      const conContrato = pagaElHospital(def.id);
      // loop_036, tanda 2f (§5.2): el rótulo «Prueba, día N» con la prueba que rige para el titular de la lista abierta
      const reglas = ctx.armarReglasPlan(def.id);
      // loop_034 (§5.4): «Espera vencida (14 días)», solo con la lista abierta esperando a su titular
      const enEspera = ctx.obtenerEspera(def.id).estado === ctx.AL.ESTADOS_ESPERA.esperando;
      const esperaVencida = enEspera ? crearElemento('button', { type: 'button', clase: 'segmento', 'data-simular-espera': D.SIMULACION_ESPERA_VENCIDA.clave,
        'aria-pressed': 'false', texto: D.SIMULACION_ESPERA_VENCIDA.rotulo(ctx.reglasCuenta) }) : null;
      panel.replaceChildren(
        crearElemento('span', { clase: 'ver-como-titulo', id: 'simular-titulo', texto: 'Simular la cobertura de la lista abierta' }),
        crearElemento('div', { clase: 'segmentado segmentado--chico', role: 'group', 'aria-labelledby': 'simular-titulo' }, [...Object.keys(D.SIMULACIONES).map((clave) => crearElemento('button', {
          type: 'button', clase: 'segmento', 'data-simular': clave, 'aria-pressed': estado.ultimaSimulacion === clave ? 'true' : 'false', disabled: conContrato || null,
          texto: D.SIMULACIONES[clave].rotulo(reglas),
        })), esperaVencida].filter(Boolean)),
        crearElemento('p', { clase: 'nota', id: 'simular-nota', texto: conContrato
          ? `A la lista abierta la cubre el ${ctx.obtenerHospitales()[def.hospitalId].nombre}: la simulación no cambia nada aquí. Abra una lista del hospital sin contrato.`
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
        if (evento.target.closest('[data-simular-espera]')) {
          ctx.simularEsperaVencida();
          pintarSimulador();
          return;
        }
        const boton = evento.target.closest('[data-simular]');
        if (boton && !boton.disabled) simular(boton.dataset.simular);
      });
      document.addEventListener('click', (evento) => {
        const reenviar = evento.target.closest('[data-reenviar-aviso]');
        if (reenviar) {
          // Desactivado (ya se reenvió hoy): no hace nada; su nota dice cuándo se puede
          if (reenviar.getAttribute('aria-disabled') !== 'true') ctx.reenviarAviso();
        } else if (evento.target.closest('[data-ver-plan]')) irAlPlan();
        else if (evento.target.closest('[data-aceptar-lista]')) ctx.alta.abrir('aceptar');
        // loop_035, tanda 2e (§5.3; B5): el nombrado acepta con un clic; quien acepta lo pone app.js (la persona que mira)
        else if (evento.target.closest('[data-aceptar-cargo]')) ctx.aceptarCargoLista();
        else if (evento.target.closest('[data-cerrar-aviso-contrato]')) ctx.cerrarAvisoContrato();
      });
    }

    // Al cambiar de lista el simulador sigue abierto, con lo que dice de la nueva lista
    const olvidarSimulacion = () => { estado.ultimaSimulacion = null; pintarSimulador(); };

    function reiniciar() {
      Object.assign(estado, { simuladorAbierto: false, ultimaSimulacion: null });
      pintarSimulador();
    }

    return Object.freeze({ pintarLineaCobertura, crearAvisoSoloLectura, crearAvisoCerrada, pintarSimulador, olvidarSimulacion, conectarEventos, reiniciar });
  }

  raiz.QuiroVistaPlan = Object.freeze({ crear, PANTALLAS_DEL_PLAN });
})(typeof globalThis !== 'undefined' ? globalThis : this);
