'use strict';
// Piezas comunes de la interfaz de la maqueta: crear elementos, iconos, campos de formulario con sus
// errores, aviso breve (toast), fondo inerte, trampa de foco y el diálogo de confirmación.
// No guarda estado de la maqueta: lo que necesita (qué ayuda está abierta, dónde van los avisos) lo
// recibe al crearse. Se carga antes que las vistas y que app.js (globalThis.QuiroInterfaz).

(function iniciarInterfaz(raiz) {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SELECTOR_ENFOCABLES = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

  // opciones: { R (reglas.js), obtenerAyudaAbierta: () => tema | null, zonaAvisos: nodo, duracionAvisoMs, umbralOpcionesBotones }
  function crear(opciones) {
    // C (buscador_cie.js) es opcional: solo lo necesita el combobox. umbralOpcionesBotones (D.UMBRAL_OPCIONES_BOTONES) solo
    // lo necesita crearEleccion.
    const { R, C, obtenerAyudaAbierta, zonaAvisos, duracionAvisoMs, umbralOpcionesBotones } = opciones;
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

    // loop_027 (§4.2 y §4.3): la alergia con el mismo rótulo, pista y tope en «Anotar paciente» y en «Modificar datos» de la
    // ficha (una sola fuente). Opcional: en blanco = no tiene.
    const PISTA_ALERGIAS = 'A qué es alérgico (medicamentos, látex, alimentos…). Si no tiene, déjelo en blanco.';

    // loop_033 (§5.5; D-131): la pista del celular de una CUENTA (alta, aceptar, «Mi cuenta», «Equipo»). Sin número de
    // ejemplo: un número de ejemplo podría ser de alguien.
    const PISTA_CELULAR_CUENTA = '10 números, empieza con 09.';

    // ---------- loop_043, tanda 2b (DISENO_IDENTIDAD_PACIENTE.md §7.1; UIT-T E.164): el teléfono con el código del país ----------
    // Un grupo (fieldset con su leyenda) con dos controles lado a lado: «Código del país» (lista; un código por opción) y «Número».
    // Cada control es un [data-campo] con su zona de error (id-codigo-error, id-error), así el resumen, el foco y la revisión al
    // corregir (D-126) siguen el contrato de todo campo. La pista, común, va debajo de los dos (Regla de formularios) y se une al
    // número y al grupo. Opcional siempre (vacío = no tiene). La caja reparte el ancho en dos mitades con el canal de la rejilla:
    // en una celda de columnas pares los bordes caen sobre las líneas de la rejilla (Ocupación del espacio, regla 1).
    // opciones: { id, leyenda, codigos: [{ valor, texto }], codigo, numero, datos: { codigo, numero } (data-dato de cada control),
    //   ancho, enCompacto }
    const PISTA_TELEFONO = 'Elija el código del país y escriba el número como lo dicta el paciente.';
    const ROTULOS_TELEFONO = Object.freeze({ codigo: 'Código del país', numero: 'Número' });

    function crearCampoTelefono(opcionesCampo) {
      const { id, leyenda, codigos, codigo, numero, datos, ancho, enCompacto } = opcionesCampo || {};
      if (!id || !leyenda || !Array.isArray(codigos) || !datos || !datos.codigo || !datos.numero) {
        throw new Error('El campo de teléfono necesita su id, su leyenda, los códigos del país y el dato de cada control');
      }
      const idCodigo = `${id}-codigo`;
      const idPista = `${id}-pista`;
      const lista = crearElemento('select', { id: idCodigo, name: idCodigo, 'data-dato': datos.codigo },
        codigos.map((c) => crearElemento('option', { value: c.valor, texto: c.texto })));
      lista.value = codigo || '';
      const casilla = crearElemento('input', { id, name: id, type: 'tel', inputmode: 'tel', autocomplete: 'off', maxlength: R.MAXIMO_LETRAS_TELEFONO,
        'data-dato': datos.numero, 'aria-describedby': idPista });
      casilla.value = numero || '';
      const parte = (idControl, rotulo, control) => crearElemento('div', { clase: 'campo-telefono-parte', 'data-campo': idControl }, [
        crearElemento('div', { clase: 'campo-rotulo' }, [crearElemento('label', { for: idControl, texto: rotulo })]),
        control,
      ]);
      return crearElemento('fieldset', { clase: armarClasesTamano({ clase: 'campo-form campo-telefono', ancho, enCompacto }), 'aria-describedby': idPista }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda' }, [leyenda, crearElemento('span', { clase: 'rotulo-opcional', texto: ' (opcional)' })]),
        crearElemento('div', { clase: 'campo-telefono-caja' }, [parte(idCodigo, ROTULOS_TELEFONO.codigo, lista), parte(id, ROTULOS_TELEFONO.numero, casilla)]),
        crearElemento('p', { clase: 'campo-pista', id: idPista, texto: PISTA_TELEFONO }),
        crearElemento('div', { clase: 'campo-error', id: `${idCodigo}-error`, hidden: true }),
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
    }

    function crearCampoAlergias(id, valor) {
      return crearCampo({ id, etiqueta: R.CAMPOS_DATOS_PACIENTE.alergias, valor, opcional: true, pista: PISTA_ALERGIAS,
        atributos: { maxlength: R.MAXIMO_LETRAS_ALERGIAS, 'data-dato': 'alergias' }, ancho: 'completo' });
    }

    // Grupo de opciones (radios o casillas, loop_017): un fieldset con su leyenda, cada opción en una etiqueta de
    // 32 px (loop_026) y el error enlazado al grupo (mismo contrato que «Campo de formulario»).
    // opciones: { id, leyenda, nombre, tipo: 'radio' | 'checkbox', opciones: [{ valor, texto, id? }], valor, pista, oculto,
    //   atributosOpcion (los mismos en cada casilla: p. ej. data-dato) }
    function crearGrupoOpciones(opcionesGrupo) {
      const { id, leyenda, nombre, tipo, opciones: lista, valor, pista, oculto: esOculto, ancho, enCompacto, atributosOpcion, ayuda, opcional } = opcionesGrupo;
      const idPista = pista ? `${id}-pista` : null;
      const grupo = crearElemento('fieldset', {
        clase: armarClasesTamano({ clase: 'campo-form grupo-opciones', ancho, enCompacto }), id, 'data-campo': id, tabindex: '-1',
        role: tipo === 'radio' ? 'radiogroup' : null, 'aria-describedby': idPista, hidden: esOculto || null,
      }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda' }, [leyenda, opcional ? crearElemento('span', { clase: 'rotulo-opcional', texto: ' (opcional)' }) : null,
          ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
        crearElemento('div', { clase: 'opciones' }, lista.map((opcion, i) => {
          const idOpcion = opcion.id || `${id}-${i}`;
          const control = crearElemento('input', Object.assign({ type: tipo, id: idOpcion, name: nombre || id, value: opcion.valor }, atributosOpcion));
          control.checked = tipo === 'radio' ? valor === opcion.valor : Boolean(opcion.marcada);
          return crearElemento('label', { clase: 'opcion', for: idOpcion }, [control, crearElemento('span', { texto: opcion.texto })]);
        })),
        idPista ? crearElemento('p', { clase: 'campo-pista', id: idPista, texto: pista }) : null,
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
      return grupo;
    }

    // ---------- loop_034 (DISENO_CAMBIOS_DE_FLUJO.md §7.1; D-125, D-112): elegir UNA opción según cuántas hay ----------
    // Hasta el umbral (dato: D.UMBRAL_OPCIONES_BOTONES), botones (radios); más, lista desplegable con «vacio» primero (null:
    // un filtro que siempre tiene valor). El mismo id en los dos casos (validadores y marca de D-126 sin cambio); name = id,
    // así una vista reconoce el control por evento.target.name sea cual sea. Elige BUSCADOR (crearCombobox) quien llama,
    // cuando el conjunto crece sin tope en el producto.
    // opciones: { id, leyenda, opciones: [{ valor, texto, grupo?, origen? }], valor, pista, vacio, ancho, enCompacto, oculto,
    //   atributos, ayuda, opcional }. grupo: optgroup en la desplegable; origen: se suma al texto del botón (sin grupos a la vista).
    function crearEleccion(opcionesEleccion) {
      const { id, leyenda, opciones: lista, valor, pista, vacio, ancho, enCompacto, oculto: esOculto, atributos, ayuda, opcional } = opcionesEleccion;
      if (typeof umbralOpcionesBotones !== 'number') throw new Error('Falta el umbral de opciones (D.UMBRAL_OPCIONES_BOTONES): sin él no se decide entre botones y desplegable');
      if (lista.length <= umbralOpcionesBotones) {
        const opcionesBotones = lista.map((o) => ({ valor: o.valor, texto: o.origen ? `${o.texto} · ${o.origen}` : o.texto }));
        return crearGrupoOpciones({ id, leyenda, tipo: 'radio', opciones: opcionesBotones, valor, pista, oculto: esOculto, ancho, enCompacto, atributosOpcion: atributos, ayuda, opcional });
      }
      const opcion = (o) => crearElemento('option', { value: o.valor, texto: o.texto });
      const grupos = [];
      lista.forEach((o) => {
        const ultimo = grupos.at(-1);
        if (ultimo && ultimo.grupo === o.grupo) ultimo.opciones.push(o);
        else grupos.push({ grupo: o.grupo, opciones: [o] });
      });
      const opcionesSelect = [vacio === null || vacio === undefined ? null : crearElemento('option', { value: '', texto: vacio }),
        ...grupos.flatMap((g) => (g.grupo ? [crearElemento('optgroup', { label: g.grupo }, g.opciones.map(opcion))] : g.opciones.map(opcion)))].filter(Boolean);
      const campo = crearCampo({ id, etiqueta: leyenda, tipo: 'select', valor, opcionesSelect, pista, ancho, enCompacto, atributos, ayuda, opcional });
      if (esOculto) campo.hidden = true;
      return campo;
    }

    const esDesplegable = (control) => String(control.tagName).toLowerCase() === 'select';

    // Lo elegido en una elección (botones o desplegable); '' si nada o si no está en pantalla.
    function leerEleccion(id) {
      const control = $(id);
      if (!control) return '';
      if (esDesplegable(control)) return control.value;
      const marcada = control.querySelector('input:checked');
      return marcada ? marcada.value : '';
    }

    // Pone lo elegido ('' = nada) en una elección de cualquiera de las dos formas.
    function fijarEleccion(id, valor) {
      const control = $(id);
      if (!control) return;
      if (esDesplegable(control)) control.value = valor || '';
      else control.querySelectorAll('input').forEach((radio) => { radio.checked = radio.value === valor; });
    }

    // ---------- Combobox con lista (loop_022, paso 4; WAI-ARIA APG «Combobox with listbox popup»; §7 de la design note) ----------
    // Genérico: lo usan el buscador CIE (Anotar y la hoja) y el buscador de materiales de la hoja. Qué hace cada tecla lo
    // decide C.decidirTeclaCombobox (pura, con pruebas); aquí solo se dibuja. Todo texto entra por textContent.
    // opciones: { id, etiqueta, pista, opcional, valor, atributos, despues: [nodos], buscar(texto) → { opciones, anuncio },
    //   alElegir(dato), alEscribir(texto) }. Cada opción: { texto, detalle?, entrada?, dato }: «entrada» es lo que queda escrito
    //   al elegirla ('' por defecto).
    const ESPERA_ANUNCIO_MS = 500;

    function crearCombobox(opcionesCombo) {
      const { id, etiqueta, pista, opcional, valor, atributos, despues, buscar, alElegir, alEscribir, ancho, enCompacto, ayuda } = opcionesCombo;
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
        const estabaAbierta = estado.abierta;
        estado.abierta = estado.opciones.length > 0;
        estado.activa = estado.abierta ? activa : -1;
        lista.hidden = !estado.abierta;
        input.setAttribute('aria-expanded', String(estado.abierta));
        marcarActiva();
        // loop_044, CR-2 (U-03; T44-8): con zoom al 200 % la lista se abría fuera de la vista. Solo al pasar de cerrada a abierta, sin mover el foco:
        // escribir con la lista ya abierta no vuelve a desplazar
        if (!estabaAbierta && estado.abierta) {
          lista.scrollIntoView({ block: 'nearest' });
          // loop_044, paso 5b (Q-1): si no caben las dos, manda la casilla. Con la casilla tapada, la tecla siguiente la traía de vuelta
          // y la pantalla saltaba; ya a la vista, 'nearest' no mueve nada
          input.scrollIntoView({ block: 'nearest' });
        }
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
        crearElemento('div', { clase: 'campo-rotulo' }, [rotulo, ayuda ? crearBotonAyuda(ayuda.tema, ayuda.nombre) : null]),
        crearElemento('div', { clase: 'combobox-caja' }, [input, lista]),
        idPista ? crearElemento('p', { clase: 'campo-pista', id: idPista, texto: pista }) : null,
        anuncio,
        ...(despues || []),
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
    }

    // ---------- loop_034 (§3.5 y §3.7; amenaza A1): la casilla de contraseña ----------
    // Nunca recibe un valor (no tiene parámetro para eso): lo escrito vive solo en la casilla mientras se escribe.
    // «Mostrar contraseña» cambia el type (WCAG 3.3.8: se puede revisar lo escrito sin copiarlo de memoria).
    const AUTOCOMPLETAR_CONTRASENA = Object.freeze(['new-password', 'current-password']);
    const TEXTOS_MOSTRAR = Object.freeze({ mostrar: 'Mostrar contraseña', ocultar: 'Ocultar contraseña' });
    const ICONO_MOSTRAR = 'key-round';

    function crearCampoContrasena(opcionesCampo) {
      const { id, etiqueta, autocompletar, pista, maximo, ancho, enCompacto } = opcionesCampo || {};
      if (Object.hasOwn(opcionesCampo || {}, 'valor')) throw new Error('La casilla de contraseña no recibe un valor (amenaza A1)');
      if (!AUTOCOMPLETAR_CONTRASENA.includes(autocompletar)) throw new Error(`El autocompletar de la contraseña es ${AUTOCOMPLETAR_CONTRASENA.join(' o ')}, no «${autocompletar}»`);
      const idPista = pista ? `${id}-pista` : null;
      const casilla = crearElemento('input', {
        id, name: id, type: 'password', autocomplete: autocompletar, spellcheck: 'false', autocapitalize: 'off',
        maxlength: maximo, 'aria-describedby': idPista,
      });
      const mostrar = crearElemento('button', { type: 'button', clase: 'boton boton--secundario boton-mostrar-contrasena',
        'aria-pressed': 'false', 'aria-controls': id, 'data-mostrar-contrasena': id }, [crearIcono(ICONO_MOSTRAR), TEXTOS_MOSTRAR.mostrar]);
      // La casilla y su botón en el mismo renglón (E1 de §11.2; si no caben, el botón baja): la pista sigue justo debajo
      // de la casilla, como en todo campo (regla de loop_019)
      return crearElemento('div', { clase: armarClasesTamano({ clase: 'campo-form campo-contrasena', ancho, enCompacto }), 'data-campo': id }, [
        crearElemento('div', { clase: 'campo-rotulo' }, [crearElemento('label', { for: id, texto: etiqueta })]),
        crearElemento('div', { clase: 'campo-contrasena-caja' }, [casilla, mostrar]),
        idPista ? crearElemento('p', { clase: 'campo-pista', id: idPista, texto: pista }) : null,
        crearElemento('div', { clase: 'campo-error', id: `${id}-error`, hidden: true }),
      ]);
    }

    function ponerVisible(boton, visible) {
      const casilla = $(boton.getAttribute('aria-controls'));
      if (casilla) casilla.setAttribute('type', visible ? 'text' : 'password');
      boton.setAttribute('aria-pressed', visible ? 'true' : 'false');
      boton.replaceChildren(crearIcono(ICONO_MOSTRAR), visible ? TEXTOS_MOSTRAR.ocultar : TEXTOS_MOSTRAR.mostrar);
    }

    const alternarContrasena = (boton) => ponerVisible(boton, boton.getAttribute('aria-pressed') !== 'true');

    // §3.7 (regla 2): tras «Siguiente», «Guardar» o «Cancelar» la casilla se vacía y vuelve a ocultarse.
    function vaciarContrasena(id) {
      const casilla = $(id);
      if (!casilla) return;
      casilla.value = '';
      const boton = casilla.parentNode ? casilla.parentNode.querySelector(`[data-mostrar-contrasena="${id}"]`) : null;
      if (boton) ponerVisible(boton, false);
      else casilla.setAttribute('type', 'password');
    }

    // El correo de la cuenta como usuario oculto del formulario de contraseña: el gestor de contraseñas del navegador sabe de
    // quién es la que guarda (Chrome lo pide en la consola). No es un dato secreto; no se enfoca ni se lee en voz alta.
    const crearUsuarioOculto = (id, correo) => crearElemento('input', { id, type: 'email', autocomplete: 'username', value: correo,
      hidden: true, readonly: true, tabindex: '-1', 'aria-hidden': 'true' });

    // ---------- loop_034 (§3.2; D-133 (1), D-034-1): el grupo del código al correo ----------
    // estado = { enviado: 'NNNNNN' | null, confirmado }. destinoVisible: el correo ya enmascarado (amenaza A7).
    function crearGrupoCodigo({ prefijo, leyenda, estado, destinoVisible, cifras } = {}) {
      const { enviado, confirmado } = estado || {};
      const pendiente = Boolean(enviado) && !confirmado;
      const accion = (icono, texto, atributo) => crearBotonIconoTexto({ icono, texto, atributos: { [atributo]: prefijo } });
      return crearElemento('fieldset', { clase: 'grupo-confirmar', id: `${prefijo}-confirmar` }, [
        crearElemento('legend', { clase: 'grupo-opciones-leyenda', texto: leyenda }),
        confirmado
          ? crearElemento('p', { clase: 'estado-confirmado', id: `${prefijo}-confirmado`, 'aria-live': 'polite' }, [crearIconoEstado('listo'), crearElemento('span', { texto: 'Correo confirmado.' })])
          : crearElemento('p', { clase: 'nota', id: `${prefijo}-confirmado`, 'aria-live': 'polite', texto: enviado ? '' : 'Pulse «Enviar código»: le llega un código para confirmar que el correo es suyo.' }),
        !confirmado && !enviado ? crearElemento('div', { clase: 'acciones-bloque' }, [accion('send', 'Enviar código', 'data-enviar-codigo')]) : null,
        pendiente ? crearElemento('div', { clase: 'aviso-info', role: 'status' }, [crearIcono('info', TAMANO_ICONO_GRANDE),
          crearElemento('div', { clase: 'aviso-info-texto' }, [crearElemento('strong', { texto: `Código de la maqueta: ${enviado}.` }),
            ` En QUIRO real le llega a su correo (${destinoVisible}).`])]) : null,
        pendiente ? crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: `${prefijo}-codigo`, etiqueta: 'Código', atributos: { inputmode: 'numeric', maxlength: cifras, autocomplete: 'one-time-code' },
            ancho: 'medio', enCompacto: 'entero' }),
        ]) : null,
        pendiente ? crearElemento('div', { clase: 'acciones-bloque' }, [
          accion('check', 'Confirmar código', 'data-confirmar-codigo'), accion('send', 'Enviar otro código', 'data-enviar-codigo'),
        ]) : null,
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

    // loop_033 (D-126, DISENO_DEFECTOS_Y_TEXTOS.md §2.3): un control que ya mostró su error lleva la marca «error visto»;
    // la marca no se quita al borrar el error y vive lo que vive el control (un formulario redibujado nace sin marcas).
    const MARCA_ERROR_VISTO = 'data-error-visto';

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
      control.setAttribute(MARCA_ERROR_VISTO, 'true');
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

    // ---------- D-126: el error de un campo se borra en cuanto el campo vale (y vuelve si deja de valer) ----------
    // ids: { clave: idCampo }; errores: { clave: mensaje } (lo que devuelve el validador sin efectos del formulario).
    // Solo los campos con la marca reciben su error: nunca mientras se escribe por primera vez (MASTER, «Campo de formulario»).
    const tieneMarca = (nodo) => Boolean(nodo) && nodo.getAttribute(MARCA_ERROR_VISTO) === 'true';

    function revisarErroresVistos(ids, errores, { resumen } = {}) {
      const vistos = {};
      Object.entries(ids || {}).forEach(([clave, id]) => {
        if (!tieneMarca($(id))) return;
        const mensaje = (errores || {})[clave] || null;
        mostrarErrorCampo(id, mensaje);
        if (mensaje) vistos[id] = mensaje;
      });
      const nodoResumen = resumen ? $(resumen) : null;
      if (nodoResumen && !nodoResumen.hidden) pintarResumenErrores(resumen, vistos, { enfocar: false });
    }

    // validadores: { ámbito: () => ({ ids, errores, resumen? }) }, sin efectos (leen la pantalla, no pintan ni enfocan).
    // El ámbito es el data-campo del campo que cambió (campos fuera de formulario) o, si no, el id de su formulario.
    function atenderCorreccion(evento, validadores) {
      const objetivo = evento ? evento.target : null;
      if (!objetivo || typeof objetivo.closest !== 'function' || !validadores) return false;
      const campo = objetivo.closest('[data-campo]');
      const claveCampo = campo ? campo.getAttribute('data-campo') : null;
      const formulario = objetivo.closest('form');
      const claveFormulario = formulario ? formulario.getAttribute('id') : null;
      let ambito = null;
      let clave = null;
      if (claveCampo && Object.hasOwn(validadores, claveCampo)) [ambito, clave] = [campo, claveCampo];
      else if (claveFormulario && Object.hasOwn(validadores, claveFormulario)) [ambito, clave] = [formulario, claveFormulario];
      if (!ambito || !(tieneMarca(ambito) || ambito.querySelector(`[${MARCA_ERROR_VISTO}="true"]`))) return false;
      const { ids, errores, resumen } = validadores[clave]();
      revisarErroresVistos(ids, errores, { resumen });
      return true;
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
      crearCampoTelefono,
      PISTA_CELULAR_CUENTA,
      crearCampoAlergias,
      crearGrupoOpciones,
      crearEleccion,
      leerEleccion,
      fijarEleccion,
      crearCombobox,
      crearCampoContrasena,
      alternarContrasena,
      vaciarContrasena,
      crearUsuarioOculto,
      crearGrupoCodigo,
      leerOpcionElegida,
      pintarLecturaFecha,
      mostrarErrorCampo,
      pintarErroresFormulario,
      crearResumenErrores,
      pintarResumenErrores,
      revisarErroresVistos,
      atenderCorreccion,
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
