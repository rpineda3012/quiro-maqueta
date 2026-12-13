'use strict';
// Lo que ve quien no ha entrado, de loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.1 a §4.3; D-143 a D-147, D-154): la portada
// (#portada), los planes (#planes) y los términos y la política de privacidad (#terminos). Tanda 2b: el ahorro del año y «Hablemos». Bocetos (regla 5 de maquetas.md): textos
// llanos (D-144), una acción principal por pantalla y «Volver» siempre arriba a la derecha, en la tarjeta del título (D-154).
// Solo DOM: los números (días de la prueba, días del aviso, precios por país) salen de app.js (ctx.armarPlanesPublicos), nunca escritos.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaPortada).

(function iniciarVistaPortada(raiz) {
  const TEXTOS = Object.freeze({
    tituloPortada: 'La lista de espera quirúrgica, sin hojas de cálculo',
    queHace: 'Vea qué paciente está listo para operarse —chequeo vigente, materiales y quirófano—, reciba avisos de lo que caduca y arme la hoja de materiales.',
    sinTarjeta: 'No pedimos tarjeta para empezar.',
    sinCobro: (dias) => `Al terminar los ${dias} días no le cobramos nada.`,
    nadaSeBorra: 'Sus pacientes y sus listas nunca se borran.',
    despuesGratis: 'Después, si no elige Pro, sus listas quedan en solo lectura: usted y su equipo ven todo, pero no anotan ni cambian nada.',
    aviso: (dias) => `Antes de que terminen, le avisamos con ${dias} días.`,
    gratis: (dias) => `${dias} días con todo, también su equipo.`,
    cancela: 'Cancela cuando quiera, desde «Mi plan».',
    equipoNoPaga: 'Su equipo no paga.',
    sinPrecio: (pais) => `Todavía no vendemos Pro en ${pais}. Escríbanos en «Hablemos».`,
    hospitales: 'QUIRO para todo el hospital o la clínica, con contrato.',
    preciosPara: (pais) => `Precios para ${pais}.`,
    notaLegal: 'Texto de ejemplo. Antes de usar QUIRO con pacientes, un abogado revisa este texto (Ley Orgánica de Protección de Datos Personales, 2021).',
  });
  const ID_PAIS = 'planes-pais';

  function crear(ctx) {
    const { I, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto } = I;
    // El país elegido en «Planes» (null: el que propone app.js)
    const estado = { paisId: null };

    const crearVolver = (id) => crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver', atributos: { id } });
    const crearBanda = (pantalla, titulo, volver, nota) => $(`banda-${pantalla}`).replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
      crearElemento('div', {}, [
        crearElemento('h1', { id: `titulo-${pantalla}`, tabindex: '-1', texto: titulo }),
        nota ? crearElemento('p', { clase: 'nota-pagina', texto: nota }) : null,
      ]),
      volver,
    ]));
    const crearTarjetaPlan = (id, titulo, lineas, accion) => crearElemento('section', { clase: 'tarjeta tarjeta-plan', id, 'aria-labelledby': `${id}-titulo` }, [
      crearElemento('h2', { clase: 'tarjeta-plan-titulo', id: `${id}-titulo`, texto: titulo }),
      crearElemento('ul', { clase: 'tarjeta-plan-lineas' }, lineas.filter(Boolean).map((linea) => crearElemento('li', { texto: linea }))),
      accion || null,
    ]);
    const crearEnlaceTerminos = () => crearElemento('a', { clase: 'enlace-texto', href: '#terminos', id: 'portada-terminos', texto: 'Términos y política de privacidad' });

    // ---------- #portada ----------
    function pintarPortada() {
      const p = ctx.armarPlanesPublicos(null);
      crearBanda('portada', TEXTOS.tituloPortada, null, null);
      $('portada-cuerpo').replaceChildren(
        crearElemento('p', { clase: 'portada-que-hace', texto: TEXTOS.queHace }),
        crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'user-plus', texto: 'Empezar gratis', clase: 'boton--principal', atributos: { id: 'portada-empezar' } }),
          crearBotonIconoTexto({ icono: 'clipboard-list', texto: 'Ver los planes', atributos: { id: 'portada-planes' } }),
        ]),
        crearElemento('div', { clase: 'tarjetas-planes' }, [
          crearTarjetaPlan('portada-gratis', 'Prueba gratis', [TEXTOS.gratis(p.diasPrueba), TEXTOS.sinTarjeta]),
          crearTarjetaPlan('portada-pro', 'Pro', [p.mensual || TEXTOS.sinPrecio(p.nombrePais), p.mensual ? TEXTOS.cancela : null]),
          crearTarjetaPlan('portada-hospitales', 'Para hospitales y clínicas', [TEXTOS.hospitales]),
        ]),
        crearElemento('p', { clase: 'portada-pie' }, [crearEnlaceTerminos()]),
      );
    }

    // ---------- #planes ----------
    function pintarPlanes() {
      const p = ctx.armarPlanesPublicos(estado.paisId);
      estado.paisId = p.paisId;
      crearBanda('planes', 'Planes', crearVolver('planes-volver'), null);
      // loop_041, tanda 2b (A9 cerrado): el ahorro del año (facturacion.js, por app.js) junto al precio anual; si no ahorra, nada
      const lineasPro = p.mensual
        ? [p.mensual, p.anual ? `o ${p.anual}${p.ahorro ? `: ${p.ahorro}` : ''}` : null, TEXTOS.cancela, TEXTOS.equipoNoPaga]
        : [TEXTOS.sinPrecio(p.nombrePais)];
      $('planes-cuerpo').replaceChildren(
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearEleccion({ id: ID_PAIS, leyenda: 'Precios para', opciones: p.paises, valor: p.paisId, ancho: 'completo' }),
        ]),
        crearElemento('p', { clase: 'nota', id: 'planes-pais-aviso', role: 'status', texto: TEXTOS.preciosPara(p.nombrePais) }),
        crearElemento('div', { clase: 'tarjetas-planes' }, [
          crearTarjetaPlan('planes-gratis', 'Prueba gratis', [TEXTOS.gratis(p.diasPrueba), TEXTOS.sinTarjeta, TEXTOS.sinCobro(p.diasPrueba), TEXTOS.nadaSeBorra,
            TEXTOS.despuesGratis, TEXTOS.aviso(p.diasAviso)],
          crearBotonIconoTexto({ icono: 'user-plus', texto: 'Empezar gratis', clase: 'boton--principal', atributos: { id: 'planes-empezar' } })),
          crearTarjetaPlan('planes-pro', 'Pro', lineasPro),
          // loop_041, tanda 2b (§4.3): «Hablemos», el pedido al equipo de QUIRO sin cuenta
          crearTarjetaPlan('planes-hospitales', 'Para hospitales y clínicas', [TEXTOS.hospitales],
            crearBotonIconoTexto({ icono: 'mail-plus', texto: 'Hablemos', atributos: { id: 'planes-hablemos' } })),
        ]),
      );
    }

    // ---------- #terminos ----------
    const PRIVACIDAD = Object.freeze([
      'Qué datos guarda QUIRO de usted: su nombre, su cédula, su registro profesional, su celular y su correo.',
      'Para qué: para que entre a su cuenta, para que su equipo sepa quién es y para avisarle de lo que caduca en sus listas.',
      'Quién los ve: usted, las personas del equipo de cada lista donde está y el equipo de QUIRO cuando usted le pide ayuda.',
      'Cuánto tiempo: mientras tenga su cuenta. Si la cierra, se borran, salvo lo que la ley obliga a guardar.',
      'Sus derechos: ver, corregir, eliminar y llevarse sus datos. Llévelos con «Descargar mis datos»; lo demás, pídalo en «Mi cuenta › Pedir algo sobre sus datos personales».',
    ]);
    const USO = Object.freeze([
      'QUIRO ayuda a llevar la lista de espera quirúrgica. Lo que cada persona anota queda firmado con su nombre.',
      'Cada persona usa su propia cuenta y no comparte su contraseña.',
      'Los datos de los pacientes son de cada paciente y los cuida el hospital: no se copian fuera de QUIRO.',
    ]);

    function pintarTerminos() {
      crearBanda('terminos', 'Términos y política de privacidad', crearVolver('terminos-volver'), null);
      const seccion = (id, titulo, parrafos) => crearElemento('section', { clase: 'terminos-seccion', 'aria-labelledby': id }, [
        crearElemento('h2', { id, texto: titulo }),
        ...parrafos.map((texto) => crearElemento('p', { clase: 'texto-bloque', texto })),
      ]);
      $('terminos-cuerpo').replaceChildren(
        crearElemento('div', { clase: 'aviso-info', id: 'terminos-nota' }, [I.crearIcono('info', 20), crearElemento('p', { clase: 'aviso-info-texto', texto: TEXTOS.notaLegal })]),
        seccion('terminos-uso', 'Términos de uso', USO),
        seccion('terminos-privacidad', 'Política de privacidad', PRIVACIDAD),
      );
    }

    function ir(pantalla) {
      ctx.cambiarHash(pantalla);
      ctx.irAPantalla(pantalla, true);
    }

    function conectarEventos() {
      const atender = (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.id === 'portada-empezar' || boton.id === 'planes-empezar') ctx.alta.abrir('cuenta');
        else if (boton.id === 'portada-planes') ir('planes');
        else if (boton.id === 'planes-volver') ir('portada');
        else if (boton.id === 'planes-hablemos') ir('hablemos');
        else if (boton.id === 'terminos-volver') ir(ctx.obtenerPantallaAnterior('terminos'));
      };
      ['pantalla-portada', 'pantalla-planes', 'pantalla-terminos'].forEach((id) => $(id).addEventListener('click', atender));
      // El país de «Planes»: el precio cambia en el acto y se dice (D-154 «¿funcionó?»)
      $('pantalla-planes').addEventListener('change', (evento) => {
        if (evento.target.name !== ID_PAIS) return;
        estado.paisId = I.leerEleccion(ID_PAIS);
        pintarPlanes();
        const control = $(ID_PAIS);
        const destino = control && control.tagName && control.tagName.toLowerCase() === 'fieldset' ? control.querySelector('input:checked') : control;
        if (destino) destino.focus();
      });
    }

    const reiniciar = () => { estado.paisId = null; };

    return Object.freeze({ pintarPortada, pintarPlanes, pintarTerminos, conectarEventos, reiniciar, TEXTOS });
  }

  raiz.QuiroVistaPortada = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
