'use strict';
// «Hablemos» (#hablemos) de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §4.2, §4.3, §6.6; P8; amenazas T3 y T11): quien quiere QUIRO para su hospital
// o clínica deja un pedido al equipo de QUIRO, sin cuenta. Dice cuándo le escribimos (el plazo y el horario salen de los datos, ctx.armarHablemos), pide
// nombre, correo, el lugar y qué necesitan, y al enviar dice el número, a qué correo (enmascarado) y antes de cuándo (D-154 «¿funcionó?»). Con una
// cuenta en uso, nombre y correo vienen escritos. «Volver» arriba a la derecha (A4) a donde estaba (loop_044, CR-4; sin anterior, a «Planes»).
// Solo DOM y foco: validar y crear el pedido lo hace app.js (ctx.validarHablemos, ctx.crearPedidoHablemos, con soporte_quiro.js). Todo texto entra por
// textContent (crearElemento), nunca como HTML (T3).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaHablemos).

(function iniciarVistaHablemos(raiz) {
  const IDS = Object.freeze({ nombre: 'hablemos-nombre', correo: 'hablemos-correo', lugar: 'hablemos-lugar', detalle: 'hablemos-detalle' });
  const TEXTOS = Object.freeze({
    titulo: 'Hablemos',
    // A16: el horario ya trae «(hora de Ecuador)»: va tras una coma, sin paréntesis dentro de paréntesis
    intro: (plazo, horario) => `Cuéntenos de su hospital o clínica y le escribimos en ${plazo}, ${horario}.`,
    hecho: (numero, correo, antesDel) => `Recibimos su pedido N.º ${numero}. Le escribimos a ${correo} antes del ${antesDel}.`,
  });

  function crear(ctx) {
    const { I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, mostrarErrorCampo } = I;
    let hecho = null;

    function pintar() {
      const h = ctx.armarHablemos();
      $('banda-hablemos').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
        crearElemento('div', {}, [crearElemento('h1', { id: 'titulo-hablemos', tabindex: '-1', texto: TEXTOS.titulo })]),
        crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver', atributos: { id: 'hablemos-volver' } }),
      ]));
      $('hablemos-cuerpo').replaceChildren(...[
        hecho ? crearElemento('div', { clase: 'aviso-info', id: 'hablemos-hecho', role: 'status' }, [I.crearIcono('info', 20),
          crearElemento('p', { clase: 'aviso-info-texto', texto: hecho })]) : null,
        crearElemento('p', { clase: 'texto-bloque', id: 'hablemos-intro', texto: TEXTOS.intro(h.plazo, h.horario) }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: IDS.nombre, etiqueta: 'Nombres y apellidos', valor: h.nombre, ancho: 'largo', atributos: { autocomplete: 'name' } }),
          crearCampo({ id: IDS.correo, etiqueta: 'Correo', tipo: 'email', valor: h.correo, ancho: 'largo', atributos: { autocomplete: 'email', spellcheck: 'false', autocapitalize: 'off' } }),
          crearCampo({ id: IDS.lugar, etiqueta: 'Hospital o clínica', ancho: 'completo', atributos: { autocomplete: 'organization' } }),
          crearCampo({ id: IDS.detalle, etiqueta: '¿Qué necesitan?', tipo: 'textarea', ancho: 'completo' }),
        ]),
      ].filter(Boolean));
      $('hablemos-pie').replaceChildren(crearBotonIconoTexto({ icono: 'send', texto: 'Enviar', clase: 'boton--principal', atributos: { id: 'hablemos-enviar', type: 'submit' } }));
    }

    const leer = () => Object.fromEntries(Object.entries(IDS).map(([clave, id]) => [clave, $(id) ? $(id).value : '']));

    // D-126: el validador sin efectos (lee la pantalla; no pinta ni enfoca)
    const VALIDADORES = Object.freeze({ 'form-hablemos': () => ({ ids: IDS, errores: ctx.validarHablemos(leer()) }) });

    function mostrarErrores(errores) {
      Object.entries(IDS).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(IDS).find((clave) => errores[clave]);
      if (!primero) return false;
      $(IDS[primero]).focus();
      return true;
    }

    function enviar() {
      const datos = leer();
      if (mostrarErrores(ctx.validarHablemos(datos))) return;
      const r = ctx.crearPedidoHablemos(datos);
      hecho = TEXTOS.hecho(r.numero, r.correo, r.antesDel);
      pintar();
      $('hablemos-hecho').setAttribute('tabindex', '-1');
      $('hablemos-hecho').focus();
    }

    function conectarEventos() {
      const seccion = $('pantalla-hablemos');
      seccion.addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        // loop_044, CR-4 (U-06; T44-6): vuelve a donde estaba (p. ej. «Elegir plan y pagar», que pasa por la guarda de M4 y ya vació la tarjeta); si no, a «Planes»
        if (boton && boton.id === 'hablemos-volver') {
          const destino = ctx.obtenerPantallaAnterior('hablemos', 'planes');
          ctx.cambiarHash(destino);
          ctx.irAPantalla(destino, true);
        }
      });
      const atenderCambio = (evento) => I.atenderCorreccion(evento, VALIDADORES);
      seccion.addEventListener('input', atenderCambio);
      seccion.addEventListener('change', atenderCambio);
      $('form-hablemos').addEventListener('submit', (evento) => {
        evento.preventDefault();
        enviar();
      });
    }

    const reiniciar = () => { hecho = null; };

    return Object.freeze({ pintar, conectarEventos, reiniciar, validadores: VALIDADORES, TEXTOS });
  }

  raiz.QuiroVistaHablemos = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
