'use strict';
// Piezas comunes de la interfaz de la maqueta: crear elementos, iconos, campos de formulario con sus
// errores, aviso breve (toast), fondo inerte, trampa de foco y el diálogo de confirmación.
// No guarda estado de la maqueta: lo que necesita (qué ayuda está abierta, dónde van los avisos) lo
// recibe al crearse. Se carga antes que las vistas y que app.js (globalThis.QuiroInterfaz).

(function iniciarInterfaz(raiz) {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SELECTOR_ENFOCABLES = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

  // opciones: { R (reglas.js), obtenerAyudaAbierta: () => tema | null, zonaAvisos: nodo, duracionAvisoMs }
  function crear(opciones) {
    // C (buscador_cie.js) es opcional: solo lo necesita el combobox.
    const { R, C, obtenerAyudaAbierta, zonaAvisos, duracionAvisoMs } = opciones;
    if (!R || typeof obtenerAyudaAbierta !== 'function' || !zonaAvisos || typeof duracionAvisoMs !== 'number') {
      throw new Error('La interfaz necesita las reglas, la ayuda abierta, la zona de avisos y la duración del aviso');
    }
    const $ = (id) => document.getElementById(id);

    // ---------- Elementos ----------
    function crearElemento(etiqueta, atributos, hijos) {
      const nodo = document.createElement(etiqueta);
      Object.entries(atributos || {}).forEach(([clave, valor]) => {
        if (valor === null || valor === undefined || valor === false) return;
        if (clave === 'texto') nodo.textContent = valor;
        else if (clave === 'clase') nodo.className = valor;
        else nodo.setAttribute(clave, valor === true ? '' : String(valor));
      });
      (hijos || []).forEach((hijo) => {
        if (hijo === null || hijo === undefined || hijo === false) return;
        nodo.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
      });
      return nodo;
    }

    function crearSvg(etiqueta, atributos) {
      const nodo = document.createElementNS(SVG_NS, etiqueta);
      Object.entries(atributos).forEach(([clave, valor]) => nodo.setAttribute(clave, String(valor)));
      return nodo;
    }

    // ---------- Íconos de línea y botones con ícono (loop_026, DISENO_ESCRITORIO.md §3 y §4) ----------
    // Los dibujos salen de iconos.js (Lucide 1.87.0) nodo por nodo; ningún texto se interpreta como HTML. El grosor del
    // trazo lo fija estilos.css en píxeles de pantalla: 2 px a 16, 1,5 px a 20 o más (clase icono--grande).
    const TAMANO_ICONO_GRANDE = 20;

    function crearIcono(nombre, tamano = 16) {
      const catalogo = raiz.QuiroIconos ? raiz.QuiroIconos.ICONOS : null;
      if (!catalogo) throw new Error('Falta iconos.js: debe cargarse antes que interfaz.js');
      if (!nombre || !Object.hasOwn(catalogo, nombre)) throw new Error(`Ícono desconocido: «${nombre}»`);
      const clase = tamano >= TAMANO_ICONO_GRANDE ? 'icono icono--grande' : 'icono';
      const svg = crearSvg('svg', {
        class: clase, width: tamano, height: tamano, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
      });
      catalogo[nombre].forEach(([etiqueta, atributos]) => svg.append(crearSvg(etiqueta, atributos)));
      return svg;
    }

    // Todo botón de acción: ícono de línea y su texto visible, que es su nombre accesible (D-77 enmendada; sin ayuda emergente).
    function crearBotonIconoTexto({ icono, texto, clase = 'boton--secundario', atributos = {}, textoOculto } = {}) {
      if (!icono || !texto) throw new Error('El botón con ícono y texto necesita su ícono y su texto');
      if (Object.hasOwn(atributos, 'aria-label') || Object.hasOwn(atributos, 'texto')) {
        throw new Error('El nombre del botón es su texto visible: no lleva aria-label ni texto en los atributos');
      }
      const propios = Object.assign({ type: 'button' }, atributos, { clase: `boton ${clase}` });
      return crearElemento('button', propios, [
        crearIcono(icono),
        texto,
        textoOculto ? crearElemento('span', { clase: 'visualmente-oculto', texto: textoOculto }) : null,
      ]);
    }

    // Excepción solo símbolo: únicamente «Más acciones» (⋮) de la fila; su nombre va en aria-label.
    function crearBotonIcono({ icono, nombre, clase, atributos = {} } = {}) {
      if (!icono || !nombre) throw new Error('El botón solo símbolo necesita su ícono y su nombre');
      const propios = Object.assign({ type: 'button' }, atributos, {
        clase: `boton boton-icono${clase ? ` ${clase}` : ''}`, 'aria-label': nombre,
      });
      return crearElemento('button', propios, [crearIcono(icono)]);
    }

    // Íconos del HTML fijo: <span data-icono-lucide="menu" data-icono-tamano="20" class="extra"> → su svg (con la clase extra).
    function pintarIconosEstaticos(contenedor) {
      contenedor.querySelectorAll('[data-icono-lucide]').forEach((marca) => {
        const tamano = Number(marca.getAttribute('data-icono-tamano')) || undefined;
        const svg = crearIcono(marca.getAttribute('data-icono-lucide'), tamano);
        if (marca.className) svg.setAttribute('class', `${svg.getAttribute('class')} ${marca.className}`);
        marca.replaceWith(svg);
      });
    }

    // ---------- Íconos de estado ----------
    // Los tres iconos fijos del MASTER: círculo con visto, triángulo con «!», cuadrado con equis.
    function crearIconoEstado(estado, tamano) {
      const clase = estado === 'vencido' ? 'falta' : estado;
      const svg = crearSvg('svg', {
        class: `icono-estado icono-estado--${clase}`,
        width: tamano || 16, height: tamano || 16, viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false',
      });
      if (clase === 'listo') {
        svg.append(crearSvg('circle', { class: 'icono-forma', cx: 8, cy: 8, r: 7.5 }));
        svg.append(crearSvg('path', { class: 'icono-signo', d: 'M4.6 8.2 L7 10.6 L11.4 5.8' }));
      } else if (clase === 'caduca') {
        svg.append(crearSvg('path', { class: 'icono-forma', d: 'M8 0.8 L15.4 14.6 H0.6 Z' }));
        svg.append(crearSvg('path', { class: 'icono-signo', d: 'M8 5.6 V9.6' }));
        svg.append(crearSvg('circle', { class: 'icono-punto', cx: 8, cy: 12.2, r: 1.1 }));
      } else {
        svg.append(crearSvg('rect', { class: 'icono-forma', x: 0.6, y: 0.6, width: 14.8, height: 14.8, rx: 2 }));
        svg.append(crearSvg('path', { class: 'icono-signo', d: 'M5 5 L11 11 M11 5 L5 11' }));
      }
      return svg;
    }

    function crearEtiquetaEstado(resultado) {
      const clase = resultado.estado === 'vencido' ? 'falta' : resultado.estado;
      return crearElemento('span', { clase: `etiqueta etiqueta--${clase}` },
        [crearIconoEstado(resultado.estado), resultado.palabra]);
    }

    function crearEtiqueta(estado, palabra) {
      return crearElemento('span', { clase: `etiqueta etiqueta--${estado}` }, [crearIconoEstado(estado), palabra]);
    }

    // Paso 3b de loop_027 (H3-5): una sola copia, la de reglas.js; las vistas la siguen pidiendo a la interfaz.
    const { capitalizar } = R;
    const oculto = (texto) => crearElemento('span', { clase: 'visualmente-oculto', texto });

    // loop_027 (§4.4): la alergia, en la fila, la ficha y la hoja impresa. El triángulo del MASTER va en rojo (lo pinta
    // .alergia en estilos.css: D-6, sin íconos nuevos) y siempre con la palabra «Alérgico a:», nunca solo el color.
    function crearLineaAlergia(texto, clase) {
      const alergias = String(texto === undefined || texto === null ? '' : texto).trim();
      if (!alergias) throw new Error('La línea de alergia necesita a qué es alérgico: pregunte antes con describirAlergias');
      return crearElemento('span', { clase: clase ? `alergia ${clase}` : 'alergia' },
        [crearIconoEstado('caduca'), crearElemento('strong', { texto: 'Alérgico a:' }), ' ', alergias]);
    }

    // Paso 3b (H-QA4-1): la cabecera fija de la ficha; sin alergia anotada la caja queda vacía y oculta.
    function pintarAlergiaCabecera(caja, paciente) {
      const hay = Boolean(R.describirAlergias(paciente));
      caja.replaceChildren(...(hay ? [crearLineaAlergia(paciente.alergias)] : []));
      caja.hidden = !hay;
    }

    // loop_029 (§4): la ÚNICA pieza que dibuja «cirugía · Lado: …» con las partes de R.describirCirugiaConLado. Todo va
    // como nodo de texto (A4). El lado en negrita (no solo color, WCAG 1.4.1); «sin anotar» en rojo si sigue en la lista
    // y neutro si el paciente está cerrado (D-L11: nada que gestionar).
    function crearCirugiaConLado(partes, { clase, cerrado } = {}) {
      if (!partes || typeof partes.cirugia !== 'string') throw new Error('crearCirugiaConLado necesita la cirugía (de R.describirCirugiaConLado)');
      let claseLado = 'lado-cirugia';
      if (partes.sinAnotar) claseLado += cerrado ? ' lado-cirugia--neutro' : ' lado-cirugia--sin-anotar';
      return crearElemento('span', { clase: clase ? `cirugia-con-lado ${clase}` : 'cirugia-con-lado' },
        partes.lado ? [partes.cirugia, ' · ', crearElemento('strong', { clase: claseLado, texto: partes.lado })] : [partes.cirugia]);
    }

    function crearBotonAyuda(tema, nombre) {
      return crearElemento('button', {
        type: 'button', clase: 'ayuda', 'data-ayuda': tema,
        'aria-expanded': obtenerAyudaAbierta() === tema ? 'true' : 'false',
        'aria-controls': 'panel-ayuda', 'aria-label': `Ayuda: ${nombre}`, texto: '?',
      });
    }

    // ---------- Tamaño de un campo en la rejilla (loop_030, DISENO_OCUPACION_ESPACIO.md §3 y §8) ----------
    // La vista pide un NOMBRE de la escala; cuánto mide lo decide estilos.css. Sin tamaño, la celda ocupa todo el ancho
    // de su rejilla (así ninguna llamada anterior cambia). enCompacto: la excepción para la rejilla de menos de 600 px.
    const ANCHOS_CAMPO = Object.freeze(['minimo', 'corto', 'medio', 'largo', 'amplio', 'completo']);
    const ANCHOS_EN_COMPACTO = Object.freeze(['mitad', 'entero']);
    const estaIndicado = (valor) => valor !== undefined && valor !== null;

    function armarClasesTamano({ clase, ancho, enCompacto } = {}) {
      if (estaIndicado(ancho) && !ANCHOS_CAMPO.includes(ancho)) throw new Error(`Tamaño de campo desconocido: «${ancho}» (vale: ${ANCHOS_CAMPO.join(', ')})`);
      if (estaIndicado(enCompacto) && !ANCHOS_EN_COMPACTO.includes(enCompacto)) {
        throw new Error(`Tamaño en compacto desconocido: «${enCompacto}» (vale: ${ANCHOS_EN_COMPACTO.join(', ')})`);
      }
      return [clase, estaIndicado(ancho) ? `ancho-${ancho}` : null, estaIndicado(enCompacto) ? `compacto-${enCompacto}` : null].filter(Boolean).join(' ');
    }

    // ---------- Campos de formulario (error junto al campo y resumen arriba) ----------
    // Regla de loop_019 (decisión 3; WCAG 2.2, 3.3.2): rótulo arriba, casilla, y la ayuda DEBAJO de la casilla, unida con
    // aria-describedby. Así las casillas de un mismo renglón arrancan a la misma altura, tengan ayuda o no.
    function crearCampo(opcionesCampo) {
      const { id, etiqueta, tipo, valor, opcional, pista, ayuda, atributos, opcionesSelect, ancho, enCompacto } = opcionesCampo;
      const clase = armarClasesTamano({ clase: 'campo-form', ancho, enCompacto });
      const idPista = pista ? `${id}-pista` : null;
      const rotulo = crearElemento('label', { for: id }, [etiqueta,
        opcional ? crearElemento('span', { clase: 'rotulo-opcional', texto: ' (opcional)' }) : null]);
      let control;
      if (tipo === 'select') {
        control = crearElemento('select', Object.assign({ id, name: id }, atributos), opcionesSelect);
        control.value = valor || '';
      } else if (tipo === 'textarea') {
        control = crearElemento('textarea', Object.assign({ id, name: id, rows: 3 }, atributos));
        control.value = valor || '';
      } else {
        control = crearElemento('input', Object.assign({ id, name: id, type: tipo || 'text', autocomplete: 'off' }, atributos));
        control.value = valor || '';
      }
      if (idPista) control.setAttribute('aria-describedby', idPista);
      const lectura = tipo === 'date' ? crearElemento('p', { clase: 'campo-lectura', id: `${id}-lectura`, 'aria-live': 'polite' }) : null;
      const campo = crearElemento('div', { clase, 'data-campo': id }, [
        crearElemento('div', { clase: 'campo-rotulo' }, [rotulo, ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
        control,
        lectura,
        idPista ? crearElemento('p', { clase: 'campo-pista', id: idPista, texto: pista }) : null,
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
      if (lectura) pintarLecturaFecha(control);
      return campo;
    }

    // loop_027 (§4.2 y §4.3): teléfonos y alergia con los mismos rótulos, pistas y topes en «Anotar paciente» y en
    // «Modificar datos» de la ficha (una sola fuente). Los tres son opcionales: en blanco = no tiene.
    const PISTAS_CONTACTO = Object.freeze({
      telefono: 'Con números; puede llevar espacios o guiones.',
      telefonoFamiliar: 'De quien conteste si el paciente no puede.',
      alergias: 'A qué es alérgico (medicamentos, látex, alimentos…). Si no tiene, déjelo en blanco.',
    });

    // ids: { telefono, telefonoFamiliar } → id de cada campo; valores: lo escrito hasta ahora. Los dos comparten renglón
    // a medias, también en la rejilla compacta (§4.1 y §4.2: Anotar y la ficha).
    function crearCamposTelefonos(ids, valores) {
      return ['telefono', 'telefonoFamiliar'].map((dato) => crearCampo({
        id: ids[dato], etiqueta: R.CAMPOS_DATOS_PACIENTE[dato], tipo: 'tel', valor: valores[dato], opcional: true, pista: PISTAS_CONTACTO[dato],
        atributos: { inputmode: 'tel', maxlength: R.MAXIMO_LETRAS_TELEFONO, 'data-dato': dato }, ancho: 'largo', enCompacto: 'mitad',
      }));
    }

    function crearCampoAlergias(id, valor) {
      return crearCampo({ id, etiqueta: R.CAMPOS_DATOS_PACIENTE.alergias, valor, opcional: true, pista: PISTAS_CONTACTO.alergias,
        atributos: { maxlength: R.MAXIMO_LETRAS_ALERGIAS, 'data-dato': 'alergias' }, ancho: 'completo' });
    }

    // Grupo de opciones (radios o casillas, loop_017): un fieldset con su leyenda, cada opción en una etiqueta de
    // 32 px (loop_026) y el error enlazado al grupo (mismo contrato que «Campo de formulario»).
    // opciones: { id, leyenda, nombre, tipo: 'radio' | 'checkbox', opciones: [{ valor, texto, id? }], valor, pista, oculto }
    function crearGrupoOpciones(opcionesGrupo) {
      const { id, leyenda, nombre, tipo, opciones: lista, valor, pista, oculto: esOculto, ancho, enCompacto } = opcionesGrupo;
      const idPista = pista ? `${id}-pista` : null;
      const grupo = crearElemento('fieldset', {
        clase: armarClasesTamano({ clase: 'campo-form grupo-opciones', ancho, enCompacto }), id, 'data-campo': id, tabindex: '-1',
        role: tipo === 'radio' ? 'radiogroup' : null, 'aria-describedby': idPista, hidden: esOculto || null,
      }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda', texto: leyenda }),
        crearElemento('div', { clase: 'opciones' }, lista.map((opcion, i) => {
          const idOpcion = opcion.id || `${id}-${i}`;
          const control = crearElemento('input', { type: tipo, id: idOpcion, name: nombre || id, value: opcion.valor });
          control.checked = tipo === 'radio' ? valor === opcion.valor : Boolean(opcion.marcada);
          return crearElemento('label', { clase: 'opcion', for: idOpcion }, [control, crearElemento('span', { texto: opcion.texto })]);
        })),
        idPista ? crearElemento('p', { clase: 'campo-pista', id: idPista, texto: pista }) : null,
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
      return grupo;
    }

    // ---------- Combobox con lista (loop_022, paso 4; WAI-ARIA APG «Combobox with listbox popup»; §7 de la design note) ----------
    // Genérico: lo usan el buscador CIE (Anotar y la hoja) y el buscador de materiales de la hoja. Qué hace cada tecla lo
    // decide C.decidirTeclaCombobox (pura, con pruebas); aquí solo se dibuja. Todo texto entra por textContent.
    // opciones: { id, etiqueta, pista, opcional, valor, atributos, despues: [nodos], buscar(texto) → { opciones, anuncio },
    //   alElegir(dato), alEscribir(texto) }. Cada opción: { texto, detalle?, entrada?, dato }: «entrada» es lo que queda escrito
    //   al elegirla ('' por defecto).
    const ESPERA_ANUNCIO_MS = 500;

    function crearCombobox(opcionesCombo) {
      const { id, etiqueta, pista, opcional, valor, atributos, despues, buscar, alElegir, alEscribir, ancho, enCompacto } = opcionesCombo;
      if (!C || typeof buscar !== 'function' || typeof alElegir !== 'function') throw new Error('El combobox necesita el buscador, qué buscar y qué hacer al elegir');
      const claseCampo = armarClasesTamano({ clase: 'campo-form combobox', ancho, enCompacto });
      const idLista = `${id}-lista`;
      const idPista = pista ? `${id}-pista` : null;
      const estado = { opciones: [], abierta: false, activa: -1 };
      let temporizadorAnuncio = null;
      const input = crearElemento('input', Object.assign({
        id, name: id, type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false',
        'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': idLista,
      }, atributos || {}));
      input.value = valor || '';
      if (idPista) input.setAttribute('aria-describedby', idPista);
      const lista = crearElemento('ul', { id: idLista, role: 'listbox', clase: 'combobox-lista', 'aria-label': etiqueta, hidden: true });
      const anuncio = crearElemento('p', { id: `${id}-estado`, clase: 'combobox-estado', role: 'status' });

      const idOpcion = (i) => `${id}-op-${i}`;
      function marcarActiva() {
        Array.from(lista.children).forEach((li, i) => li.setAttribute('aria-selected', i === estado.activa ? 'true' : 'false'));
        if (estado.activa >= 0) {
          input.setAttribute('aria-activedescendant', idOpcion(estado.activa));
          lista.children[estado.activa].scrollIntoView({ block: 'nearest' });
        } else {
          input.removeAttribute('aria-activedescendant');
        }
      }
      function abrir(activa) {
        estado.abierta = estado.opciones.length > 0;
        estado.activa = estado.abierta ? activa : -1;
        lista.hidden = !estado.abierta;
        input.setAttribute('aria-expanded', String(estado.abierta));
        marcarActiva();
      }
      function cerrar() {
        estado.abierta = false;
        estado.activa = -1;
        lista.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        marcarActiva();
      }
      function pintarOpciones() {
        lista.replaceChildren(...estado.opciones.map((o, i) => crearElemento('li', { id: idOpcion(i), role: 'option', clase: `combobox-opcion${o.clase ? ` ${o.clase}` : ''}`, 'aria-selected': 'false', 'data-indice': i }, [
          crearElemento('span', { clase: 'combobox-opcion-texto', texto: o.texto }),
          o.detalle ? crearElemento('span', { clase: 'combobox-opcion-detalle', texto: o.detalle }) : null,
        ])));
      }
      // Lo que se anuncia (cuántos hay o «sin resultados») espera medio segundo a que se deje de escribir. Sin resultados, se
      // ve además en pantalla (atributo data-sin-resultados).
      function anunciar(texto, inmediato) {
        globalThis.clearTimeout(temporizadorAnuncio);
        const poner = () => {
          anuncio.textContent = texto;
          anuncio.toggleAttribute('data-sin-resultados', texto !== '' && estado.opciones.length === 0);
        };
        if (inmediato) poner();
        else temporizadorAnuncio = globalThis.setTimeout(poner, ESPERA_ANUNCIO_MS);
      }
      function buscarYMostrar(activa) {
        const r = buscar(input.value);
        estado.opciones = r.opciones || [];
        pintarOpciones();
        abrir(activa);
        anunciar(r.anuncio || '', false);
      }
      function elegir(indice) {
        const opcion = estado.opciones[indice];
        if (!opcion) return;
        cerrar();
        input.value = opcion.entrada || '';
        anunciar('', true);
        alElegir(opcion.dato);
      }

      input.addEventListener('input', () => {
        if (alEscribir) alEscribir(input.value);
        buscarYMostrar(-1);
      });
      input.addEventListener('keydown', (evento) => {
        const decision = C.decidirTeclaCombobox(
          { abierta: estado.abierta, activa: estado.activa, total: estado.abierta ? estado.opciones.length : buscar(input.value).opciones.length, hayTexto: input.value !== '' },
          { clave: evento.key, alt: evento.altKey },
        );
        if (decision.consumir) {
          evento.preventDefault();
          evento.stopPropagation();
        }
        if (decision.accion === 'abrir') buscarYMostrar(decision.activa);
        else if (decision.accion === 'mover') {
          estado.activa = decision.activa;
          marcarActiva();
        } else if (decision.accion === 'elegir') elegir(decision.activa);
        else if (decision.accion === 'cerrar') cerrar();
        else if (decision.accion === 'borrar') {
          input.value = '';
          if (alEscribir) alEscribir('');
          anunciar('', true);
        }
      });
      input.addEventListener('blur', cerrar);
      // Tocar una opción la elige sin que el campo pierda el foco antes (el foco se queda en el campo).
      lista.addEventListener('pointerdown', (evento) => evento.preventDefault());
      lista.addEventListener('click', (evento) => {
        const li = evento.target.closest('[data-indice]');
        if (li) elegir(Number(li.dataset.indice));
      });

      const rotulo = crearElemento('label', { for: id }, [etiqueta, opcional ? crearElemento('span', { clase: 'rotulo-opcional', texto: ' (opcional)' }) : null]);
      return crearElemento('div', { clase: claseCampo, 'data-campo': id }, [
        crearElemento('div', { clase: 'campo-rotulo' }, [rotulo]),
        crearElemento('div', { clase: 'combobox-caja' }, [input, lista]),
        idPista ? crearElemento('p', { clase: 'campo-pista', id: idPista, texto: pista }) : null,
        anuncio,
        ...(despues || []),
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
    }

    const leerOpcionElegida = (id) => {
      const marcada = document.querySelector(`#${id} input:checked`);
      return marcada ? marcada.value : '';
    };

    // Bajo cada fecha, cómo la leyó QUIRO, sin ambigüedad («jue 10 dic 2026»; NIST IR 7865).
    function pintarLecturaFecha(control) {
      const lectura = control.parentElement ? control.parentElement.querySelector('.campo-lectura') : null;
      const nodo = lectura || control.nextElementSibling;
      if (!nodo || !nodo.classList || !nodo.classList.contains('campo-lectura')) return;
      const fecha = R.leerFechaTexto(control.value);
      nodo.textContent = fecha ? `Se lee: ${R.formatearFechaConDia(fecha)}` : '';
    }

    function mostrarErrorCampo(id, mensaje, accion) {
      const control = $(id);
      const zona = $(`${id}-error`);
      if (!control || !zona) return;
      const pista = $(`${id}-pista`);
      const describe = [pista ? pista.id : null, mensaje ? zona.id : null].filter(Boolean).join(' ');
      if (describe) control.setAttribute('aria-describedby', describe);
      else control.removeAttribute('aria-describedby');
      if (!mensaje) {
        control.removeAttribute('aria-invalid');
        zona.hidden = true;
        zona.replaceChildren();
        return;
      }
      control.setAttribute('aria-invalid', 'true');
      zona.hidden = false;
      zona.replaceChildren(...[crearElemento('p', { clase: 'campo-error-texto' }, [crearIconoEstado('falta'), crearElemento('span', { texto: mensaje })]),
        accion].filter(Boolean));
    }

    // estadoForm: { enviado, tocados }. Solo los campos tocados (o todos, tras «Guardar») muestran su error.
    function pintarErroresFormulario(formulario, estadoForm, errores, acciones) {
      if (!formulario) return;
      formulario.querySelectorAll('[data-campo]').forEach((campo) => {
        const id = campo.dataset.campo;
        const visible = estadoForm.enviado || estadoForm.tocados.has(id);
        mostrarErrorCampo(id, visible ? errores[id] : null, visible && acciones ? acciones[id] : null);
      });
    }

    function crearResumenErrores(id) {
      return crearElemento('div', { clase: 'resumen-errores', id, tabindex: '-1', 'aria-labelledby': `${id}-titulo`, hidden: true });
    }

    // enfocar: true solo cuando la persona intenta guardar; un redibujo pinta el resumen sin mover el foco (N1, loop_022).
    function pintarResumenErrores(idResumen, errores, { enfocar = true } = {}) {
      const resumen = $(idResumen);
      const ids = Object.keys(errores);
      resumen.hidden = ids.length === 0;
      if (ids.length === 0) {
        resumen.replaceChildren();
        return;
      }
      const titulo = ids.length === 1 ? 'Revise 1 dato antes de guardar' : `Revise ${ids.length} datos antes de guardar`;
      resumen.replaceChildren(
        crearElemento('h2', { clase: 'resumen-errores-titulo', id: `${idResumen}-titulo` }, [crearIconoEstado('falta', 20), titulo]),
        crearElemento('ul', {}, ids.map((id) => crearElemento('li', {}, [
          crearElemento('a', { href: `#${id}`, 'data-ir-campo': id, texto: errores[id] }),
        ]))),
      );
      if (enfocar) resumen.focus();
    }

    // ---------- Aviso breve (toast) ----------
    let temporizadorAviso = null;

    // ¿Dos cajas (getBoundingClientRect) comparten área? Borde con borde no es solape; una caja vacía no se solapa (pura).
    function seSolapan(a, b) {
      const tieneArea = (c) => Boolean(c) && c.right > c.left && c.bottom > c.top;
      return tieneArea(a) && tieneArea(b) && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    }

    // El aviso nunca tapa lo que tiene el foco (WCAG 2.2, 2.4.11): primero se intenta subir el elemento
    // en su región; si no se puede, el aviso pasa arriba.
    function apartarAvisoDelFoco(aviso) {
      const activo = document.activeElement;
      if (!activo || activo === document.body) return;
      if (!seSolapan(activo.getBoundingClientRect(), aviso.getBoundingClientRect())) return;
      activo.scrollIntoView({ block: 'center', inline: 'nearest' });
      if (seSolapan(activo.getBoundingClientRect(), aviso.getBoundingClientRect())) aviso.classList.add('aviso-breve--arriba');
    }

    function mostrarAvisoBreve(texto) {
      globalThis.clearTimeout(temporizadorAviso);
      const aviso = crearElemento('p', { clase: 'aviso-breve', texto });
      zonaAvisos.replaceChildren(aviso);
      apartarAvisoDelFoco(aviso);
      temporizadorAviso = globalThis.setTimeout(() => zonaAvisos.replaceChildren(), duracionAvisoMs);
    }

    // ---------- Diálogos: fondo inerte y trampa de foco (H2 y H3 de loop_015) ----------
    function fijarFondoInerte(nodosFondo, activo) {
      nodosFondo.forEach((nodo) => { nodo.inert = activo; });
    }

    function obtenerEnfocables(contenedor) {
      return Array.from(contenedor.querySelectorAll(SELECTOR_ENFOCABLES)).filter((n) => !n.closest('[hidden]') && n.getClientRects().length > 0);
    }

    // modal: el diálogo modal abierto (o null). retener: false cuando una ayuda no modal está abierta encima.
    function retenerFoco(evento, modal, retener) {
      if (evento.key !== 'Tab' || !modal || !retener) return;
      const enfocables = obtenerEnfocables(modal);
      if (enfocables.length === 0) return;
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      const activo = document.activeElement;
      const fuera = !modal.contains(activo) || activo === modal;
      if (evento.shiftKey && (fuera || activo === primero)) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && (fuera || activo === ultimo)) {
        evento.preventDefault();
        primero.focus();
      }
    }

    // ---------- Confirmación (lo que no se deshace) ----------
    // partes: { dialogo, fondo, titulo, texto, detalle, botonSi, botonNo }
    // ganchos: { antesDeAbrir(), fondoInerte() => nodos, alCerrar() (restaura otros fondos), destinoPorDefecto() => nodo }
    function crearConfirmacion(partes, ganchos) {
      let actual = null;
      let focoPrevio = null;

      function pedir(opcionesConfirmar) {
        ganchos.antesDeAbrir();
        actual = opcionesConfirmar;
        focoPrevio = document.activeElement;
        partes.titulo.textContent = opcionesConfirmar.titulo;
        partes.texto.textContent = opcionesConfirmar.texto;
        const detalle = opcionesConfirmar.detalle || [];
        partes.detalle.replaceChildren(...(detalle.length ? [crearElemento('ul', {}, detalle.map((linea) => crearElemento('li', { texto: linea })))] : []));
        partes.botonSi.replaceChildren(crearIcono('check'), opcionesConfirmar.accion); // fila 9 del inventario (loop_026)
        partes.fondo.hidden = false;
        partes.dialogo.hidden = false;
        fijarFondoInerte(ganchos.fondoInerte(), true);
        partes.botonNo.focus(); // la opción que no cambia nada recibe el foco
      }

      function cerrar(confirmado) {
        if (partes.dialogo.hidden) return;
        const elegida = actual;
        actual = null;
        partes.dialogo.hidden = true;
        partes.fondo.hidden = true;
        fijarFondoInerte(ganchos.fondoInerte(), false);
        ganchos.alCerrar();
        let destino = null;
        if (confirmado && elegida) destino = elegida.alConfirmar();
        if (!destino) destino = focoPrevio && document.contains(focoPrevio) ? focoPrevio : null;
        if (!destino) destino = ganchos.destinoPorDefecto();
        destino.focus();
      }

      return Object.freeze({ pedir, cerrar, estaAbierta: () => !partes.dialogo.hidden });
    }

    return Object.freeze({
      $,
      crearElemento,
      crearSvg,
      crearIcono,
      crearBotonIconoTexto,
      crearBotonIcono,
      pintarIconosEstaticos,
      crearIconoEstado,
      crearEtiquetaEstado,
      crearEtiqueta,
      capitalizar,
      oculto,
      crearLineaAlergia,
      pintarAlergiaCabecera,
      crearCirugiaConLado,
      crearBotonAyuda,
      ANCHOS_CAMPO,
      armarClasesTamano,
      crearCampo,
      crearCamposTelefonos,
      crearCampoAlergias,
      crearGrupoOpciones,
      crearCombobox,
      leerOpcionElegida,
      pintarLecturaFecha,
      mostrarErrorCampo,
      pintarErroresFormulario,
      crearResumenErrores,
      pintarResumenErrores,
      mostrarAvisoBreve,
      seSolapan,
      fijarFondoInerte,
      obtenerEnfocables,
      retenerFoco,
      crearConfirmacion,
    });
  }

  raiz.QuiroInterfaz = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
