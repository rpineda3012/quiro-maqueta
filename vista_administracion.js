'use strict';
// Pantalla #administracion, «Administración del hospital» (loop_035, DISENO_ADMINISTRADOR_HOSPITAL.md §7.1 a §7.3; D-108 (1)
// y (4), D-121 (4)): quién administra y desde cuándo, el convenio, «Pasar el papel» a otra persona del hospital, los
// movimientos del hospital y el registro de accesos a datos de pacientes. Los dos registros se leen y nada más: no hay
// botón que borre, edite ni ordene una entrada (B3).
// Solo DOM y foco: lo que se ve lo deciden hospital.js (armarPantallaAdministracion) y reportes.js (listarAccesos), del
// hospital que la persona administra según lo guardado (B1); pasar el papel lo escribe app.js con HO.pasarPapel (B4). De
// quien recibe el papel solo se muestra su nombre (B8).
// loop_038, tanda 2f (DISENO_HOSPITALES_Y_CLINICAS.md §7; D-140, D-141, P11, P14, P15): «Historial con QUIRO», lo que hizo el equipo
// de QUIRO con este lugar (de hospital.js, solo el de ESE lugar: C2), solo se lee (C3); el administrador no corrige ni extiende y
// pide la corrección al equipo (la nota lo dice). «Movimientos del hospital» ya no trae lo del equipo (está en el historial).
// loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8.3; D-141, D-142 (1), D-154; S7): «Pedir que los corrijan», debajo de la nota del historial: un
// pedido «Corregir datos de un lugar» al equipo de QUIRO. El lugar es el que administra según lo guardado (app.js), nunca un campo.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAdministracion).

(function iniciarVistaAdministracion(raiz) {
  const CAMPOS = Object.freeze({ cedula: 'papel-cedula', detalle: 'pedir-correccion-detalle' });
  const TITULOS = Object.freeze({ papel: 'administracion-papel-titulo', movimientos: 'administracion-movimientos-titulo', historial: 'administracion-historial-titulo',
    accesos: 'administracion-accesos-titulo' });
  const NOTA_HISTORIAL = 'Lo que hizo el equipo de QUIRO con este lugar: el convenio, las fechas y los datos. Nadie lo borra ni lo edita. Si el nombre, la ciudad o el tipo están mal, pida que los corrijan.';
  const SIN_HISTORIAL = 'Todavía no hay movimientos de este lugar con QUIRO.';
  const BOTON_CORRECCION = 'administracion-pedir-correccion';
  const FORM_CORRECCION = 'form-pedir-correccion';

  function crear(ctx) {
    const { R, I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearBotonAyuda, crearCampo, mostrarErrorCampo } = I;
    // cedula: lo escrito en «Pasar el papel» (sobrevive al repintar). corrigiendo y detalle (loop_039, §8.3): «Pedir que los corrijan» abierto y lo escrito
    const estado = { cedula: '', pantalla: null, corrigiendo: false, detalle: '' };
    const fecha = (texto) => R.formatearFechaConDia(R.leerFechaTexto(String(texto).slice(0, 10)));
    const plural = (n, una, varias) => (n === 1 ? una : varias.replace('{n}', String(n)));
    const crearSeccion = (id, texto, hijos) => crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': id }, [
      crearElemento('h2', { clase: 'hoja-seccion-titulo', id, tabindex: '-1', texto }), ...hijos]);

    // «Piloto: del <inicio> al <fin> (quedan N días)»: la cuenta regresiva solo aquí y en «Médicos y listas» (D-121 (4))
    function describirConvenio(c) {
      if (c.tipo === 'piloto') return `Piloto: del ${fecha(c.inicio)} al ${fecha(c.terminaEl)} (${plural(c.diasQuedan, 'queda 1 día', 'quedan {n} días')})`;
      return 'Contrato con QUIRO';
    }

    // ---------- «Pasar el papel» (§7.2): cédula primero; con cuenta válida, solo su nombre (B8) ----------
    function crearNotaCuenta(cedula) {
      if (R.limpiarTexto(cedula) === '') return null;
      const v = ctx.validarPasoDePapelHospital(cedula);
      return v.error === null ? crearElemento('p', { clase: 'nota nota--info', id: 'papel-cuenta', texto: `Ya tiene cuenta: ${v.cuenta.nombre}.` }) : null;
    }

    function crearFormPapel(p) {
      const campo = crearCampo({ id: CAMPOS.cedula, etiqueta: 'Cédula de quien recibe el papel', valor: estado.cedula, ancho: 'corto',
        atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula } });
      // E1 (§11.2): la casilla corta; rótulo, zona y error a lo ancho del renglón (estilos.css, campo-solo)
      campo.setAttribute('class', `${campo.getAttribute('class')} campo-solo`);
      campo.append(crearElemento('div', { id: 'papel-zona', 'aria-live': 'polite' }, [crearNotaCuenta(estado.cedula)].filter(Boolean)));
      return crearElemento('form', { id: 'form-pasar-papel', clase: 'formulario-ficha', novalidate: true, 'aria-labelledby': TITULOS.papel }, [
        crearElemento('p', { clase: 'nota', texto: `Antes de irse, pase el papel a otra persona del hospital. Desde ese momento ella administra ${p.hospital.nombre} y usted deja de hacerlo.` }),
        crearElemento('div', { clase: 'rejilla-campos' }, [campo]),
        crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'shield', texto: 'Pasar el papel', clase: 'boton--principal', atributos: { type: 'submit' } })]),
      ]);
    }

    function revisarCedula() {
      estado.cedula = $(CAMPOS.cedula).value;
      $('papel-zona').replaceChildren(...[crearNotaCuenta(estado.cedula)].filter(Boolean));
    }

    // ---------- Los dos registros (§7.1, §7.3): solo se leen ----------
    function crearRegistro(id, entradas, vacio, crearExtra) {
      if (!entradas.length) return crearElemento('p', { clase: 'texto-bloque', texto: vacio });
      return crearElemento('ol', { clase: 'historial', id }, entradas.map((e) => crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
        crearExtra ? crearExtra(e) : null,
      ])));
    }

    // §6.1 y §7: cada línea del historial del lugar con su antes y su después (si hay) y su motivo (si hay), antes de la firma
    function crearLineaHistorial(e) {
      const cambio = e.antes !== null || e.despues !== null ? `Antes: ${e.antes === null ? '—' : e.antes} · Después: ${e.despues === null ? '—' : e.despues}` : null;
      return crearElemento('li', { clase: 'historial-entrada' }, [
        crearElemento('p', { clase: 'historial-que', texto: e.que }),
        cambio ? crearElemento('p', { clase: 'historial-detalle', texto: cambio }) : null,
        e.motivo ? crearElemento('p', { clase: 'historial-detalle', texto: `Motivo: ${e.motivo}` }) : null,
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(e) }),
      ]);
    }

    function crearHistorial(entradas) {
      if (!entradas.length) return crearElemento('p', { clase: 'texto-bloque', texto: SIN_HISTORIAL });
      return crearElemento('ol', { clase: 'historial', id: 'administracion-historial' }, entradas.map(crearLineaHistorial));
    }

    // ---------- loop_039, tanda 2f (§8.3): «Pedir que los corrijan» (el lugar no es un campo: S7) ----------
    function crearFormCorreccion() {
      return crearElemento('form', { id: FORM_CORRECCION, clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Pedir que corrijan los datos de este lugar' }, [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS.detalle, etiqueta: 'Qué está mal', valor: estado.detalle, ancho: 'completo', pista: 'Por ejemplo: la ciudad es Cuenca, no Quito.' }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-correccion': 'cancelar', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'send', texto: 'Pedir', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    const crearPedirCorreccion = () => [
      crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'pencil', texto: 'Pedir que los corrijan',
        atributos: { id: BOTON_CORRECCION, 'aria-expanded': estado.corrigiendo ? 'true' : 'false' } })]),
      estado.corrigiendo ? crearFormCorreccion() : null,
    ];

    // ---------- Pintar ----------
    function pintar() {
      const p = ctx.armarPantallaAdministracion();
      const accesos = ctx.listarAccesosHospital();
      estado.pantalla = p;
      $('banda-administracion').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-administracion', tabindex: '-1' }, ['Administración del hospital', crearBotonAyuda('administracion', 'administración del hospital')]),
        crearElemento('p', { clase: 'nota-pagina', id: 'administracion-hospital', texto: p.hospital.nombre }),
      ])]));
      $('administracion-cuerpo').replaceChildren(
        // Quién administra y el convenio, en su tarjeta (como las secciones que siguen)
        crearElemento('section', { clase: 'hoja-seccion', 'aria-label': 'Quién administra y el convenio' }, [crearElemento('dl', { clase: 'datos', id: 'administracion-datos' }, [
          crearElemento('dt', { texto: 'Administra' }), crearElemento('dd', { texto: `${p.administra.nombre} · desde el ${fecha(p.administra.desde)}` }),
          crearElemento('dt', { texto: 'Convenio' }), crearElemento('dd', { texto: describirConvenio(p.hospital.convenio) }),
        ])]),
        crearSeccion(TITULOS.papel, 'Pasar el papel', [crearFormPapel(p)]),
        crearSeccion(TITULOS.movimientos, 'Movimientos del hospital', [crearRegistro('administracion-movimientos', p.movimientos, 'Todavía no hay movimientos.')]),
        crearSeccion(TITULOS.historial, 'Historial con QUIRO', [crearElemento('p', { clase: 'nota', texto: NOTA_HISTORIAL }), ...crearPedirCorreccion(),
          crearHistorial(p.historial)].filter(Boolean)),
        crearSeccion(TITULOS.accesos, 'Accesos a datos de pacientes', [
          crearElemento('p', { clase: 'nota', texto: 'Cada vez que alguien abre el detalle por paciente queda aquí: quién, cuándo, qué y desde dónde. Nadie lo borra ni lo edita.' }),
          crearRegistro('administracion-accesos', accesos, 'Nadie abrió todavía el detalle por paciente.',
            (a) => crearElemento('p', { clase: 'historial-firma', texto: `Desde: ${a.desde}` })),
        ]),
      );
    }

    // ---------- Errores (D-126) ----------
    function validarPapel() {
      const v = ctx.validarPasoDePapelHospital($(CAMPOS.cedula).value);
      return { ids: { cedula: CAMPOS.cedula }, errores: v.error ? { cedula: v.error } : {}, cuenta: v.cuenta };
    }

    // loop_039, tanda 2f (§6.4 (a)): los errores del pedido los da soporte_quiro.js por app.js (con el lugar que administra según lo guardado)
    const leerCorreccion = () => ({ detalle: $(CAMPOS.detalle) ? $(CAMPOS.detalle).value : '' });
    const validarCorreccion = () => ({ ids: { detalle: CAMPOS.detalle }, errores: ctx.validarPedidoCorreccion(leerCorreccion()) });

    const VALIDADORES = Object.freeze({ 'form-pasar-papel': validarPapel, 'form-pedir-correccion': validarCorreccion });

    // §7.2: la confirmación dice lo que pasa en el acto; pasar lo hace app.js con la regla (que revalida y lanza sin tocar nada)
    function enviarPapel() {
      const v = validarPapel();
      mostrarErrorCampo(CAMPOS.cedula, v.errores.cedula || null);
      if (v.errores.cedula) {
        $('papel-zona').replaceChildren();
        $(CAMPOS.cedula).focus();
        return;
      }
      const cedula = $(CAMPOS.cedula).value;
      const nombre = v.cuenta.nombre;
      ctx.pedirConfirmacion({
        titulo: `¿Pasar el papel a ${nombre}?`,
        texto: `Desde ahora ${nombre} administra ${estado.pantalla.hospital.nombre}: médicos y listas, catálogo y ajustes, reportes. Usted deja de administrarlo en el acto. `
          + `Para volver, ${nombre} tendría que pasárselo.`,
        accion: 'Pasar el papel',
        alConfirmar: () => {
          try {
            ctx.pasarPapelHospital(cedula);
            estado.cedula = '';
          } catch (error) {
            ctx.mostrarAvisoBreve(error.message);
          }
          pintar();
          return $('titulo-administracion');
        },
      });
    }

    // ---------- loop_039, tanda 2f (§8.3; D-154): abrir, cerrar y pedir ----------
    const enfocarBoton = () => {
      const boton = $(BOTON_CORRECCION) || $('titulo-administracion');
      boton.focus();
      return boton;
    };

    // Otra pulsación del botón, o «Cancelar», lo cierra (el foco vuelve al botón)
    function alternarCorreccion() {
      const abrir = !estado.corrigiendo;
      estado.corrigiendo = abrir;
      if (!abrir) estado.detalle = '';
      pintar();
      if (abrir) $(CAMPOS.detalle).focus();
      else enfocarBoton();
    }

    // «¿funcionó?»: app.js dice el acuse (con el número y la hora); el formulario se cierra y el foco vuelve al botón
    function enviarCorreccion() {
      const v = validarCorreccion();
      mostrarErrorCampo(CAMPOS.detalle, v.errores.detalle || null);
      if (v.errores.detalle) {
        $(CAMPOS.detalle).focus();
        return;
      }
      try {
        ctx.pedirCorreccion(leerCorreccion());
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      Object.assign(estado, { corrigiendo: false, detalle: '' });
      pintar();
      enfocarBoton();
    }

    function conectarEventos() {
      const pantalla = $('pantalla-administracion');
      pantalla.addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (boton && (boton.id === BOTON_CORRECCION || (boton.dataset && boton.dataset.correccion === 'cancelar'))) alternarCorreccion();
      });
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.id === CAMPOS.cedula) revisarCedula();
        if (evento.target.id === CAMPOS.detalle) estado.detalle = evento.target.value;
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-pasar-papel') enviarPapel();
        else if (evento.target.id === FORM_CORRECCION) enviarCorreccion();
      });
    }

    function reiniciar() {
      Object.assign(estado, { cedula: '', pantalla: null, corrigiendo: false, detalle: '' });
    }

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaAdministracion = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
