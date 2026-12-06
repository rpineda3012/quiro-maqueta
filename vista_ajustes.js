'use strict';
// Página «Ajustes» (decisiones 8 a 12 de loop_018; catálogo de ajustes; D-55, D-56): los 22 casos «se debe» y «se
// puede», por paso, cada uno con el valor que rige en la lista abierta y de dónde sale; «Cambiar» en el nivel que la
// persona puede tocar y «Restablecer» (dice antes qué valor quedará); un intento fuera de un límite de seguridad se
// frena y se anota. «Cambios de ajustes» (no se borra ni se edita) con «¿Qué valor regía el …?», y las «Preguntas
// para la prueba»: lo que no se sabe no es ajuste. loop_022: el segmento «Tablas de referencia» lo dibuja vista_tablas.js
// (ctx.tablas), que atiende sus propios eventos.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAjustes).

(function iniciarVistaAjustes(raiz) {
  const VISTAS = Object.freeze({ ajustes: 'Ajustes de la lista', tablas: 'Tablas de referencia', cambios: 'Cambios de ajustes', preguntas: 'Preguntas para la prueba' });

  function crear(ctx) {
    const { D, A, I, HOY, $ } = ctx;
    const { crearElemento, crearCampo, crearGrupoOpciones, crearBotonAyuda, crearIcono, crearBotonIconoTexto, mostrarErrorCampo } = I;
    // intento: lo que se escribió en el formulario, para no perderlo cuando un límite lo frena.
    const estado = { ver: 'ajustes', editando: null, frenado: null, consulta: null, intento: null };

    const buscarDefinicion = (id) => D.CATALOGO_AJUSTES.find((d) => d.id === id) || null;
    const crearAvisoInfo = (hijos, extra) => crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}),
      [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    // Acciones de cada ajuste (filas 102 y 103 de §7): ícono y texto corto, con el ajuste en texto oculto.
    const botonFila = (icono, texto, atributos, definicion) => crearBotonIconoTexto({ icono, texto, clase: 'boton--fila', atributos,
      textoOculto: ` ${definicion.id}: ${definicion.titulo}` });
    const describirNivelDe = (c) => `${A.NOMBRES_NIVEL[c.nivel]} «${c.nivelNombre}»`;

    // ---------- Banda: título y qué se ve ----------
    function pintarBanda() {
      $('banda-ajustes').replaceChildren(
        crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
          crearElemento('h1', { id: 'titulo-ajustes', tabindex: '-1' }, ['Ajustes', crearBotonAyuda('ajustes', 'ajustes de la lista')]),
          crearElemento('div', { clase: 'segmentado', role: 'group', 'aria-label': 'Qué ver', id: 'ajustes-ver' }, Object.entries(VISTAS).map(([clave, texto]) =>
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

    function crearAjuste(definicion, quien, lugar, valores) {
      const resuelto = A.resolverAjuste(definicion, valores, lugar);
      const permiso = A.calcularPermisoCambio(definicion, quien);
      const propioEnLista = A.tieneValorPropio(valores, 'lista', lugar.listaId, definicion.id);
      const hijos = [
        crearElemento('h3', { clase: 'ajuste-titulo', id: `ajuste-${definicion.id}` }, [
          crearElemento('span', { clase: 'ajuste-numero', texto: definicion.id }), ` ${definicion.titulo}`]),
        crearElemento('p', { clase: 'ajuste-valor' }, [
          crearElemento('span', { clase: 'ajuste-rotulo', texto: 'Rige: ' }), crearElemento('strong', { texto: A.formatearValor(definicion, resuelto.valor) }),
          crearElemento('span', { clase: 'ajuste-origen', texto: ` · ${A.describirOrigen(resuelto, ctx.obtenerNombresNivel())}` }),
        ]),
        definicion.nota ? crearElemento('p', { clase: 'nota', texto: definicion.nota }) : null,
        crearElemento('p', { clase: 'nota', texto: definicion.seUsaEn ? `En esta maqueta cambia: ${definicion.seUsaEn}.` : 'En esta maqueta solo se muestra: no cambia ninguna pantalla.' }),
        definicion.limite ? crearElemento('p', { clase: 'ajuste-limite' }, [crearElemento('strong', { texto: 'Límite de seguridad: ' }), definicion.limite.texto,
          crearBotonAyuda('limite', 'límite de seguridad')]) : null,
        crearDeDondeSale(definicion, lugar, valores),
      ];
      if (estado.editando === definicion.id && permiso.nivel) hijos.push(crearFormAjuste(definicion, resuelto));
      else if (definicion.cambiaEn === 'equipo') {
        hijos.push(crearElemento('p', { clase: 'nota', texto: permiso.motivo }));
        hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [crearElemento('a', { clase: 'boton boton--secundario', href: '#equipo' }, [crearIcono('users'), 'Ir a Equipo'])]));
      }
      else if (permiso.nivel) {
        hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [
          botonFila('pencil', 'Cambiar', { 'data-cambiar-ajuste': definicion.id }, definicion),
          propioEnLista && definicion.restablece !== false
            ? botonFila('rotate-ccw', 'Restablecer', { 'data-restablecer-ajuste': definicion.id }, definicion) : null,
        ]));
      } else hijos.push(crearElemento('p', { clase: 'nota', texto: permiso.motivo }));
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
        return crearGrupoOpciones({ id: 'ajuste-valor', leyenda: 'Nuevo valor', tipo: 'radio', valor, ancho: 'completo',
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

    function crearFormAjuste(definicion, resuelto) {
      return crearElemento('form', { id: 'form-ajuste', clase: 'formulario-ficha', novalidate: true, 'aria-label': `Cambiar ${definicion.id}: ${definicion.titulo}` }, [
        crearElemento('p', { clase: 'texto-bloque', texto: `Se cambia en la lista «${ctx.obtenerDefinicionLista().nombre}». Hoy rige ${A.formatearValor(definicion, resuelto.valor)}.` }),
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

    function crearVistaAjustes() {
      const quien = ctx.obtenerQuien();
      const lugar = ctx.obtenerLugar();
      const valores = ctx.obtenerValoresAjustes();
      const permisoLista = A.calcularPermisoCambio(D.CATALOGO_AJUSTES.find((d) => d.niveles.includes('lista') && !d.cambiaEn), quien);
      const quienCambia = permisoLista.nivel
        ? `Usted puede cambiar lo que es de la lista${ctx.obtenerHospital().adoptoQuiro ? '' : ' y, como este hospital no adoptó QUIRO, también lo del hospital (D-56)'}.`
        : permisoLista.motivo;
      const pasos = Object.entries(D.PASOS_AJUSTES).map(([paso, titulo]) => {
        const delPaso = D.CATALOGO_AJUSTES.filter((d) => d.paso === paso);
        if (delPaso.length === 0) return null;
        return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': `ajustes-paso-${paso}` }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: `ajustes-paso-${paso}`, texto: titulo }),
          crearElemento('ul', { clase: 'ajustes' }, delPaso.map((d) => crearAjuste(d, quien, lugar, valores))),
        ]);
      }).filter(Boolean);
      return [
        crearAvisoInfo([crearElemento('strong', { texto: `${D.CATALOGO_AJUSTES.length} ajustes de la lista «${ctx.obtenerDefinicionLista().nombre}». ` }),
          'Cada uno dice el valor que rige y de dónde sale. ', quienCambia, crearBotonAyuda('herencia', 'de dónde sale cada valor')]),
        ...pasos,
      ];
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
      const antesDespues = `${A.formatearValor(definicion, c.valorAnterior)} → ${A.formatearValor(definicion, c.valorNuevo)}`;
      const resultado = c.resultado === 'frenado' ? `Frenado por un límite de seguridad: ${c.motivoFreno}` : 'Aplicado';
      return crearElemento('li', { clase: `historial-entrada cambio-ajuste${c.resultado === 'frenado' ? ' cambio-ajuste--frenado' : ''}` }, [
        crearElemento('p', { clase: 'historial-que' }, [crearElemento('strong', { texto: `${c.ajusteId} · ${definicion.titulo}` })]),
        crearElemento('p', { clase: 'historial-que', texto: `${describirNivelDe(c)}: ${antesDespues}${c.tipo === 'restablecimiento' ? ' (ahora hereda)' : ''}` }),
        crearElemento('p', { clase: 'historial-que' }, [`${A.TIPOS_CAMBIO[c.tipo]} · `, c.resultado === 'frenado' ? crearElemento('strong', { texto: resultado }) : resultado]),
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
      const cambios = A.listarCambiosDelLugar(ctx.registroCompleto.cambiosAjustes, ctx.obtenerLugar());
      return [
        crearAvisoInfo([crearElemento('strong', { texto: 'No se borra ni se edita. ' }),
          'Están los cambios de esta lista, de su hospital y de su especialidad: un cambio en el hospital afecta a todas las listas que heredan de él. Si un cambio estuvo mal, se corrige con otro cambio.',
          crearBotonAyuda('cambiosAjustes', 'cambios de ajustes')]),
        crearConsulta(),
        crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'cambios-titulo' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'cambios-titulo', tabindex: '-1', texto: `Cambios de ajustes (${cambios.length})` }),
          cambios.length ? crearElemento('ol', { clase: 'historial', 'aria-labelledby': 'cambios-titulo' }, cambios.map(crearCambio))
            : crearElemento('p', { clase: 'texto-bloque', texto: 'Todavía no hay cambios.' }),
        ]),
      ];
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
      pintarBanda();
      const contenido = { ajustes: crearVistaAjustes, tablas: ctx.tablas.crearVista, cambios: crearVistaCambios, preguntas: crearVistaPreguntas }[estado.ver]();
      $('ajustes-cuerpo').replaceChildren(...contenido);
      $('ajustes-cuerpo').scrollTop = desplazamiento;
      if (enfocar) {
        const destino = document.querySelector(enfocar);
        if (destino) destino.focus();
      }
    }

    // ---------- Acciones ----------
    function elegirVista(ver) {
      if (!Object.hasOwn(VISTAS, ver)) return;
      Object.assign(estado, { ver, editando: null, frenado: null, intento: null });
      $('ajustes-cuerpo').scrollTop = 0;
      pintar(`[data-ajustes-ver="${ver}"]`);
    }

    function empezarCambio(id) {
      Object.assign(estado, { editando: id, frenado: null, intento: null });
      pintar();
      const control = document.querySelector('#form-ajuste input, #form-ajuste select');
      if (control) control.focus();
      $('form-ajuste').scrollIntoView({ block: 'nearest' });
    }

    function leerEntrada(definicion) {
      if (definicion.tipo === 'siNo' || definicion.tipo === 'opcion') return I.leerOpcionElegida('ajuste-valor');
      if (definicion.tipo === 'conjunto') return Array.from(document.querySelectorAll('#ajuste-valor input:checked')).map((c) => c.value);
      return $('ajuste-valor').value;
    }

    function crearEntrada(definicion, datos) {
      const persona = ctx.obtenerPersona();
      const lista = ctx.obtenerDefinicionLista();
      return A.crearEntradaCambio(Object.assign({
        definicion, nivel: 'lista', nivelId: lista.id, nivelNombre: lista.nombre,
        firma: { papel: persona.papel, nombre: persona.nombre }, cuando: ctx.R.convertirMomentoATexto(new Date()),
      }, datos));
    }

    function guardarCambio() {
      const definicion = buscarDefinicion(estado.editando);
      const resuelto = A.resolverAjuste(definicion, ctx.obtenerValoresAjustes(), ctx.obtenerLugar());
      const revision = A.validarCambio(definicion, leerEntrada(definicion));
      const porque = $('ajuste-porque').value.trim();
      mostrarErrorCampo('ajuste-valor', revision.error || null);
      if (revision.error) {
        $('ajuste-valor').focus();
        return;
      }
      const intento = revision.frenado ? null : revision.valor;
      if (revision.frenado) {
        ctx.registrarCambioAjuste(crearEntrada(definicion, { valorAnterior: resuelto.valor, valorNuevo: leerValorIntentado(definicion),
          tipo: 'cambio', resultado: 'frenado', motivoFreno: definicion.limite.texto, porque }));
        Object.assign(estado, { frenado: definicion.limite.texto, intento: leerEntrada(definicion) });
        ctx.guardarRegistro();
        // El aviso del formulario es role="alert": no hace falta además el aviso breve.
        pintar('#ajuste-frenado');
        $('ajuste-porque').value = porque;
        return;
      }
      if (JSON.stringify(intento) === JSON.stringify(resuelto.valor) && resuelto.nivel === 'lista') {
        mostrarErrorCampo('ajuste-valor', 'Es el valor que ya tiene la lista: cámbielo o cancele.');
        $('ajuste-valor').focus();
        return;
      }
      ctx.registrarCambioAjuste(crearEntrada(definicion, { valorAnterior: resuelto.valor, valorNuevo: intento, tipo: 'cambio', resultado: 'aplicado', porque }));
      Object.assign(estado, { editando: null, frenado: null, intento: null });
      ctx.guardarRegistro();
      ctx.repintarTodo();
      $(`ajuste-${definicion.id}`).setAttribute('tabindex', '-1');
      $(`ajuste-${definicion.id}`).focus();
      ctx.mostrarAvisoBreve(`Ahora rige ${A.formatearValor(definicion, intento)} en esta lista (${definicion.id}).`);
    }

    // Lo que se intentó, tal como se escribió, para anotarlo aunque lo frene el límite.
    function leerValorIntentado(definicion) {
      const entrada = leerEntrada(definicion);
      if (definicion.tipo === 'conjunto') return entrada;
      if (definicion.tipo === 'siNo') return entrada === 'si';
      return /^\d+$/.test(String(entrada).trim()) ? Number(entrada) : entrada;
    }

    function pedirRestablecer(id) {
      const definicion = buscarDefinicion(id);
      const valores = ctx.obtenerValoresAjustes();
      const lugar = ctx.obtenerLugar();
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
          ctx.registrarCambioAjuste(crearEntrada(definicion, { valorAnterior: antes.valor, valorNuevo: despues.valor, tipo: 'restablecimiento', resultado: 'aplicado' }));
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
      mostrarErrorCampo('regia-fecha', fecha ? null : 'Elija el día que quiere consultar.');
      mostrarErrorCampo('regia-ajuste', buscarDefinicion(ajusteId) ? null : 'Elija el ajuste.');
      if (!fecha || !buscarDefinicion(ajusteId)) {
        $(fecha ? 'regia-ajuste' : 'regia-fecha').focus();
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
      if (definicion && estado.ver === 'ajustes' && A.calcularPermisoCambio(definicion, ctx.obtenerQuien()).nivel) empezarCambio(ajusteId);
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
      pantalla.addEventListener('change', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
      });
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.type === 'date') I.pintarLecturaFecha(evento.target);
      });
    }

    const reiniciar = () => Object.assign(estado, { editando: null, frenado: null, consulta: null, intento: null });

    return Object.freeze({ pintar, conectarEventos, aplicarAtajo, reiniciar });
  }

  raiz.QuiroVistaAjustes = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
