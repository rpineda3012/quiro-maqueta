'use strict';
// Sección «Sus pedidos a QUIRO» de «Mi cuenta» (loop_039, DISENO_SOPORTE_QUIRO.md §8.1 y §8.2; D-142 (4), D-144, D-154, P8): lo que la
// persona pidió al equipo de QUIRO y cómo va (número, tipo, lugar y el texto de estado de soporte_quiro.js, lo más nuevo arriba), y
// «Pedir algo sobre sus datos personales» (la excepción de LOPDP: se puede pedir aunque sus listas estén en solo lectura).
// Solo DOM y foco: los pedidos, el texto de estado y los errores los da soporte_quiro.js (por ctx); la escritura y el acuse, app.js
// con la regla, que revalida y lanza sin tocar nada. S6: lista siempre los pedidos de la persona que mira (cuentaPropia), nunca los de
// la cuenta que reciba. P8: quien pide no ve quién lo atiende. S8: todo texto con textContent.
// Va después de «Entrada y seguridad» y antes de «Mi plan»: la inserta vista_cuenta.js (ctx.susPedidos.crearSeccion), como
// vista_entrada_seguridad.js. Recibe el contexto de app.js al crearse (globalThis.QuiroVistaSusPedidos).

(function iniciarVistaSusPedidos(raiz) {
  // El nombre de la sección: una sola fuente (app.js lo dice en cada acuse, C-16)
  const TITULO = 'Sus pedidos a QUIRO';
  const IDS = Object.freeze({ titulo: 'cuenta-pedidos-titulo', boton: 'cuenta-pedir-datos', formulario: 'form-pedir-datos', detalle: 'pedir-datos-detalle' });
  const TEXTOS = Object.freeze({
    nota: 'Lo que pidió al equipo de QUIRO y cómo va. Lo más nuevo, arriba.',
    vacia: 'Todavía no pidió nada al equipo de QUIRO.',
    pedir: 'Pedir algo sobre sus datos personales',
    notaFormulario: 'Puede pedir ver qué datos suyos guarda QUIRO, corregirlos o borrarlos.',
    pista: 'En una o dos frases. No escriba datos de pacientes.',
  });
  const idEntrada = (numero) => `cuenta-pedido-${numero}`;

  function crear(ctx) {
    const { I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, mostrarErrorCampo } = I;
    // abierto: el formulario está a la vista. escrito: lo escrito en él (sobrevive a los repintados de «Mi cuenta» mientras siga abierto)
    const estado = { abierto: false, escrito: '' };
    const cuentaPropia = () => ctx.obtenerPersona().cuentaId;

    // «N.º 4 · Hospital o clínica nueva: Clínica de los Ríos de Ejemplo (Babahoyo)»; sin lugar, «N.º 8 · Datos personales»
    const describirQue = (x) => `N.º ${x.numero} · ${x.tipo.nombre}${x.lugar ? `: ${x.lugar}` : ''}`;

    function crearEntrada(x) {
      return crearElemento('li', { clase: 'historial-entrada', id: idEntrada(x.numero), tabindex: '-1' }, [
        crearElemento('p', { clase: 'historial-que', texto: describirQue(x) }),
        crearElemento('p', { clase: 'historial-detalle', texto: ctx.describirPedidoParaQuienPide(x) }),
      ]);
    }

    function crearFormulario() {
      return crearElemento('form', { id: IDS.formulario, clase: 'formulario-ficha', novalidate: true, 'aria-label': TEXTOS.pedir }, [
        crearElemento('p', { clase: 'nota', texto: TEXTOS.notaFormulario }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: IDS.detalle, etiqueta: 'Qué necesita', valor: estado.escrito, ancho: 'completo', pista: TEXTOS.pista }),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-pedir-datos': 'cancelar', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'send', texto: 'Pedir', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    // S6: siempre los de la persona que mira; la cuenta que llega solo sigue el patrón de las secciones de «Mi cuenta»
    function crearSeccion() {
      const pedidos = ctx.listarSusPedidos(cuentaPropia());
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': IDS.titulo }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: IDS.titulo, tabindex: '-1', texto: TITULO }),
        crearElemento('p', { clase: 'nota', texto: TEXTOS.nota }),
        pedidos.length
          ? crearElemento('ol', { clase: 'historial', 'aria-labelledby': IDS.titulo }, pedidos.map(crearEntrada))
          : crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.vacia }),
        crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'send', texto: 'Pedir algo sobre sus datos personales',
          atributos: { id: IDS.boton, 'aria-expanded': estado.abierto ? 'true' : 'false' } })]),
        estado.abierto ? crearFormulario() : null,
      ]);
    }

    const enfocar = (id) => {
      const nodo = $(id) || $(IDS.titulo);
      if (nodo) nodo.focus();
      return nodo;
    };

    function cerrar() {
      Object.assign(estado, { abierto: false, escrito: '' });
    }

    // Otra pulsación del botón, o «Cancelar», lo cierra (el foco vuelve al botón)
    function alternar() {
      if (estado.abierto) {
        cerrar();
        ctx.cuenta.pintar();
        enfocar(IDS.boton);
        return;
      }
      estado.abierto = true;
      ctx.cuenta.pintar();
      enfocar(IDS.detalle);
    }

    // ---------- Errores (D-126): los de §6.4 (a), de soporte_quiro.js por app.js ----------
    const leerDatos = () => ({ detalle: $(IDS.detalle) ? $(IDS.detalle).value : '' });
    const VALIDADORES = Object.freeze({
      'form-pedir-datos': () => ({ ids: { detalle: IDS.detalle }, errores: ctx.validarPedidoDatos(leerDatos()) }),
    });

    // §8.2 (D-154 «¿funcionó?»): app.js dice el acuse; el formulario se cierra y el foco va a la entrada nueva (arriba)
    function pedir() {
      const datos = leerDatos();
      const error = ctx.validarPedidoDatos(datos).detalle || null;
      mostrarErrorCampo(IDS.detalle, error);
      if (error) {
        $(IDS.detalle).focus();
        return;
      }
      let numero = null;
      try {
        numero = ctx.pedirSobreDatos(datos);
      } catch (falla) {
        ctx.mostrarAvisoBreve(falla.message);
      }
      cerrar();
      ctx.cuenta.pintar();
      enfocar(numero === null ? IDS.titulo : idEntrada(numero));
    }

    function conectarEventos() {
      const pantalla = $('pantalla-cuenta');
      pantalla.addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.id === IDS.boton || (boton.dataset && boton.dataset.pedirDatos === 'cancelar')) alternar();
      });
      pantalla.addEventListener('submit', (evento) => {
        if (evento.target.id !== IDS.formulario) return;
        evento.preventDefault();
        pedir();
      });
      const recordar = (evento) => {
        if (evento.target && evento.target.id === IDS.detalle) estado.escrito = evento.target.value;
      };
      pantalla.addEventListener('input', (evento) => {
        recordar(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        recordar(evento);
        I.atenderCorreccion(evento, VALIDADORES);
      });
    }

    const reiniciar = () => cerrar();

    return Object.freeze({ crearSeccion, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaSusPedidos = Object.freeze({ crear, TITULO });
})(typeof globalThis !== 'undefined' ? globalThis : this);
