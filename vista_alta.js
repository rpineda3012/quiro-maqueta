'use strict';
// Pantalla «Crear cuenta» de loop_031 (DISENO_ALTA_Y_PLAN.md §2 y §11; D-031-2 a D-031-4): el alta en 4 pasos por
// cualquiera de las dos rutas (A: el tratante a cargo; B: alguien de su equipo, que nombra al titular) y, en modo
// «aceptar», la pantalla con la que el titular nombrado acepta la lista. Solo DOM y foco: toda regla vive en alta.js y la
// escritura la hacen ctx.registrarAlta y ctx.aceptarLista (app.js). Lo escrito vive solo aquí (no se guarda en el
// navegador) y sobrevive a ir y volver de paso.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAlta).

(function iniciarVistaAlta(raiz) {
  const PASOS = 4;
  const TEXTO_RUTA = Object.freeze({ A: 'Soy el tratante a cargo', B: 'Formo parte del equipo' });
  const CAMPOS_PERSONA = Object.freeze({ cedula: 'alta-cedula', nombre: 'alta-nombre', celular: 'alta-celular', registro: 'alta-registro' });
  const CAMPOS_LISTA = Object.freeze({ hospital: 'alta-hospital', especialidad: 'alta-especialidad', lado: 'alta-lado',
    titularCedula: 'alta-titular-cedula', titularNombre: 'alta-titular-nombre', titularCelular: 'alta-titular-celular' });
  const CAMPOS_ACEPTAR = Object.freeze({ celular: 'aceptar-celular', registro: 'aceptar-registro' });
  const CAMPOS_CEDULA = Object.freeze([CAMPOS_PERSONA.cedula, CAMPOS_LISTA.titularCedula]);
  // De cada id de casilla, el dato que guarda
  const DATO_DE_CAMPO = Object.freeze({
    'alta-cedula': 'cedula', 'alta-nombre': 'nombre', 'alta-celular': 'celular', 'alta-registro': 'registro',
    'alta-titular-cedula': 'titularCedula', 'alta-titular-nombre': 'titularNombre', 'alta-titular-celular': 'titularCelular',
    'aceptar-celular': 'celular', 'aceptar-registro': 'registro',
  });
  const GRUPOS = Object.freeze({ 'alta-hospital': 'hospitalId', 'alta-especialidad': 'especialidadId', 'alta-lado': 'lado' });

  function crear(ctx) {
    const { D, R, I, AL, HOY, $ } = ctx;
    const { crearElemento, crearBotonIconoTexto, crearCampo, crearGrupoOpciones, mostrarErrorCampo, crearIcono, crearIconoEstado, armarClasesTamano } = I;
    const REGLAS = D.REGLAS_PLAN;
    const datosVacios = () => ({ cedula: '', nombre: '', celular: '', registro: '', hospitalId: '', especialidadId: '', lado: '', titularCedula: '', titularNombre: '', titularCelular: '' });
    const estado = { modo: 'alta', paso: 1, ruta: null, datos: datosVacios(), codigo: null };
    const limpiar = R.limpiarTexto;
    const fechaLegible = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    const hayAlgoEscrito = () => estado.ruta !== null || Object.values(estado.datos).some((v) => limpiar(v) !== '');

    // ---------- Lo que se lee de la pantalla ----------
    function leerCampos() {
      Object.keys(DATO_DE_CAMPO).forEach((id) => { if ($(id)) estado.datos[DATO_DE_CAMPO[id]] = $(id).value; });
      Object.keys(GRUPOS).forEach((id) => {
        const elegida = $(id) ? $(id).querySelector('input:checked') : null;
        if (elegida) estado.datos[GRUPOS[id]] = elegida.value;
      });
    }

    // La cuenta del titular de la lista de este alta (ruta B: la que ya existe con esa cédula), o null si se crea
    function buscarTitularExistente() {
      if (estado.ruta !== 'B') return null;
      return ctx.Q.buscarCuentaPorCedula(ctx.obtenerCuentas(), estado.datos.titularCedula);
    }

    // ---------- Paso 1: el papel (D-031-4: dos botones iguales, ninguno principal) ----------
    function crearTarjetaPapel(id, ruta, titulo, linea) {
      return crearElemento('button', { type: 'button', id, clase: armarClasesTamano({ clase: 'tarjeta-papel', ancho: 'largo', enCompacto: 'entero' }),
        'data-ruta': ruta, 'aria-pressed': estado.ruta === ruta ? 'true' : 'false' }, [
        crearElemento('span', { clase: 'tarjeta-papel-titulo', texto: titulo }),
        crearElemento('span', { clase: 'tarjeta-papel-linea', texto: linea }),
      ]);
    }

    function crearPaso1() {
      return [crearElemento('fieldset', { clase: 'grupo-papel' }, [
        crearElemento('legend', { clase: 'pregunta-papel', id: 'alta-papel-pregunta', texto: '¿Usted es el tratante a cargo de la lista o forma parte de su equipo?' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearTarjetaPapel('alta-papel-tratante', 'A', TEXTO_RUTA.A, 'Crea su lista y su prueba gratis de 15 días empieza. Después invita a su equipo.'),
          crearTarjetaPapel('alta-papel-equipo', 'B', TEXTO_RUTA.B, 'Crea la lista y nombra al tratante titular por su cédula; la lista usa la prueba de quien es titular, y esa persona la acepta.'),
        ]),
      ])];
    }

    // ---------- Confirmar el celular (D-031-2): el código se muestra en pantalla ----------
    function crearGrupoCodigo(prefijo) {
      const confirmado = estado.codigo && estado.codigo.confirmadoPara !== null;
      const enviado = estado.codigo && estado.codigo.enviado;
      return crearElemento('fieldset', { clase: 'grupo-confirmar', id: `${prefijo}-confirmar` }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda', texto: 'Confirmar el celular' }),
        confirmado
          ? crearElemento('p', { clase: 'estado-confirmado', id: `${prefijo}-confirmado`, 'aria-live': 'polite' }, [crearIconoEstado('listo'), crearElemento('span', { texto: 'Celular confirmado.' })])
          : crearElemento('p', { clase: 'nota', id: `${prefijo}-confirmado`, 'aria-live': 'polite', texto: enviado ? '' : 'Pulse «Enviar código»: le llega un código para confirmar que el celular es suyo.' }),
        confirmado ? null : crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'send', texto: 'Enviar código', atributos: { 'data-enviar-codigo': prefijo } }),
        ]),
        enviado && !confirmado ? crearAvisoInfo([crearElemento('strong', { texto: `Código de la maqueta: ${estado.codigo.enviado}.` }),
          ' En QUIRO real le llega por mensaje a su celular.'], { role: 'status' }) : null,
        enviado && !confirmado ? crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: `${prefijo}-codigo`, etiqueta: 'Código', atributos: { inputmode: 'numeric', maxlength: REGLAS.cifrasCodigo, autocomplete: 'one-time-code' },
            ancho: 'medio', enCompacto: 'entero' }),
        ]) : null,
        enviado && !confirmado ? crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'check', texto: 'Confirmar código', atributos: { 'data-confirmar-codigo': prefijo } }),
        ]) : null,
      ]);
    }

    // ---------- Paso 2: sus datos ----------
    function crearPaso2() {
      const d = estado.datos;
      return [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'alta-cedula', etiqueta: 'Cédula', valor: d.cedula, pista: '10 números, sin guiones.', atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula }, ancho: 'largo' }),
          crearCampo({ id: 'alta-nombre', etiqueta: 'Nombres y apellidos', valor: d.nombre, ancho: 'largo' }),
          crearCampo({ id: 'alta-celular', etiqueta: 'Celular', tipo: 'tel', valor: d.celular, pista: 'Le llega un código para confirmarlo.',
            atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO }, ancho: 'largo' }),
          crearCampo({ id: 'alta-registro', etiqueta: 'Registro profesional', valor: d.registro, pista: 'Formato libre: queda «por validar por QUIRO».',
            atributos: { maxlength: REGLAS.maximoLetrasRegistro + 1 }, ancho: 'largo' }),
        ]),
        crearGrupoCodigo('alta'),
      ];
    }

    // ---------- Paso 3: la lista ----------
    function crearTitular() {
      const d = estado.datos;
      return crearElemento('fieldset', { clase: 'grupo-titular' }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda', texto: 'Tratante titular' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'alta-titular-cedula', etiqueta: 'Cédula del tratante titular', valor: d.titularCedula, pista: 'Si el tratante ya tiene cuenta en QUIRO, se usa la suya.',
            atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula }, ancho: 'largo' }),
          crearCampo({ id: 'alta-titular-nombre', etiqueta: 'Nombres y apellidos del tratante', valor: d.titularNombre, ancho: 'largo' }),
          crearCampo({ id: 'alta-titular-celular', etiqueta: 'Celular del tratante', tipo: 'tel', valor: d.titularCelular,
            atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO }, ancho: 'medio', enCompacto: 'mitad' }),
        ]),
      ]);
    }

    function crearPaso3() {
      const d = estado.datos;
      const hospitales = Object.keys(D.HOSPITALES).map((id) => ({ valor: id,
        texto: `${D.HOSPITALES[id].nombre} — ${D.HOSPITALES[id].adoptoQuiro ? 'tiene contrato con QUIRO' : 'sin contrato'}` }));
      const servicios = Object.keys(D.ESPECIALIDADES).map((id) => ({ valor: id, texto: D.ESPECIALIDADES[id] }));
      const lados = Object.keys(AL.LADOS_LISTA).map((id) => ({ valor: id, texto: AL.LADOS_LISTA[id] }));
      return [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearGrupoOpciones({ id: 'alta-hospital', leyenda: 'Hospital', tipo: 'radio', opciones: hospitales, valor: d.hospitalId,
            pista: 'En QUIRO real usted busca su hospital; la maqueta trae solo estos dos, inventados.', ancho: 'completo' }),
          crearGrupoOpciones({ id: 'alta-especialidad', leyenda: 'Servicio o especialidad', tipo: 'radio', opciones: servicios, valor: d.especialidadId, ancho: 'largo' }),
          crearGrupoOpciones({ id: 'alta-lado', leyenda: '¿La lista anota el lado de la cirugía?', tipo: 'radio', opciones: lados, valor: d.lado, ancho: 'largo' }),
        ]),
        estado.ruta === 'B' ? crearTitular() : null,
      ];
    }

    // ---------- Paso 4: revisar (la cobertura con la misma regla que la lista, §4.3) ----------
    // Q4-6: el nombre va entre paréntesis tras «quien es titular»: ningún texto arma artículo ni género («Dr.»/«Dra.»)
    function describirDecision(decision, titularNombre, hospital) {
      const servicio = D.ESPECIALIDADES[estado.datos.especialidadId];
      const M = AL.MOTIVOS_PRUEBA;
      const c = decision.cobertura;
      const quienEsTitular = `quien es titular (${titularNombre})`;
      const repetida = decision.repetida ? `Ya hay una lista de ${quienEsTitular} en ${hospital.nombre}, ${servicio}: esta no abre otra prueba. ` : '';
      const textos = {
        [M.hospital]: () => `La cubre el ${hospital.nombre} por contrato: no usa prueba ni plan.`,
        [M.nueva]: () => (estado.ruta === 'A' ? `Esta lista tendrá la prueba gratis de ${REGLAS.diasPrueba} días: vence el ${fechaLegible(c.venceEl)}.`
          : `Esta lista usará la prueba de ${quienEsTitular}: vence el ${fechaLegible(c.venceEl)}. La tiene que aceptar quien es titular.`),
        [M.enCurso]: () => `${repetida}Usa la prueba en curso de ${quienEsTitular}: vence el ${fechaLegible(c.venceEl)}.`,
        [M.plan]: () => `${repetida}La cubre el plan de ${quienEsTitular}.`,
        [M.usada]: () => `La prueba de ${quienEsTitular} ya se usó: la lista nace en solo lectura hasta que se contrate el plan.`,
        [M.repetida]: () => repetida.trim(),
      };
      return textos[decision.motivo]();
    }

    function crearPaso4() {
      const d = estado.datos;
      const existente = buscarTitularExistente();
      const titularNombre = estado.ruta === 'A' ? limpiar(d.nombre) : (existente ? existente.nombre : limpiar(d.titularNombre));
      const hospital = Object.assign({ id: d.hospitalId }, D.HOSPITALES[d.hospitalId]);
      const registro = ctx.registroCompleto;
      const decision = AL.decidirPruebaListaNueva({ definiciones: ctx.listarDefiniciones(), pruebas: registro.pruebas, planes: registro.planes },
        existente ? existente.cuentaId : null, hospital, d.especialidadId, HOY, REGLAS);
      const filas = [
        ['Persona', limpiar(d.nombre)], ['Cédula (inventada)', limpiar(d.cedula)], ['Celular', `${limpiar(d.celular)} · confirmado`],
        ['Registro profesional', `${limpiar(d.registro)} · por validar por QUIRO`], ['Hospital', hospital.nombre], ['Servicio o especialidad', D.ESPECIALIDADES[d.especialidadId]],
        ['¿Anota el lado de la cirugía?', AL.LADOS_LISTA[d.lado]],
      ];
      if (estado.ruta === 'B') filas.push(['Tratante titular', `${titularNombre} · cédula ${limpiar(d.titularCedula)}${existente ? ' · ya tiene cuenta en QUIRO' : ''}`]);
      return [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'alta-revisar-titulo', texto: 'Revise y cree la lista' }),
        crearDatos(filas),
        crearAvisoInfo([crearElemento('strong', { texto: 'Cobertura de la lista. ' }), describirDecision(decision, titularNombre, hospital)], { id: 'alta-cobertura-prevista' }),
      ];
    }

    // ---------- Aceptar la lista (§2.5) ----------
    function crearAceptar() {
      const def = ctx.obtenerDefinicionLista();
      const cuenta = ctx.obtenerCuentas()[def.titularId];
      const listo = cuenta.telefonoConfirmado && limpiar(cuenta.registroProfesional) !== '';
      const hijos = [crearElemento('p', { clase: 'texto-bloque', texto: `Quien creó esta lista (${ctx.nombreDeCuenta(def.creadaPor)}) le nombró tratante titular. Si no es usted, no acepte.` })];
      if (listo) {
        hijos.push(crearElemento('p', { clase: 'texto-bloque', texto: 'Su celular ya está confirmado y su registro profesional anotado: acepte con un clic.' }));
        return hijos;
      }
      return hijos.concat([
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'aceptar-celular', etiqueta: 'Celular', tipo: 'tel', valor: estado.datos.celular, pista: 'Le llega un código para confirmarlo.',
            atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO }, ancho: 'largo' }),
          crearCampo({ id: 'aceptar-registro', etiqueta: 'Registro profesional', valor: estado.datos.registro, pista: 'Formato libre: queda «por validar por QUIRO».',
            atributos: { maxlength: REGLAS.maximoLetrasRegistro + 1 }, ancho: 'largo' }),
        ]),
        crearGrupoCodigo('aceptar'),
      ]);
    }

    // ---------- Pie: «Cancelar» · «Volver» · acción principal ----------
    // Q4-1: la acción principal es el botón de enviar del formulario: Enter en cualquier casilla la usa (el submit decide)
    function crearPie() {
      const cancelar = crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'alta-cancelar', texto: 'Cancelar' });
      if (estado.modo === 'aceptar') return [cancelar, crearBotonIconoTexto({ icono: 'check', texto: 'Aceptar la lista', clase: 'boton--principal', atributos: { id: 'alta-aceptar', type: 'submit' } })];
      const volver = estado.paso > 1 ? crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver', atributos: { id: 'alta-volver' } }) : null;
      let principal = null;
      if (estado.paso === PASOS) principal = crearBotonIconoTexto({ icono: 'plus', texto: 'Crear la lista', clase: 'boton--principal', atributos: { id: 'alta-crear', type: 'submit' } });
      else if (estado.paso > 1) principal = crearBotonIconoTexto({ icono: 'chevron-right', texto: 'Siguiente', clase: 'boton--principal', atributos: { id: 'alta-siguiente', type: 'submit' } });
      return [cancelar, volver, principal];
    }

    const CUERPOS = Object.freeze({ 1: crearPaso1, 2: crearPaso2, 3: crearPaso3, 4: crearPaso4 });
    const TITULOS_PASO = Object.freeze({ 1: 'Su papel', 2: 'Sus datos', 3: 'La lista', 4: 'Revise y cree la lista' });

    function pintar() {
      const aceptando = estado.modo === 'aceptar';
      const nota = aceptando ? 'Confirme sus datos para quedar a cargo de la lista.'
        : `Paso ${estado.paso} de ${PASOS} · ${TITULOS_PASO[estado.paso]}${estado.ruta ? ` · ${TEXTO_RUTA[estado.ruta]}` : ''}`;
      $('banda-alta').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-alta', tabindex: '-1', texto: aceptando ? 'Aceptar la lista' : 'Crear cuenta' }),
        crearElemento('p', { clase: 'nota-pagina', id: 'alta-nota-paso', texto: nota }),
      ])]));
      $('alta-cuerpo').replaceChildren(...(aceptando ? crearAceptar() : CUERPOS[estado.paso]()).filter(Boolean));
      $('alta-pie').replaceChildren(...crearPie().filter(Boolean));
    }

    // ---------- Errores ----------
    function mostrarErrores(ids, errores) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (!primero) return false;
      const control = $(ids[primero]);
      const destino = control && control.tagName === 'FIELDSET' ? control.querySelector('input') : control;
      if (destino) destino.focus();
      return true;
    }

    function irAPaso(paso, enfocar) {
      estado.paso = paso;
      pintar();
      if (enfocar) $('titulo-alta').focus();
    }

    function avanzar() {
      leerCampos();
      if (estado.paso === 2) {
        const errores = AL.validarDatosPersona(estado.datos, ctx.obtenerCuentas(), estado.codigo, ctx.AJ, REGLAS);
        if (mostrarErrores(CAMPOS_PERSONA, errores)) return;
      }
      if (estado.paso === 3) {
        const errores = AL.validarDatosLista(estado.datos, ctx.obtenerCuentas(), estado.ruta, estado.datos.cedula, ctx.AJ, ctx.catalogosAlta, ctx.listarEquipos());
        if (mostrarErrores(CAMPOS_LISTA, errores)) return;
      }
      irAPaso(estado.paso + 1, true);
    }

    function enviarCodigo(prefijo) {
      leerCampos();
      const idCelular = `${prefijo}-celular`;
      const error = AL.validarCelular(estado.datos.celular);
      mostrarErrorCampo(idCelular, error);
      if (error) {
        $(idCelular).focus();
        return;
      }
      estado.codigo = { enviado: AL.crearCodigo(Math.random, REGLAS), confirmadoPara: null };
      pintar();
      $(`${prefijo}-codigo`).focus();
    }

    function confirmarCodigo(prefijo) {
      leerCampos();
      const error = AL.validarCodigo($(`${prefijo}-codigo`).value, estado.codigo.enviado);
      mostrarErrorCampo(`${prefijo}-codigo`, error);
      if (error) {
        $(`${prefijo}-codigo`).focus();
        return;
      }
      estado.codigo = Object.assign({}, estado.codigo, { confirmadoPara: limpiar(estado.datos.celular) });
      pintar();
      $(`${prefijo}-confirmado`).setAttribute('tabindex', '-1');
      $(`${prefijo}-confirmado`).focus();
    }

    // Cambiar el celular después de confirmarlo pierde la confirmación (A20): se dice al instante.
    function avisarCambioCelular(evento) {
      const id = evento.target.id;
      if ((id !== 'alta-celular' && id !== 'aceptar-celular') || !estado.codigo || estado.codigo.confirmadoPara === null) return;
      if (limpiar(evento.target.value) === estado.codigo.confirmadoPara) return;
      estado.codigo = null;
      const prefijo = id.split('-')[0];
      leerCampos();
      const grupo = $(`${prefijo}-confirmar`);
      grupo.replaceWith(crearGrupoCodigo(prefijo));
      $(`${prefijo}-confirmado`).textContent = 'Cambió el celular: confírmelo de nuevo.';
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
    }

    function crearLista() {
      leerCampos();
      ctx.registrarAlta({ ruta: estado.ruta, persona: { cedula: estado.datos.cedula, nombre: estado.datos.nombre, celular: estado.datos.celular, registro: estado.datos.registro },
        codigo: estado.codigo, lista: { hospitalId: estado.datos.hospitalId, especialidadId: estado.datos.especialidadId, lado: estado.datos.lado,
          titularCedula: estado.datos.titularCedula, titularNombre: estado.datos.titularNombre, titularCelular: estado.datos.titularCelular } });
      reiniciar();
    }

    function aceptar() {
      leerCampos();
      const def = ctx.obtenerDefinicionLista();
      const cuenta = ctx.obtenerCuentas()[def.titularId];
      const errores = AL.validarAceptacion(estado.datos, cuenta, estado.codigo, REGLAS);
      if (mostrarErrores(CAMPOS_ACEPTAR, errores)) return;
      ctx.aceptarLista({ celular: estado.datos.celular, registro: estado.datos.registro, codigo: estado.codigo });
      reiniciar();
    }

    function salir() {
      reiniciar();
      ctx.cambiarHash('lista');
      ctx.irAPantalla('lista', true);
    }

    function cancelar() {
      leerCampos();
      if (estado.modo === 'aceptar' || !hayAlgoEscrito()) {
        salir();
        return;
      }
      ctx.pedirConfirmacion({
        titulo: '¿Salir sin crear la cuenta?', texto: 'Lo escrito se descarta.', accion: 'Salir sin crear',
        alConfirmar: () => {
          salir();
          return $('titulo-lista');
        },
      });
    }

    // modo: 'alta' (desde «Crear cuenta») o 'aceptar' (desde la línea de cobertura, el titular nombrado)
    function abrir(modo) {
      reiniciar();
      estado.modo = modo === 'aceptar' ? 'aceptar' : 'alta';
      if (estado.modo === 'aceptar') {
        const cuenta = ctx.obtenerCuentas()[ctx.obtenerDefinicionLista().titularId];
        Object.assign(estado.datos, { celular: cuenta.telefono, registro: cuenta.registroProfesional || '' });
      }
      ctx.cambiarHash('alta');
      ctx.irAPantalla('alta', true);
    }

    function conectarEventos() {
      $('pantalla-alta').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.dataset.ruta) {
          estado.ruta = boton.dataset.ruta;
          irAPaso(2, true);
        } else if (boton.dataset.enviarCodigo) enviarCodigo(boton.dataset.enviarCodigo);
        else if (boton.dataset.confirmarCodigo) confirmarCodigo(boton.dataset.confirmarCodigo);
        else if (boton.id === 'alta-volver') {
          leerCampos();
          irAPaso(estado.paso - 1, true);
        } else if (boton.id === 'alta-cancelar') cancelar();
        // «Siguiente», «Crear la lista» y «Aceptar la lista» son de enviar: los atiende el submit (una sola vez)
      });
      $('pantalla-alta').addEventListener('input', avisarCambioCelular);
      $('pantalla-alta').addEventListener('paste', pegarCedula);
      // Enter en la casilla del código confirma el código (no salta de paso). Va en el keydown porque el envío implícito
      // de Chrome «pulsa» el botón de enviar y, en el submit, el foco ya no es la casilla (medido en el paso 3b, Q4-1).
      $('form-alta').addEventListener('keydown', (evento) => {
        if (evento.key !== 'Enter' || !/-codigo$/.test(evento.target.id || '')) return;
        evento.preventDefault();
        confirmarCodigo(evento.target.id.split('-')[0]);
      });
      $('form-alta').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (estado.modo === 'aceptar') aceptar();
        else if (estado.paso === PASOS) crearLista();
        else if (estado.paso > 1) avanzar();
      });
    }

    function reiniciar() {
      Object.assign(estado, { modo: 'alta', paso: 1, ruta: null, datos: datosVacios(), codigo: null });
    }

    return Object.freeze({ pintar, abrir, conectarEventos, reiniciar });
  }

  raiz.QuiroVistaAlta = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
