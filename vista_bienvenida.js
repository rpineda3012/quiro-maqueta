'use strict';
// «Le damos la bienvenida» (#bienvenida) de loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.3; D-146, P1): lo que ve quien acaba de crear
// su cuenta. Dice los días con todo (salen de app.js: los que rigen para esa cuenta), que no pedimos tarjeta, que los días empiezan con
// la primera lista (regla de alta.js), que al terminar no se cobra nada y que el equipo no paga. Una sola acción: «Agregar lista».
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaBienvenida).

(function iniciarVistaBienvenida(raiz) {
  const TEXTOS = Object.freeze({
    titulo: 'Le damos la bienvenida',
    dias: (dias) => `Tiene ${dias} días con todo, también para su equipo. No pedimos tarjeta.`,
    empiezan: 'Los días empiezan cuando agrega su primera lista.',
    alTerminar: 'Al terminar no le cobramos nada: si no elige Pro, sus listas quedan en solo lectura y nada se borra.',
    equipo: 'Si trabaja en el equipo de un tratante, usted no paga.',
  });

  function crear(ctx) {
    const { I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto } = I;

    function pintar() {
      const dias = ctx.obtenerDiasPrueba(ctx.obtenerPersona().cuentaId);
      $('banda-bienvenida').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
        crearElemento('div', {}, [crearElemento('h1', { id: 'titulo-bienvenida', tabindex: '-1', texto: TEXTOS.titulo })]),
      ]));
      $('bienvenida-cuerpo').replaceChildren(
        crearElemento('ul', { clase: 'bienvenida-lineas', id: 'bienvenida-lineas' }, [TEXTOS.dias(dias), TEXTOS.empiezan, TEXTOS.alTerminar, TEXTOS.equipo]
          .map((texto) => crearElemento('li', { texto }))),
        crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'plus', texto: 'Agregar lista', clase: 'boton--principal', atributos: { id: 'bienvenida-agregar' } }),
        ]),
      );
    }

    function conectarEventos() {
      $('pantalla-bienvenida').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (boton && boton.id === 'bienvenida-agregar') ctx.agregar.abrir();
      });
    }

    return Object.freeze({ pintar, conectarEventos, TEXTOS });
  }

  raiz.QuiroVistaBienvenida = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
