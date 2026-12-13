'use strict';
// Pantalla #agregar, «Agregar lista» (loop_034, DISENO_CAMBIOS_DE_FLUJO.md §2.5, §5.5, §6.2 y §7.3; D-120 (1), D-124,
// D-125, D-127, D-128, D-129, D-132; P2, P5, P10). La persona ya tiene su cuenta: en 3 pasos elige quién abre la lista (las
// dos tarjetas de D-124), el hospital con buscador por nombre y ciudad, el servicio con lista desplegable y el lado, y en la
// ruta B el tratante titular con la pieza «cédula primero» (si tiene cuenta, solo su nombre). La lista nace sin cirugía:
// la cirugía se elige en cada paciente (D-125). Solo DOM y foco: las reglas viven en alta.js y equipo.js; la escritura, en
// app.js (ctx.registrarLista). Lo escrito vive solo aquí y sobrevive a ir y volver de paso.
// loop_036, tanda 2e (DISENO_EQUIPO_QUIRO.md §2.4, §4.1; D-120 (3)): los hospitales son los vigentes (ctx.obtenerHospitales:
// el catálogo con los convenios y los hospitales nuevos del equipo de QUIRO) y, con «No está mi hospital o clínica», se pide que lo
// agreguen en un formulario aparte (#agregar-pedir, después del asistente: un form no va dentro de otro). La regla del pedido
// vive en equipo_quiro.js; la escritura, en app.js (ctx.pedirHospital).
// loop_038, tanda 2f (DISENO_HOSPITALES_Y_CLINICAS.md §4.4; D-138, D-139): «No está mi hospital o clínica»; el pedido lleva el tipo
// (cuatro botones de D.TIPOS_LUGAR) y avisa que el equipo de QUIRO verá el celular y el correo de quien pide mientras lo revisa
// (la finalidad, LOPDP 2021). El contacto no viaja con el pedido: el equipo lo lee de la cuenta (P1).
// loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §5, §8.4; D-142 (2) a (4), D-154): sin una lista activa, la nota S-1 en lugar del formulario; «Sus pedidos
// de hospitales y clínicas» con el número y el texto de estado de soporte_quiro.js (las mismas palabras que «Mi cuenta»).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAgregarLista).

(function iniciarVistaAgregarLista(raiz) {
  const PASOS = 3;
  const TITULOS_PASO = Object.freeze({ 1: 'Su papel', 2: 'La lista', 3: 'Revise y cree la lista' });
  // D-124 (textos de loop_033, movidos sin cambio desde vista_alta.js; P1: sin «él», guarda Q4-6)
  const TEXTO_RUTA = Object.freeze({ A: 'Soy el tratante a cargo', B: 'Soy postgradista y abro la lista para mi tratante' });
  // D-128 y D-130 (textos de loop_033, sin cambio)
  const ROTULO_LADO = '¿Las cirugías de esta lista tienen lado (derecho o izquierdo)?';
  const PISTA_LADO = 'Por ejemplo, rodilla derecha. Si elige Sí, QUIRO pedirá el lado de cada paciente y lo mostrará en la hoja de materiales y en el calendario, para evitar operar el lado equivocado.';
  const TEXTO_OBLIGATORIOS = 'Todos los datos son obligatorios.';
  // §7.3 (P10) de loop_034: «No está mi hospital o clínica» (loop_038); loop_036 (§4.1): el pedido va aquí abajo, en su propio formulario
  const NO_ESTA = 'no-esta';
  const TEXTO_SEGUIR = 'Mientras tanto, elija uno de la lista para seguir.';
  const TEXTO_NO_ESTA = `Pida que lo agreguen aquí abajo: el equipo de QUIRO lo revisa y le escribe si le falta un dato. ${TEXTO_SEGUIR}`;
  const CAMPOS_PEDIDO = Object.freeze({ nombre: 'pedir-hospital-nombre', ciudad: 'pedir-hospital-ciudad', tipo: 'pedir-hospital-tipo' });
  const TEXTO_NO_ESTA_OPCION = 'No está mi hospital o clínica';
  // loop_039, paso 3b (K-2, C-41; D-144): el detalle de esa opción; sin suscripción no invita a pedir (lo explica la nota S-1 al elegirla)
  const DETALLE_NO_ESTA = Object.freeze({ puedePedir: 'Pida que lo agreguen', noPuedePedir: 'Por ahora no puede pedir que lo agreguen' });
  const PISTA_NOMBRE_LUGAR = 'Escríbalo como en su letrero: por ejemplo, «Clínica del Valle».';
  const TEXTO_CONTACTO = 'El equipo de QUIRO verá su celular y su correo mientras revisa el pedido, para escribirle si le falta un dato.';
  const pedidoVacio = (nombre) => ({ nombre: nombre || '', ciudad: '', tipo: '' });
  // loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §3.1, §5): el tipo de pedido «Hospital o clínica nueva» (su fila de datos dice si exige una lista activa)
  const TIPO_PEDIDO_LUGAR = 'lugarNuevo';
  const HOSPITAL_VACIO = 'Busque y elija el hospital de la lista.';
  const HOSPITAL_SIN_ELEGIR = 'Elija un hospital de la lista que aparece al escribir.';
  // En el orden de la pantalla: el foco va al primer error que se ve
  const CAMPOS = Object.freeze({ ruta: 'agregar-requisito', hospital: 'agregar-hospital', especialidad: 'agregar-servicio', lado: 'agregar-lado',
    titularCedula: 'agregar-titular-cedula', titularNombre: 'agregar-titular-nombre', titularCelular: 'agregar-titular-celular', titularCorreo: 'agregar-titular-correo' });
  const DATO_DE_CAMPO = Object.freeze({ 'agregar-servicio': 'especialidadId', 'agregar-titular-cedula': 'titularCedula', 'agregar-titular-nombre': 'titularNombre',
    'agregar-titular-celular': 'titularCelular', 'agregar-titular-correo': 'titularCorreo' });

  function crear(ctx) {
    const { D, R, AL, Q, HOY, $ } = ctx;
    const I = ctx.I;
    const { crearElemento, crearBotonIconoTexto, crearCampo, crearGrupoOpciones, mostrarErrorCampo, crearIcono, armarClasesTamano } = I;
    // loop_035 (§2.2): con las del hospital, para decidir la prueba en un hospital en piloto
    const REGLAS = Object.freeze(Object.assign({}, D.REGLAS_PLAN, D.REGLAS_HOSPITAL));
    const limpiar = R.limpiarTexto;
    const fechaLegible = (texto) => R.formatearFechaConDia(R.leerFechaTexto(texto));
    const datosVacios = () => ({ hospitalId: '', hospitalEscrito: '', especialidadId: '', lado: '', titularCedula: '', titularNombre: '', titularCelular: '', titularCorreo: '' });
    // ladoTocado (loop_033, §4.3): la persona eligió el lado; el lado de entrada del servicio ya no lo pisa.
    // requisito: el aviso de la matriz de §2.5 al elegir una tarjeta que la cuenta no cumple; noEsta: eligió «No está mi hospital o clínica».
    // pedido: lo escrito en «Pedir que agreguen un hospital» (loop_036, §4.1)
    const estado = { paso: 1, ruta: null, datos: datosVacios(), ladoTocado: false, requisito: null, noEsta: false, pedido: pedidoVacio() };
    const hospitales = () => ctx.obtenerHospitales();
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    const crearDatos = (filas) => crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })]));
    const hayAlgoEscrito = () => estado.ruta !== null || Object.values(estado.datos).some((v) => limpiar(v) !== '');
    const obtenerCuentaPropia = () => ctx.obtenerCuentas()[ctx.obtenerPersona().cuentaId];
    const describirCedula = () => Q.describirCedulaEscrita(ctx.obtenerCuentas(), estado.datos.titularCedula, ctx.AJ);

    // ---------- Lo que se lee de la pantalla (el hospital lo escribe el buscador al elegir) ----------
    function leerCampos() {
      Object.keys(DATO_DE_CAMPO).forEach((id) => { if ($(id)) estado.datos[DATO_DE_CAMPO[id]] = $(id).value; });
      const lado = $(CAMPOS.lado) ? $(CAMPOS.lado).querySelector('input:checked') : null;
      if (lado) estado.datos.lado = lado.value;
    }

    // ---------- Paso 1: quién abre la lista (D-124: dos tarjetas iguales, ninguna principal; matriz de §2.5) ----------
    function crearTarjetaPapel(id, ruta, titulo, linea, bloqueada) {
      return crearElemento('button', { type: 'button', id, clase: armarClasesTamano({ clase: 'tarjeta-papel', ancho: 'largo', enCompacto: 'entero' }),
        'data-ruta': ruta, 'aria-pressed': estado.ruta === ruta ? 'true' : 'false', 'aria-disabled': bloqueada ? 'true' : null,
        'aria-describedby': bloqueada ? CAMPOS.ruta : null }, [
        crearElemento('span', { clase: 'tarjeta-papel-titulo', texto: titulo }),
        crearElemento('span', { clase: 'tarjeta-papel-linea', texto: linea }),
      ]);
    }

    function crearPaso1() {
      const sinCorreo = AL.validarRequisitosLista(obtenerCuentaPropia(), 'B');
      const aviso = sinCorreo || estado.requisito;
      // loop_036, tanda 2f (C-46; §5.2): la prueba que rige para quien será titular (ruta A, la persona; ruta B, todavía nadie)
      return [crearElemento('fieldset', { clase: 'grupo-papel' }, [
        crearElemento('legend', { clase: 'pregunta-papel', id: 'agregar-papel-pregunta', texto: '¿Quién abre la lista?' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearTarjetaPapel('agregar-papel-tratante', 'A', TEXTO_RUTA.A,
            `Usted abre su lista y empiezan sus ${ctx.obtenerDiasPrueba(ctx.obtenerPersona().cuentaId)} días de prueba gratis. Después invita a sus postgradistas.`, Boolean(sinCorreo)),
          crearTarjetaPapel('agregar-papel-equipo', 'B', TEXTO_RUTA.B,
            `Escribe la cédula de su tratante. Los ${ctx.obtenerDiasPrueba(null)} días de prueba gratis son del tratante, y la lista queda a su cargo cuando la acepte.`, Boolean(sinCorreo)),
        ]),
        // El aviso de la matriz: se lee junto a las tarjetas (aria-describedby) y lo anuncia el lector al aparecer
        crearElemento('p', { clase: 'nota nota--info', id: CAMPOS.ruta, role: 'status', hidden: aviso ? null : true, texto: aviso || '' }),
      ])];
    }

    function elegirRuta(ruta) {
      const requisito = AL.validarRequisitosLista(obtenerCuentaPropia(), ruta);
      if (requisito) {
        estado.requisito = requisito;
        pintar();
        $(CAMPOS.ruta).setAttribute('tabindex', '-1');
        $(CAMPOS.ruta).focus();
        return;
      }
      Object.assign(estado, { ruta, requisito: null });
      irAPaso(2, true);
    }

    // ---------- Paso 2: la lista (§7.3: hospital con buscador, servicio desplegable; lado de D-128) ----------
    const listarHospitales = () => Object.entries(hospitales()).map(([id, h]) => Object.assign({ id }, h))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    // loop_035, tanda 2e (§4.3): el convenio que rige hoy (un piloto que terminó ya no cuenta)
    const CONVENIO_TEXTO = Object.freeze({ contrato: 'tiene contrato con QUIRO', piloto: 'en piloto con QUIRO' });
    const describirHospital = (h) => `${h.ciudad} · ${CONVENIO_TEXTO[ctx.obtenerConvenio(h.id).tipo] || 'sin contrato'}`;

    // Sin texto, todos (en orden alfabético); con texto, por palabras sobre «nombre ciudad». «No está mi hospital o clínica», siempre al final.
    function buscarHospitales(texto) {
      const todos = listarHospitales();
      const hallados = limpiar(texto) === '' ? todos : ctx.CIE.buscarPorPalabras(todos, texto, (h) => `${h.nombre} ${h.ciudad}`, todos.length).resultados;
      const opciones = hallados.map((h) => ({ texto: h.nombre, detalle: describirHospital(h), entrada: h.nombre, dato: h.id }));
      opciones.push({ texto: TEXTO_NO_ESTA_OPCION, detalle: describirOpcionNoEsta(), entrada: '', dato: NO_ESTA, clase: 'combobox-opcion--accion' });
      const cuantos = hallados.length === 1 ? '1 hospital' : `${hallados.length} hospitales`;
      return { opciones, anuncio: hallados.length ? `${cuantos}.` : 'Ningún hospital con ese nombre o ciudad.' };
    }

    // loop_039, tanda 2g (C-33 (a), D-52; D-144): con sus listas en solo lectura no puede pedir (nota S-1 de abajo): la nota del buscador
    // dice solo cómo seguir, sin invitar a pedir
    const describirNoEsta = () => (ctx.revisarPuedePedir(TIPO_PEDIDO_LUGAR) ? TEXTO_SEGUIR : TEXTO_NO_ESTA);
    // paso 3b (K-2): la misma regla para la opción del buscador
    const describirOpcionNoEsta = () => (ctx.revisarPuedePedir(TIPO_PEDIDO_LUGAR) ? DETALLE_NO_ESTA.noPuedePedir : DETALLE_NO_ESTA.puedePedir);

    function elegirHospital(dato) {
      const vigentes = hospitales();
      const elegido = dato !== NO_ESTA && Object.hasOwn(vigentes, dato);
      // loop_036 (§4.1): el pedido nace con lo que se escribió en el buscador
      if (dato === NO_ESTA && !estado.noEsta) estado.pedido = pedidoVacio(estado.datos.hospitalEscrito);
      Object.assign(estado.datos, { hospitalId: elegido ? dato : '', hospitalEscrito: elegido ? vigentes[dato].nombre : '' });
      estado.noEsta = dato === NO_ESTA;
      const nota = $('agregar-hospital-no-esta');
      nota.hidden = !estado.noEsta;
      if (estado.noEsta) nota.textContent = describirNoEsta();
      pintarPedido();
      I.atenderCorreccion({ type: 'change', target: $(CAMPOS.hospital) }, VALIDADORES);
    }

    // Escribir otra cosa deja de valer como elegido (D-126: el error vuelve si ya se mostró)
    function escribirHospital(texto) {
      const elegido = estado.datos.hospitalId ? hospitales()[estado.datos.hospitalId].nombre : null;
      estado.datos.hospitalEscrito = texto;
      if (texto !== elegido) estado.datos.hospitalId = '';
    }

    function crearHospital() {
      return I.crearCombobox({
        id: CAMPOS.hospital, etiqueta: 'Hospital', valor: estado.datos.hospitalEscrito, ancho: 'completo',
        pista: `Busque por nombre o por ciudad. Si no está, elija «${TEXTO_NO_ESTA_OPCION}».`,
        despues: [crearElemento('p', { clase: 'nota nota--info', id: 'agregar-hospital-no-esta', hidden: estado.noEsta ? null : true,
          texto: estado.noEsta ? describirNoEsta() : TEXTO_NO_ESTA })],
        buscar: buscarHospitales, alElegir: elegirHospital, alEscribir: escribirHospital,
      });
    }

    // «cédula primero» (§6.2, D-132): con cuenta, su nombre; sin cuenta y válida, nombre, celular y correo (sin error)
    function crearTitular() {
      const d = estado.datos;
      const cedula = describirCedula();
      const nueva = cedula.estado === Q.ESTADOS_CEDULA.nueva;
      const campoCedula = crearCampo({ id: CAMPOS.titularCedula, etiqueta: 'Cédula del tratante titular', valor: d.titularCedula,
        pista: 'Si el tratante ya tiene cuenta en QUIRO, se usa la suya.', atributos: { inputmode: 'numeric', maxlength: ctx.AJ.digitosCedula }, ancho: 'largo' });
      campoCedula.append(crearElemento('div', { id: 'agregar-titular-zona', 'aria-live': 'polite' }, [crearNotaExistente(cedula)]));
      campoCedula.setAttribute('class', armarClaseCedula(campoCedula.getAttribute('class'), nueva));
      const campoNombre = crearCampo({ id: CAMPOS.titularNombre, etiqueta: 'Nombres y apellidos del tratante', valor: d.titularNombre, ancho: 'largo' });
      const campoCelular = crearCampo({ id: CAMPOS.titularCelular, etiqueta: 'Celular del tratante', tipo: 'tel', valor: d.titularCelular, pista: I.PISTA_CELULAR_CUENTA,
        atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO }, ancho: 'largo' });
      const campoCorreo = crearCampo({ id: CAMPOS.titularCorreo, etiqueta: 'Correo del tratante', tipo: 'email', valor: d.titularCorreo,
        pista: 'Ahí le llega el aviso para aceptar la lista.', atributos: { spellcheck: 'false', autocapitalize: 'off' }, ancho: 'largo' });
      // §11.2: cédula 6 · nombre 6 / celular 6 · correo 6
      const rejilla = crearElemento('div', { clase: 'rejilla-campos' }, [campoCedula, campoNombre, campoCelular, campoCorreo]);
      // Los de la cuenta nueva (todos menos la cédula) aparecen solo con una cédula válida sin cuenta (§6.2)
      if (!nueva) Array.from(rejilla.children).slice(1).forEach((campo) => campo.setAttribute('hidden', ''));
      return crearElemento('fieldset', { clase: 'grupo-titular' }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda', texto: 'Tratante titular' }),
        rejilla,
      ]);
    }

    // Paso 4b (Q39-2 de la QA, C-44; regla 2 de MASTER.md): sola en su renglón la cédula ocupa 12 columnas, así que su clase es la de
    // la excepción E1 (casilla corta, texto a lo ancho: campo-solo); con el nombre a su lado, largo (6). La clase sigue a lo que ocupa.
    const CLASES_CEDULA_SOLA = Object.freeze(['ancho-corto', 'campo-solo']);
    const CLASES_CEDULA_CON_NOMBRE = Object.freeze(['ancho-largo']);
    function armarClaseCedula(clases, nueva) {
      const quitar = new Set([...CLASES_CEDULA_SOLA, ...CLASES_CEDULA_CON_NOMBRE]);
      const propias = (clases || '').split(/\s+/).filter((c) => c && !quitar.has(c));
      return [...propias, ...(nueva ? CLASES_CEDULA_CON_NOMBRE : CLASES_CEDULA_SOLA)].join(' ');
    }

    // Solo el nombre de la cuenta (D-132): ni su celular ni su correo (amenaza A7)
    const crearNotaExistente = (cedula) => (cedula.estado === Q.ESTADOS_CEDULA.existente
      ? crearElemento('p', { clase: 'nota nota--info', id: 'agregar-titular-cuenta-existente', texto: `Ya tiene cuenta: ${cedula.cuenta.nombre}.` }) : null);

    // Al escribir la cédula: la zona y los campos de la cuenta nueva cambian sin redibujar (el foco no se mueve)
    function revisarCedulaTitular() {
      leerCampos();
      const cedula = describirCedula();
      $('agregar-titular-zona').replaceChildren(...[crearNotaExistente(cedula)].filter(Boolean));
      const nueva = cedula.estado === Q.ESTADOS_CEDULA.nueva;
      const celdaCedula = $(CAMPOS.titularCedula).closest('[data-campo]');
      celdaCedula.setAttribute('class', armarClaseCedula(celdaCedula.getAttribute('class'), nueva));
      [CAMPOS.titularNombre, CAMPOS.titularCelular, CAMPOS.titularCorreo].forEach((id) => {
        const campo = $(id).closest('[data-campo]');
        if (nueva) campo.removeAttribute('hidden');
        else campo.setAttribute('hidden', '');
      });
    }

    function crearPaso2() {
      const d = estado.datos;
      const servicios = Object.keys(D.ESPECIALIDADES).map((id) => crearElemento('option', { value: id, texto: D.ESPECIALIDADES[id] }));
      const lados = Object.keys(AL.LADOS_LISTA).map((id) => ({ valor: id, texto: AL.LADOS_LISTA[id] }));
      return [
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearHospital(),
          // D-125: el servicio, siempre con lista desplegable. §11.2: a media rejilla dejaba medio renglón (regla 4): a lo ancho
          crearCampo({ id: CAMPOS.especialidad, etiqueta: 'Servicio o especialidad', tipo: 'select', valor: d.especialidadId, ancho: 'completo',
            opcionesSelect: [crearElemento('option', { value: '', texto: 'Elija el servicio' }), ...servicios] }),
          // loop_033 (§11.2): el lado a lo ancho; su pista de D-128 no cabe en 3 renglones a media rejilla
          crearGrupoOpciones({ id: CAMPOS.lado, leyenda: ROTULO_LADO, tipo: 'radio', opciones: lados, valor: d.lado, pista: PISTA_LADO, ancho: 'completo' }),
        ]),
        estado.ruta === 'B' ? crearTitular() : null,
      ];
    }

    // ---------- Paso 3: revisar (la cobertura con la misma regla que la lista, §4.3 y §5.5) ----------
    // Q4-6: el nombre va entre paréntesis tras «quien es titular»: ningún texto arma artículo ni género
    function describirDecision(decision, titularNombre, hospital, reglas) {
      const servicio = D.ESPECIALIDADES[estado.datos.especialidadId];
      const M = AL.MOTIVOS_PRUEBA;
      const c = decision.cobertura;
      const quienEsTitular = `quien es titular (${titularNombre})`;
      const repetida = decision.repetida ? `Ya hay una lista de ${quienEsTitular} en ${hospital.nombre}, ${servicio}: esta no abre otra prueba. ` : '';
      const textos = {
        // loop_035 (§4.3; D-121 (3)): el motivo «hospital» pasó a «piloto»; lo del contrato lo suma la tanda 2e
        [M.piloto]: () => `${hospital.nombre} está en piloto con QUIRO: esta lista no gasta la prueba gratis mientras dure el piloto. La confirma quien administra el hospital.`,
        [M.nueva]: () => (estado.ruta === 'A' ? `Esta lista tendrá la prueba gratis de ${reglas.diasPrueba} días: vence el ${fechaLegible(c.venceEl)}.`
          : `Esta lista usará la prueba de ${quienEsTitular}: empieza el día que la acepte y dura ${reglas.diasPrueba} días. La tiene que aceptar quien es titular.`),
        [M.enCurso]: () => `${repetida}Usa la prueba en curso de ${quienEsTitular}: vence el ${fechaLegible(c.venceEl)}.`,
        [M.plan]: () => `${repetida}La cubre el plan de ${quienEsTitular}.`,
        [M.usada]: () => `La prueba de ${quienEsTitular} ya se usó: la lista nace en solo lectura hasta que elija Pro ${quienEsTitular}.`, // loop_041, paso 3b (R-2; D-154)
        [M.repetida]: () => repetida.trim(),
      };
      // loop_035, tanda 2e (§4.3; D-120 (3)): con contrato, la lista funciona con la prueba o el plan y queda por confirmar.
      // C-57: en la ruta B funciona desde que quien es titular la acepta, no «desde hoy»
      const funciona = estado.ruta === 'A' ? 'funciona desde hoy con su prueba o su plan' : 'funciona con la prueba o el plan de quien es titular desde que la acepte';
      const contrato = ctx.obtenerConvenio(hospital.id).tipo === 'contrato'
        ? ` ${hospital.nombre} tiene contrato con QUIRO: la lista ${funciona} y queda por confirmar por quien administra el hospital. Cuando la confirme, la paga el hospital.`
        : '';
      return `${textos[decision.motivo]()}${contrato}`;
    }

    function crearPaso3() {
      const d = estado.datos;
      const cedula = describirCedula();
      const existente = estado.ruta === 'B' && cedula.estado === Q.ESTADOS_CEDULA.existente ? cedula.cuenta : null;
      const persona = ctx.obtenerPersona();
      const titularNombre = estado.ruta === 'A' ? persona.nombre : (existente ? existente.nombre : limpiar(d.titularNombre));
      const titularId = estado.ruta === 'A' ? persona.cuentaId : (existente ? existente.cuentaId : null);
      const hospital = Object.assign({ id: d.hospitalId }, hospitales()[d.hospitalId]);
      const registro = ctx.registroCompleto;
      // loop_036, tanda 2f (C-46; §5.2, P3): la prueba que rige para el titular en este hospital (la suya si ya empezó)
      const reglas = Object.assign({}, REGLAS, { diasPrueba: ctx.obtenerDiasPrueba(titularId, d.hospitalId) });
      const decision = AL.decidirPruebaListaNueva({ definiciones: ctx.listarDefiniciones(), pruebas: registro.pruebas, planes: registro.planes },
        titularId, hospital, d.especialidadId, HOY, reglas);
      const filas = [['Hospital', `${hospital.nombre} · ${hospital.ciudad}`], ['Servicio o especialidad', D.ESPECIALIDADES[d.especialidadId]], [ROTULO_LADO, AL.LADOS_LISTA[d.lado]]];
      // A7: sin el correo ni el celular del titular
      if (estado.ruta === 'B') filas.push(['Tratante titular', `${titularNombre} · cédula ${limpiar(d.titularCedula)}${existente ? ' · ya tiene cuenta en QUIRO' : ''}`]);
      return [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'agregar-revisar-titulo', texto: 'Revise y cree la lista' }),
        crearDatos(filas),
        crearAvisoInfo([crearElemento('strong', { texto: 'Cobertura de la lista. ' }), describirDecision(decision, titularNombre, hospital, reglas)], { id: 'agregar-cobertura-prevista' }),
      ];
    }

    // ---------- Pie: «Cancelar» · «Volver» · acción principal (Q4-1: la principal es el botón de enviar) ----------
    function crearPie() {
      const cancelar = crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'agregar-cancelar', texto: 'Cancelar' });
      const volver = estado.paso > 1 ? crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver', atributos: { id: 'agregar-volver' } }) : null;
      let principal = null;
      if (estado.paso === PASOS) principal = crearBotonIconoTexto({ icono: 'plus', texto: 'Crear la lista', clase: 'boton--principal', atributos: { id: 'agregar-crear', type: 'submit' } });
      else if (estado.paso > 1) principal = crearBotonIconoTexto({ icono: 'chevron-right', texto: 'Siguiente', clase: 'boton--principal', atributos: { id: 'agregar-siguiente', type: 'submit' } });
      return [cancelar, volver, principal];
    }

    const CUERPOS = Object.freeze({ 1: crearPaso1, 2: crearPaso2, 3: crearPaso3 });

    // ---------- loop_036 (§4.1): «Pedir que agreguen un hospital o clínica» y «Sus pedidos de hospitales y clínicas» (en el paso 2) ----------
    // §11.2: nombre 6 · ciudad 6 (la ciudad sube a largo y cierra su renglón); loop_038 (§12.2): tipo 12 y la nota del contacto a lo ancho
    function crearFormPedido() {
      return crearElemento('form', { id: 'form-pedir-hospital', clase: 'hoja-seccion formulario-ficha', novalidate: true, 'aria-labelledby': 'pedir-hospital-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'pedir-hospital-titulo', tabindex: '-1', texto: 'Pedir que agreguen un hospital o clínica' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: CAMPOS_PEDIDO.nombre, etiqueta: 'Nombre', valor: estado.pedido.nombre, ancho: 'largo', pista: PISTA_NOMBRE_LUGAR }),
          crearCampo({ id: CAMPOS_PEDIDO.ciudad, etiqueta: 'Ciudad', valor: estado.pedido.ciudad, ancho: 'largo' }),
          I.crearEleccion({ id: CAMPOS_PEDIDO.tipo, leyenda: 'Tipo', opciones: D.TIPOS_LUGAR.map((t) => ({ valor: t.id, texto: t.nombre })), valor: estado.pedido.tipo,
            ancho: 'completo' }),
        ]),
        crearElemento('p', { clase: 'nota', id: 'pedir-hospital-contacto', texto: TEXTO_CONTACTO }),
        crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'send', texto: 'Pedir que lo agreguen', atributos: { type: 'submit' } })]),
      ]);
    }

    // El tipo en palabras («Clínica»); uno que no está en D.TIPOS_LUGAR no se inventa (el guardado 11 no lo deja pasar)
    const nombrarTipo = (tipoId) => {
      const tipo = D.TIPOS_LUGAR.find((t) => t.id === tipoId);
      if (!tipo) throw new Error(`El tipo de lugar «${tipoId}» no existe`);
      return tipo.nombre;
    };

    // loop_039, tanda 2f (DISENO_SOPORTE_QUIRO.md §8.4; D-154): los de lugar de la persona que mira (S6), lo más nuevo arriba, con su número y el
    // texto de estado de soporte_quiro.js: las mismas palabras que «Mi cuenta», de un solo lugar
    function crearSusPedidos() {
      const pedidos = ctx.listarSusPedidos(ctx.obtenerPersona().cuentaId).filter((x) => x.lugarPedido);
      if (!pedidos.length) return null;
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'agregar-sus-pedidos-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'agregar-sus-pedidos-titulo', tabindex: '-1', texto: 'Sus pedidos de hospitales y clínicas' }),
        crearElemento('ul', { clase: 'texto-bloque', id: 'agregar-sus-pedidos' }, pedidos.map((x) => crearElemento('li', {
          texto: `N.º ${x.numero} · ${x.lugarPedido.nombre} · ${x.lugarPedido.ciudad} (${nombrarTipo(x.lugarPedido.tipo)}): ${ctx.describirPedidoParaQuienPide(x)}` }))),
      ]);
    }

    // loop_039, tanda 2f (§5, §8.4; D-154 «¿qué hago aquí?»): con sus listas en solo lectura, la nota S-1 en lugar del formulario (no se le deja
    // llenar algo que no se va a aceptar); la regla lanza igual si el pedido llega forjado (S4)
    function crearPedidoOSinPlan() {
      const sinPlan = ctx.revisarPuedePedir(TIPO_PEDIDO_LUGAR);
      return sinPlan ? crearElemento('p', { clase: 'nota nota--info', id: 'agregar-pedido-sin-plan', texto: sinPlan }) : crearFormPedido();
    }

    // Solo el contenedor del pedido se vuelve a dibujar: el foco del buscador no se mueve
    function pintarPedido() {
      const zona = $('agregar-pedir');
      if (!zona) return;
      const enPaso2 = estado.paso === 2;
      zona.replaceChildren(...[enPaso2 && estado.noEsta ? crearPedidoOSinPlan() : null, enPaso2 ? crearSusPedidos() : null].filter(Boolean));
      zona.hidden = zona.children.length === 0;
    }

    function leerPedido() {
      estado.pedido = { nombre: $(CAMPOS_PEDIDO.nombre).value, ciudad: $(CAMPOS_PEDIDO.ciudad).value, tipo: I.leerEleccion(CAMPOS_PEDIDO.tipo) };
      return Object.assign({}, estado.pedido);
    }

    function validarPedido() {
      return { ids: CAMPOS_PEDIDO, errores: ctx.validarPedidoHospital(leerPedido()) };
    }

    // Quien lo pide es la persona que mira, con el papel de la tarjeta que eligió (app.js); la regla revalida y lanza
    function enviarPedido() {
      const { ids, errores } = validarPedido();
      if (mostrarErrores(ids, errores)) return;
      try {
        ctx.pedirHospital(Object.assign({}, estado.pedido), estado.ruta);
        estado.pedido = pedidoVacio();
      } catch (error) {
        ctx.mostrarAvisoBreve(error.message);
      }
      pintarPedido();
      const destino = $('agregar-sus-pedidos-titulo') || $(CAMPOS_PEDIDO.nombre);
      if (destino) destino.focus();
    }

    function pintar() {
      $('banda-agregar').replaceChildren(crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
        crearElemento('h1', { id: 'titulo-agregar', tabindex: '-1', texto: 'Agregar lista' }),
        crearElemento('p', { clase: 'nota-pagina', id: 'agregar-nota-paso', texto: `Paso ${estado.paso} de ${PASOS} · ${TITULOS_PASO[estado.paso]}${estado.ruta ? ` · ${TEXTO_RUTA[estado.ruta]}` : ''}` }),
        // loop_033 (D-130): solo en el paso con casillas
        estado.paso === 2 ? crearElemento('p', { clase: 'nota-pagina', id: 'agregar-obligatorios', texto: TEXTO_OBLIGATORIOS }) : null,
      ])]));
      $('agregar-cuerpo').replaceChildren(...CUERPOS[estado.paso]().filter(Boolean));
      $('agregar-pie').replaceChildren(...crearPie().filter(Boolean));
      pintarPedido();
    }

    // ---------- Errores (validadores sin efectos, D-126) ----------
    function validarPantalla() {
      leerCampos();
      if (estado.paso !== 2) return { ids: {}, errores: {} };
      const d = estado.datos;
      const errores = AL.validarAgregarLista(ctx.armarEstadoListas(), { ruta: estado.ruta, personaId: ctx.obtenerPersona().cuentaId,
        lista: { hospitalId: d.hospitalId, especialidadId: d.especialidadId, lado: d.lado, titularCedula: d.titularCedula, titularNombre: d.titularNombre,
          titularCelular: d.titularCelular, titularCorreo: d.titularCorreo } }, ctx.AJ);
      if (errores.hospital === HOSPITAL_VACIO && limpiar(d.hospitalEscrito) !== '') errores.hospital = HOSPITAL_SIN_ELEGIR;
      return { ids: CAMPOS, errores };
    }

    const VALIDADORES = Object.freeze({ 'form-agregar': validarPantalla, 'form-pedir-hospital': validarPedido });

    function mostrarErrores(ids, errores) {
      Object.entries(ids).forEach(([clave, id]) => mostrarErrorCampo(id, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (!primero) return false;
      const control = $(ids[primero]);
      const destino = control && control.tagName && control.tagName.toLowerCase() === 'fieldset' ? control.querySelector('input') : control;
      if (destino) destino.focus();
      return true;
    }

    function irAPaso(paso, enfocar) {
      estado.paso = paso;
      pintar();
      if (enfocar) $('titulo-agregar').focus();
    }

    function avanzar() {
      const { ids, errores } = validarPantalla();
      if (mostrarErrores(ids, errores)) return;
      irAPaso(estado.paso + 1, true);
    }

    function crearLista() {
      leerCampos();
      const d = estado.datos;
      const titular = describirCedula().estado === Q.ESTADOS_CEDULA.existente ? {} : { titularNombre: d.titularNombre, titularCelular: d.titularCelular, titularCorreo: d.titularCorreo };
      const lista = Object.assign({ hospitalId: d.hospitalId, especialidadId: d.especialidadId, lado: d.lado },
        estado.ruta === 'B' ? Object.assign({ titularCedula: d.titularCedula }, titular) : {});
      ctx.registrarLista({ ruta: estado.ruta, lista });
      reiniciar();
    }

    // loop_033 (D-128, §4.3): al elegir el servicio, el lado toma su valor de entrada si la persona no lo tocó. Solo cambia
    // las casillas (sin redibujar): el foco no se mueve (WCAG 2.2, 3.2.2).
    function proponerLado(evento) {
      const objetivo = evento.target;
      if (objetivo.name === CAMPOS.lado) {
        estado.ladoTocado = true;
        return;
      }
      if (objetivo.id !== CAMPOS.especialidad || estado.ladoTocado || !$(CAMPOS.lado)) return;
      const propuesto = AL.proponerLadoLista(ctx.armarCatalogosAlta(), objetivo.value);
      estado.datos.lado = propuesto;
      $(CAMPOS.lado).querySelectorAll('input').forEach((opcion) => { opcion.checked = opcion.value === propuesto; });
    }

    function atenderCambio(evento) {
      proponerLado(evento);
      I.atenderCorreccion(evento, VALIDADORES);
    }

    // Q4-5: una cédula pegada con espacios a los lados se recorta antes del tope de la casilla
    function pegarCedula(evento) {
      const casilla = evento.target;
      if (casilla.id !== CAMPOS.titularCedula || !evento.clipboardData) return;
      evento.preventDefault();
      const r = AL.pegarTextoRecortado(casilla.value, casilla.selectionStart, casilla.selectionEnd, evento.clipboardData.getData('text'), casilla.maxLength);
      casilla.value = r.valor;
      casilla.setSelectionRange(r.cursor, r.cursor);
      // El pegado del navegador se canceló y no llega «input»: se avisa el cambio (D-126) y se revisa la cédula
      if ($('agregar-titular-zona')) revisarCedulaTitular();
      atenderCambio({ type: 'input', target: casilla });
    }

    function salir() {
      reiniciar();
      ctx.cambiarHash('listas');
      ctx.irAPantalla('listas', true);
      return $('titulo-listas');
    }

    function cancelar() {
      leerCampos();
      if (!hayAlgoEscrito()) {
        salir();
        return;
      }
      ctx.pedirConfirmacion({ titulo: '¿Salir sin crear la lista?', texto: 'Lo escrito se descarta.', accion: 'Salir sin crear', alConfirmar: salir });
    }

    function abrir() {
      reiniciar();
      ctx.cambiarHash('agregar');
      ctx.irAPantalla('agregar', true);
    }

    function conectarEventos() {
      $('pantalla-agregar').addEventListener('click', (evento) => {
        const boton = evento.target.closest('button');
        if (!boton) return;
        if (boton.dataset.ruta) elegirRuta(boton.dataset.ruta);
        else if (boton.id === 'agregar-volver') {
          leerCampos();
          irAPaso(estado.paso - 1, true);
        } else if (boton.id === 'agregar-cancelar') cancelar();
        // «Siguiente» y «Crear la lista» son de enviar: los atiende el submit (una sola vez)
      });
      $('pantalla-agregar').addEventListener('input', (evento) => {
        if (evento.target.id === CAMPOS.titularCedula) revisarCedulaTitular();
        atenderCambio(evento);
      });
      // Opciones y listas no siempre disparan «input»: también «change» (idempotente si llegan los dos)
      $('pantalla-agregar').addEventListener('change', atenderCambio);
      $('pantalla-agregar').addEventListener('paste', pegarCedula);
      $('form-agregar').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (estado.paso === PASOS) crearLista();
        else if (estado.paso > 1) avanzar();
      });
      // loop_036 (§4.1): el pedido de hospital es otro formulario, fuera del asistente (su «submit» llega a su contenedor)
      $('agregar-pedir').addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-pedir-hospital' && estado.paso === 2 && estado.noEsta) enviarPedido();
      });
    }

    function reiniciar() {
      Object.assign(estado, { paso: 1, ruta: null, datos: datosVacios(), ladoTocado: false, requisito: null, noEsta: false, pedido: pedidoVacio() });
    }

    return Object.freeze({ pintar, abrir, conectarEventos, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaAgregarLista = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
