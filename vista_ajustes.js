'use strict';
// Página «Ajustes» (decisiones 8 a 12 de loop_018; catálogo de ajustes; D-55, D-56): los 22 casos «se debe» y «se
// puede», por paso, cada uno con el valor que rige en la lista abierta y de dónde sale; «Cambiar» en el nivel que la
// persona puede tocar y «Restablecer» (dice antes qué valor quedará); un intento fuera de un límite de seguridad se
// frena y se anota. «Cambios de ajustes» (no se borra ni se edita) con «¿Qué valor regía el …?», y las «Preguntas
// para la prueba»: lo que no se sabe no es ajuste. loop_022: el segmento «Tablas de referencia» lo dibuja vista_tablas.js
// (ctx.tablas), que atiende sus propios eventos.
// loop_032 (DISENO_AJUSTES_HOSPITAL.md): los ajustes del hospital se cambian y restablecen: el formulario avisa antes a
// qué listas afecta, restablecer pide confirmación y dice qué queda, y «Cambios de ajustes» muestra solo los del hospital.
// loop_035, tanda 2d (DISENO_ADMINISTRADOR_HOSPITAL.md §2.6, §3.3; D-106): eso lo hace quien administra el hospital
// («Ver como → Administrador del hospital»), y la pantalla se llama «Catálogo y ajustes del hospital».
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAjustes).

(function iniciarVistaAjustes(raiz) {
  const VISTAS = Object.freeze({ ajustes: 'Ajustes de la lista', tablas: 'Tablas de referencia', cambios: 'Cambios de ajustes', preguntas: 'Preguntas para la prueba' });
  // loop_035 (§3.3): los nombres de los segmentos en el modo administrador; tanda 2f (§3.5): con «Formato de impresión»
  const VISTAS_ADMINISTRADOR = Object.freeze({ ajustes: 'Ajustes del hospital', tablas: VISTAS.tablas, formato: 'Formato de impresión', cambios: VISTAS.cambios,
    preguntas: VISTAS.preguntas });

  function crear(ctx) {
    const { D, A, I, HOY, $ } = ctx;
    const { crearElemento, crearCampo, crearGrupoOpciones, crearBotonAyuda, crearIcono, crearBotonIconoTexto, mostrarErrorCampo } = I;
    // intento: lo que se escribió en el formulario, para no perderlo cuando un límite lo frena.
    // editando: { id, nivel } (loop_032 §5.2): al encender o apagar el modo, el formulario del otro nivel deja de dibujarse.
    const estado = { ver: 'ajustes', editando: null, frenado: null, consulta: null, intento: null };

    const buscarDefinicion = (id) => D.CATALOGO_AJUSTES.find((d) => d.id === id) || null;
    // loop_034 (Q-3, D-034-6): con la lista en espera, quien la creó cambia sus ajustes como el titular (app.js obtenerQuienQuePrepara)
    const obtenerQuienAjustes = () => ctx.obtenerQuienQuePrepara();
    // loop_035 (§2.4): el modo administrador lo dice la persona que arma app.js
    const esAdministrador = () => ctx.obtenerPersona().esAdministrador === true;
    // loop_035, tanda 2f: los segmentos del papel que mira (el formato de impresión es solo de quien administra el hospital)
    const obtenerSegmentos = () => (esAdministrador() ? VISTAS_ADMINISTRADOR : VISTAS);
    const obtenerLugarHospital = () => {
      const lugar = ctx.obtenerLugar();
      return { hospitalId: lugar.hospitalId, especialidadId: lugar.especialidadId };
    };
    const resolverEnHospital = (definicion, valores) => A.resolverAjuste(definicion, valores, obtenerLugarHospital());
    // Lo que hoy tiene el nivel que se cambia: el hospital (sin la lista) o lo que rige en la lista abierta.
    const resolverEnNivel = (definicion, valores, nivel) => (nivel === 'hospital' ? resolverEnHospital(definicion, valores) : A.resolverAjuste(definicion, valores, ctx.obtenerLugar()));
    const describirOrigenEnHospital = (resuelto) => A.describirOrigenHospital(resuelto, ctx.obtenerNombresNivel());
    const calcularTextosImpacto = (definicion, valores) => A.describirImpactoHospital(
      A.calcularImpactoHospital(definicion, valores, ctx.obtenerLugar().hospitalId, ctx.listarDefiniciones()));
    const estaEditando = (definicion, nivel) => Boolean(estado.editando && estado.editando.id === definicion.id && estado.editando.nivel === nivel);
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    // Acciones de cada ajuste (filas 102 y 103 de §7): ícono y texto corto, con el ajuste en texto oculto.
    const botonFila = (icono, texto, atributos, definicion) => crearBotonIconoTexto({ icono, texto, clase: 'boton--fila', atributos,
      textoOculto: ` ${definicion.id}: ${definicion.titulo}` });
    const describirNivelDe = (c) => `${A.NOMBRES_NIVEL[c.nivel]} «${c.nivelNombre}»`;

    // ---------- Banda: título y qué se ve ----------
    // loop_035 (§3.3): en el modo administrador, «Catálogo y ajustes del hospital» con su «?» y la nota del hospital
    function pintarBanda() {
      const administrador = esAdministrador();
      const titulo = administrador
        ? crearElemento('div', {}, [
          crearElemento('h1', { id: 'titulo-ajustes', tabindex: '-1' }, ['Catálogo y ajustes del hospital', crearBotonAyuda('catalogoHospital', 'catálogo y ajustes del hospital')]),
          crearElemento('p', { clase: 'nota-pagina', texto: `${ctx.obtenerHospital().nombre}: lo que se fija aquí rige en todas las listas confirmadas del hospital.` }),
        ])
        : crearElemento('h1', { id: 'titulo-ajustes', tabindex: '-1' }, ['Ajustes', crearBotonAyuda('ajustes', 'ajustes de la lista')]);
      const segmentos = obtenerSegmentos();
      $('banda-ajustes').replaceChildren(
        crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
          titulo,
          crearElemento('div', { clase: 'segmentado', role: 'group', 'aria-label': 'Qué ver', id: 'ajustes-ver' }, Object.entries(segmentos).map(([clave, texto]) =>
            crearElemento('button', { type: 'button', clase: 'segmento', 'data-ajustes-ver': clave, 'aria-pressed': estado.ver === clave ? 'true' : 'false', texto }))),
        ]),
      );
    }

    // ---------- Un ajuste ----------
    function crearDeDondeSale(definicion, lugar, valores) {
      const nombres = ctx.obtenerNombresNivel();
      const filas = [['lista', `Lista «${nombres.lista}»`], ['hospital', `Hospital ${nombres.hospital}`], ['especialidad', `Especialidad ${nombres.especialidad}`]].map(([nivel, rotulo]) => {
        const id = { lista: lugar.listaId, hospital: lugar.hospitalId, especialidad: lugar.especialidadId }[nivel];
        const propio = A.tieneValorPropio(valores, nivel, id, definicion.id);
        return [rotulo, propio ? A.formatearValor(definicion, valores[nivel][id][definicion.id]) : '— (hereda)'];
      });
      filas.push(['Fábrica', A.formatearValor(definicion, definicion.fabrica)]);
      return crearElemento('details', { clase: 'de-donde' }, [
        crearElemento('summary', {}, ['Cómo llega a este valor', I.oculto(`: ${definicion.id}`)]),
        crearElemento('dl', { clase: 'datos' }, filas.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })])),
        crearElemento('p', { clase: 'nota', texto: 'Manda el primero de arriba con valor propio: lista → hospital → especialidad → fábrica. Sin ajustes por persona.' }),
      ]);
    }

    // Lo que rige en la lista abierta (hoy) o, gestionando el hospital, lo del hospital con su fábrica y su impacto (§5.1).
    function crearValor(definicion, lugar, valores, enHospital) {
      if (!enHospital) {
        const resuelto = A.resolverAjuste(definicion, valores, lugar);
        return [crearElemento('p', { clase: 'ajuste-valor' }, [
          crearElemento('span', { clase: 'ajuste-rotulo', texto: 'Rige: ' }), crearElemento('strong', { texto: A.formatearValor(definicion, resuelto.valor) }),
          crearElemento('span', { clase: 'ajuste-origen', texto: ` · ${A.describirOrigen(resuelto, ctx.obtenerNombresNivel())}` }),
        ])];
      }
      const resuelto = resolverEnHospital(definicion, valores);
      return [
        crearElemento('p', { clase: 'ajuste-valor' }, [
          crearElemento('span', { clase: 'ajuste-rotulo', texto: 'En el hospital: ' }), crearElemento('strong', { texto: A.formatearValor(definicion, resuelto.valor) }),
          crearElemento('span', { clase: 'ajuste-origen', texto: ` (${describirOrigenEnHospital(resuelto)})` }),
        ]),
        crearElemento('p', { clase: 'nota', texto: `De fábrica: ${A.formatearValor(definicion, definicion.fabrica)}.` }),
        crearElemento('p', { clase: 'nota', texto: calcularTextosImpacto(definicion, valores).resumen }),
      ];
    }

    function crearAcciones(definicion, lugar, valores, nivel) {
      const id = nivel === 'hospital' ? lugar.hospitalId : lugar.listaId;
      const propio = A.tieneValorPropio(valores, nivel, id, definicion.id);
      return crearElemento('div', { clase: 'acciones-bloque' }, [
        botonFila('pencil', 'Cambiar', { 'data-cambiar-ajuste': definicion.id }, definicion),
        propio && definicion.restablece !== false
          ? botonFila('rotate-ccw', 'Restablecer', { 'data-restablecer-ajuste': definicion.id }, definicion) : null,
      ]);
    }

    function crearAjuste(definicion, quien, lugar, valores) {
      const permiso = A.calcularPermisoCambio(definicion, quien);
      const enHospital = permiso.nivel === 'hospital';
      const hijos = [
        crearElemento('h3', { clase: 'ajuste-titulo', id: `ajuste-${definicion.id}` }, [
          crearElemento('span', { clase: 'ajuste-numero', texto: definicion.id }), ` ${definicion.titulo}`]),
        ...crearValor(definicion, lugar, valores, enHospital),
        definicion.nota ? crearElemento('p', { clase: 'nota', texto: definicion.nota }) : null,
        crearElemento('p', { clase: 'nota', texto: definicion.seUsaEn ? `En esta maqueta cambia: ${definicion.seUsaEn}.` : 'En esta maqueta solo se muestra: no cambia ninguna pantalla.' }),
        definicion.limite ? crearElemento('p', { clase: 'ajuste-limite' }, [crearElemento('strong', { texto: 'Límite de seguridad: ' }), definicion.limite.texto,
          crearBotonAyuda('limite', 'límite de seguridad')]) : null,
        crearDeDondeSale(definicion, lugar, valores),
      ];
      if (permiso.nivel && estaEditando(definicion, permiso.nivel)) hijos.push(crearFormAjuste(definicion, valores, permiso.nivel));
      // loop_035 (§2.4): «Equipo» no es una pantalla del administrador: solo se dice de quién es
      else if (definicion.cambiaEn === 'equipo' && esAdministrador()) hijos.push(crearElemento('p', { clase: 'nota', texto: A.MOTIVO_ES_DE_LA_LISTA }));
      else if (definicion.cambiaEn === 'equipo') {
        hijos.push(crearElemento('p', { clase: 'nota', texto: permiso.motivo }));
        hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [crearElemento('a', { clase: 'boton boton--secundario', href: '#equipo' }, [crearIcono('users'), 'Ir a Equipo'])]));
      }
      else if (permiso.nivel) hijos.push(crearAcciones(definicion, lugar, valores, permiso.nivel));
      else hijos.push(crearElemento('p', { clase: 'nota', texto: permiso.motivo }));
      return crearElemento('li', { clase: 'ajuste', 'data-ajuste': definicion.id }, hijos);
    }

    // ---------- Formulario de un ajuste: el control según su tipo ----------
    // loop_030 (§4.6): un número y un Sí/No van cortos (E1: los sigue «Por qué», a lo ancho); las listas de opciones, a lo ancho.
    function crearControl(definicion, resuelto) {
      const valor = estado.intento !== null ? estado.intento : A.convertirAEntrada(definicion, resuelto.valor);
      if (definicion.tipo === 'siNo') {
        return crearGrupoOpciones({ id: 'ajuste-valor', leyenda: 'Nuevo valor', tipo: 'radio', valor, opciones: [{ valor: 'si', texto: 'Sí' }, { valor: 'no', texto: 'No' }],
          ancho: 'medio' });
      }
      if (definicion.tipo === 'opcion') {
        // loop_034 (E25, D-125): las opciones del ajuste son dato: pocas, botones; muchas, desplegable
        return I.crearEleccion({ id: 'ajuste-valor', leyenda: 'Nuevo valor', valor, ancho: 'completo', vacio: 'Elija el valor',
          opciones: Object.entries(definicion.opciones).map(([clave, texto]) => ({ valor: clave, texto })) });
      }
      if (definicion.tipo === 'conjunto') {
        return crearGrupoOpciones({ id: 'ajuste-valor', leyenda: 'Nuevo valor (marque todos los que van)', tipo: 'checkbox', ancho: 'completo',
          opciones: Object.entries(definicion.opciones).map(([clave, texto]) => ({ valor: clave, texto, marcada: valor.includes(clave) })) });
      }
      const unidades = { dias: 'En días', meses: 'En meses', hora: 'Hora en punto, de 0 a 23' };
      // Paso 3b (regla de los 3 renglones): su error no cabe en un sexto; corto, y sigue siendo E1
      return crearCampo({ id: 'ajuste-valor', etiqueta: 'Nuevo valor', valor, pista: unidades[definicion.tipo], atributos: { inputmode: 'numeric' }, ancho: 'corto' });
    }

    // Encabezado del formulario y, en el hospital, el aviso de impacto antes de guardar (§5.2; P-4: sin diálogo).
    function crearEncabezadoForm(definicion, valores, nivel) {
      if (nivel !== 'hospital') {
        const resuelto = A.resolverAjuste(definicion, valores, ctx.obtenerLugar());
        return [crearElemento('p', { clase: 'texto-bloque', texto: `Se cambia en la lista «${ctx.obtenerDefinicionLista().nombre}». Hoy rige ${A.formatearValor(definicion, resuelto.valor)}.` })];
      }
      const resuelto = resolverEnHospital(definicion, valores);
      const impacto = calcularTextosImpacto(definicion, valores);
      return [
        crearElemento('p', { clase: 'texto-bloque', texto: `Se cambia en el hospital «${ctx.obtenerHospital().nombre}». Hoy el hospital tiene ${A.formatearValor(definicion, resuelto.valor)} (${describirOrigenEnHospital(resuelto)}).` }),
        crearAvisoInfo([crearElemento('strong', { texto: impacto.aviso }), impacto.noCambian ? ` ${impacto.noCambian}` : null], { id: 'ajuste-impacto' }),
      ];
    }

    function crearFormAjuste(definicion, valores, nivel) {
      const resuelto = resolverEnNivel(definicion, valores, nivel);
      return crearElemento('form', { id: 'form-ajuste', clase: 'formulario-ficha', novalidate: true, 'aria-label': `Cambiar ${definicion.id}: ${definicion.titulo}` }, [
        ...crearEncabezadoForm(definicion, valores, nivel),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearControl(definicion, resuelto),
          crearCampo({ id: 'ajuste-porque', etiqueta: 'Por qué', tipo: 'textarea', opcional: true, pista: 'Queda en «Cambios de ajustes».', ancho: 'completo' }),
        ]),
        estado.frenado ? crearElemento('div', { clase: 'aviso aviso--falta', role: 'alert', id: 'ajuste-frenado' }, [I.crearIconoEstado('falta', 20), crearElemento('p', {}, [
          crearElemento('strong', { texto: 'Se frenó: no pasa el límite de seguridad. ' }), estado.frenado, ' Quedó anotado en «Cambios de ajustes» y el valor no cambió.'])]) : null,
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-ajuste': definicion.id, texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'save', texto: 'Guardar el cambio', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    // Aviso de arriba (§5.1): quien administra el hospital lee cuántos se cambian ahí; los demás, el de la lista.
    // loop_035 (§3.2; D-113 (2)): con la lista bajo el hospital, el titular cambia solo lo que es de la lista.
    function crearAvisoAjustes(quien) {
      const delHospital = D.CATALOGO_AJUSTES.filter((d) => d.niveles.includes('hospital'));
      if (A.calcularPermisoCambio(delHospital[0], quien).nivel === 'hospital') {
        return crearAvisoInfo([crearElemento('strong', { texto: `${D.CATALOGO_AJUSTES.length} ajustes; ${delHospital.length} se cambian en el hospital «${ctx.obtenerHospital().nombre}». ` }),
          'Cada uno dice el valor del hospital, el de fábrica y cuántas listas lo heredan. Lo de cada lista lo cambia su tratante titular.',
          crearBotonAyuda('herencia', 'de dónde sale cada valor')]);
      }
      const permisoLista = A.calcularPermisoCambio(D.CATALOGO_AJUSTES.find((d) => d.niveles.includes('lista') && !d.cambiaEn), quien);
      let quienCambia = permisoLista.motivo;
      if (quien.listaBajoHospital && !quien.soloMirar && (quien.esTitular || quien.esResponsable)) {
        quienCambia = `Usted puede cambiar lo que es solo de la lista; lo demás lo fija ${ctx.obtenerHospital().nombre}.`;
      } else if (permisoLista.nivel) {
        quienCambia = `Usted puede cambiar lo que es de la lista${quien.hospitalAdopto ? '' : ' y, como este hospital no adoptó QUIRO, también lo del hospital (D-56)'}.`;
      }
      return crearAvisoInfo([crearElemento('strong', { texto: `${D.CATALOGO_AJUSTES.length} ajustes de la lista «${ctx.obtenerDefinicionLista().nombre}». ` }),
        'Cada uno dice el valor que rige y de dónde sale. ', quienCambia, crearBotonAyuda('herencia', 'de dónde sale cada valor')]);
    }

    function crearVistaAjustes() {
      const quien = obtenerQuienAjustes();
      const lugar = ctx.obtenerLugar();
      const valores = ctx.obtenerValoresAjustes();
      const pasos = Object.entries(D.PASOS_AJUSTES).map(([paso, titulo]) => {
        const delPaso = D.CATALOGO_AJUSTES.filter((d) => d.paso === paso);
        if (delPaso.length === 0) return null;
        return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': `ajustes-paso-${paso}` }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: `ajustes-paso-${paso}`, texto: titulo }),
          crearElemento('ul', { clase: 'ajustes' }, delPaso.map((d) => crearAjuste(d, quien, lugar, valores))),
        ]);
      }).filter(Boolean);
      return [crearAvisoAjustes(quien), ...pasos].filter(Boolean);
    }

    // ---------- Cambios de ajustes (no se borra ni se edita) y «¿Qué valor regía el …?» ----------
    function crearConsulta() {
      const opciones = D.CATALOGO_AJUSTES.map((d) => crearElemento('option', { value: d.id, texto: `${d.id} · ${d.titulo}` }));
      const c = estado.consulta;
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'regia-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'regia-titulo', texto: '¿Qué valor regía el …?' }),
        crearElemento('form', { id: 'form-regia', clase: 'formulario-ficha', novalidate: true, 'aria-labelledby': 'regia-titulo' }, [
          crearElemento('div', { clase: 'rejilla-campos' }, [
            // loop_030 (§4.6): 4 · 8; en compacto, «Día» entero (a medias dejaría medio renglón vacío antes de «Ajuste»)
            crearCampo({ id: 'regia-fecha', etiqueta: 'Día', tipo: 'date', valor: c ? c.fecha : ctx.aTexto(HOY), atributos: { max: ctx.aTexto(HOY) },
              ancho: 'medio', enCompacto: 'entero' }),
            crearCampo({ id: 'regia-ajuste', etiqueta: 'Ajuste', tipo: 'select', valor: c ? c.ajusteId : '', opcionesSelect: [crearElemento('option', { value: '', texto: 'Elija un ajuste' }), ...opciones],
              ancho: 'amplio' }),
          ]),
          crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'search', texto: 'Consultar', clase: 'boton--principal', atributos: { type: 'submit' } })]),
        ]),
        crearElemento('p', { clase: 'regia-resultado', id: 'regia-resultado', role: 'status', texto: c && c.texto ? c.texto : '' }),
      ]);
    }

    function crearCambio(c) {
      const definicion = buscarDefinicion(c.ajusteId);
      const antesDespues = A.describirAntesDespues(definicion, c);
      // loop_033 (D-135, §8.2): el frenado ya dice su límite en la línea 2 («No se aplicó: …»); la 3 no lo repite, y el
      // separador «·» evita encadenar dos «:»
      const frenado = c.resultado === 'frenado';
      const resultado = frenado ? 'Frenado por un límite de seguridad' : 'Aplicado';
      return crearElemento('li', { clase: `historial-entrada cambio-ajuste${frenado ? ' cambio-ajuste--frenado' : ''}` }, [
        crearElemento('p', { clase: 'historial-que' }, [crearElemento('strong', { texto: `${c.ajusteId} · ${definicion.titulo}` })]),
        crearElemento('p', { clase: 'historial-que', texto: `${describirNivelDe(c)}${frenado ? ' · ' : ': '}${antesDespues}${c.tipo === 'restablecimiento' ? ' (ahora hereda)' : ''}` }),
        crearElemento('p', { clase: 'historial-que' }, [`${A.TIPOS_CAMBIO[c.tipo]} · `, frenado ? crearElemento('strong', { texto: resultado }) : resultado]),
        c.porque ? crearElemento('p', { clase: 'historial-que', texto: `Por qué: ${c.porque}` }) : null,
        crearElemento('p', { clase: 'historial-firma', texto: ctx.describirFirma(c) }),
      ]);
    }

    function crearVistaCambios() {
      const quien = ctx.obtenerQuien();
      if (!A.puedeVerCambios(quien)) {
        return [crearAvisoInfo([crearElemento('strong', { texto: 'Los cambios de ajustes los ve el tratante titular de la lista' }),
          ` (${ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId)}), y quien la lleva si es autogestionada; además, quien administra cada nivel. Para probarlo, cambie «Ver como» a Tratante.`,
          crearBotonAyuda('cambiosAjustes', 'cambios de ajustes')])];
      }
      // P-3: quien administra el hospital ve solo los del hospital (quien administra cada nivel, para su nivel).
      const delHospital = esAdministrador();
      const lugar = delHospital ? { hospitalId: ctx.obtenerLugar().hospitalId } : ctx.obtenerLugar();
      const cambios = A.listarCambiosDelLugar(ctx.registroCompleto.cambiosAjustes, lugar);
      const aviso = delHospital
        ? crearAvisoInfo([crearElemento('strong', { texto: 'Cambios de ajustes del hospital. ' }),
          `Están los cambios del hospital «${ctx.obtenerHospital().nombre}», también los frenados por un límite de seguridad: cada cambio afecta a las listas que heredan ese ajuste. No se borra ni se edita: si un cambio estuvo mal, se corrige con otro cambio.`,
          crearBotonAyuda('cambiosAjustes', 'cambios de ajustes')])
        : crearAvisoInfo([crearElemento('strong', { texto: 'No se borra ni se edita. ' }),
          'Están los cambios de esta lista, de su hospital y de su especialidad: un cambio en el hospital afecta a todas las listas que heredan de él. Si un cambio estuvo mal, se corrige con otro cambio.',
          crearBotonAyuda('cambiosAjustes', 'cambios de ajustes')]);
      return [
        aviso,
        crearConsulta(),
        crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'cambios-titulo' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'cambios-titulo', tabindex: '-1',
            texto: `${delHospital ? 'Cambios de ajustes del hospital' : 'Cambios de ajustes'} (${cambios.length})` }),
          cambios.length ? crearElemento('ol', { clase: 'historial', 'aria-labelledby': 'cambios-titulo' }, cambios.map(crearCambio))
            : crearElemento('p', { clase: 'texto-bloque', texto: delHospital ? 'Todavía no hay cambios del hospital.' : 'Todavía no hay cambios.' }),
        ]),
      ].filter(Boolean);
    }

    // ---------- Preguntas para la prueba (decisiones 11 y 12): no son ajustes ----------
    function describirValorDe(pregunta) {
      if (!pregunta.valorDe) return '';
      const valor = ctx.AJ[pregunta.valorDe];
      return ` En esta maqueta: ${valor} ${valor === 1 && pregunta.unidad === 'meses' ? 'mes' : valor === 1 ? 'día' : pregunta.unidad}.`;
    }

    function crearPregunta(p, encabezado) {
      return crearElemento('li', { clase: 'ajuste pregunta' }, [
        crearElemento('h3', { clase: 'ajuste-titulo' }, [crearElemento('span', { clase: 'ajuste-numero', texto: encabezado }), ` ${p.titulo}`]),
        p.valorPrueba ? crearElemento('p', { clase: 'ajuste-valor' }, [crearElemento('span', { clase: 'ajuste-rotulo', texto: 'Valor de prueba: ' }), `${p.valorPrueba}${describirValorDe(p)}`]) : null,
        crearElemento('p', { clase: 'pregunta-texto' }, [crearElemento('span', { clase: 'ajuste-rotulo', texto: `Pregunta (caso no claro ${p.caso}): ` }), `«${p.pregunta}»`]),
        p.respuesta ? crearElemento('p', { clase: 'nota', texto: p.respuesta }) : null,
      ]);
    }

    function crearVistaPreguntas() {
      const preguntas = D.PREGUNTAS_PARA_LA_PRUEBA;
      return [
        crearAvisoInfo([crearElemento('strong', { texto: 'Lo que nadie sabe si cambia no es un ajuste: ' }),
          'se prueba con un valor y se pregunta. No tiene control para cambiarlo. Las preguntas son las exactas del catálogo de ajustes.', crearBotonAyuda('preguntas', 'preguntas para la prueba')]),
        crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'preguntas-no-se-sabe' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'preguntas-no-se-sabe', tabindex: '-1', texto: `Lo que no se sabe (${preguntas.noSeSabe.length})` }),
          crearElemento('ul', { clase: 'ajustes' }, preguntas.noSeSabe.map((p) => crearPregunta(p, p.id))),
        ]),
        crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'preguntas-casos' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'preguntas-casos', texto: `Otros casos abiertos (${preguntas.casosAbiertos.length})` }),
          crearElemento('ul', { clase: 'ajustes' }, preguntas.casosAbiertos.map((p) => crearPregunta(p, `Caso ${p.caso}`))),
        ]),
      ];
    }

    function pintar(enfocar) {
      const desplazamiento = $('ajustes-cuerpo').scrollTop;
      // Un segmento que el papel de ahora no tiene (dejó de ser administrador con el formato abierto) vuelve a los ajustes
      if (!Object.hasOwn(obtenerSegmentos(), estado.ver)) estado.ver = 'ajustes';
      pintarBanda();
      const contenido = { ajustes: crearVistaAjustes, tablas: ctx.tablas.crearVista, formato: ctx.formatoImpresion.crearVista, cambios: crearVistaCambios,
        preguntas: crearVistaPreguntas }[estado.ver]();
      $('ajustes-cuerpo').replaceChildren(...contenido);
      $('ajustes-cuerpo').scrollTop = desplazamiento;
      if (enfocar) {
        const destino = document.querySelector(enfocar);
        if (destino) destino.focus();
      }
    }

    // ---------- Acciones ----------
    function elegirVista(ver) {
      if (!Object.hasOwn(obtenerSegmentos(), ver)) return;
      Object.assign(estado, { ver, editando: null, frenado: null, intento: null });
      $('ajustes-cuerpo').scrollTop = 0;
      pintar(`[data-ajustes-ver="${ver}"]`);
    }

    // El nivel del formulario sale del permiso de ese momento (lista u hospital); sin permiso no se abre.
    function empezarCambio(id) {
      const definicion = buscarDefinicion(id);
      const nivel = definicion ? A.calcularPermisoCambio(definicion, obtenerQuienAjustes()).nivel : null;
      if (!nivel) return;
      Object.assign(estado, { editando: { id, nivel }, frenado: null, intento: null });
      pintar();
      const control = document.querySelector('#form-ajuste input, #form-ajuste select');
      if (control) control.focus();
      $('form-ajuste').scrollIntoView({ block: 'nearest' });
    }

    function leerEntrada(definicion) {
      if (definicion.tipo === 'siNo') return I.leerOpcionElegida('ajuste-valor');
      if (definicion.tipo === 'opcion') return I.leerEleccion('ajuste-valor');
      if (definicion.tipo === 'conjunto') return Array.from(document.querySelectorAll('#ajuste-valor input:checked')).map((c) => c.value);
      return $('ajuste-valor').value;
    }

    // §5.3: una sola regla de quién firma (ctx.tablas.crearFirma: la persona; loop_035, también quien administra el hospital).
    function crearEntrada(definicion, nivel, datos) {
      const firma = ctx.tablas.crearFirma();
      const lista = ctx.obtenerDefinicionLista();
      const donde = nivel === 'hospital'
        ? { nivel, nivelId: lista.hospitalId, nivelNombre: ctx.obtenerHospital().nombre }
        : { nivel: 'lista', nivelId: lista.id, nivelNombre: lista.nombre };
      return A.crearEntradaCambio(Object.assign({ definicion, firma: { papel: firma.papel, nombre: firma.nombre }, cuando: firma.cuando }, donde, datos));
    }

    // ---------- loop_033 (D-126, F11 y F12): validadores sin efectos (leen la pantalla; no pintan ni enfocan) ----------
    // F11: el error del valor, incluido «Es el valor que ya tiene…». El frenado no es error de campo: es un aviso (§2.5).
    function validarFormAjuste() {
      const definicion = buscarDefinicion(estado.editando.id);
      const nivel = estado.editando.nivel;
      const resuelto = resolverEnNivel(definicion, ctx.obtenerValoresAjustes(), nivel);
      const revision = A.validarCambio(definicion, leerEntrada(definicion));
      let error = revision.error || null;
      if (!error && !revision.frenado && JSON.stringify(revision.valor) === JSON.stringify(resuelto.valor) && resuelto.nivel === nivel) {
        error = `Es el valor que ya tiene ${nivel === 'hospital' ? 'el hospital' : 'la lista'}: cámbielo o cancele.`;
      }
      return { ids: { valor: 'ajuste-valor' }, errores: error ? { valor: error } : {}, definicion, nivel, resuelto, revision };
    }

    function validarFormRegia() {
      const errores = {};
      if (!ctx.leerFecha($('regia-fecha').value)) errores.fecha = 'Elija el día que quiere consultar.';
      if (!buscarDefinicion($('regia-ajuste').value)) errores.ajuste = 'Elija el ajuste.';
      return { ids: { fecha: 'regia-fecha', ajuste: 'regia-ajuste' }, errores };
    }

    const VALIDADORES = Object.freeze({ 'form-ajuste': validarFormAjuste, 'form-regia': validarFormRegia });

    function guardarCambio() {
      const { errores, definicion, nivel, resuelto, revision } = validarFormAjuste();
      const enHospital = nivel === 'hospital';
      const porque = $('ajuste-porque').value.trim();
      mostrarErrorCampo('ajuste-valor', errores.valor || null);
      if (errores.valor) {
        $('ajuste-valor').focus();
        return;
      }
      const intento = revision.frenado ? null : revision.valor;
      if (revision.frenado) {
        ctx.registrarCambioAjuste(crearEntrada(definicion, nivel, { valorAnterior: resuelto.valor, valorNuevo: leerValorIntentado(definicion),
          tipo: 'cambio', resultado: 'frenado', motivoFreno: definicion.limite.texto, porque }));
        Object.assign(estado, { frenado: definicion.limite.texto, intento: leerEntrada(definicion) });
        ctx.guardarRegistro();
        // El aviso del formulario es role="alert": no hace falta además el aviso breve.
        pintar('#ajuste-frenado');
        $('ajuste-porque').value = porque;
        return;
      }
      ctx.registrarCambioAjuste(crearEntrada(definicion, nivel, { valorAnterior: resuelto.valor, valorNuevo: intento, tipo: 'cambio', resultado: 'aplicado', porque }));
      Object.assign(estado, { editando: null, frenado: null, intento: null });
      ctx.guardarRegistro();
      ctx.repintarTodo();
      $(`ajuste-${definicion.id}`).setAttribute('tabindex', '-1');
      $(`ajuste-${definicion.id}`).focus();
      ctx.mostrarAvisoBreve(enHospital
        ? `El hospital tiene ahora ${A.formatearValor(definicion, intento)} en ${definicion.id}. ${calcularTextosImpacto(definicion, ctx.obtenerValoresAjustes()).resumen}`
        : `Ahora rige ${A.formatearValor(definicion, intento)} en esta lista (${definicion.id}).`);
    }

    // Lo que se intentó, tal como se escribió, para anotarlo aunque lo frene el límite.
    function leerValorIntentado(definicion) {
      const entrada = leerEntrada(definicion);
      if (definicion.tipo === 'conjunto') return entrada;
      if (definicion.tipo === 'siNo') return entrada === 'si';
      return /^\d+$/.test(String(entrada).trim()) ? Number(entrada) : entrada;
    }

    // §4.2: restablecer en el hospital dice qué queda en cada servicio de sus listas y a cuáles afecta.
    function pedirRestablecerHospital(definicion) {
      const valores = ctx.obtenerValoresAjustes();
      const lugar = ctx.obtenerLugar();
      const servicios = ctx.listarDefiniciones().filter((l) => l.hospitalId === lugar.hospitalId).map((l) => l.especialidadId);
      const resultados = A.describirRestablecerHospital(definicion, valores, lugar.hospitalId, servicios);
      const quedara = A.describirQuedara(definicion, resultados, D.ESPECIALIDADES);
      const antes = resolverEnHospital(definicion, valores);
      const impacto = calcularTextosImpacto(definicion, valores);
      // Lo que queda en el servicio de la lista abierta (si no tiene, el primero): es el «después» que se anota.
      const despues = resultados.find((r) => r.especialidadId === lugar.especialidadId) || resultados[0];
      ctx.pedirConfirmacion({
        titulo: `¿Restablecer ${definicion.id} en el hospital?`,
        texto: `El hospital deja de tener valor propio y vuelve a heredar. Quedará ${quedara}. ${impacto.aviso}`,
        detalle: [`${definicion.id} · ${definicion.titulo}`, `Hoy en el hospital: ${A.formatearValor(definicion, antes.valor)} (propio del hospital)`,
          `Quedará: ${quedara}`, impacto.noCambian || null, 'No se borra nada: queda en «Cambios de ajustes».'].filter(Boolean),
        accion: 'Restablecer',
        alConfirmar: () => {
          ctx.registrarCambioAjuste(crearEntrada(definicion, 'hospital', { valorAnterior: antes.valor, valorNuevo: despues.valor, tipo: 'restablecimiento', resultado: 'aplicado' }));
          ctx.guardarRegistro();
          ctx.repintarTodo();
          ctx.mostrarAvisoBreve(`${definicion.id} volvió a heredar en el hospital: rige ${quedara}.`);
          const titulo = $(`ajuste-${definicion.id}`);
          titulo.setAttribute('tabindex', '-1');
          return titulo;
        },
      });
    }

    // Como empezarCambio: el nivel sale del permiso del momento; sin permiso no se hace nada, y sin valor propio en ese
    // nivel (un botón que no dibujó la vista) se avisa en vez de lanzar (loop_032 Q4-3).
    function pedirRestablecer(id) {
      const definicion = buscarDefinicion(id);
      const nivel = definicion ? A.calcularPermisoCambio(definicion, obtenerQuienAjustes()).nivel : null;
      if (!nivel) return;
      const valores = ctx.obtenerValoresAjustes();
      const lugar = ctx.obtenerLugar();
      if (!A.tieneValorPropio(valores, nivel, nivel === 'hospital' ? lugar.hospitalId : lugar.listaId, definicion.id)) {
        ctx.mostrarAvisoBreve(`${definicion.id} no tiene valor propio en ${nivel === 'hospital' ? 'el hospital' : 'la lista'}: no hay nada que restablecer.`);
        return;
      }
      if (nivel === 'hospital') {
        pedirRestablecerHospital(definicion);
        return;
      }
      const antes = A.resolverAjuste(definicion, valores, lugar);
      const despues = A.describirRestablecer(definicion, valores, lugar, 'lista');
      const origen = A.describirOrigen(despues, ctx.obtenerNombresNivel()).toLowerCase();
      ctx.pedirConfirmacion({
        titulo: `¿Restablecer ${definicion.id}?`,
        texto: `La lista deja de tener valor propio y vuelve a heredar. Quedará ${A.formatearValor(definicion, despues.valor)} (${origen}).`,
        detalle: [`${definicion.id} · ${definicion.titulo}`, `Hoy: ${A.formatearValor(definicion, antes.valor)} (de la lista)`,
          `Quedará: ${A.formatearValor(definicion, despues.valor)} (${origen})`, 'No se borra nada: queda en «Cambios de ajustes».'],
        accion: 'Restablecer',
        alConfirmar: () => {
          ctx.registrarCambioAjuste(crearEntrada(definicion, 'lista', { valorAnterior: antes.valor, valorNuevo: despues.valor, tipo: 'restablecimiento', resultado: 'aplicado' }));
          ctx.guardarRegistro();
          ctx.repintarTodo();
          ctx.mostrarAvisoBreve(`${definicion.id} volvió a heredar: rige ${A.formatearValor(definicion, despues.valor)}.`);
          const titulo = $(`ajuste-${definicion.id}`);
          titulo.setAttribute('tabindex', '-1');
          return titulo;
        },
      });
    }

    function consultarRegia() {
      const fechaTexto = $('regia-fecha').value;
      const ajusteId = $('regia-ajuste').value;
      const fecha = ctx.leerFecha(fechaTexto);
      const { errores } = validarFormRegia();
      mostrarErrorCampo('regia-fecha', errores.fecha || null);
      mostrarErrorCampo('regia-ajuste', errores.ajuste || null);
      if (errores.fecha || errores.ajuste) {
        $(errores.fecha ? 'regia-fecha' : 'regia-ajuste').focus();
        return;
      }
      const definicion = buscarDefinicion(ajusteId);
      const r = A.calcularValorQueRegia(definicion, ctx.registroCompleto.cambiosAjustes, ctx.obtenerLugar(), fecha);
      const texto = `El ${ctx.describirFecha(fechaTexto)}, en esta lista, regía ${A.formatearValor(definicion, r.valor)} para ${definicion.id} (${A.describirOrigen(r, ctx.obtenerNombresNivel()).toLowerCase()}).`;
      estado.consulta = { fecha: fechaTexto, ajusteId, texto };
      $('regia-resultado').textContent = texto;
    }

    function aplicarAtajo(ver, ajusteId) {
      if (ver && Object.hasOwn(VISTAS, ver)) elegirVista(ver);
      const definicion = ajusteId ? buscarDefinicion(ajusteId) : null;
      if (definicion && estado.ver === 'ajustes') empezarCambio(ajusteId); // sin permiso no se abre (empezarCambio)
    }

    function conectarEventos() {
      const pantalla = $('pantalla-ajustes');
      pantalla.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button');
        if (!objetivo || objetivo.disabled) return;
        if (objetivo.dataset.ajustesVer) elegirVista(objetivo.dataset.ajustesVer);
        else if (objetivo.dataset.cambiarAjuste) empezarCambio(objetivo.dataset.cambiarAjuste);
        else if (objetivo.dataset.restablecerAjuste) pedirRestablecer(objetivo.dataset.restablecerAjuste);
        else if (objetivo.dataset.cancelarAjuste) {
          const id = objetivo.dataset.cancelarAjuste;
          Object.assign(estado, { editando: null, frenado: null, intento: null });
          pintar(`[data-cambiar-ajuste="${id}"]`);
        }
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-ajuste') guardarCambio();
        if (evento.target.id === 'form-regia') consultarRegia();
      });
      // loop_033 (D-126): un error ya mostrado se borra en cuanto el campo vale (opciones y fechas: también «change»)
      pantalla.addEventListener('change', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
        I.atenderCorreccion(evento, VALIDADORES);
      });
    }

    const reiniciar = () => Object.assign(estado, { editando: null, frenado: null, consulta: null, intento: null });

    return Object.freeze({ pintar, conectarEventos, aplicarAtajo, reiniciar, validadores: VALIDADORES });
  }

  raiz.QuiroVistaAjustes = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
