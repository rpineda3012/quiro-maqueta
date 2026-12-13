'use strict';
// Segmento «Formato de impresión» de «Catálogo y ajustes del hospital» (loop_035, DISENO_ADMINISTRADOR_HOSPITAL.md §3.5;
// D-107 (2)): quien administra el hospital fija el título de la hoja impresa, el código del formulario del hospital, los
// recuadros de firma y la nota al pie. Lo que QUIRO exige imprimir (paciente, cirugía con su lado, cada material con quién
// lo pone y quién aprobó la hoja) no está en el formulario: no se puede quitar.
// Solo DOM y foco: los errores los da materiales.js (M.validarFormatoImpresion con REGLAS_HOSPITAL, por app.js) y guardar
// lo escribe app.js con la regla del catálogo (CH.guardarFormatoImpresion: permiso, historial y movimiento).
// Como vista_plan.js en «Mi cuenta»: vista_ajustes.js la dibuja como un segmento (crearVista) y esta atiende sus eventos.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaFormatoImpresion).

(function iniciarVistaFormatoImpresion(raiz) {
  const CAMPOS = Object.freeze({
    titulo: 'formato-titulo', codigo: 'formato-codigo', recuadros: Object.freeze(['formato-recuadro-1', 'formato-recuadro-2', 'formato-recuadro-3']), pie: 'formato-pie',
  });
  const AVISO_FIJO = 'QUIRO siempre imprime el paciente, la cirugía con su lado, cada material con quién lo pone y quién aprobó la hoja: eso no se cambia.';
  const PISTAS = Object.freeze({
    titulo: 'Hasta 80 caracteres.',
    codigo: 'Opcional. Hasta 30 caracteres; sale arriba a la derecha.',
    recuadros: 'Quién firma la hoja impresa. Cada recuadro lleva nombre, firma y sello, y fecha.',
    pie: 'Opcional. Hasta 160 caracteres.',
  });
  // El tope de cada casilla deja escribir de más (el doble), para que el error diga cuántos sobran en vez de cortar en silencio
  const MARGEN_DE_ESCRITURA = 2;

  function crear(ctx) {
    const { I, M, $ } = ctx;
    const { crearElemento, crearIcono, crearCampo, crearBotonIconoTexto, mostrarErrorCampo } = I;
    // Los topes son de REGLAS_HOSPITAL (datos.js): la vista no tiene números propios
    const tope = (clave) => {
      const reglas = ctx.reglasHospital;
      if (!reglas || typeof reglas[clave] !== 'number') throw new Error(`Falta la regla «${clave}» del formato de impresión`);
      return reglas[clave] * MARGEN_DE_ESCRITURA;
    };

    // ---------- El formulario (§3.5; §11.2: título 8 · código 4 / recuadros 4 · 4 · 4 / pie 12) ----------
    function crearVista() {
      const f = ctx.obtenerFormatoHospital();
      const recuadros = Array.isArray(f.recuadros) ? f.recuadros : [];
      const campos = [
        crearCampo({ id: CAMPOS.titulo, etiqueta: 'Título de la hoja', valor: f.titulo, pista: PISTAS.titulo, ancho: 'amplio',
          atributos: { maxlength: tope('maximoTituloImpresion') } }),
        crearCampo({ id: CAMPOS.codigo, etiqueta: 'Código del formulario del hospital', valor: f.codigo, pista: PISTAS.codigo, ancho: 'medio',
          atributos: { maxlength: tope('maximoCodigoImpresion') } }),
        ...CAMPOS.recuadros.map((id, i) => crearCampo({ id: CAMPOS.recuadros[i], etiqueta: `Recuadro de firma ${i + 1}`, valor: recuadros[i] || '', ancho: 'medio',
          pista: i === 0 ? PISTAS.recuadros : null, atributos: { maxlength: tope('maximoRecuadroImpresion') } })),
        crearCampo({ id: CAMPOS.pie, etiqueta: 'Nota al pie', valor: f.pie, pista: PISTAS.pie, ancho: 'completo', atributos: { maxlength: tope('maximoPieImpresion') } }),
      ];
      return [
        crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'formato-titulo-seccion' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'formato-titulo-seccion', tabindex: '-1', texto: 'Formato de impresión' }),
          crearElemento('div', { clase: 'aviso-info', id: 'formato-aviso' }, [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, [crearElemento('p', { texto: AVISO_FIJO })])]),
          crearElemento('form', { id: 'form-formato-impresion', clase: 'formulario-ficha', novalidate: true, 'aria-labelledby': 'formato-titulo-seccion' }, [
            crearElemento('div', { clase: 'rejilla-campos' }, campos),
            crearElemento('div', { clase: 'acciones-form' }, [
              crearBotonIconoTexto({ icono: 'rotate-ccw', texto: 'Volver al de fábrica', atributos: { type: 'button', 'data-formato-fabrica': 'si' } }),
              crearBotonIconoTexto({ icono: 'save', texto: 'Guardar el formato', clase: 'boton--principal', atributos: { type: 'submit' } }),
            ]),
          ]),
        ]),
      ];
    }

    // ---------- Leer y validar (D-126: sin efectos) ----------
    const leer = (id) => ($(id) ? $(id).value : '');
    const leerDatos = () => ({ titulo: leer(CAMPOS.titulo), codigo: leer(CAMPOS.codigo), recuadros: CAMPOS.recuadros.map(leer), pie: leer(CAMPOS.pie) });
    const IDS = Object.freeze({ titulo: CAMPOS.titulo, codigo: CAMPOS.codigo, recuadro1: CAMPOS.recuadros[0], recuadro2: CAMPOS.recuadros[1],
      recuadro3: CAMPOS.recuadros[2], pie: CAMPOS.pie });

    function validarFormato() {
      return { ids: IDS, errores: ctx.validarFormatoImpresionHospital(leerDatos()) };
    }

    const VALIDADORES = Object.freeze({ 'form-formato-impresion': validarFormato });

    // Todos los errores a la vista; el foco en el primero
    function mostrarErrores({ ids, errores }) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) $(ids[primero]).focus();
      return Boolean(primero);
    }

    // Guardar o volver al de fábrica lo hace app.js con la regla; si la regla lo rechaza, se dice y el formulario queda como estaba
    function ejecutar(accion) {
      try {
        accion();
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
        return null;
      }
      ctx.ajustes.pintar();
      const titulo = $('formato-titulo-seccion');
      if (titulo) titulo.focus();
      return titulo;
    }

    function guardar() {
      if (mostrarErrores(validarFormato())) return;
      const datos = leerDatos();
      ejecutar(() => ctx.guardarFormatoImpresionHospital(datos));
    }

    function pedirFabrica() {
      const fabrica = M.FORMATO_IMPRESION_DE_FABRICA;
      ctx.pedirConfirmacion({
        titulo: '¿Volver al formato de fábrica?',
        texto: `Las hojas que se impriman desde ahora saldrán con el título «${fabrica.titulo}» y los recuadros ${fabrica.recuadros.map((r) => `«${r}»`).join(' y ')}.`,
        accion: 'Volver al de fábrica',
        alConfirmar: () => ejecutar(() => ctx.volverAlFormatoDeFabrica()),
      });
    }

    function conectarEventos() {
      const pantalla = $('pantalla-ajustes');
      pantalla.addEventListener('submit', (evento) => {
        if (evento.target.id !== 'form-formato-impresion') return;
        evento.preventDefault();
        guardar();
      });
      pantalla.addEventListener('click', (evento) => {
        const b = evento.target.closest('button');
        if (b && b.getAttribute('data-formato-fabrica')) pedirFabrica();
      });
      pantalla.addEventListener('input', (evento) => {
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('change', (evento) => {
        I.atenderCorreccion(evento, VALIDADORES);
      });
    }

    return Object.freeze({ crearVista, conectarEventos, validadores: VALIDADORES });
  }

  raiz.QuiroVistaFormatoImpresion = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
