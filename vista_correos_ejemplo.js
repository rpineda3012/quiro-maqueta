'use strict';
// «Correos de ejemplo» de loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.6; amenaza T1): ayuda de la maqueta, no de QUIRO. Un panel del
// aviso de maqueta con lo que QUIRO «envió» en esta pestaña (lo más nuevo arriba): el código para confirmar el correo, el de «Olvidé mi
// contraseña» y los avisos que vengan después. Hace de buzón de la persona: así las pantallas de QUIRO nunca muestran un código (en
// «Olvidé mi contraseña» eso revelaría si el correo tiene cuenta). Vive solo en memoria: se borra al recargar la página.
// Solo DOM: todo texto entra por textContent (crearElemento), nunca como HTML (T3). Recibe el contexto de app.js al crearse
// (globalThis.QuiroVistaCorreosEjemplo).

(function iniciarVistaCorreosEjemplo(raiz) {
  const TEXTOS = Object.freeze({
    titulo: 'Correos de ejemplo',
    nota: 'Lo que QUIRO le enviaría por correo en esta pestaña. Se borran al recargar la página.',
    vacio: 'Todavía no hay correos.',
  });

  function crear(ctx) {
    const { I, $, describirMomento } = ctx;
    const { crearElemento } = I;
    // { para, asunto, texto, cuando (texto del momento) }, lo más nuevo primero
    let correos = [];

    function pintar() {
      const panel = $('panel-correos');
      const lista = correos.length === 0
        ? crearElemento('p', { clase: 'nota', id: 'correos-vacio', texto: TEXTOS.vacio })
        : crearElemento('ol', { clase: 'correos-lista', id: 'correos-lista' }, correos.map((c) => crearElemento('li', { clase: 'correo-ejemplo' }, [
          crearElemento('p', { clase: 'correo-ejemplo-asunto' }, [crearElemento('strong', { texto: c.asunto })]),
          crearElemento('p', { clase: 'correo-ejemplo-para', texto: `Para: ${c.para} · ${describirMomento(c.cuando)}` }),
          crearElemento('p', { clase: 'correo-ejemplo-texto', texto: c.texto }),
        ])));
      panel.replaceChildren(
        crearElemento('h2', { clase: 'correos-titulo', id: 'correos-titulo', texto: TEXTOS.titulo }),
        crearElemento('p', { clase: 'nota', texto: TEXTOS.nota }),
        lista,
      );
    }

    // correo = { para, asunto, texto, cuando }: los tres textos son obligatorios (un correo vacío sería un error de quien llama)
    function agregar(correo) {
      const c = correo || {};
      ['para', 'asunto', 'texto', 'cuando'].forEach((clave) => {
        if (typeof c[clave] !== 'string' || c[clave].trim() === '') throw new Error(`El correo de ejemplo necesita «${clave}»`);
      });
      correos = [{ para: c.para, asunto: c.asunto, texto: c.texto, cuando: c.cuando }, ...correos];
      pintar();
    }

    const estaAbierto = () => !$('panel-correos').hidden;

    function abrir(abierto) {
      $('panel-correos').hidden = !abierto;
      $('boton-correos').setAttribute('aria-expanded', abierto ? 'true' : 'false');
      if (abierto) pintar();
    }

    const alternar = () => abrir(!estaAbierto());

    function conectarEventos() {
      $('boton-correos').addEventListener('click', alternar);
    }

    // Lo que «envió» QUIRO es de esta pestaña: «Reiniciar maqueta» no lo borra (se borra al recargar)
    const contar = () => correos.length;

    return Object.freeze({ pintar, agregar, abrir, alternar, estaAbierto, conectarEventos, contar, TEXTOS });
  }

  raiz.QuiroVistaCorreosEjemplo = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
