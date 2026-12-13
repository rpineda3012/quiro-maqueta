'use strict';
// Pantalla #listas, «Mis listas» (loop_034, DISENO_CAMBIOS_DE_FLUJO.md §2.4; D-120 (1) y (2), D-127, D-129): el único lugar
// donde se ven, se abren y se agregan las listas de la persona. Agrupada por hospital (orden alfabético); cada fila dice el
// servicio y la lista, el papel de la persona, quién paga, los pacientes en espera y cuántos son en el equipo. Las listas
// que la persona creó y se cerraron sin aceptar aparecen con su estado: así recibe el aviso (D-129).
// Solo DOM y foco: qué listas son de la persona lo decide alta.js (listarListasDe); abrir una lista, app.js.
// loop_036, tanda 2e (DISENO_EQUIPO_QUIRO.md §2.4, K5): los hospitales son los vigentes (ctx.obtenerHospitales), también los nuevos.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaMisListas).

(function iniciarVistaMisListas(raiz) {
  const TEXTO_VACIA = 'Todavía no tiene listas. Con «Agregar lista» abre la suya o la de su tratante.';
  // Paso 4b (Q-6, D-035-6): la cabecera del ingreso, por quién sostiene las listas mientras no entra (MH.PAGOS_SIN_INGRESO)
  const PILOTO_SIN_INGRESO = 'Mientras dure el piloto, sus listas por confirmar aquí funcionan sin gastar la prueba de nadie; al terminar, pasan a su prueba o su plan.';
  const TEXTOS_SIN_INGRESO = Object.freeze({
    piloto: Object.freeze({
      rechazado: (nombre, fecha) => `${nombre} no aprobó su ingreso (${fecha}). ${PILOTO_SIN_INGRESO}`,
      ninguno: (nombre) => `Usted todavía no entró a ${nombre}. ${PILOTO_SIN_INGRESO}`,
    }),
    tratante: Object.freeze({
      rechazado: (nombre, fecha) => `${nombre} no aprobó su ingreso (${fecha}). Sus listas aquí siguen con su prueba o su plan.`,
      ninguno: (nombre) => `Usted todavía no entró a ${nombre}: sus listas aquí funcionan con su prueba o su plan.`,
    }),
  });

  function crear(ctx) {
    const { D, R, AL, Q, I, HOY, $ } = ctx;
    const { crearElemento, crearBotonAyuda, crearBotonIconoTexto } = I;
    const REGLAS = ctx.reglasCuenta;
    const fechaLegible = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
    const contar = (n, una, varias) => (n === 1 ? `1 ${una}` : `${n} ${varias}`);
    // Paso 4b (Q-1): la lista cerrada ya no espera; aceptada, lo dice la cobertura
    const TEXTOS_QUIEN_PAGA = Object.freeze({
      [AL.ESTADOS_ESPERA.esperando]: 'Esperando que el tratante acepte',
      [AL.ESTADOS_ESPERA.cerrada]: 'Nadie, se cerró sin aceptar',
    });

    // loop_035, tanda 2e (§5.3): quien fue nombrado a cargo de una lista sin tratante la ve, para aceptarla
    const esNombrado = (def, cuentaId) => {
      const cargos = ctx.registroCompleto.cargoListas || {};
      const cargo = Object.hasOwn(cargos, def.id) ? cargos[def.id] : null;
      return Boolean(cargo) && cargo.estado === AL.ESTADOS_CARGO.nombrado && cargo.nombradoId === cuentaId;
    };

    function describirPapel(equipo, cuentaId, def) {
      if (esNombrado(def, cuentaId)) return 'Nombrado tratante a cargo';
      if (def.titularId === cuentaId) return 'Tratante titular';
      const miembro = equipo.find((x) => x.cuentaId === cuentaId && Q.estaActivo(x, HOY));
      return miembro ? Q.PAPELES[miembro.papel] : 'Creó la lista';
    }

    function crearFila(def, cuentaId) {
      const lista = ctx.registroCompleto.listas[def.id];
      const equipo = lista.equipo || [];
      const espera = AL.describirEspera(def, HOY, REGLAS);
      const hospital = ctx.obtenerHospitales()[def.hospitalId].nombre;
      const enEspera = (lista.pacientes || []).filter((p) => !R.estaCerrado(p)).length;
      const quienPaga = espera.estado === AL.ESTADOS_ESPERA.aceptada ? ctx.describirCoberturaLista(def.id, cuentaId).corto : TEXTOS_QUIEN_PAGA[espera.estado];
      const abierta = def.id === ctx.registroCompleto.listaActiva;
      return crearElemento('li', { clase: 'material mis-listas-fila', 'data-lista': def.id }, [
        crearElemento('span', { clase: 'material-nombre' }, [crearElemento('strong', { texto: D.ESPECIALIDADES[def.especialidadId] }),
          crearElemento('span', { clase: 'material-dato', texto: def.nombre })]),
        crearElemento('span', { clase: 'material-dato', texto: `Su papel: ${describirPapel(equipo, cuentaId, def)}` }),
        crearElemento('span', { clase: 'material-dato', texto: `Quién paga: ${quienPaga}` }),
        crearElemento('span', { clase: 'material-dato', texto: `Pacientes: ${enEspera} en espera` }),
        crearElemento('span', { clase: 'material-dato', texto: `Equipo: ${contar(equipo.filter((x) => Q.estaActivo(x, HOY)).length, 'persona', 'personas')}` }),
        espera.estado === AL.ESTADOS_ESPERA.cerrada ? crearElemento('span', { clase: 'material-dato nota nota--info',
          texto: `Cerrada el ${fechaLegible(espera.cierraEl)}: ${ctx.nombreDeCuenta(def.titularId)} no la aceptó en ${REGLAS.diasParaAceptar} días.` }) : null,
        crearElemento('span', { clase: 'material-acciones' }, [abierta
          ? crearElemento('span', { clase: 'nota nota--info', texto: 'Es la lista abierta.' })
          : crearBotonIconoTexto({ icono: 'folder-open', texto: 'Abrir', clase: 'boton--fila', textoOculto: `: ${def.nombre}, ${hospital}`, atributos: { 'data-abrir-lista': def.id } })]),
      ]);
    }

    // ---------- loop_035, tanda 2e (§4.2; D-122 (1)): el ingreso del tratante a un hospital con contrato o piloto ----------
    // En la cabecera de su grupo, solo a quien tiene registro profesional (un postgradista no pide ingreso: D-122 (2)).
    // Miembro o sin convenio: nada. Pendiente: espera. Rechazado o ninguno: lo dice, con el botón para pedirlo.
    const fechaDe = (momento) => fechaLegible(String(momento).slice(0, 10));
    const tieneRegistro = (cuentaId) => {
      const cuenta = ctx.obtenerCuentas()[cuentaId];
      return Boolean(cuenta) && R.limpiarTexto(cuenta.registroProfesional || '') !== '';
    };

    // Paso 4b (Q-6, D-035-6 opción (a)): quién sostiene sus listas mientras no entra lo dice la regla
    // (MH.describirPagoSinIngreso, la misma del piloto que la cobertura de su lista por confirmar; D-121 (3) y (6))
    function leerTextosSinIngreso(pago) {
      if (!Object.hasOwn(TEXTOS_SIN_INGRESO, pago)) throw new Error(`Quién paga sin ingreso «${pago}» no existe`);
      return TEXTOS_SIN_INGRESO[pago];
    }

    function crearIngreso(hospitalId, cuentaId) {
      if (!tieneRegistro(cuentaId)) return null;
      const ingreso = ctx.describirIngresoPropio(hospitalId, cuentaId);
      const nombre = ctx.obtenerHospitales()[hospitalId].nombre;
      const sinIngreso = () => leerTextosSinIngreso(ctx.describirPagoSinIngreso(hospitalId));
      const textos = {
        pendiente: () => `Pidió el ingreso a ${nombre} el ${fechaDe(ingreso.desde)}: espera que lo apruebe quien administra el hospital.`,
        rechazado: () => sinIngreso().rechazado(nombre, fechaDe(ingreso.desde)),
        ninguno: () => sinIngreso().ninguno(nombre),
      };
      if (!Object.hasOwn(textos, ingreso.estado)) return null;
      const idTexto = `listas-ingreso-${hospitalId}`;
      const boton = { rechazado: 'Pedir de nuevo', ninguno: 'Pedir ingreso' }[ingreso.estado] || null;
      return crearElemento('div', { clase: 'mis-listas-ingreso' }, [
        crearElemento('p', { clase: 'nota nota--info', id: idTexto, texto: textos[ingreso.estado]() }),
        boton ? crearBotonIconoTexto({ icono: 'send', texto: boton, clase: 'boton--fila', textoOculto: `: ${nombre}`,
          atributos: { 'data-pedir-ingreso': hospitalId, 'aria-describedby': idTexto } }) : null,
      ]);
    }

    function pedirIngreso(hospitalId) {
      try {
        ctx.pedirIngresoHospital(hospitalId);
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      pintar();
      const titulo = $(`listas-hospital-${hospitalId}`);
      if (titulo) titulo.focus();
    }

    // Un grupo por hospital («<hospital> · <ciudad>»), en orden alfabético; dentro, por servicio
    function crearGrupos(definiciones, cuentaId) {
      const porHospital = new Map();
      definiciones.forEach((def) => porHospital.set(def.hospitalId, [...(porHospital.get(def.hospitalId) || []), def]));
      const nombre = (id) => ctx.obtenerHospitales()[id].nombre;
      return [...porHospital.keys()].sort((a, b) => nombre(a).localeCompare(nombre(b), 'es')).map((hospitalId) => {
        const idTitulo = `listas-hospital-${hospitalId}`;
        const defs = porHospital.get(hospitalId).sort((a, b) => D.ESPECIALIDADES[a.especialidadId].localeCompare(D.ESPECIALIDADES[b.especialidadId], 'es'));
        return crearElemento('section', { clase: 'hoja-seccion mis-listas-grupo', 'aria-labelledby': idTitulo }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: idTitulo, tabindex: '-1', texto: `${nombre(hospitalId)} · ${ctx.obtenerHospitales()[hospitalId].ciudad}` }),
          crearIngreso(hospitalId, cuentaId),
          crearElemento('ul', { clase: 'materiales', 'aria-labelledby': idTitulo }, defs.map((def) => crearFila(def, cuentaId))),
        ].filter(Boolean));
      });
    }

    function pintar() {
      const cuentaId = ctx.obtenerPersona().cuentaId;
      // loop_035 (§5.3): con el cargo de cada lista (el nombrado la ve; el titular dado de baja, no)
      const definiciones = AL.listarListasDe(cuentaId, ctx.listarDefiniciones(), ctx.registroCompleto.listas, HOY, REGLAS, ctx.registroCompleto.cargoListas);
      $('banda-listas').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
        crearElemento('div', {}, [
          crearElemento('h1', { id: 'titulo-listas', tabindex: '-1' }, ['Mis listas', crearBotonAyuda('cambiarLista', 'sus listas')]),
          crearElemento('p', { clase: 'nota-pagina', texto: 'Las listas donde usted trabaja, agrupadas por hospital.' }),
        ]),
        crearBotonIconoTexto({ icono: 'plus', texto: 'Agregar lista', clase: 'boton--principal', atributos: { id: 'listas-agregar' } }),
      ]));
      $('listas-cuerpo').replaceChildren(...(definiciones.length ? crearGrupos(definiciones, cuentaId)
        : [crearElemento('p', { clase: 'texto-bloque', id: 'listas-vacia', texto: TEXTO_VACIA })]));
    }

    function conectarEventos() {
      $('pantalla-listas').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.id === 'listas-agregar') ctx.agregar.abrir();
        else if (boton.dataset.pedirIngreso) pedirIngreso(boton.dataset.pedirIngreso);
        else if (boton.dataset.abrirLista) {
          // Con un paciente a medio anotar, app.js pregunta antes; al abrir, se va a la lista de espera
          ctx.cambiarDeLista(boton.dataset.abrirLista, boton, () => {
            ctx.cambiarHash('lista');
            ctx.irAPantalla('lista', true);
          });
        }
      });
    }

    return Object.freeze({ pintar, conectarEventos });
  }

  raiz.QuiroVistaMisListas = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
