'use strict';
// Reglas de estado de la maqueta: qué tan listo está cada paciente de la lista de espera.
// Funciones puras (sin DOM ni reloj): reciben «hoy» y los ajustes como datos.
// Se cargan en el navegador (globalThis.QuiroEstado) y en Node (module.exports) para las pruebas.

(function iniciarModuloEstado(raiz) {
  const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MS_POR_DIA = 24 * 60 * 60 * 1000;

  const PALABRAS = Object.freeze({
    listo: 'Listo',
    caduca: 'Caduca pronto',
    vencido: 'Vencido',
    falta: 'Falta',
  });

  // Gravedad para elegir la parte más urgente: vencido y falta pesan igual (mismo estado visual).
  const GRAVEDAD = Object.freeze({ listo: 0, caduca: 1, vencido: 2, falta: 2 });

  const FILTROS = Object.freeze(['todos', 'listo', 'caduca', 'falta']);

  const NOMBRES_INDICADOR = Object.freeze({
    chequeo: 'Chequeo',
    materiales: 'Materiales',
    quirofano: 'Quirófano',
  });

  function crearResultado(estado, detalle, extra) {
    return Object.assign({ estado, palabra: PALABRAS[estado], detalle }, extra || {});
  }

  function calcularDiasEntre(desde, hasta) {
    const inicio = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
    const fin = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
    return Math.round((fin - inicio) / MS_POR_DIA);
  }

  function sumarDias(fecha, dias) {
    return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
  }

  function sumarMeses(fecha, meses) {
    const destino = new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
    const ultimoDia = new Date(destino.getFullYear(), destino.getMonth() + 1, 0).getDate();
    return new Date(destino.getFullYear(), destino.getMonth(), Math.min(fecha.getDate(), ultimoDia));
  }

  function formatearFecha(fecha) {
    return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]} ${fecha.getFullYear()}`;
  }

  function exigirAjuste(ajustes, clave) {
    if (!ajustes || typeof ajustes[clave] !== 'number') {
      throw new Error(`Falta el ajuste «${clave}»`);
    }
    return ajustes[clave];
  }

  function describirVencimiento(dias) {
    if (dias === 0) return 'vence hoy';
    if (dias === 1) return 'vence mañana';
    return `vence en ${dias} días`;
  }

  function describirVencido(dias) {
    return dias === 1 ? 'venció ayer' : `venció hace ${dias} días`;
  }

  function calcularEstadoVigencia(venceEl, hoy, ajustes) {
    const diasAviso = exigirAjuste(ajustes, 'diasAvisoCaduca');
    if (!venceEl) {
      return crearResultado('falta', 'sin fecha anotada', { venceEl: null });
    }
    const dias = calcularDiasEntre(hoy, venceEl);
    if (dias < 0) {
      return crearResultado('vencido', describirVencido(-dias), { venceEl, diasRestantes: dias });
    }
    if (dias <= diasAviso) {
      return crearResultado('caduca', describirVencimiento(dias), { venceEl, diasRestantes: dias });
    }
    return crearResultado('listo', `vale hasta el ${formatearFecha(venceEl)}`, { venceEl, diasRestantes: dias });
  }

  function calcularVenceAutorizacion(autorizacion, ajustes) {
    const mesesMaximo = exigirAjuste(ajustes, 'mesesMaximoAutorizacion');
    if (!autorizacion || !autorizacion.emitidaEl) return null;
    const limite = sumarMeses(autorizacion.emitidaEl, mesesMaximo);
    if (autorizacion.venceEl && autorizacion.venceEl < limite) return autorizacion.venceEl;
    return limite;
  }

  function crearParteChequeo(nombre, textoFalta, venceEl, hoy, ajustes) {
    const vigencia = calcularEstadoVigencia(venceEl, hoy, ajustes);
    return Object.assign({ nombre, textoFalta }, vigencia);
  }

  function armarPartesChequeo(chequeo, hoy, ajustes) {
    const mesesExamenes = exigirAjuste(ajustes, 'mesesVigenciaExamenes');
    const examenes = chequeo && chequeo.examenes;
    // «Valen hasta» anotado manda; si no está, se sugiere la toma más los meses de prueba (catálogo 2.4).
    let venceExamenes = null;
    if (examenes && examenes.venceEl) venceExamenes = examenes.venceEl;
    else if (examenes && examenes.tomadosEl) venceExamenes = sumarMeses(examenes.tomadosEl, mesesExamenes);
    const partes = [crearParteChequeo(
      'exámenes de sangre',
      'faltan los exámenes de sangre',
      venceExamenes,
      hoy, ajustes)];
    const autorizaciones = (chequeo && chequeo.autorizaciones) || [];
    autorizaciones.forEach((autorizacion) => {
      partes.push(crearParteChequeo(
        `autorización de ${autorizacion.quien}`,
        `falta la autorización de ${autorizacion.quien}`,
        calcularVenceAutorizacion(autorizacion, ajustes),
        hoy, ajustes));
    });
    if (chequeo && chequeo.coberturaVenceEl) {
      partes.push(crearParteChequeo('cobertura del seguro', 'falta la cobertura del seguro',
        chequeo.coberturaVenceEl, hoy, ajustes));
    }
    return partes;
  }

  function elegirParteMasUrgente(partes) {
    return partes.reduce((peor, parte) => {
      const diferencia = GRAVEDAD[parte.estado] - GRAVEDAD[peor.estado];
      if (diferencia > 0) return parte;
      if (diferencia < 0) return peor;
      if (parte.estado === 'falta' && peor.estado !== 'falta') return parte;
      const diasParte = parte.diasRestantes === undefined ? Infinity : parte.diasRestantes;
      const diasPeor = peor.diasRestantes === undefined ? Infinity : peor.diasRestantes;
      return diasParte < diasPeor ? parte : peor;
    });
  }

  function calcularEstadoChequeo(chequeo, hoy, ajustes) {
    const partes = armarPartesChequeo(chequeo, hoy, ajustes);
    const urgente = elegirParteMasUrgente(partes);
    let detalle;
    if (urgente.estado === 'listo') {
      detalle = `todo vigente hasta el ${formatearFecha(urgente.venceEl)}`;
    } else if (urgente.estado === 'falta') {
      detalle = urgente.textoFalta;
    } else {
      detalle = `${urgente.nombre}: ${urgente.detalle}`;
    }
    return crearResultado(urgente.estado, detalle, { partes });
  }

  // Nada de los materiales vence: sus estados son solo Listo o Falta (decisión 13 de loop_015).
  function describirPedidoSinLlegar(pedidoEl) {
    return `pedido el ${formatearFecha(pedidoEl)}, aún no llega`;
  }

  function calcularEstadoMateriales(materiales) {
    if (!materiales || !materiales.hoja) {
      return crearResultado('falta', 'falta la hoja de materiales');
    }
    if (materiales.llegoEl) {
      return crearResultado('listo', `llegó el ${formatearFecha(materiales.llegoEl)}`);
    }
    if (materiales.pedidoEl) {
      return crearResultado('falta', describirPedidoSinLlegar(materiales.pedidoEl));
    }
    return crearResultado('falta', 'falta pedir el material');
  }

  function calcularPartesMateriales(materiales) {
    const m = materiales || {};
    const crearParte = (nombre, resultado) => Object.assign({ nombre }, resultado);
    let llegada = crearResultado('falta', 'nadie ha marcado que llegó');
    if (m.llegoEl) llegada = crearResultado('listo', `alguien marcó que llegó el ${formatearFecha(m.llegoEl)}`);
    else if (m.hoja && m.pedidoEl) llegada = calcularEstadoMateriales(m);
    return [
      crearParte('Hoja de materiales', m.hoja ? crearResultado('listo', 'armada') : crearResultado('falta', 'todavía no se arma')),
      crearParte('Pedido', m.pedidoEl
        ? crearResultado('listo', `pedido el ${formatearFecha(m.pedidoEl)}`)
        : crearResultado('falta', 'todavía no se pide')),
      crearParte('Llegada', llegada),
    ];
  }

  function describirFechaQuirofano(fecha, dias) {
    if (dias === 0) return `hoy, ${formatearFecha(fecha)}`;
    if (dias === 1) return `mañana, ${formatearFecha(fecha)}`;
    return `el ${formatearFecha(fecha)}, en ${dias} días`;
  }

  function calcularEstadoQuirofano(quirofano, hoy) {
    if (!quirofano || !quirofano.fecha) {
      return crearResultado('falta', 'sin fecha de quirófano');
    }
    const dias = calcularDiasEntre(hoy, quirofano.fecha);
    if (dias < 0) {
      return crearResultado('vencido', 'la fecha pasó; falta anotar qué pasó', { diasRestantes: dias });
    }
    if (!quirofano.aprobada) {
      return crearResultado('falta', `fecha tentativa el ${formatearFecha(quirofano.fecha)}, sin aprobar`,
        { diasRestantes: dias });
    }
    return crearResultado('listo', describirFechaQuirofano(quirofano.fecha, dias), { diasRestantes: dias });
  }

  function calcularEstadoPaciente(indicadores) {
    if (!indicadores || indicadores.length === 0) return 'falta';
    if (indicadores.some((i) => i.estado === 'falta' || i.estado === 'vencido')) return 'falta';
    if (indicadores.some((i) => i.estado === 'caduca')) return 'caduca';
    return 'listo';
  }

  function describirQueFalta(indicadores) {
    const claves = Object.keys(NOMBRES_INDICADOR);
    const describir = (clave) => `${NOMBRES_INDICADOR[clave]} (${indicadores[clave].detalle})`;
    const faltan = claves.filter((c) => ['falta', 'vencido'].includes(indicadores[c].estado)).map(describir);
    const caducan = claves.filter((c) => indicadores[c].estado === 'caduca').map(describir);
    if (faltan.length === 0 && caducan.length === 0) {
      return 'Tiene todo para operarse: chequeo vigente, material y quirófano.';
    }
    const frases = [];
    if (faltan.length > 0) frases.push(`Le falta: ${faltan.join('; ')}.`);
    if (caducan.length > 0) frases.push(`Caduca pronto: ${caducan.join('; ')}.`);
    return frases.join(' ');
  }

  function pluralizar(cantidad, singular, plural) {
    return `${cantidad} ${cantidad === 1 ? singular : plural}`;
  }

  function describirTiempoEspera(dias) {
    if (dias <= 0) return 'desde hoy';
    if (dias < 14) return pluralizar(dias, 'día', 'días');
    if (dias < 30) return pluralizar(Math.floor(dias / 7), 'semana', 'semanas');
    if (dias < 365) return pluralizar(Math.floor(dias / 30), 'mes', 'meses');
    const anios = pluralizar(Math.floor(dias / 365), 'año', 'años');
    const meses = Math.floor((dias % 365) / 30);
    return meses === 0 ? anios : `${anios} y ${pluralizar(meses, 'mes', 'meses')}`;
  }

  function normalizarTexto(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function filtrarPacientes(pacientes, criterio) {
    const filtro = criterio && criterio.filtro ? criterio.filtro : 'todos';
    if (!FILTROS.includes(filtro)) {
      throw new Error(`El filtro «${filtro}» no existe`);
    }
    const buscado = normalizarTexto(criterio && criterio.texto);
    return pacientes.filter((p) => {
      if (filtro !== 'todos' && p.estadoGeneral !== filtro) return false;
      if (!buscado) return true;
      // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): por el número del documento («Sin documento» no tiene número)
      const numero = p.documento && typeof p.documento === 'object' ? p.documento.numero : '';
      const campos = [p.nombre, numero, p.cirugia, p.diagnostico].map(normalizarTexto);
      return campos.some((campo) => campo.includes(buscado));
    });
  }

  function contarPorEstado(pacientes) {
    const cuenta = { todos: pacientes.length, listo: 0, caduca: 0, falta: 0 };
    pacientes.forEach((p) => { cuenta[p.estadoGeneral] += 1; });
    return cuenta;
  }

  const api = Object.freeze({
    PALABRAS,
    NOMBRES_INDICADOR,
    calcularDiasEntre,
    sumarDias,
    sumarMeses,
    formatearFecha,
    calcularEstadoVigencia,
    calcularVenceAutorizacion,
    calcularEstadoChequeo,
    calcularEstadoMateriales,
    calcularPartesMateriales,
    calcularEstadoQuirofano,
    calcularEstadoPaciente,
    describirQueFalta,
    describirTiempoEspera,
    filtrarPacientes,
    contarPorEstado,
  });

  raiz.QuiroEstado = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
