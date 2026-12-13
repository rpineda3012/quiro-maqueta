'use strict';
// «Iniciar sesión» (#entrar) y «Olvidé mi contraseña» (#recuperar) de loop_041, tanda 2a (DISENO_ACCESO_Y_PLAN.md §4.2, §4.3 y matriz
// M2; D-147, D-153, D-154; amenazas T1, T4, T5 y T6). Entrar con correo y contraseña, o con Google o Microsoft de ejemplo (D-041-5: un
// panel que simula la vuelta del servicio con un correo inventado); olvidé mi contraseña en dos pasos, con el MISMO texto exista o no el
// correo (el código va solo al buzón «Correos de ejemplo»). «Volver» siempre arriba a la derecha (D-154).
// Solo DOM y foco: las reglas viven en acceso.js, cuenta.js y contrasena.js; entrar, el servicio, pedir el código y guardar la contraseña
// los hace app.js (ctx.iniciarSesion, ctx.entrarConServicio, ctx.pedirRecuperacion, ctx.restablecerContrasena). La contraseña vive solo en su
// casilla y se vacía al enviar (A1, T4).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaEntrar).

(function iniciarVistaEntrar(raiz) {
  const IDS_ENTRAR = Object.freeze({ correo: 'entrar-correo', contrasena: 'entrar-contrasena' });
  const IDS_SERVICIO = Object.freeze({ correo: 'entrar-servicio-correo' });
  const IDS_RECUPERAR_1 = Object.freeze({ correo: 'recuperar-correo' });
  const IDS_RECUPERAR_2 = Object.freeze({ codigo: 'recuperar-codigo', contrasena: 'recuperar-contrasena' });
  const PASOS_RECUPERAR = 2;
  const TEXTOS = Object.freeze({
    servicioTitulo: (nombre) => `${nombre} de ejemplo`,
    servicioNota: (nombre) => `En QUIRO real aquí se abre la ventana de ${nombre}. En la maqueta, escriba el correo inventado con el que vuelve.`,
    servicioVacio: 'Escriba el correo con el que vuelve.',
    separador: 'o con su correo',
    recuperarPaso1: 'Escriba el correo de su cuenta y le enviamos un código.',
    pistaContrasena: (minimo) => `Al menos ${minimo} caracteres. Puede usar espacios y frases.`,
    buzon: 'En la maqueta, los códigos llegan a «Correos de ejemplo», arriba.',
  });

  function crear(ctx) {
    const { D, R, I, AC, CT, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, mostrarErrorCampo, crearIcono } = I;
    const REGLAS_CUENTA = ctx.reglasCuenta;
    const estadoVacio = () => ({ entrar: { correo: '', servicio: null, aviso: null }, recuperar: { paso: 1, correo: '', codigo: null, mensaje: null, desdeEnlace: false } });
    let estado = estadoVacio();
    let trabajo = Promise.resolve();
    const limpiar = R.limpiarTexto;

    const crearAvisoInfo = (id, texto) => crearElemento('div', { clase: 'aviso-info', id, role: 'status' },
      [crearIcono('info', 20), crearElemento('p', { clase: 'aviso-info-texto', texto })]);
    const crearBanda = (pantalla, titulo, nota, volver) => $(`banda-${pantalla}`).replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
      crearElemento('div', {}, [
        crearElemento('h1', { id: `titulo-${pantalla}`, tabindex: '-1', texto: titulo }),
        nota ? crearElemento('p', { clase: 'nota-pagina', id: `${pantalla}-nota-paso`, texto: nota }) : null,
      ]),
      crearBotonIconoTexto({ icono: 'arrow-left', texto: volver || 'Volver', atributos: { id: `${pantalla}-volver` } }),
    ]));
    const crearCampoCorreo = (id, valor, ancho, autocompletar) => crearCampo({ id, etiqueta: 'Correo', tipo: 'email', valor, ancho,
      atributos: { autocomplete: autocompletar, spellcheck: 'false', autocapitalize: 'off' } });

    // ---------- Errores (el foco va al primero que se ve) ----------
    function mostrarErrores(ids, errores) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (!primero) return false;
      $(ids[primero]).focus();
      return true;
    }

    // El error de M2 (no coinciden o la espera) es de los dos campos: va arriba del formulario, en su propia zona
    function mostrarErrorGeneral(id, texto) {
      const zona = $(id);
      if (!zona) return;
      zona.hidden = !texto;
      zona.replaceChildren(...(texto ? [crearElemento('p', { clase: 'campo-error-texto' }, [I.crearIconoEstado('falta'), crearElemento('span', { texto })])] : []));
    }

    // ---------- #entrar ----------
    function crearCuerpoServicio() {
      const nombre = AC.SERVICIOS[estado.entrar.servicio];
      return [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'entrar-servicio-titulo', texto: TEXTOS.servicioTitulo(nombre) }),
        crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.servicioNota(nombre) }),
        crearElemento('div', { clase: 'rejilla-campos' }, [crearCampoCorreo(IDS_SERVICIO.correo, '', 'completo', 'email')]),
      ];
    }

    function crearCuerpoEntrar() {
      const e = estado.entrar;
      return [
        e.aviso ? crearAvisoInfo('entrar-aviso', e.aviso) : null,
        crearElemento('div', { clase: 'campo-error error-general', id: 'entrar-error', role: 'alert', hidden: true }),
        crearElemento('div', { clase: 'acciones-bloque acciones-servicio' }, Object.entries(AC.SERVICIOS).map(([clave, nombre]) =>
          crearBotonIconoTexto({ icono: 'circle-user', texto: `Continuar con ${nombre}`, atributos: { 'data-servicio': clave, id: `entrar-con-${clave}` } }))),
        crearElemento('p', { clase: 'separador-texto', texto: TEXTOS.separador }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampoCorreo(IDS_ENTRAR.correo, e.correo, 'largo', 'username'),
          I.crearCampoContrasena({ id: IDS_ENTRAR.contrasena, etiqueta: 'Contraseña', autocompletar: 'current-password', maximo: REGLAS_CUENTA.maximoContrasena * 2, ancho: 'largo' }),
        ]),
        crearElemento('ul', { clase: 'enlaces-entrar' }, [
          crearElemento('li', {}, [crearElemento('a', { clase: 'enlace-texto', href: '#recuperar', id: 'entrar-olvide', texto: 'Olvidé mi contraseña' })]),
          crearElemento('li', {}, ['¿No tiene cuenta? ', crearElemento('a', { clase: 'enlace-texto', href: '#alta', id: 'entrar-crear', texto: 'Crear cuenta' })]),
        ]),
        crearElemento('p', { clase: 'nota', id: 'entrar-no-puede-entrar', texto: ctx.describirNoPuedeEntrar() }),
      ];
    }

    function pintarEntrar() {
      const conServicio = Boolean(estado.entrar.servicio);
      crearBanda('entrar', 'Iniciar sesión', null, null);
      $('entrar-cuerpo').replaceChildren(...(conServicio ? crearCuerpoServicio() : crearCuerpoEntrar()).filter(Boolean));
      $('entrar-pie').replaceChildren(conServicio
        ? crearBotonIconoTexto({ icono: 'check', texto: 'Volver a QUIRO con este correo', clase: 'boton--principal', atributos: { id: 'entrar-servicio-seguir', type: 'submit' } })
        : crearBotonIconoTexto({ icono: 'key-round', texto: 'Iniciar sesión', clase: 'boton--principal', atributos: { id: 'entrar-boton', type: 'submit' } }));
    }

    // ---------- #recuperar ----------
    function crearCuerpoRecuperar() {
      const r = estado.recuperar;
      if (r.paso === 1) {
        return [
          crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.recuperarPaso1 }),
          crearElemento('div', { clase: 'rejilla-campos' }, [crearCampoCorreo(IDS_RECUPERAR_1.correo, r.correo, 'completo', 'email')]),
        ];
      }
      return [
        crearAvisoInfo('recuperar-mensaje', r.mensaje),
        crearElemento('p', { clase: 'nota', texto: TEXTOS.buzon }),
        I.crearUsuarioOculto('recuperar-usuario', ctx.CU.normalizarCorreo(r.correo)),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: IDS_RECUPERAR_2.codigo, etiqueta: 'Código', ancho: 'largo',
            atributos: { inputmode: 'numeric', maxlength: REGLAS_CUENTA.cifrasCodigo, autocomplete: 'one-time-code' } }),
          I.crearCampoContrasena({ id: IDS_RECUPERAR_2.contrasena, etiqueta: 'Contraseña nueva', autocompletar: 'new-password', maximo: REGLAS_CUENTA.maximoContrasena * 2,
            pista: TEXTOS.pistaContrasena(REGLAS_CUENTA.minimoContrasena), ancho: 'largo' }),
        ]),
        crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'send', texto: 'Enviar otro código', atributos: { id: 'recuperar-otro' } })]),
      ];
    }

    function pintarRecuperar() {
      const r = estado.recuperar;
      crearBanda('recuperar', 'Olvidé mi contraseña', `Paso ${r.paso} de ${PASOS_RECUPERAR}`, null);
      $('recuperar-cuerpo').replaceChildren(...crearCuerpoRecuperar());
      $('recuperar-pie').replaceChildren(r.paso === 1
        ? crearBotonIconoTexto({ icono: 'send', texto: 'Enviar código', clase: 'boton--principal', atributos: { id: 'recuperar-enviar', type: 'submit' } })
        : crearBotonIconoTexto({ icono: 'save', texto: 'Guardar contraseña nueva', clase: 'boton--principal', atributos: { id: 'recuperar-guardar', type: 'submit' } }));
    }

    // ---------- Validadores sin efectos (D-126: el error se borra en cuanto el campo vale) ----------
    const leer = (id) => ($(id) ? $(id).value : '');
    const errorCorreo = (correo, vacio) => (limpiar(correo) === '' ? vacio : R.validarCorreo(correo));

    function validarPantallaEntrar() {
      if (estado.entrar.servicio) {
        const error = errorCorreo(leer(IDS_SERVICIO.correo), TEXTOS.servicioVacio);
        return { ids: IDS_SERVICIO, errores: error ? { correo: error } : {} };
      }
      return { ids: IDS_ENTRAR, errores: AC.validarFormaEntrada({ correo: leer(IDS_ENTRAR.correo), contrasena: leer(IDS_ENTRAR.contrasena) }) };
    }

    function validarPantallaRecuperar() {
      const r = estado.recuperar;
      if (r.paso === 1) {
        const error = errorCorreo(leer(IDS_RECUPERAR_1.correo), AC.MENSAJES.correoVacio);
        return { ids: IDS_RECUPERAR_1, errores: error ? { correo: error } : {} };
      }
      const errores = {};
      if (limpiar(leer(IDS_RECUPERAR_2.codigo)) === '') errores.codigo = AC.MENSAJES.codigoVacio;
      const contrasena = CT.validarContrasenaNueva(leer(IDS_RECUPERAR_2.contrasena), { correo: r.correo }, REGLAS_CUENTA, D.CONTRASENAS_CONOCIDAS);
      if (contrasena) errores.contrasena = contrasena;
      return { ids: IDS_RECUPERAR_2, errores };
    }

    const VALIDADORES = Object.freeze({
      'form-entrar': validarPantallaEntrar,
      'form-recuperar': validarPantallaRecuperar,
    });

    // ---------- Acciones ----------
    async function entrar() {
      const { ids, errores } = validarPantallaEntrar();
      const texto = leer(IDS_ENTRAR.contrasena);
      estado.entrar.correo = leer(IDS_ENTRAR.correo);
      I.vaciarContrasena(IDS_ENTRAR.contrasena);
      mostrarErrorGeneral('entrar-error', null);
      if (mostrarErrores(ids, errores)) return;
      const r = await ctx.iniciarSesion({ correo: estado.entrar.correo, contrasena: texto });
      if (r && r.error) {
        mostrarErrorGeneral('entrar-error', r.error);
        $(IDS_ENTRAR.contrasena).focus();
        return;
      }
      reiniciar();
    }

    function seguirConServicio() {
      const { ids, errores } = validarPantallaEntrar();
      if (mostrarErrores(ids, errores)) return;
      const servicio = estado.entrar.servicio;
      const correo = leer(IDS_SERVICIO.correo);
      reiniciar();
      ctx.entrarConServicio(servicio, correo);
    }

    function enviarCodigo() {
      const { ids, errores } = validarPantallaRecuperar();
      if (mostrarErrores(ids, errores)) return;
      const correo = leer(IDS_RECUPERAR_1.correo);
      const r = ctx.pedirRecuperacion(correo);
      estado.recuperar = { paso: 2, correo, codigo: r.codigo, mensaje: r.mensaje };
      pintarRecuperar();
      $('titulo-recuperar').focus();
    }

    // «Enviar otro código»: el mismo texto otra vez; el código nuevo reemplaza al anterior (uso único)
    function reenviarCodigo() {
      const r = ctx.pedirRecuperacion(estado.recuperar.correo);
      Object.assign(estado.recuperar, { codigo: r.codigo, mensaje: r.mensaje });
      I.mostrarAvisoBreve(r.mensaje);
    }

    // La contraseña se mira antes que el código: un error de la contraseña no gasta un intento del código (A3)
    async function guardarContrasena() {
      const { ids, errores } = validarPantallaRecuperar();
      const texto = leer(IDS_RECUPERAR_2.contrasena);
      I.vaciarContrasena(IDS_RECUPERAR_2.contrasena);
      if (mostrarErrores(ids, errores)) return;
      const r = estado.recuperar;
      const v = AC.validarCodigoRecuperacion(leer(IDS_RECUPERAR_2.codigo), r.codigo, r.correo, new Date(), REGLAS_CUENTA);
      r.codigo = v.codigo;
      if (mostrarErrores(IDS_RECUPERAR_2, v.error ? { codigo: v.error } : {})) return;
      let huella;
      try {
        huella = await CT.crearHuella(texto, REGLAS_CUENTA, ctx.cripto);
      } catch (error) {
        if (error.message !== CT.TEXTO_SIN_CRIPTO) throw error;
        mostrarErrores({ contrasena: IDS_RECUPERAR_2.contrasena }, { contrasena: CT.TEXTO_SIN_CRIPTO });
        return;
      }
      const correo = r.correo;
      estado.recuperar = estadoVacio().recuperar;
      ctx.restablecerContrasena({ correo, codigo: v.codigo, huella });
    }

    // ---------- Abrir ----------
    function irA(pantalla) {
      ctx.cambiarHash(pantalla);
      ctx.irAPantalla(pantalla, true);
    }

    // aviso: lo que se dice arriba al llegar (p. ej. tras guardar la contraseña nueva); correo: el que queda escrito
    function abrirEntrar(opciones) {
      const o = opciones || {};
      estado.entrar = { correo: o.correo || '', servicio: null, aviso: o.aviso || null };
      irA('entrar');
    }

    // desdeEnlace: el correo lo trae el enlace «Olvidé mi contraseña» (o «Crear cuenta»): la llegada que sigue lo conserva una sola vez
    function abrirRecuperar(correo) {
      estado.recuperar = Object.assign(estadoVacio().recuperar, { correo: correo || '', desdeEnlace: true });
      irA('recuperar');
    }

    // loop_044, CR-7 (U-11; A-12; T44-5; matriz 4.4-e): app.js la llama al llegar a #recuperar desde otra pantalla (cabecera, «Atrás», dirección o
    // enlace): paso 1 y correo vacío, salvo el que trajo el enlace. Repintar sin salir (pintarRecuperar) conserva el paso. El pintado lo hace app.js.
    function llegarARecuperar() {
      const correo = estado.recuperar.desdeEnlace ? estado.recuperar.correo : '';
      estado.recuperar = Object.assign(estadoVacio().recuperar, { correo });
    }

    function abrirServicio(servicio) {
      estado.entrar.correo = leer(IDS_ENTRAR.correo) || estado.entrar.correo;
      estado.entrar.servicio = servicio;
      pintarEntrar();
      $('titulo-entrar').focus();
    }

    function volver(pantalla) {
      if (pantalla === 'entrar' && estado.entrar.servicio) {
        estado.entrar.servicio = null;
        pintarEntrar();
        $(`entrar-con-${Object.keys(AC.SERVICIOS)[0]}`).focus();
        return;
      }
      if (pantalla === 'recuperar' && estado.recuperar.paso === 2) {
        estado.recuperar = Object.assign(estadoVacio().recuperar, { correo: estado.recuperar.correo });
        pintarRecuperar();
        $('titulo-recuperar').focus();
        return;
      }
      if (pantalla === 'recuperar') abrirEntrar({ correo: leer(IDS_RECUPERAR_1.correo) });
      else irA('portada');
    }

    function conectarEventos() {
      ['entrar', 'recuperar'].forEach((pantalla) => {
        const seccion = $(`pantalla-${pantalla}`);
        seccion.addEventListener('click', (evento) => {
          const enlace = evento.target.closest('a');
          if (enlace && enlace.id === 'entrar-olvide') {
            evento.preventDefault();
            abrirRecuperar(leer(IDS_ENTRAR.correo));
            return;
          }
          if (enlace && enlace.id === 'entrar-crear') {
            evento.preventDefault();
            ctx.alta.abrir('cuenta');
            return;
          }
          const boton = evento.target.closest('button');
          if (!boton) return;
          if (boton.dataset.mostrarContrasena) I.alternarContrasena(boton);
          else if (boton.dataset.servicio) abrirServicio(boton.dataset.servicio);
          else if (boton.id === `${pantalla}-volver`) volver(pantalla);
          else if (boton.id === 'recuperar-otro') reenviarCodigo();
        });
        const atenderCambio = (evento) => {
          if (evento.target.id === IDS_ENTRAR.correo || evento.target.id === IDS_ENTRAR.contrasena) mostrarErrorGeneral('entrar-error', null);
          I.atenderCorreccion(evento, VALIDADORES);
        };
        seccion.addEventListener('input', atenderCambio);
        seccion.addEventListener('change', atenderCambio);
      });
      $('form-entrar').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (estado.entrar.servicio) seguirConServicio();
        else trabajo = entrar();
      });
      $('form-recuperar').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (estado.recuperar.paso === 1) enviarCodigo();
        else trabajo = guardarContrasena();
      });
    }

    function reiniciar() {
      estado = estadoVacio();
    }

    // Lo pendiente (verificar o calcular la huella): app.js y las pruebas lo pueden esperar
    const esperar = () => trabajo;

    return Object.freeze({ pintarEntrar, pintarRecuperar, abrirEntrar, abrirRecuperar, llegarARecuperar, conectarEventos, reiniciar, esperar, validadores: VALIDADORES, TEXTOS });
  }

  raiz.QuiroVistaEntrar = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
