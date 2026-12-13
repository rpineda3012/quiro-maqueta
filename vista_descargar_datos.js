'use strict';
// «Descargar mis datos» (#descargar) de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §4.2, §4.3, §6.5; D-145, P7; amenaza T10; LOPDP, portabilidad):
// dice qué lleva el archivo y qué no (sin pacientes), y lo descarga. Disponible también en Gratis. «Volver» arriba a la derecha (A4) a «Mi cuenta».
// Solo DOM y foco: armar el archivo, bajarlo y anotarlo en la auditoría lo hace app.js (ctx.descargarMisDatos, que devuelve el nombre del archivo).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaDescargarDatos).

(function iniciarVistaDescargarDatos(raiz) {
  const TEXTOS = Object.freeze({
    titulo: 'Descargar mis datos',
    queLleva: 'Le damos un archivo con sus datos en QUIRO: su cuenta, sus sesiones, lo que firmó, sus pedidos, su plan y sus facturas. No lleva datos de pacientes: esos datos son de cada paciente y los cuida el hospital.',
    dondeQueda: 'El archivo queda en este equipo: guárdelo en un lugar seguro.',
    hecho: (nombre) => `Se descargó ${nombre}.`,
  });

  function crear(ctx) {
    const { I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto } = I;
    let hecho = null;

    function pintar() {
      $('banda-descargar').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
        crearElemento('div', {}, [crearElemento('h1', { id: 'titulo-descargar', tabindex: '-1', texto: TEXTOS.titulo })]),
        crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver', atributos: { id: 'descargar-volver' } }),
      ]));
      $('descargar-cuerpo').replaceChildren(
        crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.queLleva }),
        crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.dondeQueda }),
        crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'download', texto: 'Descargar mis datos', clase: 'boton--principal', atributos: { id: 'descargar-boton' } }),
        ]),
        // D-154 «¿funcionó?»: lo dice aquí y en el aviso breve
        crearElemento('p', { clase: 'nota', id: 'descargar-estado', role: 'status', texto: hecho || '' }),
      );
    }

    function descargar() {
      hecho = TEXTOS.hecho(ctx.descargarMisDatos());
      $('descargar-estado').textContent = hecho;
      I.mostrarAvisoBreve(hecho);
    }

    function conectarEventos() {
      $('pantalla-descargar').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.id === 'descargar-boton') descargar();
        else if (boton.id === 'descargar-volver') {
          ctx.cambiarHash('cuenta');
          ctx.irAPantalla('cuenta', true);
        }
      });
    }

    const reiniciar = () => { hecho = null; };

    return Object.freeze({ pintar, conectarEventos, reiniciar, TEXTOS });
  }

  raiz.QuiroVistaDescargarDatos = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
