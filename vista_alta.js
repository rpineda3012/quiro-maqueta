'use strict';
// Pantalla #alta. Modo «cuenta» (loop_041, tanda 2a; DISENO_ACCESO_Y_PLAN.md §4.2 a §4.4; D-127, D-144, D-153, D-154): «Crear cuenta»
// por dos vías. Con correo y contraseña: 1 · correo y contraseña (queda solo su huella, A1), 2 · «Confirme su correo» con el código que
// llega al buzón «Correos de ejemplo» (nunca en pantalla, T1), 3 · «Sus datos». Con Google o Microsoft de ejemplo (D-041-5): 1 · el
// panel del servicio con el correo inventado con el que vuelve, 2 · «Sus datos» (sin verificar el correo ni contraseña, D-153). Solo la
// persona: ninguna lista (D-127). Modo «aceptar» (loop_034, §5.6; D-129, D-130, D-133, D-134): el titular nombrado acepta la lista y se
// le pide solo lo que falta en su cuenta (correo confirmado con código, contraseña, registro declarado).
// Solo DOM y foco: las reglas viven en cuenta.js, acceso.js, contrasena.js y alta.js; la escritura la hacen ctx.registrarCuenta,
// ctx.registrarCuentaConServicio, ctx.entrarConServicio y ctx.aceptarLista (app.js). Lo escrito vive solo aquí y sobrevive a ir y volver
// de paso, salvo la contraseña: vive solo en su casilla mientras se escribe (amenaza A1, §3.7 de loop_034).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAlta).

(function iniciarVistaAlta(raiz) {
  // loop_041 (§4.4): los pasos de cada vía y su título (h1 de la pantalla)
  const PASOS_DE_VIA = Object.freeze({ correo: Object.freeze(['entrada', 'confirmar', 'datos']), servicio: Object.freeze(['servicio', 'datos']) });
  const TITULOS_PASO = Object.freeze({ entrada: 'Crear cuenta', servicio: 'Crear cuenta', confirmar: 'Confirme su correo', datos: 'Sus datos' });
  const PASOS_CON_CASILLAS = Object.freeze(['entrada', 'servicio', 'datos']);
  const CAMPOS_ENTRADA = Object.freeze({ correo: 'alta-correo', contrasena: 'alta-contrasena' });
  const CAMPOS_SERVICIO = Object.freeze({ correo: 'alta-servicio-correo' });
  const CAMPOS_CONFIRMAR = Object.freeze({ codigo: 'alta-codigo' });
  const CAMPOS_DATOS = Object.freeze({ cedula: 'alta-cedula', nombre: 'alta-nombre', celular: 'alta-celular', registro: 'alta-registro', declaro: 'alta-declaro' });
  // loop_034 (§5.6): en el orden de la pantalla (el foco va al primer error que se ve)
  const CAMPOS_ACEPTAR = Object.freeze({ correo: 'aceptar-correo', contrasena: 'aceptar-contrasena', registro: 'aceptar-registro', declaro: 'aceptar-declaro' });
  const PISTA_CORREO = 'Ahí le llegan los códigos y los avisos de QUIRO.';
  const PISTA_REGISTRO = 'Su número de registro profesional, tal como lo tiene.';
  const TEXTO_DECLARO = 'Declaro que este registro profesional es mío';
  const PISTA_CONTRASENA = 'Al menos 8 caracteres. Puede usar espacios y palabras; no hace falta mayúsculas ni símbolos.';
  const PISTA_CONTRASENA_ELEGIDA = ' Ya eligió una contraseña: déjela en blanco para conservarla.';
  const AVISO_HUELLA = 'Maqueta: la contraseña no se guarda; queda solo una huella de ella en este navegador.';
  const TEXTO_OBLIGATORIOS = 'Todos los datos son obligatorios.';
  const CORREO_VACIO = 'Escriba su correo: ahí le llegan los códigos de QUIRO.';
  const TEXTOS = Object.freeze({
    pistaContrasena: (minimo) => `Al menos ${minimo} caracteres. Puede usar espacios y frases.`,
    separador: 'o con su correo',
    servicioTitulo: (nombre) => `${nombre} de ejemplo`,
    servicioNota: (nombre) => `En QUIRO real aquí se abre la ventana de ${nombre}. En la maqueta, escriba el correo inventado con el que vuelve.`,
    servicioVacio: 'Escriba el correo con el que vuelve.',
    codigoEnviado: (cifras, correo) => `Le enviamos un código de ${cifras} números a ${correo}. Escríbalo aquí.`,
    buzon: 'En la maqueta, el código llega a «Correos de ejemplo», arriba.',
    correoConfirmado: 'Correo confirmado.',
    correoDato: (correo, servicio) => (servicio ? `${correo} · lo confirmó ${servicio}` : `${correo} · confirmado`),
  });
  // Q4-5: la cédula pegada se recorta antes del tope
  const CAMPOS_CEDULA = Object.freeze([CAMPOS_DATOS.cedula]);
  // De cada id de casilla, el dato que guarda
  const DATO_DE_CAMPO = Object.freeze({
    'alta-cedula': 'cedula', 'alta-nombre': 'nombre', 'alta-celular': 'celular', 'alta-correo': 'correo', 'alta-registro': 'registro',
    'aceptar-correo': 'correo', 'aceptar-registro': 'registro',
  });
  const PREFIJO_DE_MODO = Object.freeze({ cuenta: 'alta', aceptar: 'aceptar' });

  function crear(ctx) {
    const { D, R, I, AL, CU, AC, CT, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, crearGrupoOpciones, mostrarErrorCampo, crearIcono, armarClasesTamano } = I;
    const REGLAS = D.REGLAS_PLAN;
    // loop_034: REGLAS_PLAN más REGLAS_CUENTA (código, contraseña y huella); app.js las arma y las pruebas las cambian
    const REGLAS_CUENTA = ctx.reglasCuenta;
    // loop_033 (§5.5; D-131): la pista del celular de una cuenta (una sola fuente: interfaz.js)
    const PISTA_CELULAR = I.PISTA_CELULAR_CUENTA;
    const datosVacios = () => ({ cedula: '', nombre: '', celular: '', correo: '', registro: '', declaro: false });
    // codigoCorreo y huella (loop_034): el código al correo (cuenta.js) y la huella de la contraseña. servicio (loop_041): la clave del
    // servicio de ejemplo (null: vía correo); yaTieneCuenta: tras confirmar, el correo resultó de otra cuenta (A4)
    const estadoVacio = () => ({ modo: 'cuenta', paso: 1, servicio: null, datos: datosVacios(), codigoCorreo: null, huella: null, yaTieneCuenta: false });
    const estado = estadoVacio();
    // La huella se calcula sin bloquear (crypto.subtle): lo pendiente se puede esperar (app.js y las pruebas)
    let trabajo = Promise.resolve();
    const limpiar = R.limpiarTexto;
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    const enCuenta = () => estado.modo === 'cuenta';
    const prefijo = () => PREFIJO_DE_MODO[estado.modo];
    const pasosDeVia = () => PASOS_DE_VIA[estado.servicio ? 'servicio' : 'correo'];
    const tipoDePaso = () => pasosDeVia()[estado.paso - 1];
    const nombreServicio = () => (estado.servicio ? AC.SERVICIOS[estado.servicio] : null);
    const estaConfirmado = () => Boolean(estado.codigoCorreo && estado.codigoCorreo.confirmadoPara === CU.normalizarCorreo(estado.datos.correo));

    // ---------- Lo que se lee de la pantalla ----------
    function leerCampos() {
      Object.keys(DATO_DE_CAMPO).forEach((id) => { if ($(id)) estado.datos[DATO_DE_CAMPO[id]] = $(id).value; });
      const declaro = $(`${prefijo()}-declaro`);
      if (declaro) estado.datos.declaro = Boolean(declaro.querySelector('input:checked'));
    }

    // ---------- El código al correo de «Aceptar la lista» (loop_034, §3.2: se muestra en pantalla, como en «Mis datos») ----------
    function crearGrupoCodigoCorreo() {
      const c = estado.codigoCorreo;
      return I.crearGrupoCodigo({ prefijo: prefijo(), leyenda: 'Confirmar el correo', cifras: REGLAS_CUENTA.cifrasCodigo,
        estado: { enviado: c ? c.enviado : null, confirmado: Boolean(c && c.confirmadoPara) }, destinoVisible: c ? CU.enmascararCorreo(c.destino) : '' });
    }

    const opcionesDeclaro = () => [{ valor: 'si', texto: TEXTO_DECLARO, marcada: estado.datos.declaro }];

    // ---------- Aceptar la lista (§5.6; D-130: lo que ya está en la cuenta no se vuelve a pedir; se lee como dato) ----------
    const obtenerCuentaTitular = () => ctx.obtenerCuentas()[ctx.obtenerDefinicionLista().titularId];
    const describirFaltaAceptar = () => AL.describirFaltaAceptar(obtenerCuentaTitular());

    function crearAceptar() {
      const def = ctx.obtenerDefinicionLista();
      const cuenta = obtenerCuentaTitular();
      const falta = describirFaltaAceptar();
      const d = estado.datos;
      const hijos = [crearElemento('p', { clase: 'texto-bloque', texto: `Quien creó esta lista (${ctx.nombreDeCuenta(def.creadaPor)}) le nombró tratante titular. Si no es usted, no acepte.` })];
      if (falta.fila === 1) {
        hijos.push(crearElemento('p', { clase: 'texto-bloque', texto: 'Su correo está confirmado, tiene contraseña y su registro profesional está anotado: acepte con un clic.' }));
        return hijos;
      }
      // §11.2 (C-5 de loop_033): lo ya guardado se lee como dato en el lugar de su casilla. Renglones llenos: correo 6 ·
      // contraseña 6 / registro 12 (su error de repetido no cabe en 3 renglones a media rejilla, como en «Crear mi cuenta») /
      // casilla 12. La contraseña lleva «Mostrar» a su lado (C-19).
      const crearDatoGuardado = (rotulo, valor) => crearElemento('div', { clase: armarClasesTamano({ ancho: 'largo', enCompacto: 'entero' }) }, [crearDatos([[rotulo, valor]])]);
      const crearDatoAncho = (rotulo, valor) => crearElemento('div', { clase: armarClasesTamano({ ancho: 'completo' }) }, [crearDatos([[rotulo, valor]])]);
      const casillas = [
        falta.correo ? crearCampo({ id: 'aceptar-correo', etiqueta: 'Correo', tipo: 'email', valor: d.correo, pista: PISTA_CORREO,
          atributos: { autocomplete: 'email', spellcheck: 'false', autocapitalize: 'off' }, ancho: 'largo' })
          : crearDatoGuardado('Correo', `${cuenta.correo} · confirmado`),
        falta.contrasena ? I.crearCampoContrasena({ id: 'aceptar-contrasena', etiqueta: 'Contraseña', autocompletar: 'new-password',
          maximo: REGLAS_CUENTA.maximoContrasena * 2, pista: `${PISTA_CONTRASENA}${estado.huella ? PISTA_CONTRASENA_ELEGIDA : ''}`, ancho: 'largo' })
          : crearDatoGuardado('Contraseña', 'creada (no se muestra)'),
        falta.registro ? crearCampo({ id: 'aceptar-registro', etiqueta: 'Registro profesional', valor: d.registro, pista: PISTA_REGISTRO,
          atributos: { maxlength: REGLAS.maximoLetrasRegistro + 1 }, ancho: 'completo' })
          : crearDatoAncho('Registro profesional', limpiar(cuenta.registroProfesional)),
        falta.casilla ? crearGrupoOpciones({ id: 'aceptar-declaro', leyenda: 'Declaración', tipo: 'checkbox', ancho: 'completo', opciones: opcionesDeclaro() }) : null,
      ];
      return hijos.concat([
        falta.contrasena ? I.crearUsuarioOculto('aceptar-usuario', CU.normalizarCorreo(falta.correo ? d.correo : cuenta.correo)) : null,
        crearElemento('div', { clase: 'rejilla-campos' }, casillas),
        falta.contrasena ? crearAvisoInfo([AVISO_HUELLA]) : null,
        falta.correo ? crearGrupoCodigoCorreo() : null,
      ]);
    }

    // ---------- loop_041 (§4.3): «Crear cuenta», paso 1: Google, Microsoft o correo y contraseña ----------
    const crearBotonesServicio = () => crearElemento('div', { clase: 'acciones-bloque acciones-servicio' }, Object.entries(AC.SERVICIOS).map(([clave, nombre]) =>
      crearBotonIconoTexto({ icono: 'circle-user', texto: `Continuar con ${nombre}`, atributos: { 'data-servicio': clave, id: `alta-con-${clave}` } })));

    // Correo 6 y contraseña 12 (con «Mostrar» a su lado): los tamaños de loop_034 (§11.2) para los mismos campos
    function crearPasoEntrada() {
      return [
        crearBotonesServicio(),
        crearElemento('p', { clase: 'separador-texto', texto: TEXTOS.separador }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'alta-correo', etiqueta: 'Correo', tipo: 'email', valor: estado.datos.correo, pista: PISTA_CORREO,
            atributos: { autocomplete: 'email', spellcheck: 'false', autocapitalize: 'off' }, ancho: 'largo' }),
          I.crearCampoContrasena({ id: 'alta-contrasena', etiqueta: 'Contraseña', autocompletar: 'new-password', maximo: REGLAS_CUENTA.maximoContrasena * 2,
            pista: `${TEXTOS.pistaContrasena(REGLAS_CUENTA.minimoContrasena)}${estado.huella ? PISTA_CONTRASENA_ELEGIDA : ''}`, ancho: 'completo' }),
        ]),
        crearAvisoInfo([AVISO_HUELLA]),
        crearElemento('p', { clase: 'texto-bloque', id: 'alta-terminos' }, ['Al crear su cuenta acepta los ',
          crearElemento('a', { clase: 'enlace-texto', href: '#terminos', texto: 'Términos' }), ' y la ',
          crearElemento('a', { clase: 'enlace-texto', href: '#terminos', texto: 'Política de privacidad' }), '.']),
        crearElemento('p', { clase: 'texto-bloque', id: 'alta-ya-tiene' }, ['¿Ya tiene cuenta? ',
          crearElemento('a', { clase: 'enlace-texto', href: '#entrar', id: 'alta-ir-entrar-enlace', texto: 'Iniciar sesión' })]),
      ];
    }

    // ---------- Paso 1 por servicio (D-041-5): simula la vuelta del servicio con un correo inventado ----------
    function crearPasoServicio() {
      const nombre = nombreServicio();
      return [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'alta-servicio-titulo', texto: TEXTOS.servicioTitulo(nombre) }),
        crearElemento('p', { clase: 'texto-bloque', texto: TEXTOS.servicioNota(nombre) }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'alta-servicio-correo', etiqueta: 'Correo', tipo: 'email', valor: '', ancho: 'completo',
            atributos: { autocomplete: 'email', spellcheck: 'false', autocapitalize: 'off' } }),
        ]),
      ];
    }

    // ---------- Paso 2 por correo: «Confirme su correo» (el código está en el buzón de ejemplo, nunca aquí: T1) ----------
    function crearPasoConfirmar() {
      if (estado.yaTieneCuenta) {
        return [crearElemento('p', { clase: 'texto-bloque', id: 'alta-ya-tiene-cuenta', role: 'status', texto: AC.MENSAJES.yaTieneCuenta })];
      }
      return [
        crearElemento('p', { clase: 'texto-bloque', id: 'alta-codigo-enviado', texto: TEXTOS.codigoEnviado(REGLAS_CUENTA.cifrasCodigo, CU.enmascararCorreo(estado.datos.correo)) }),
        crearAvisoInfo([TEXTOS.buzon]),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'alta-codigo', etiqueta: 'Código', atributos: { inputmode: 'numeric', maxlength: REGLAS_CUENTA.cifrasCodigo, autocomplete: 'one-time-code' },
            ancho: 'medio', enCompacto: 'entero' }),
        ]),
        crearElemento('div', { clase: 'acciones-bloque' }, [crearBotonIconoTexto({ icono: 'send', texto: 'Enviar otro código', atributos: { id: 'alta-otro-codigo' } })]),
      ];
    }

    // ---------- Último paso: «Sus datos» (cédula 6 · nombre 6 / celular 6 · correo como dato 6 / registro 12 / casilla 12) ----------
    // Los datos propios llevan su autocompletar (WCAG 2.2, 1.3.5). El correo ya está confirmado: se lee como dato (D-130).
    function crearPasoDatos() {
      const d = estado.datos;
      return [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'alta-cedula', etiqueta: 'Cédula', valor: d.cedula, pista: '10 números, sin guiones.', atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula }, ancho: 'largo' }),
          crearCampo({ id: 'alta-nombre', etiqueta: 'Nombres y apellidos', valor: d.nombre, atributos: { autocomplete: 'name' }, ancho: 'largo' }),
          crearCampo({ id: 'alta-celular', etiqueta: 'Celular', tipo: 'tel', valor: d.celular, pista: PISTA_CELULAR,
            atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO, autocomplete: 'tel' }, ancho: 'largo' }),
          crearElemento('div', { clase: armarClasesTamano({ ancho: 'largo', enCompacto: 'entero' }), id: 'alta-correo-dato' },
            [crearDatos([['Correo', TEXTOS.correoDato(CU.normalizarCorreo(d.correo), nombreServicio())]])]),
          // El registro a lo ancho: su error de repetido no cabe en 3 renglones a media rejilla con el zoom al 200 % (§11.2 de loop_034)
          crearCampo({ id: 'alta-registro', etiqueta: 'Registro profesional', valor: d.registro, pista: PISTA_REGISTRO,
            atributos: { maxlength: REGLAS.maximoLetrasRegistro + 1 }, ancho: 'completo' }),
          crearGrupoOpciones({ id: 'alta-declaro', leyenda: 'Declaración', tipo: 'checkbox', ancho: 'completo', opciones: opcionesDeclaro() }),
        ]),
        crearElemento('div', { clase: 'campo-error error-general', id: 'alta-error-correo', role: 'alert', hidden: true }),
      ];
    }

    const CUERPOS_CUENTA = Object.freeze({ entrada: crearPasoEntrada, servicio: crearPasoServicio, confirmar: crearPasoConfirmar, datos: crearPasoDatos });

    // ---------- Pie: la acción principal (Enter en cualquier casilla la usa: Q4-1) ----------
    const crearEnviar = (icono, texto, id) => crearBotonIconoTexto({ icono, texto, clase: 'boton--principal', atributos: { id, type: 'submit' } });
    const PIES_CUENTA = Object.freeze({
      entrada: () => [crearEnviar('chevron-right', 'Seguir', 'alta-seguir')],
      servicio: () => [crearEnviar('check', 'Volver a QUIRO con este correo', 'alta-servicio-seguir')],
      confirmar: () => (estado.yaTieneCuenta
        ? [crearBotonIconoTexto({ icono: 'key-round', texto: 'Olvidé mi contraseña', atributos: { id: 'alta-ir-recuperar' } }),
          crearBotonIconoTexto({ icono: 'key-round', texto: 'Iniciar sesión', clase: 'boton--principal', atributos: { id: 'alta-ir-entrar' } })]
        : [crearEnviar('check', 'Confirmar correo', 'alta-confirmar-correo')]),
      datos: () => [crearEnviar('user-plus', 'Crear mi cuenta', 'alta-crear-cuenta')],
    });

    function crearPie() {
      if (enCuenta()) return PIES_CUENTA[tipoDePaso()]();
      return [crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'alta-cancelar', texto: 'Cancelar' }),
        crearBotonIconoTexto({ icono: 'check', texto: 'Aceptar la lista', clase: 'boton--principal', atributos: { id: 'alta-aceptar', type: 'submit' } })];
    }

    const esPasoConCasillas = () => (enCuenta() ? PASOS_CON_CASILLAS.includes(tipoDePaso()) : describirFaltaAceptar().fila !== 1);

    // D-154: «Volver» siempre arriba a la derecha, en la tarjeta del título (en «Confirme su correo» dice adónde vuelve)
    function crearBanda() {
      if (!enCuenta()) {
        return [crearElemento('div', {}, [
          crearElemento('h1', { id: 'titulo-alta', tabindex: '-1', texto: 'Aceptar la lista' }),
          crearElemento('p', { clase: 'nota-pagina', id: 'alta-nota-paso', texto: 'Confirme sus datos para quedar a cargo de la lista.' }),
          esPasoConCasillas() ? crearElemento('p', { clase: 'nota-pagina', id: 'alta-obligatorios', texto: TEXTO_OBLIGATORIOS }) : null,
        ])];
      }
      const tipo = tipoDePaso();
      return [
        crearElemento('div', {}, [
          crearElemento('h1', { id: 'titulo-alta', tabindex: '-1', texto: TITULOS_PASO[tipo] }),
          crearElemento('p', { clase: 'nota-pagina', id: 'alta-nota-paso', texto: `Paso ${estado.paso} de ${pasosDeVia().length}` }),
          esPasoConCasillas() ? crearElemento('p', { clase: 'nota-pagina', id: 'alta-obligatorios', texto: TEXTO_OBLIGATORIOS }) : null,
        ]),
        crearBotonIconoTexto({ icono: 'arrow-left', texto: tipo === 'confirmar' ? 'Cambiar el correo' : 'Volver', atributos: { id: 'alta-volver' } }),
      ];
    }

    function pintar() {
      $('banda-alta').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, crearBanda()));
      $('alta-cuerpo').replaceChildren(...(enCuenta() ? CUERPOS_CUENTA[tipoDePaso()]() : crearAceptar()).filter(Boolean));
      $('alta-pie').replaceChildren(...crearPie().filter(Boolean));
    }

    // ---------- Errores ----------
    function mostrarErrores(ids, errores) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (!primero) return false;
      const control = $(ids[primero]);
      const destino = control && control.tagName && control.tagName.toLowerCase() === 'fieldset' ? control.querySelector('input') : control;
      if (destino) destino.focus();
      return true;
    }

    // El correo de «Sus datos» se lee como dato: su error (repetido por una carrera, o no confirmado) va en su zona, sobre el botón
    function mostrarErrorCorreo(texto) {
      const zona = $('alta-error-correo');
      if (!zona) return;
      zona.hidden = !texto;
      zona.replaceChildren(...(texto ? [crearElemento('p', { clase: 'campo-error-texto' }, [I.crearIconoEstado('falta'), crearElemento('span', { texto })])] : []));
    }

    function irAPaso(paso, enfocar) {
      estado.paso = paso;
      pintar();
      if (enfocar) $('titulo-alta').focus();
    }

    // La contraseña escrita (o la huella ya elegida): en blanco vale si ya hay huella (§2.3). Se lee de su casilla, sin guardarla.
    function validarContrasenaEscrita(id, contexto) {
      const casilla = $(id);
      const texto = casilla ? casilla.value : '';
      if (texto === '' && estado.huella) return null;
      return CT.validarContrasenaNueva(texto, contexto, REGLAS_CUENTA, D.CONTRASENAS_CONOCIDAS);
    }

    const errorDeCorreo = (correo, vacio) => (limpiar(correo) === '' ? vacio : CU.validarCorreo(correo));

    // ---------- loop_033 (D-126): validadores sin efectos (leen la pantalla; no pintan ni mueven el foco) ----------
    function validarPantallaCuenta() {
      const d = estado.datos;
      const tipo = tipoDePaso();
      if (tipo === 'entrada') {
        const errores = {};
        const correo = errorDeCorreo(d.correo, CORREO_VACIO);
        if (correo) errores.correo = correo;
        const contrasena = $(CAMPOS_ENTRADA.contrasena) ? validarContrasenaEscrita(CAMPOS_ENTRADA.contrasena, { correo: d.correo }) : null;
        if (contrasena) errores.contrasena = contrasena;
        return { ids: CAMPOS_ENTRADA, errores };
      }
      if (tipo === 'servicio') {
        const error = errorDeCorreo($(CAMPOS_SERVICIO.correo) ? $(CAMPOS_SERVICIO.correo).value : '', TEXTOS.servicioVacio);
        return { ids: CAMPOS_SERVICIO, errores: error ? { correo: error } : {} };
      }
      if (tipo === 'datos') {
        const errores = estado.servicio ? CU.validarDatosCuentaConServicio(d, ctx.obtenerCuentas(), ctx.AJ, REGLAS_CUENTA)
          : CU.validarDatosCuenta(d, ctx.obtenerCuentas(), estado.codigoCorreo, ctx.AJ, REGLAS_CUENTA);
        return { ids: CAMPOS_DATOS, errores, correo: errores.correo || null };
      }
      return { ids: {}, errores: {} };
    }

    // §5.6: los repetidos, la forma y el código los decide AL.validarAceptacion; la contraseña, su política (§3.4)
    function validarPantallaAceptar() {
      const d = estado.datos;
      const cuenta = obtenerCuentaTitular();
      const falta = AL.describirFaltaAceptar(cuenta);
      const errores = AL.validarAceptacion({ correo: d.correo, codigo: estado.codigoCorreo, huella: estado.huella, registro: d.registro, declaro: d.declaro },
        cuenta, ctx.obtenerCuentas(), REGLAS_CUENTA);
      delete errores.contrasena;
      const contrasena = falta.contrasena ? validarContrasenaEscrita(CAMPOS_ACEPTAR.contrasena,
        { cedula: cuenta.cedula, correo: falta.correo ? d.correo : cuenta.correo, nombre: cuenta.nombre }) : null;
      if (contrasena) errores.contrasena = contrasena;
      return { ids: CAMPOS_ACEPTAR, errores };
    }

    function validarPantalla() {
      leerCampos();
      return enCuenta() ? validarPantallaCuenta() : validarPantallaAceptar();
    }

    // El código va fuera del validador del paso: al corregir solo se mira que no esté vacío (los intentos los cuenta
    // «Confirmar correo» o «Confirmar código», no cada tecla).
    const validarCodigoDe = (prefijoCodigo) => {
      const id = `${prefijoCodigo}-codigo`;
      const vacio = enCuenta() ? 'Escriba el código que le llegó al correo.' : 'Escriba el código que se muestra en pantalla.';
      const error = $(id) && estado.codigoCorreo && limpiar($(id).value) === '' ? vacio : null;
      return { ids: { codigo: id }, errores: error ? { codigo: error } : {} };
    };

    const VALIDADORES = Object.freeze({
      'form-alta': validarPantalla,
      'alta-codigo': () => validarCodigoDe('alta'),
      'aceptar-codigo': () => validarCodigoDe('aceptar'),
    });

    // La casilla de la contraseña se vacía siempre; si vale, queda solo su huella (asíncrona). Si este navegador no deja
    // calcularla (§3.6), lo dice en la casilla.
    async function guardarHuella(texto, id) {
      if (texto === '') return true;
      try {
        estado.huella = await CT.crearHuella(texto, REGLAS_CUENTA, ctx.cripto);
        return true;
      } catch (error) {
        if (error.message !== CT.TEXTO_SIN_CRIPTO) throw error;
        mostrarErrores({ contrasena: id }, { contrasena: CT.TEXTO_SIN_CRIPTO });
        return false;
      }
    }

    // ---------- loop_041 (§4.4): avanzar en «Crear cuenta» ----------
    function enviarCodigoAlCorreo() {
      estado.codigoCorreo = CU.emitirCodigo({ proposito: CU.PROPOSITOS.alta, destino: estado.datos.correo }, ctx.azar, new Date(), REGLAS_CUENTA);
      estado.yaTieneCuenta = false;
      ctx.enviarCodigoAlCorreo(estado.codigoCorreo);
    }

    // Paso 1: la casilla se vacía siempre; la contraseña que vale deja su huella aunque el correo falle (no se vuelve a escribir, como al
    // aceptar la lista); si todo vale, se envía el código (o se salta si ese correo ya se confirmó)
    async function seguirConCorreo() {
      const { ids, errores } = validarPantalla();
      const texto = $(CAMPOS_ENTRADA.contrasena).value;
      I.vaciarContrasena(CAMPOS_ENTRADA.contrasena);
      if (texto !== '' && !errores.contrasena) {
        if (!(await guardarHuella(texto, CAMPOS_ENTRADA.contrasena))) return;
        const pista = $(`${CAMPOS_ENTRADA.contrasena}-pista`);
        if (pista) pista.textContent = `${TEXTOS.pistaContrasena(REGLAS_CUENTA.minimoContrasena)}${PISTA_CONTRASENA_ELEGIDA}`;
      }
      if (mostrarErrores(ids, errores)) return;
      if (estaConfirmado()) {
        irAPaso(3, true);
        return;
      }
      enviarCodigoAlCorreo();
      irAPaso(2, true);
    }

    function seguirConServicio() {
      const { ids, errores } = validarPantalla();
      if (mostrarErrores(ids, errores)) return;
      ctx.entrarConServicio(estado.servicio, $(CAMPOS_SERVICIO.correo).value);
    }

    // A4: si el correo confirmado ya tiene cuenta, solo lo ve quien recibió el código
    function confirmarCorreo() {
      const id = CAMPOS_CONFIRMAR.codigo;
      const r = CU.validarCodigo($(id).value, estado.codigoCorreo, estado.datos.correo, new Date(), REGLAS_CUENTA, { alCorreo: true });
      estado.codigoCorreo = r.codigo;
      if (mostrarErrores(CAMPOS_CONFIRMAR, r.error ? { codigo: r.error } : {})) return;
      if (AC.decidirTrasConfirmarCorreo(ctx.obtenerCuentas(), estado.datos.correo) === 'yaTieneCuenta') {
        estado.yaTieneCuenta = true;
        irAPaso(2, true);
        return;
      }
      irAPaso(3, true);
      I.mostrarAvisoBreve(TEXTOS.correoConfirmado);
    }

    function crearCuenta() {
      const { ids, errores, correo } = validarPantalla();
      mostrarErrorCorreo(correo);
      if (mostrarErrores(ids, errores) || correo) return;
      const d = estado.datos;
      const datos = { cedula: d.cedula, nombre: d.nombre, celular: d.celular, correo: d.correo, registro: d.registro, declaro: d.declaro };
      if (estado.servicio) ctx.registrarCuentaConServicio({ datos, servicio: estado.servicio });
      else ctx.registrarCuenta({ datos, codigo: estado.codigoCorreo, huella: estado.huella });
      reiniciar();
    }

    // §5.6 y §3.7: la contraseña que vale deja su huella aunque falte otro dato (no se vuelve a escribir); la casilla se vacía
    async function aceptar() {
      const { ids, errores } = validarPantalla();
      const casilla = $(CAMPOS_ACEPTAR.contrasena);
      const texto = casilla ? casilla.value : '';
      if (casilla) I.vaciarContrasena(CAMPOS_ACEPTAR.contrasena);
      if (texto !== '' && !errores.contrasena) {
        if (!(await guardarHuella(texto, CAMPOS_ACEPTAR.contrasena))) return;
        if ($(`${CAMPOS_ACEPTAR.contrasena}-pista`)) $(`${CAMPOS_ACEPTAR.contrasena}-pista`).textContent = `${PISTA_CONTRASENA}${PISTA_CONTRASENA_ELEGIDA}`;
      }
      if (mostrarErrores(ids, errores)) return;
      const d = estado.datos;
      ctx.aceptarLista({ correo: d.correo, codigo: estado.codigoCorreo, huella: estado.huella, registro: d.registro, declaro: d.declaro });
      reiniciar();
    }

    // ---------- loop_034 (§3.2; A3): el código de «Aceptar la lista» (azar seguro inyectado, uso único, vence, intentos) ----------
    function enviarCodigoCorreo() {
      leerCampos();
      const id = `${prefijo()}-correo`;
      const correo = estado.datos.correo;
      const error = errorDeCorreo(correo, CORREO_VACIO);
      mostrarErrorCampo(id, error);
      if (error) {
        $(id).focus();
        return;
      }
      estado.codigoCorreo = CU.emitirCodigo({ proposito: CU.PROPOSITOS.aceptar, destino: correo }, ctx.azar, new Date(), REGLAS_CUENTA);
      pintarConservandoErrores();
      $(`${prefijo()}-codigo`).focus();
    }

    function confirmarCodigoCorreo() {
      leerCampos();
      const id = `${prefijo()}-codigo`;
      const r = CU.validarCodigo($(id).value, estado.codigoCorreo, estado.datos.correo, new Date(), REGLAS_CUENTA);
      estado.codigoCorreo = r.codigo;
      mostrarErrorCampo(id, r.error);
      if (r.error) {
        $(id).focus();
        return;
      }
      pintarConservandoErrores();
      $(`${prefijo()}-confirmado`).setAttribute('tabindex', '-1');
      $(`${prefijo()}-confirmado`).focus();
    }

    // «Aceptar la lista»: cambiar el correo después de confirmarlo pierde la confirmación y se dice al instante
    function avisarCambioCorreo(evento) {
      const c = estado.codigoCorreo;
      if (enCuenta() || evento.target.id !== `${prefijo()}-correo` || !c || !c.confirmadoPara) return;
      if (CU.normalizarCorreo(evento.target.value) === c.confirmadoPara) return;
      estado.codigoCorreo = null;
      leerCampos();
      $(`${prefijo()}-confirmar`).replaceWith(crearGrupoCodigoCorreo());
      $(`${prefijo()}-confirmado`).textContent = 'Cambió el correo: confírmelo de nuevo.';
    }

    // Paso 3c (Q4b-2; D-126): «Enviar código» y «Confirmar código» redibujan el paso. Los campos que ya mostraron su error
    // conservan la marca y vuelven a mostrar el error si siguen sin valer (un error solo se borra cuando su campo vale).
    const MARCA_ERROR_VISTO = 'data-error-visto';

    function pintarConservandoErrores() {
      const { ids } = validarPantalla();
      const vistos = Object.keys(ids).filter((clave) => $(ids[clave]) && $(ids[clave]).getAttribute(MARCA_ERROR_VISTO) === 'true');
      pintar();
      const { errores } = validarPantalla();
      vistos.forEach((clave) => {
        if (!$(ids[clave])) return;
        mostrarErrorCampo(ids[clave], errores[clave] || null);
        $(ids[clave]).setAttribute(MARCA_ERROR_VISTO, 'true'); // ya mostró su error: lo vuelve a mostrar si deja de valer
      });
    }

    // Q4-5: una cédula pegada con espacios a los lados («␠1717171712␠») se recorta antes del tope de la casilla, que si no
    // la cortaría a «␠171717171». Otras casillas pegan como siempre.
    function pegarCedula(evento) {
      const casilla = evento.target;
      if (!CAMPOS_CEDULA.includes(casilla.id) || !evento.clipboardData) return;
      evento.preventDefault();
      const r = AL.pegarTextoRecortado(casilla.value, casilla.selectionStart, casilla.selectionEnd, evento.clipboardData.getData('text'), casilla.maxLength);
      casilla.value = r.valor;
      casilla.setSelectionRange(r.cursor, r.cursor);
      // Paso 3b (Q4-1): el pegado del navegador se canceló y no llega «input»: se avisa el cambio a la pieza común (D-126)
      I.atenderCorreccion({ type: 'input', target: casilla }, VALIDADORES);
    }

    function irA(pantalla) {
      ctx.cambiarHash(pantalla);
      ctx.irAPantalla(pantalla, true);
    }

    // «Volver» de cada paso: al paso anterior; desde el primero, a la portada (lo escrito se descarta: solo el correo)
    function volver() {
      leerCampos();
      I.vaciarContrasena(CAMPOS_ENTRADA.contrasena);
      const tipo = tipoDePaso();
      if (tipo === 'servicio') {
        estado.servicio = null;
        irAPaso(1, true);
      } else if (tipo === 'datos' && estado.servicio) irAPaso(1, true);
      else if (tipo === 'datos' || tipo === 'confirmar') irAPaso(1, true);
      else {
        reiniciar();
        irA('portada');
      }
    }

    // «Aceptar la lista»: con una cuenta en uso se vuelve a «Mis listas»; sin ella (la maqueta vista con «Ver como»), a la lista
    function cancelarAceptar() {
      const destino = ctx.registroCompleto.cuentaEnUso ? 'listas' : 'lista';
      I.vaciarContrasena(CAMPOS_ACEPTAR.contrasena);
      reiniciar();
      irA(destino);
    }

    function abrirServicio(servicio) {
      leerCampos();
      I.vaciarContrasena(CAMPOS_ENTRADA.contrasena);
      estado.servicio = servicio;
      irAPaso(1, true);
    }

    // modo: 'cuenta' («Crear cuenta», por omisión) o 'aceptar' (el titular nombrado, desde la línea de cobertura)
    const MODOS = Object.freeze(['cuenta', 'aceptar']);
    function abrir(modo) {
      reiniciar();
      estado.modo = MODOS.includes(modo) ? modo : 'cuenta';
      if (!enCuenta()) {
        const cuenta = obtenerCuentaTitular();
        Object.assign(estado.datos, { correo: cuenta.correo || '', registro: cuenta.registroProfesional || '' });
      }
      irA('alta');
    }

    // loop_041 (§4.4, fila 2): el servicio de ejemplo devolvió un correo sin cuenta → «Sus datos», paso 2 de 2 (lo llama app.js)
    function completarConServicio(servicio, correo) {
      reiniciar();
      Object.assign(estado, { servicio, paso: 2 });
      estado.datos.correo = CU.normalizarCorreo(correo);
      irA('alta');
    }

    function conectarEventos() {
      $('pantalla-alta').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.dataset.mostrarContrasena) I.alternarContrasena(boton);
        else if (boton.dataset.servicio) abrirServicio(boton.dataset.servicio);
        else if (boton.dataset.enviarCodigo) enviarCodigoCorreo();
        else if (boton.dataset.confirmarCodigo) confirmarCodigoCorreo();
        else if (boton.id === 'alta-otro-codigo') {
          enviarCodigoAlCorreo();
          I.mostrarAvisoBreve(`Le enviamos otro código a ${CU.enmascararCorreo(estado.datos.correo)}.`);
        } else if (boton.id === 'alta-volver') volver();
        else if (boton.id === 'alta-cancelar') cancelarAceptar();
        else if (boton.id === 'alta-ir-entrar') ctx.entrar.abrirEntrar({ correo: estado.datos.correo });
        else if (boton.id === 'alta-ir-recuperar') ctx.entrar.abrirRecuperar(estado.datos.correo);
        // Las acciones principales son de enviar: las atiende el submit (una sola vez)
      });
      const atenderCambio = (evento) => {
        if (evento.target.closest && evento.target.closest('#alta-cuerpo') && $('alta-error-correo')) mostrarErrorCorreo(null);
        I.atenderCorreccion(evento, VALIDADORES);
      };
      $('pantalla-alta').addEventListener('input', (evento) => {
        avisarCambioCorreo(evento);
        atenderCambio(evento);
      });
      // Opciones y casillas no siempre disparan «input»: también «change» (idempotente si llegan los dos, §2.3)
      $('pantalla-alta').addEventListener('change', atenderCambio);
      $('pantalla-alta').addEventListener('paste', pegarCedula);
      // «Aceptar la lista»: Enter en la casilla del código confirma el código (no acepta la lista). Va en el keydown porque el envío
      // implícito de Chrome «pulsa» el botón de enviar y, en el submit, el foco ya no es la casilla (medido en el paso 3b, Q4-1).
      $('form-alta').addEventListener('keydown', (evento) => {
        if (enCuenta() || evento.key !== 'Enter' || !/-codigo$/.test(evento.target.id || '')) return;
        evento.preventDefault();
        confirmarCodigoCorreo();
      });
      $('form-alta').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (!enCuenta()) {
          trabajo = aceptar();
          return;
        }
        const tipo = tipoDePaso();
        if (tipo === 'entrada') trabajo = seguirConCorreo();
        else if (tipo === 'servicio') seguirConServicio();
        else if (tipo === 'confirmar' && !estado.yaTieneCuenta) confirmarCorreo();
        else if (tipo === 'datos') crearCuenta();
      });
    }

    function reiniciar() {
      Object.assign(estado, estadoVacio());
    }

    // Lo pendiente de la vista (la huella de la contraseña): app.js y las pruebas lo pueden esperar.
    const esperar = () => trabajo;
    // La zona de la pantalla (app.js): «Crear cuenta» es pública; «Aceptar la lista» es de la aplicación
    const obtenerModo = () => estado.modo;

    return Object.freeze({ pintar, abrir, completarConServicio, conectarEventos, reiniciar, esperar, obtenerModo, validadores: VALIDADORES });
  }

  raiz.QuiroVistaAlta = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
