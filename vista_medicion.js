'use strict';
// Sección «Medición» (decisión 12 de loop_017; diagnóstico (e)): M1, M2 y M3 calculadas SOLO desde los
// registros de la maqueta (fechas cerradas, llamadas, vencimientos), con las causas por confirmar aparte.
// Con datos inventados: comprueba que se puede medir, no la cifra real (D-26).
// loop_019 (decisión 6; iteración 1): cada medida lleva una barra horizontal partida en tramos (HTML y CSS propios, sin
// librería) de ancho exacto, la cifra dentro del tramo solo si cabe y una leyenda con cada tramo (color, rótulo y cifra);
// la marca de la meta solo en M1 (D-54). El texto se conserva debajo.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaMedicion).

(function iniciarVistaMedicion(raiz) {
  function crear(ctx) {
    const { R, MED, AJ, I, HOY, $ } = ctx;
    const { crearElemento, crearBotonAyuda, crearIcono } = I;

    // «16,7»: coma decimal, como se escribe en el servicio.
    const formatearCifra = (n) => String(n).replace('.', ',');
    const deCada100 = (n) => (n === null ? 'sin datos todavía' : `${formatearCifra(n)} de cada 100`);
    const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

    // Barra partida en tramos: los tramos y sus cifras salen de medicion.js (las mismas del texto). Para el lector de
    // pantalla es una imagen con su descripción completa; un tramo en cero no se dibuja, pero se nombra.
    function describirBarra(r) {
      const tramos = r.tramos.map((t) => `${t.cantidad} ${t.etiqueta} (${formatearCifra(t.porCien)} de cada 100)`);
      const ceros = r.enCero.length ? `; en cero: ${r.enCero.join(', ')}` : '';
      const meta = r.meta ? `. Meta: menos de ${formatearCifra(r.meta.porCien)} de cada 100` : '';
      return `Gráfico de barras, de ${r.total}: ${tramos.join(', ')}${ceros}${meta}.`;
    }

    function crearBarra(r) {
      if (r.total === 0) return null;
      // La meta va en una regla sobre la barra: la marca punteada toca la barra en su lugar de la escala y no tapa las cifras.
      const regla = r.meta ? crearElemento('div', { clase: 'barra-regla' }, [crearElemento('span', {
        clase: `barra-meta${r.meta.posicion > 50 ? ' barra-meta--derecha' : ''}`, style: `--meta: ${r.meta.posicion}`,
        texto: `Meta: menos de ${formatearCifra(r.meta.porCien)} de cada 100` })]) : null;
      return crearElemento('div', { clase: 'barra', role: 'img', 'aria-label': describirBarra(r) }, [
        regla,
        // Ancho exacto; la cifra dentro solo si cabe (decidirCifraDentro, con pruebas). La leyenda nombra todos los tramos.
        crearElemento('div', { clase: 'barra-tramos' }, r.tramos.map((t) => crearElemento('div', { clase: `tramo tramo--${t.tono}`, style: `--ancho: ${t.ancho}` },
          t.cifraDentro ? [crearElemento('span', { clase: 'tramo-cifra', texto: String(t.cantidad) })] : []))),
        crearElemento('ul', { clase: 'barra-leyenda' }, r.tramos.map((t) => crearElemento('li', { clase: 'barra-leyenda-item' }, [
          crearElemento('span', { clase: `barra-leyenda-muestra tramo--${t.tono}` }),
          // Rótulo, cifra y «de cada 100» en un solo texto: si no cabe, se dobla como una frase, no en columnas.
          crearElemento('span', { clase: 'barra-leyenda-texto' }, [
            `${t.etiqueta}: `,
            crearElemento('span', { clase: 'barra-leyenda-cifra', texto: String(t.cantidad) }),
            ` (${formatearCifra(t.porCien)} de cada 100)`,
          ]),
        ]))),
        r.enCero.length ? crearElemento('p', { clase: 'barra-ceros', texto: `En cero: ${r.enCero.join(', ')}.` }) : null,
      ]);
    }

    function crearMedida(id, titulo, cifra, explicacion, detalle, notas, tramos) {
      return crearElemento('section', { clase: 'medida', 'aria-labelledby': `${id}-titulo` }, [
        crearElemento('h2', { clase: 'medida-titulo', id: `${id}-titulo`, texto: titulo }),
        crearElemento('p', { clase: 'medida-cifra', texto: cifra }),
        tramos ? crearBarra(tramos) : null,
        crearElemento('p', { clase: 'medida-explicacion', texto: explicacion }),
        detalle ? crearElemento('dl', { clase: 'datos medida-datos' }, detalle.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }), crearElemento('dd', { texto: dd })])) : null,
        ...(notas || []).map((n) => (typeof n === 'string' ? crearElemento('p', { clase: 'nota', texto: n }) : n)),
      ]);
    }

    function armarPacientesParaM3(evaluados) {
      return evaluados.map((p) => ({
        vencimientos: p.indicadores.chequeo.partes.map((parte) => parte.venceEl || null),
        hasta: R.leerFechaTexto(p.operadoEl || p.salidaEl || ''),
      }));
    }

    function crearTablaCausas(fechas) {
      // loop_022: con TODOS los motivos del hospital (también los retirados, que siguen contando), y lo retirado lo dice.
      const causas = MED.contarPorCausa(fechas, ctx.T.etiquetarElementos(ctx.obtenerMotivos({ todos: true })));
      if (causas.length === 0) return crearElemento('p', { clase: 'nota', texto: 'Ninguna fecha dada se perdió.' });
      return crearElemento('table', { clase: 'tabla-causas' }, [
        crearElemento('caption', { texto: 'Por qué se perdieron las fechas dadas' }),
        crearElemento('thead', {}, [crearElemento('tr', {}, ['Causa', 'Marca', 'Fechas'].map((t) => crearElemento('th', { scope: 'col', texto: t })))]),
        crearElemento('tbody', {}, causas.map((c) => crearElemento('tr', {}, [
          crearElemento('th', { scope: 'row', texto: c.nombre }),
          crearElemento('td', { texto: R.MARCAS[c.marca] }),
          crearElemento('td', { clase: 'cifra', texto: String(c.cantidad) }),
        ]))),
      ]);
    }

    function pintar() {
      const pacientes = ctx.registro.pacientes;
      const fechas = MED.armarFechasCerradas(pacientes);
      const m1 = MED.calcularM1(fechas);
      const m2 = MED.calcularM2(MED.armarFechasConConfirmacion(pacientes), HOY, AJ);
      const m3 = MED.calcularM3(armarPacientesParaM3(ctx.vistaPacientes), HOY);
      const sinDesenlace = R.listarFechasSinDesenlace(pacientes, HOY);

      $('banda-medicion').replaceChildren(
        crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [crearElemento('div', {}, [
          crearElemento('h1', { id: 'titulo-medicion', tabindex: '-1' }, ['Medición', crearBotonAyuda('medicion', 'la medición')]),
        ])]),
        crearElemento('div', { clase: 'aviso-info aviso-info--fijo', role: 'note' }, [crearIcono('info', 20),
          crearElemento('p', { clase: 'aviso-info-texto' }, [crearElemento('strong', { texto: 'Con datos inventados: comprueba que se puede medir, no la cifra real.' }),
            ' Todo sale de lo anotado en la maqueta: el desenlace y el motivo de cada fecha, las llamadas y los vencimientos.'])]),
      );

      const avisoSinDesenlace = sinDesenlace.length
        ? crearElemento('div', { clase: 'aviso aviso--falta' }, [I.crearIconoEstado('falta', 20), crearElemento('div', {}, [
          crearElemento('p', {}, [crearElemento('strong', { texto: `${contar(sinDesenlace.length, 'fecha pasó', 'fechas pasaron')} sin anotar qué pasó: ` }),
            'no entra en la cuenta hasta anotarla.']),
          crearElemento('ul', { clase: 'lista-simple' }, sinDesenlace.map((p) => crearElemento('li', {}, [
            crearElemento('button', { type: 'button', clase: 'boton boton--terciario', 'data-abrir-ficha': p.id }, [`${p.nombre} · fecha del ${ctx.describirFecha(p.quirofano.fecha)}`]),
          ]))),
        ])])
        : null;

      $('medicion-cuerpo').replaceChildren(...[
        avisoSinDesenlace,
        crearElemento('div', { clase: 'medidas' }, [
          crearMedida('m1', 'M1 · Fechas perdidas por algo previsible', deCada100(m1.porCien),
            `${m1.evitables} de ${contar(m1.total, 'fecha de cirugía dada', 'fechas de cirugía dadas')} se perdieron por una causa evitable (suspendidas o movidas).`,
            [['Operadas en su fecha', String(m1.operadas)], ['Perdidas', String(m1.perdidas)], ['· por causa evitable', String(m1.evitables)],
              ['· por causa no evitable', String(m1.noEvitables)], ['· por confirmar (aparte)', String(m1.porConfirmar)]],
            [`Por confirmar, aparte: ${m1.porConfirmar} de ${m1.total} (${deCada100(m1.porCienPorConfirmar)}). No se suman a las evitables ni a las no evitables hasta que se decida su marca.`,
              `Solo cuentan las fechas dadas (autorizadas). Referencia del diagnóstico: hoy, el piso medido es 7 de cada 100 por todas las causas; la meta propuesta, menos de ${formatearCifra(MED.METAS.m1)} de cada 100 por causa evitable.`,
              crearTablaCausas(fechas)], MED.armarTramosM1(m1)),
          crearMedida('m2', 'M2 · Fechas confirmadas a tiempo', deCada100(m2.porCien),
            `${m2.aTiempo} de ${contar(m2.total, 'fecha', 'fechas')} se confirmaron con el paciente ${AJ.diasAnticipacionLlamada} días o más antes (valor de prueba, catálogo 8.1).`,
            [['A tiempo', String(m2.aTiempo)], ['Tarde', String(m2.tarde)], ['Sin confirmar', String(m2.sinConfirmar)]],
            ['Cuentan las fechas autorizadas en las que ya tocaba llamar.'], MED.armarTramosM2(m2)),
          crearMedida('m3', 'M3 · Pacientes con algo vencido mientras esperaban', deCada100(m3.porCien),
            `De ${contar(m3.total, 'paciente', 'pacientes')}, ${m3.conVencido} ${m3.conVencido === 1 ? 'vio' : 'vieron'} vencer su chequeo, una autorización o la cobertura antes de operarse.`,
            null,
            ['Se cuenta con lo anotado hoy: si algo venció y después se renovó, ya no se ve.'], MED.armarTramosM3(m3)),
        ]),
      ].filter(Boolean));
    }

    return Object.freeze({ pintar });
  }

  raiz.QuiroVistaMedicion = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
