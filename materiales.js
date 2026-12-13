'use strict';
// Reglas de materiales de loop_017 (pasos 5 a 7 de la situación propuesta): hoja y sus estados, permisos
// para moverla, plantillas que proponen (no deciden), «lo que se pidió la última vez», pedido y su hora
// límite, stock viejo, mismo material el mismo día, llegada y el indicador «Materiales». Desde loop_018
// (decisión 9): lista sin hoja revisada (catálogo 5.1) y constancia de llegada (7.2), según el ajuste que rige.
// Funciones puras (sin DOM ni reloj): reciben «hoy», «ahora» y los ajustes como datos. Las fechas del
// registro van como texto (AAAA-MM-DD o AAAA-MM-DDTHH:MM:SS), igual que lo que guarda el navegador.
// Se carga en el navegador (globalThis.QuiroMateriales) y en Node (module.exports) para las pruebas.

(function iniciarModuloMateriales(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const E = enNode ? require('./estado.js') : raiz.QuiroEstado;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!E || !R) throw new Error('materiales.js necesita estado.js y reglas.js cargados antes');

  // Orígenes fijos de cada material [P23]; mapas sin prototipo (una clave como «toString» no existe).
  const crearMapa = (objeto) => Object.freeze(Object.assign(Object.create(null), objeto));
  const QUIENES_PONEN = crearMapa({ casa: 'Casa comercial', hospital: 'Hospital', paciente: 'Paciente' });
  const MEDIOS_PEDIDO = crearMapa({ chat: 'chat', telefono: 'teléfono', correo: 'correo', persona: 'en persona', otro: 'otro' });
  const ESTADOS_HOJA = crearMapa({ borrador: 'Borrador', revision: 'En revisión', aprobada: 'Aprobada', devuelta: 'Devuelta' });

  // Qué acción mueve la hoja de qué estado a cuál, y qué permiso pide (decisión 2; catálogo 5.1).
  const TRANSICIONES = crearMapa({
    enviar: { desde: ['borrador', 'devuelta'], hacia: 'revision', permiso: 'enviarHoja' },
    aprobar: { desde: ['revision'], hacia: 'aprobada', permiso: 'aprobarHoja' },
    devolver: { desde: ['revision'], hacia: 'devuelta', permiso: 'devolverHoja' },
    corregir: { desde: ['aprobada', 'revision'], hacia: 'borrador', permiso: 'armarHoja' },
    // loop_029 (§7.1, DV-4): sin el freno de «pedida»: una hoja pedida con el lado viejo es justo el error que se ataja.
    cambioDeLado: { desde: ['revision', 'aprobada'], hacia: 'borrador', permiso: 'armarHoja' },
  });

  const esClave = (mapa, clave) => typeof clave === 'string' && Object.hasOwn(mapa, clave);
  // loop_022: vínculo de un renglón o de un ítem de plantilla con la tabla de materiales (ausente en lo de la versión 4).
  const esVinculoValido = (id) => id === undefined || id === null || (typeof id === 'string' && id.trim() !== '');
  const estaVacio = (valor) => String(valor === undefined || valor === null ? '' : valor).trim() === '';

  function exigirAjuste(ajustes, clave, tipo) {
    const valor = ajustes ? ajustes[clave] : undefined;
    const tipos = { lista: Array.isArray(valor), siNo: typeof valor === 'boolean' };
    const ok = Object.hasOwn(tipos, tipo || '') ? tipos[tipo] : typeof valor === 'number';
    if (!ok) throw new Error(`Falta el ajuste «${clave}»`);
    return valor;
  }

  // ---------- Cada material ----------
  function validarMaterial(material, ajustes) {
    const maxima = exigirAjuste(ajustes, 'cantidadMaximaMaterial');
    const m = material || {};
    const errores = {};
    if (estaVacio(m.nombre)) errores.nombre = 'Escriba el material.';
    if (!esClave(QUIENES_PONEN, m.quienPone)) errores.quienPone = 'Elija quién lo pone: casa comercial, hospital o paciente.';
    const texto = String(m.cantidad === undefined || m.cantidad === null ? '' : m.cantidad).trim();
    const cantidad = Number(texto);
    if (!/^\d+$/.test(texto) || cantidad < 1 || cantidad > maxima) errores.cantidad = `La cantidad va de 1 a ${maxima}, en números enteros.`;
    return errores;
  }

  const seDebePedir = (material) => material.quienPone !== 'paciente';

  // ---------- Estados de la hoja ----------
  function transicionarHoja(estado, accion, permisos, contexto) {
    if (!esClave(TRANSICIONES, accion)) throw new Error(`La acción «${accion}» no existe`);
    const regla = TRANSICIONES[accion];
    if (!permisos || permisos[regla.permiso] !== true) throw new Error(`Este papel no tiene permiso para ${accion} la hoja`);
    if (!regla.desde.includes(estado)) throw new Error(`Una hoja ${ESTADOS_HOJA[estado] || estado} no se puede ${accion}`);
    if (accion === 'corregir' && contexto && contexto.pedida) throw new Error('El material ya se pidió: la hoja no se corrige');
    return regla.hacia;
  }

  const sePuedeEditarHoja = (estado) => estado === 'borrador' || estado === 'devuelta';

  function validarEnvioHoja(hoja) {
    return hoja && hoja.items.length > 0 ? null : 'Agregue al menos un material antes de enviarla.';
  }

  const validarMotivoDevolucion = (motivo) => (estaVacio(motivo) ? 'Escriba el motivo para devolver la hoja.' : null);

  // ---------- Plantillas (decisión 3): proponen, no deciden ----------
  // loop_022: el vínculo con la tabla de materiales viaja con la copia solo si el renglón lo tiene (lo de antes, igual).
  const copiarComoPlantilla = (m) => Object.assign({ nombre: m.nombre, quienPone: m.quienPone, cantidad: m.cantidad, nota: m.nota || '' },
    m.materialId === undefined ? {} : { materialId: m.materialId });

  // loop_022: con la tabla (visibles), lo retirado no se propone para lo nuevo y se avisa (decisión 8).
  function proponerDesdePlantilla(plantilla, itemsActuales, visibles) {
    if (!plantilla || !Array.isArray(plantilla.items)) throw new Error('Falta la plantilla que se quiere usar');
    const presentes = (itemsActuales || []).map((m) => R.normalizarTexto(m.nombre));
    const estaRetirado = (m) => Boolean(m.materialId) && (visibles || []).some((e) => e.id === m.materialId && e.estado === 'retirado');
    const propuestos = [];
    const yaEstaban = [];
    const retirados = [];
    plantilla.items.forEach((m) => {
      if (presentes.includes(R.normalizarTexto(m.nombre))) yaEstaban.push(m.nombre);
      else if (estaRetirado(m)) retirados.push(m.nombre);
      else propuestos.push(copiarComoPlantilla(m));
    });
    return { propuestos, yaEstaban, retirados };
  }

  function validarNombrePlantilla(nombre, plantillas) {
    if (estaVacio(nombre)) return 'Escriba un nombre para la plantilla.';
    const igual = (plantillas || []).find((p) => R.normalizarTexto(p.nombre) === R.normalizarTexto(nombre));
    return igual ? `Ya hay una plantilla «${igual.nombre}» en esta lista.` : null;
  }

  // H5 de la revisión de loop_018: una plantilla leída del guardado del navegador (de la lista o del hospital) se valida.
  function esPlantillaValida(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p) || estaVacio(p.nombre) || typeof p.cirugia !== 'string' || !Array.isArray(p.items)) return false;
    return p.items.every((m) => m && typeof m === 'object' && !estaVacio(m.nombre) && esClave(QUIENES_PONEN, m.quienPone) && Number.isInteger(m.cantidad)
      && esVinculoValido(m.materialId));
  }

  function crearPlantillaDesdeHoja(nombre, cirugia, hoja) {
    return { nombre: String(nombre).trim(), cirugia, items: hoja.items.map(copiarComoPlantilla) };
  }

  function ordenarPlantillas(plantillas, cirugia) {
    const buscada = R.normalizarTexto(cirugia);
    const deEstaCirugia = plantillas.filter((p) => R.normalizarTexto(p.cirugia) === buscada);
    return { deEstaCirugia, otras: plantillas.filter((p) => !deEstaCirugia.includes(p)) };
  }

  // La «memoria» que pidió la usuaria (V5 5): lo que se pidió la última vez para esta cirugía, en otro paciente.
  function buscarLoPedidoLaUltimaVez(pacientes, cirugia, excluirId) {
    const buscada = R.normalizarTexto(cirugia);
    const candidatos = pacientes.filter((p) => p.id !== excluirId && R.normalizarTexto(p.cirugia) === buscada
      && p.materiales && p.materiales.hoja && p.materiales.hoja.pedido);
    if (candidatos.length === 0) return null;
    const ultimo = candidatos.reduce((a, b) => (b.materiales.hoja.pedido.cuando > a.materiales.hoja.pedido.cuando ? b : a));
    return {
      pacienteId: ultimo.id,
      pedidoCuando: ultimo.materiales.hoja.pedido.cuando,
      items: ultimo.materiales.hoja.items.map(copiarComoPlantilla),
    };
  }

  // ---------- Pedido (decisión 5; catálogo 6.1) ----------
  function leerHora(texto) {
    const partes = /^(\d{2}):(\d{2})$/.exec(String(texto || '').trim());
    if (!partes) return null;
    const [horas, minutos] = partes.slice(1).map(Number);
    return horas < 24 && minutos < 60 ? { horas, minutos } : null;
  }

  function validarPedido(datos, ahora) {
    const d = datos || {};
    const errores = {};
    const fecha = R.leerFechaTexto(d.fecha);
    const hora = leerHora(d.hora);
    if (!fecha) errores.fecha = 'Escriba la fecha en que se pidió.';
    if (!hora) errores.hora = 'Escriba la hora en que se pidió.';
    if (!esClave(MEDIOS_PEDIDO, d.medio)) errores.medio = 'Elija por dónde se pidió.';
    else if (d.medio === 'otro' && estaVacio(d.otroMedio)) errores.otroMedio = 'Diga por dónde se pidió.';
    if (fecha && E.calcularDiasEntre(ahora, fecha) > 0) errores.fecha = 'La fecha del pedido no puede ser posterior a hoy.';
    else if (fecha && hora) {
      const momento = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), hora.horas, hora.minutos);
      if (momento > ahora) errores.hora = 'El pedido no puede ser posterior a ahora.';
    }
    return errores;
  }

  // Hora límite: el día de quirófano anterior a la cirugía, a la hora de los ajustes (6.1: «el día anterior,
  // antes de las 10:00»). Se usa el día de quirófano anterior para que una cirugía del lunes se pida el viernes.
  function calcularLimitePedido(fechaCirugia, ajustes) {
    const hora = exigirAjuste(ajustes, 'horaLimitePedido');
    const dias = exigirAjuste(ajustes, 'diasSemanaQuirofano', 'lista');
    const cirugia = R.leerFechaTexto(fechaCirugia);
    if (!cirugia) throw new Error('Falta la fecha de la cirugía');
    const dia = R.ajustarADiaHabil(E.sumarDias(cirugia, -1), dias, -1);
    return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora, 0);
  }

  const obtenerHoja = (paciente) => (paciente && paciente.materiales ? paciente.materiales.hoja : null) || null;
  const sigueEnLista = (p) => !p.operadoEl && !p.salidaEl;

  // Con hoja (5.1 = sí), se pide lo aprobado; sin hoja (5.1 = no), lo anotado, sin revisión.
  function estaListaParaPedir(hoja, usaHoja) {
    if (!hoja || hoja.pedido || !hoja.items.some(seDebePedir)) return false;
    return !usaHoja || hoja.estado === 'aprobada';
  }

  function listarPorPedirHoy(pacientes, ahora, ajustes) {
    const usaHoja = exigirAjuste(ajustes, 'usaHojaMateriales', 'siNo');
    return pacientes
      .filter((p) => sigueEnLista(p) && p.quirofano && p.quirofano.fecha)
      // Una fecha que ya pasó no se pide: se anota qué pasó (O1 de la revisión de loop_017).
      .filter((p) => E.calcularDiasEntre(ahora, R.leerFechaTexto(p.quirofano.fecha)) >= 0)
      .filter((p) => estaListaParaPedir(obtenerHoja(p), usaHoja))
      .map((p) => ({ id: p.id, nombre: p.nombre, fecha: p.quirofano.fecha, limite: calcularLimitePedido(p.quirofano.fecha, ajustes) }))
      .filter((x) => E.calcularDiasEntre(ahora, x.limite) <= 0)
      .map((x) => Object.assign(x, { horaPasada: ahora >= x.limite }))
      .sort((a, b) => a.limite - b.limite || a.id.localeCompare(b.id));
  }

  // ---------- Stock viejo (decisión 6; catálogo 6.2) ----------
  function calcularStockViejo(informadoEl, hoy, ajustes) {
    const meses = exigirAjuste(ajustes, 'mesesStockViejo');
    const informado = R.leerMomentoTexto(informadoEl);
    if (!informado) return { sinDato: true, viejo: false, informadoEl: null };
    const vence = E.sumarMeses(informado, meses);
    return { sinDato: false, viejo: E.calcularDiasEntre(vence, hoy) > 0, informadoEl: informado };
  }

  // ---------- Mismo material el mismo día (decisión 7) ----------
  const materialesAPedir = (paciente) => {
    const hoja = obtenerHoja(paciente);
    return hoja ? hoja.items.filter(seDebePedir) : [];
  };

  function listarMaterialesCompartidosDelDia(pacientes, fecha) {
    const grupos = new Map();
    pacientes.filter((p) => sigueEnLista(p) && p.quirofano && p.quirofano.fecha === fecha).forEach((p) => {
      materialesAPedir(p).forEach((m) => {
        const clave = R.normalizarTexto(m.nombre);
        if (!grupos.has(clave)) grupos.set(clave, { material: m.nombre, pacientes: [] });
        const grupo = grupos.get(clave);
        if (!grupo.pacientes.some((x) => x.id === p.id)) grupo.pacientes.push({ id: p.id, nombre: p.nombre });
      });
    });
    return [...grupos.values()].filter((g) => g.pacientes.length > 1);
  }

  function buscarMismoMaterialMismoDia(pacientes, pacienteId) {
    const paciente = pacientes.find((p) => p.id === pacienteId);
    if (!paciente || !paciente.quirofano || !paciente.quirofano.fecha || !obtenerHoja(paciente)) return [];
    const propios = materialesAPedir(paciente).map((m) => R.normalizarTexto(m.nombre));
    return listarMaterialesCompartidosDelDia(pacientes, paciente.quirofano.fecha)
      .filter((g) => propios.includes(R.normalizarTexto(g.material)) && g.pacientes.some((x) => x.id === pacienteId))
      .map((g) => {
        const propio = materialesAPedir(paciente).find((m) => R.normalizarTexto(m.nombre) === R.normalizarTexto(g.material));
        return { material: propio.nombre, otros: g.pacientes.filter((x) => x.id !== pacienteId) };
      });
  }

  // ---------- Llegada (decisión 8; catálogo 7.1) ----------
  function calcularLlegada(hoja) {
    const aPedir = hoja ? hoja.items.filter(seDebePedir) : [];
    const llegados = aPedir.filter((m) => m.llegoEl);
    const ultimaLlegada = llegados.reduce((ultima, m) => (!ultima || m.llegoEl > ultima ? m.llegoEl : ultima), null);
    return { aPedir: aPedir.length, llegados: llegados.length, todo: aPedir.length > 0 && llegados.length === aPedir.length, ultimaLlegada };
  }

  const resultado = (estado, detalle) => ({ estado, palabra: E.PALABRAS[estado], detalle });
  const fechaDeMomento = (texto) => E.formatearFecha(R.leerMomentoTexto(texto));

  const DETALLE_HOJA_SIN_APROBAR = crearMapa({
    borrador: 'hoja en borrador, sin enviar',
    revision: 'hoja en revisión del tratante',
    devuelta: 'hoja devuelta: hay que corregirla',
  });

  // Nada de los materiales vence: sus estados son solo Listo o Falta (decisión 13 de loop_015).
  function calcularEstadoMateriales(materiales) {
    const hoja = obtenerHoja({ materiales });
    if (!hoja) return resultado('falta', 'falta la hoja de materiales');
    if (hoja.estado !== 'aprobada') return resultado('falta', DETALLE_HOJA_SIN_APROBAR[hoja.estado] || 'hoja sin aprobar');
    const llegada = calcularLlegada(hoja);
    if (llegada.aPedir === 0) return resultado('listo', 'no hay nada que pedir: lo trae el paciente');
    if (!hoja.pedido) return resultado('falta', 'falta pedir el material');
    if (llegada.todo) return resultado('listo', `llegó todo el ${fechaDeMomento(llegada.ultimaLlegada)}`);
    const pedidoEl = fechaDeMomento(hoja.pedido.cuando);
    if (llegada.llegados === 0) return resultado('falta', `pedido el ${pedidoEl}, aún no llega`);
    return resultado('falta', `pedido el ${pedidoEl}, llegó ${llegada.llegados} de ${llegada.aPedir}`);
  }

  function describirMedio(pedido) {
    return pedido.medio === 'otro' ? pedido.otroMedio : MEDIOS_PEDIDO[pedido.medio];
  }

  function calcularPartesMateriales(materiales) {
    const hoja = obtenerHoja({ materiales });
    const parte = (nombre, estado, detalle) => Object.assign({ nombre }, resultado(estado, detalle));
    if (!hoja) {
      return [parte('Hoja de materiales', 'falta', 'todavía no se arma'), parte('Pedido', 'falta', 'todavía no se pide'),
        parte('Llegada', 'falta', 'nadie ha marcado que llegó')];
    }
    const aprobada = hoja.estado === 'aprobada';
    const llegada = calcularLlegada(hoja);
    const partes = [parte('Hoja de materiales', aprobada ? 'listo' : 'falta', aprobada ? 'aprobada' : DETALLE_HOJA_SIN_APROBAR[hoja.estado])];
    if (llegada.aPedir === 0) {
      partes.push(parte('Pedido', aprobada ? 'listo' : 'falta', 'no hay nada que pedir'));
      partes.push(parte('Llegada', aprobada ? 'listo' : 'falta', 'lo trae el paciente'));
      return partes;
    }
    partes.push(hoja.pedido
      ? parte('Pedido', 'listo', `pedido el ${R.formatearFechaHora(R.leerMomentoTexto(hoja.pedido.cuando))}, por ${describirMedio(hoja.pedido)}`)
      : parte('Pedido', 'falta', 'todavía no se pide'));
    // O4 de loop_015: la llegada dice cuánto llegó, sin repetir la fecha del pedido.
    let detalleLlegada = 'nadie ha marcado que llegó';
    if (llegada.todo) detalleLlegada = `llegó todo el ${fechaDeMomento(llegada.ultimaLlegada)}`;
    else if (llegada.llegados > 0) detalleLlegada = `llegó ${llegada.llegados} de ${llegada.aPedir}`;
    partes.push(parte('Llegada', llegada.todo ? 'listo' : 'falta', detalleLlegada));
    return partes;
  }

  // ---------- Lista sin hoja revisada (catálogo 5.1 = no; decisión 4 de loop_017, decisión 9 de loop_018) ----------
  // Se anota qué se pide, cuándo se pidió y si llegó; el estado de la revisión no cuenta: lo anotado se evalúa como
  // una hoja aprobada (nada que pedir, falta pedir, pedido y llegada salen de calcularEstadoMateriales).
  function calcularEstadoSinHoja(materiales) {
    const hoja = obtenerHoja({ materiales });
    if (!hoja || hoja.items.length === 0) return resultado('falta', 'falta anotar qué se pide');
    return calcularEstadoMateriales({ hoja: Object.assign({}, hoja, { estado: 'aprobada' }) });
  }

  function calcularPartesSinHoja(materiales) {
    const hoja = obtenerHoja({ materiales });
    const anotado = Boolean(hoja && hoja.items.length);
    const lista = anotado ? calcularPartesMateriales({ hoja: Object.assign({}, hoja, { estado: 'aprobada' }) }).slice(1)
      : calcularPartesMateriales({ hoja: null }).slice(1);
    return [Object.assign({ nombre: 'Lo que se pide' }, resultado(anotado ? 'listo' : 'falta', anotado ? 'anotado' : 'todavía no se anota')), ...lista];
  }

  function evaluarMateriales(materiales, ajustes) {
    const usaHoja = exigirAjuste(ajustes, 'usaHojaMateriales', 'siNo');
    return usaHoja
      ? { estado: calcularEstadoMateriales(materiales), partes: calcularPartesMateriales(materiales) }
      : { estado: calcularEstadoSinHoja(materiales), partes: calcularPartesSinHoja(materiales) };
  }

  function sePuedeEditarMateriales(hoja, ajustes) {
    const usaHoja = exigirAjuste(ajustes, 'usaHojaMateriales', 'siNo');
    const h = hoja || { estado: 'borrador', pedido: null };
    return usaHoja ? sePuedeEditarHoja(h.estado) : !h.pedido;
  }

  // ---------- Constancia de llegada (catálogo 7.2) ----------
  function validarConstanciaLlegada(texto, ajustes) {
    const pide = exigirAjuste(ajustes, 'constanciaLlegada', 'siNo');
    return pide && estaVacio(texto) ? 'Anote la constancia de llegada (hoja de recepción, hoja de ruta o guía): la pide el hospital.' : null;
  }

  // Lo que debe traer el paciente: se le dice en la llamada de confirmación (catálogo 5.4).
  const listarLoQueTraeElPaciente = (hoja) => (hoja ? hoja.items.filter((m) => m.quienPone === 'paciente') : []);

  // ---------- loop_019 (decisión 4): hoja de quien salió o se operó ----------
  // Es de solo lectura: nadie cambia la hoja, el pedido ni la llegada de un caso cerrado. Nada se borra.
  function esHojaDeSoloLectura(paciente) {
    if (!paciente || typeof paciente !== 'object') throw new Error('Falta el paciente para saber si su hoja se puede cambiar');
    return Boolean(paciente.operadoEl || paciente.salidaEl);
  }

  const COMO_QUEDO_HOJA = crearMapa({ borrador: 'en borrador', revision: 'en revisión', devuelta: 'devuelta' });

  // Lo que faltaba en un caso cerrado ya no es un pendiente: deja el rojo «Falta» y pasa a un texto neutro que dice
  // hasta dónde se llegó. Lo que sí pasó (Listo) se conserva tal cual.
  function describirParteCerrada(parte, hoja) {
    if (parte.estado !== 'falta') return parte;
    const neutro = (detalle) => Object.assign({}, parte, { estado: 'neutro', palabra: null, detalle });
    if (parte.nombre === 'Lo que se pide') return neutro('no se llegó a anotar');
    if (parte.nombre === 'Hoja de materiales') {
      return neutro(hoja ? `no se llegó a aprobar (quedó ${COMO_QUEDO_HOJA[hoja.estado] || 'sin aprobar'})` : 'no se llegó a armar');
    }
    const llegada = calcularLlegada(hoja);
    // «No había nada que pedir» es solo para cuando todo lo traía el paciente; una hoja vacía no se llegó a pedir.
    if (hoja && hoja.items.length > 0 && llegada.aPedir === 0) return neutro('no había nada que pedir');
    if (parte.nombre === 'Pedido' || !hoja || !hoja.pedido) return neutro('no se llegó a pedir');
    return neutro(llegada.llegados > 0 ? `llegó ${llegada.llegados} de ${llegada.aPedir}; el resto no se marcó` : 'no se marcó que llegara');
  }

  function evaluarMaterialesDePaciente(paciente, ajustes) {
    const evaluado = evaluarMateriales(paciente.materiales, ajustes);
    if (!esHojaDeSoloLectura(paciente)) return evaluado;
    const hoja = obtenerHoja(paciente);
    const cierre = paciente.operadoEl ? 'se operó' : 'salió de la lista';
    const estado = evaluado.estado.estado === 'falta'
      ? Object.assign({}, evaluado.estado, { estado: 'neutro', palabra: null, detalle: `${cierre}: la hoja queda como estaba` })
      : evaluado.estado;
    return { estado, partes: evaluado.partes.map((parte) => describirParteCerrada(parte, hoja)) };
  }

  // Cada renglón de la hoja: «paciente» (lo trae él) · «llego» · «falta» (pedido y sin llegar) · «sinPedir» ·
  // «sinMarcar» (caso cerrado: se pidió y nadie marcó que llegara; va en neutro, no en rojo).
  function calcularEstadoLlegadaMaterial(material, hoja, soloLectura) {
    if (material.quienPone === 'paciente') return 'paciente';
    if (!hoja || !hoja.pedido) return 'sinPedir';
    if (material.llegoEl) return 'llego';
    return soloLectura ? 'sinMarcar' : 'falta';
  }

  // ---------- loop_019 (decisión 5): quitar un renglón con el tacho y deshacerlo ----------
  // No cambian lo que reciben: devuelven la lista nueva. Lo quitado guarda su lugar para volver a él.
  function quitarMaterialDeHoja(items, idMaterial) {
    const indice = items.findIndex((m) => m.id === idMaterial);
    if (indice === -1) throw new Error(`El material ${idMaterial} no está en la hoja`);
    return { items: items.filter((m) => m.id !== idMaterial), quitado: { material: items[indice], indice } };
  }

  function deshacerQuitarMaterial(items, quitado) {
    if (!quitado || !quitado.material) throw new Error('No hay un material quitado que devolver');
    if (items.some((m) => m.id === quitado.material.id)) throw new Error(`El material ${quitado.material.id} ya está en la hoja`);
    const lugar = Math.min(quitado.indice, items.length);
    return [...items.slice(0, lugar), quitado.material, ...items.slice(lugar)];
  }

  // ---------- loop_019, iteración 1 (hallazgos 1 y 2 de la revisión): el plazo del aviso «Deshacer» ----------
  // Dura 8 s (decisión 5), pero no vence mientras el foco o el puntero estén dentro del aviso (WCAG 2.2.1, tiempo
  // ajustable); al salir los dos, vuelve a contar el plazo entero. La vista solo ejecuta la acción que esto decide.
  const DURACION_DESHACER_MS = 8000;

  const crearPlazoDeshacer = () => ({ focoDentro: false, punteroDentro: false });
  const estaPausado = (plazo) => plazo.focoDentro || plazo.punteroDentro;

  // Devuelve el plazo nuevo y qué hacer con la cuenta: «pausar», «reanudar» (desde el plazo entero) o «seguir».
  function actualizarPlazoDeshacer(plazo, presencia) {
    if (!plazo || typeof plazo !== 'object') throw new Error('Falta el plazo del aviso «Deshacer»');
    if (!presencia || typeof presencia.focoDentro !== 'boolean' || typeof presencia.punteroDentro !== 'boolean') {
      throw new Error('Falta saber si el foco y el puntero están dentro del aviso');
    }
    const nuevo = { focoDentro: presencia.focoDentro, punteroDentro: presencia.punteroDentro };
    const antes = estaPausado(plazo);
    const ahora = estaPausado(nuevo);
    let accion = 'seguir';
    if (!antes && ahora) accion = 'pausar';
    if (antes && !ahora) accion = 'reanudar';
    return { plazo: nuevo, accion };
  }

  // Si el aviso se cierra con el foco dentro, el foco va al tacho que quedó en el lugar del renglón (o al anterior, si
  // era el último); sin tachos, null: la vista lo manda al título de la sección.
  function elegirFocoTrasCerrarAviso(indice, cantidadTachos) {
    if (!Number.isInteger(indice) || indice < 0) throw new Error('El lugar del renglón quitado tiene que ser un entero desde 0');
    if (!Number.isInteger(cantidadTachos) || cantidadTachos < 0) throw new Error('La cantidad de tachos tiene que ser un entero desde 0');
    return cantidadTachos === 0 ? null : Math.min(indice, cantidadTachos - 1);
  }

  // ---------- loop_022 (decisiones 6 a 8; §1.5 y §5.5 de DISENO_TABLAS_REFERENCIA.md) ----------
  // Plantillas: un nombre repetido no es error, es pregunta («¿la reemplaza?»).
  const { esFirmaValida } = R; // la regla común de firma (M3 de la revisión)
  const exigirFirma = (firma) => {
    if (!esFirmaValida(firma)) throw new Error('Falta la firma: papel, nombre y cuándo');
  };
  const mismoNombre = (a, b) => R.normalizarTexto(a) === R.normalizarTexto(b);

  function revisarNombrePlantilla(nombre, plantillas) {
    if (estaVacio(nombre)) return { error: 'Escriba un nombre para la plantilla.', existente: null };
    return { error: null, existente: (plantillas || []).find((p) => mismoNombre(p.nombre, nombre)) || null };
  }

  const numeroDeId = (id, prefijo) => (typeof id === 'string' && id.startsWith(prefijo) && /^\d+$/.test(id.slice(prefijo.length)) ? Number(id.slice(prefijo.length)) : 0);
  const crearIdSiguiente = (lista, prefijo) => `${prefijo}${lista.reduce((mayor, x) => Math.max(mayor, numeroDeId(x.id, prefijo)), 0) + 1}`;
  // Un renglón guarda su vínculo siempre (null si no tiene) cuando va a una plantilla nueva.
  const copiarParaPlantillaNueva = (m) => Object.assign(copiarComoPlantilla(m), { materialId: m.materialId || null });

  function guardarPlantilla(plantillas, datos, firma, reemplazar) {
    const d = datos || {};
    if (estaVacio(d.nombre)) throw new Error('Falta el nombre de la plantilla');
    if (!Array.isArray(d.items) || d.items.length === 0) throw new Error('Una plantilla necesita al menos un material');
    exigirFirma(firma);
    const lista = plantillas || [];
    const { existente } = revisarNombrePlantilla(d.nombre, lista);
    if (existente && !reemplazar) throw new Error(`Ya hay una plantilla «${existente.nombre}»: confirme si la reemplaza`);
    const contenido = { cirugia: d.cirugia, items: d.items.map(copiarParaPlantillaNueva), papel: firma.papel, nombreFirma: firma.nombre, cuando: firma.cuando };
    if (existente) return lista.map((p) => (p === existente ? Object.assign({ id: p.id, nombre: p.nombre }, contenido) : p));
    return [...lista, Object.assign({ id: crearIdSiguiente(lista, 'pl'), nombre: String(d.nombre).trim() }, contenido)];
  }

  // Renglones: la «foto» es el nombre (lo que se escribió) y el vínculo, el id del elemento de la tabla.
  const PREFIJO_RENGLON = 'm';
  // loop_035 (§3.4, D-113 (4)): «equivalente» = quien administra el hospital le asignó un material de su catálogo
  const ESTADOS_PROPUESTA = crearMapa({ pendiente: 'Propuesto', aceptada: 'Aceptado', rechazada: 'Rechazado', equivalente: 'Equivalente del catálogo' });

  function crearRenglonDesdeTabla(items, elemento) {
    if (!elemento || estaVacio(elemento.id) || estaVacio(elemento.nombre)) throw new Error('Falta el material de la tabla');
    if (elemento.estado === 'retirado') throw new Error(`«${elemento.nombre}» está retirado: no se ofrece para lo nuevo`);
    return { id: crearIdSiguiente(items || [], PREFIJO_RENGLON), nombre: elemento.nombre, quienPone: elemento.quienPone, cantidad: 1, nota: '', llegoEl: null,
      materialId: elemento.id, propuesta: null };
  }

  // propuestaPor: la firma de quien lo escribió si queda «propuesto» (postgradista); null si entra vinculado (titular).
  function crearRenglonNuevo(items, datos, propuestaPor) {
    const d = datos || {};
    if (estaVacio(d.nombre)) throw new Error('Falta el nombre del material');
    if (propuestaPor) exigirFirma(propuestaPor);
    return {
      id: crearIdSiguiente(items || [], PREFIJO_RENGLON), nombre: String(d.nombre).trim(), quienPone: d.quienPone, cantidad: convertirCantidad(d.cantidad),
      nota: String(d.nota || '').trim(), llegoEl: null, materialId: null,
      propuesta: propuestaPor ? { estado: 'pendiente', propuestaPor, resueltaPor: null } : null,
    };
  }

  // Lo escrito en el campo «Cantidad» llega como texto: si es un entero, se guarda como número; si no, tal cual, para
  // que validarRenglones diga el error.
  const convertirCantidad = (valor) => (typeof valor === 'string' && /^\d+$/.test(valor.trim()) ? Number(valor.trim()) : valor);
  const CAMPOS_RENGLON = Object.freeze(['nombre', 'quienPone', 'cantidad', 'nota']);

  // Un renglón vinculado cuyo nombre ya no coincide con su elemento pierde el vínculo (§1.5). Sin la tabla, se compara
  // con el nombre anterior.
  function actualizarRenglon(items, id, cambios, visibles) {
    const indice = (items || []).findIndex((m) => m.id === id);
    if (indice === -1) throw new Error(`El material ${id} no está en la hoja`);
    const antes = items[indice];
    const despues = Object.assign({}, antes);
    CAMPOS_RENGLON.filter((campo) => Object.hasOwn(cambios || {}, campo)).forEach((campo) => {
      despues[campo] = campo === 'cantidad' ? convertirCantidad(cambios.cantidad) : cambios[campo];
    });
    if (despues.materialId && !mismoNombre(despues.nombre, antes.nombre)) {
      const elemento = (visibles || []).find((e) => e.id === despues.materialId);
      if (!elemento || !mismoNombre(despues.nombre, elemento.nombre)) despues.materialId = null;
    }
    return items.map((m, i) => (i === indice ? despues : m));
  }

  function validarRenglones(items, ajustes) {
    const errores = {};
    (items || []).forEach((m) => {
      const e = validarMaterial(m, ajustes);
      if (Object.keys(e).length) errores[m.id] = e;
    });
    return Object.keys(errores).length ? errores : null;
  }

  const describirNota = (nota) => (estaVacio(nota) ? 'sin nota' : `«${String(nota).trim()}»`);

  // Lo que cambió entre dos versiones de la hoja, en una frase para la entrada del historial («Guardar borrador»).
  function describirCambiosHoja(antes, despues) {
    const previos = new Map((antes || []).map((m) => [m.id, m]));
    const actuales = new Set((despues || []).map((m) => m.id));
    const cambios = [];
    const agregados = [];
    (despues || []).forEach((m) => {
      const p = previos.get(m.id);
      if (!p) { agregados.push(`se agregó ${m.nombre} (${m.cantidad})`); return; }
      if (String(p.cantidad) !== String(m.cantidad)) cambios.push(`cantidad de ${m.nombre}: ${p.cantidad} → ${m.cantidad}`);
      if ((p.nota || '').trim() !== (m.nota || '').trim()) cambios.push(`nota de ${m.nombre}: ${describirNota(p.nota)} → ${describirNota(m.nota)}`);
      if (p.nombre !== m.nombre) cambios.push(`«${p.nombre}» pasó a llamarse «${m.nombre}»`);
      if (p.quienPone !== m.quienPone) cambios.push(`quién pone ${m.nombre}: ${QUIENES_PONEN[p.quienPone] || p.quienPone} → ${QUIENES_PONEN[m.quienPone] || m.quienPone}`);
    });
    const quitados = (antes || []).filter((m) => !actuales.has(m.id)).map((m) => `se quitó ${m.nombre}`);
    return [...cambios, ...agregados, ...quitados].join('; ');
  }

  function esPropuestaValida(p) {
    if (p === undefined || p === null) return true;
    if (typeof p !== 'object' || Array.isArray(p) || !esClave(ESTADOS_PROPUESTA, p.estado) || !esFirmaValida(p.propuestaPor)) return false;
    return p.estado === 'pendiente' ? p.resueltaPor === null : esFirmaValida(p.resueltaPor);
  }

  // Un renglón leído del guardado (H2 de loop_016): lo nuevo de loop_022 (vínculo y propuesta) se valida; lo demás, como
  // en la versión 4, que no validaba los renglones (así un guardado viejo nunca se descarta por eso).
  const esRenglonValido = (m) => Boolean(m) && typeof m === 'object' && !Array.isArray(m) && typeof m.id === 'string' && typeof m.nombre === 'string'
    && esVinculoValido(m.materialId) && esPropuestaValida(m.propuesta);

  const esPendiente = (m) => Boolean(m.propuesta) && m.propuesta.estado === 'pendiente';

  function listarPropuestosPendientes(pacientes) {
    return (pacientes || []).filter(sigueEnLista).flatMap((p) => {
      const hoja = obtenerHoja(p);
      return hoja ? hoja.items.filter(esPendiente).map((m) => ({ pacienteId: p.id, pacienteNombre: p.nombre, renglonId: m.id, nombre: m.nombre, propuestaPor: m.propuesta.propuestaPor })) : [];
    });
  }

  const resolver = (m, estado, firma, materialId) => Object.assign({}, m, { materialId, propuesta: Object.assign({}, m.propuesta, { estado, resueltaPor: firma }) });

  // Resuelve todos los pendientes con ese nombre en la lista: se decide una vez por material, no por hoja. Solo cambian el
  // vínculo y la marca de lo pendiente; el nombre escrito no (foto y vínculo, B9).
  function resolverPendientesPorNombre(pacientes, nombre, estado, materialId, firma) {
    let resueltos = 0;
    const nuevos = (pacientes || []).map((p) => {
      const hoja = obtenerHoja(p);
      if (!hoja || !sigueEnLista(p) || !hoja.items.some((m) => esPendiente(m) && mismoNombre(m.nombre, nombre))) return p;
      const items = hoja.items.map((m) => {
        if (!esPendiente(m) || !mismoNombre(m.nombre, nombre)) return m;
        resueltos += 1;
        return resolver(m, estado, firma, materialId);
      });
      return Object.assign({}, p, { materiales: Object.assign({}, p.materiales, { hoja: Object.assign({}, hoja, { items }) }) });
    });
    if (resueltos === 0) throw new Error(`No hay ningún propuesto pendiente «${nombre}»`);
    return nuevos;
  }

  function aceptarPropuesto(pacientes, nombre, elementoId, firma) {
    exigirFirma(firma);
    if (estaVacio(elementoId)) throw new Error('Falta el material de la tabla al que se vincula');
    return resolverPendientesPorNombre(pacientes, nombre, 'aceptada', elementoId, firma);
  }

  // loop_035 (§3.4): quien administra el hospital le asigna al propuesto un material activo de su catálogo
  function asignarEquivalentePropuesto(pacientes, nombre, equivalenteId, firma) {
    exigirFirma(firma);
    if (estaVacio(equivalenteId)) throw new Error('Falta el material del catálogo que se asigna como equivalente');
    return resolverPendientesPorNombre(pacientes, nombre, 'equivalente', equivalenteId, firma);
  }

  function rechazarPropuesto(items, id, firma) {
    exigirFirma(firma);
    const renglon = (items || []).find((m) => m.id === id);
    if (!renglon || !esPendiente(renglon)) throw new Error(`El material ${id} no es un propuesto pendiente`);
    return items.map((m) => (m === renglon ? resolver(m, 'rechazada', firma, null) : m));
  }

  // ---------- loop_022, paso 4: la hoja se edita en memoria hasta «Guardar borrador» o «Enviar» (§3) ----------
  // Comparación sin importar el orden de las claves de cada renglón (sí el orden de los renglones).
  const ordenarClaves = (valor) => {
    if (Array.isArray(valor)) return valor.map(ordenarClaves);
    if (!valor || typeof valor !== 'object') return valor;
    return Object.fromEntries(Object.keys(valor).sort().map((clave) => [clave, ordenarClaves(valor[clave])]));
  };

  const hayCambiosHoja = (antes, despues) => JSON.stringify(ordenarClaves(antes || [])) !== JSON.stringify(ordenarClaves(despues || []));

  // «Corregir hoja»: una hoja enviada (en revisión o aprobada, sin pedir) vuelve a borrador y anota quién y cuándo.
  function corregirHoja(hoja, permisos, firma) {
    if (!hoja || typeof hoja !== 'object') throw new Error('Falta la hoja que se quiere corregir');
    exigirFirma(firma);
    const estado = transicionarHoja(hoja.estado, 'corregir', permisos, { pedida: Boolean(hoja.pedido) });
    return Object.assign({}, hoja, { estado, aprobacion: null, correccion: Object.assign({}, firma) });
  }

  // Lo que se agregó desde una plantilla (ya revisado en la propuesta) entra al final, con ids que no chocan con la hoja
  // guardada ni con la que se edita (un id que se reusara haría decir al historial que un material «pasó a llamarse» otro).
  function agregarRenglonesDePlantilla(items, propuestos, otros) {
    if (!Array.isArray(propuestos)) throw new Error('Falta la propuesta de la plantilla');
    return propuestos.reduce((lista, m) => {
      const id = crearIdSiguiente([...lista, ...(otros || [])], PREFIJO_RENGLON);
      return [...lista, { id, nombre: m.nombre, quienPone: m.quienPone, cantidad: m.cantidad, nota: m.nota || '', llegoEl: null, materialId: m.materialId || null, propuesta: null }];
    }, [...(items || [])]);
  }

  // Si el titular aceptó o rechazó un propuesto mientras la hoja se editaba, la edición recibe esa resolución (vínculo y
  // firma) sin perder lo que se cambió. Un renglón renombrado en la edición ya no es el mismo propuesto.
  function copiarResolucionPropuestos(edicion, guardados) {
    return (edicion || []).map((m) => {
      if (!esPendiente(m)) return m;
      const g = (guardados || []).find((x) => x.id === m.id);
      if (!g || !g.propuesta || g.propuesta.estado === 'pendiente' || !mismoNombre(g.nombre, m.nombre)) return m;
      return Object.assign({}, m, { materialId: g.materialId, propuesta: g.propuesta });
    });
  }

  // ---------- loop_027: lo que le falta a la hoja para que la fecha no corra riesgo (DISENO_ALERTA_FICHA_EQUIPO.md §3.2) ----------
  // «Rechazada» del dueño = «devuelta» (§0.2). Un estado ajeno (guardado raro) cuenta como sin aprobar, igual que arriba.
  const RIESGO_HOJA = crearMapa({
    borrador: 'Hoja de materiales en borrador: falta enviarla y que la aprueben',
    revision: 'Hoja de materiales sin aprobar: está en revisión',
    devuelta: 'Hoja de materiales devuelta: hay que corregirla',
  });

  function describirRiesgoMateriales(materiales, ajustes) {
    const usaHoja = exigirAjuste(ajustes, 'usaHojaMateriales', 'siNo');
    const hoja = obtenerHoja({ materiales });
    if (!usaHoja) return hoja && Array.isArray(hoja.items) && hoja.items.length > 0 ? null : 'Falta anotar qué material se pide';
    if (!hoja) return 'Falta armar la hoja de materiales';
    if (hoja.estado === 'aprobada') return null;
    // loop_029 (M10): dice por qué hay que volver a mirarla, antes que la fila de su estado.
    if (hoja.cambioLado) return 'Cambió el lado de la cirugía: hay que revisar la hoja de materiales y que la aprueben';
    return RIESGO_HOJA[hoja.estado] || 'Hoja de materiales sin aprobar';
  }

  // ---------- loop_029: el cambio de lado y la hoja (DISENO_LADO_CIRUGIA.md §7, M8, M9, §9) ----------
  const ESTADOS_QUE_SOLO_ANOTAN = Object.freeze(['borrador', 'devuelta']);
  const ESTADOS_CON_AVISO_LADO = Object.freeze(['borrador', 'devuelta', 'revision']);
  const esLadoAnterior = (lado) => lado === '' || R.esLadoValido(lado);

  function esCambioLadoValido(valor) {
    if (valor === undefined || valor === null) return true;
    if (typeof valor !== 'object' || Array.isArray(valor)) return false;
    return esLadoAnterior(valor.anterior) && R.esLadoValido(valor.nuevo) && valor.anterior !== valor.nuevo
      && esFirmaValida({ papel: valor.papel, nombre: valor.nombre, cuando: valor.cuando });
  }

  // cambio: lo que devolvió R.prepararCambioLado; firma: la misma persona y minuto que la entrada del paciente. No muta.
  function devolverHojaPorCambioDeLado(hoja, cambio, permisos, firma, ajustes) {
    const usaHoja = exigirAjuste(ajustes, 'usaHojaMateriales', 'siNo');
    exigirFirma(firma);
    const cambioLado = cambio && typeof cambio === 'object'
      ? { anterior: cambio.anterior, nuevo: cambio.nuevo, papel: firma.papel, nombre: firma.nombre, cuando: firma.cuando } : null;
    if (!cambioLado || !esCambioLadoValido(cambioLado)) throw new Error('Falta el cambio de lado: anterior y nuevo distintos');
    // Sin hoja revisada (5.1 = no) no hay «enviada» ni «aprobada»: la hoja no cambia (DV-5).
    if (!usaHoja || !hoja) return { hoja: hoja || null, volvioABorrador: false };
    if (ESTADOS_QUE_SOLO_ANOTAN.includes(hoja.estado)) return { hoja: Object.assign({}, hoja, { cambioLado }), volvioABorrador: false };
    if (!TRANSICIONES.cambioDeLado.desde.includes(hoja.estado)) throw new Error(`Una hoja en estado «${hoja.estado}» no se puede devolver por el cambio de lado`);
    const estado = transicionarHoja(hoja.estado, 'cambioDeLado', permisos);
    return { hoja: Object.assign({}, hoja, { estado, aprobacion: null, cambioLado }), volvioABorrador: true };
  }

  const describirLadoAnterior = (lado) => lado || 'sin anotar';

  // El aviso se ve hasta que la hoja se aprueba de nuevo (D-L5): quien aprueba lo lee antes de aprobar.
  function describirAvisoCambioLado(hoja) {
    if (!hoja || !hoja.cambioLado || !ESTADOS_CON_AVISO_LADO.includes(hoja.estado)) return null;
    const c = hoja.cambioLado;
    const pedido = hoja.pedido
      ? ` El material ya se pidió el ${describirMomento(hoja.pedido.cuando)}: confirme con quien lo recibe que corresponde al lado nuevo.` : '';
    return {
      titulo: 'Cambió el lado: revise la hoja.',
      detalle: `Pasó de ${describirLadoAnterior(c.anterior)} a ${c.nuevo} el ${describirMomento(c.cuando)}, por ${c.nombre}.${pedido}`,
    };
  }

  // ---------- loop_027: hoja aprobada imprimible (§6.1). Imprimir es leer: vale también en solo lectura (D-8) ----------
  function puedeImprimirHoja(hoja, ajustes) {
    const usaHoja = exigirAjuste(ajustes, 'usaHojaMateriales', 'siNo');
    return usaHoja && Boolean(hoja) && hoja.estado === 'aprobada';
  }

  const describirMomento = (texto) => R.formatearFechaHora(R.leerMomentoTexto(texto));

  function describirFechaQuirofanoImpresa(quirofano) {
    const fecha = quirofano ? R.leerFechaTexto(quirofano.fecha) : null;
    if (!fecha) return 'sin fecha';
    return quirofano.aprobada ? E.formatearFecha(fecha) : `${E.formatearFecha(fecha)} (tentativa, sin aprobar)`;
  }

  // loop_029, paso 3b (Q4-4, decisión del Director): en una lista que usa el lado, una hoja aprobada con el lado sin
  // anotar no se imprime: va firmada a otra área y no debe salir con implantes sin lado. Cambia §8.1 solo para imprimir.
  const MENSAJE_FRENO_LADO = 'Anote el lado de la cirugía antes de imprimir la hoja';

  function describirFrenoImpresion({ paciente, hoja }, ajustes) {
    const faltaLado = R.faltaAnotarLado(paciente, ajustes);
    return faltaLado && puedeImprimirHoja(hoja, ajustes) ? MENSAJE_FRENO_LADO : null;
  }

  // ---------- loop_035 (§3.5, D-107 (2)): el formato de impresión que carga el hospital ----------
  // Es dato: título, código, recuadros de firma y pie. Lo que QUIRO exige imprimir queda en el código y no se toca.
  const FORMATO_IMPRESION_DE_FABRICA = Object.freeze({ titulo: 'Hoja de materiales', codigo: '', recuadros: Object.freeze(['Tratante', 'Recibido por']), pie: '' });
  const CARACTERES_QUE_NO_SE_VEN = /[\u{0}-\u{1f}\u{7f}]/u;
  const TEXTO_CONTROL = 'Quite los caracteres especiales que no se ven.';

  function exigirRegla(reglas, clave) {
    if (!reglas || !Number.isInteger(reglas[clave])) throw new Error(`Falta la regla «${clave}»`);
    return reglas[clave];
  }

  // Un campo de texto del formato: control primero (gana), luego vacío (si es obligatorio), luego largo.
  function revisarCampoFormato(valor, { obligatorio, vacio, maximo, largo }) {
    const texto = String(valor === undefined || valor === null ? '' : valor).trim();
    if (CARACTERES_QUE_NO_SE_VEN.test(texto)) return TEXTO_CONTROL;
    if (obligatorio && texto === '') return vacio;
    return texto.length > maximo ? largo(maximo, texto.length) : null;
  }

  // datos = { titulo, codigo, recuadros: [texto], pie } → { campo: texto } (vacío = sin errores)
  function validarFormatoImpresion(datos, reglas) {
    const maximos = ['maximoTituloImpresion', 'maximoCodigoImpresion', 'maximoRecuadroImpresion', 'maximoPieImpresion', 'maximoRecuadros']
      .map((clave) => exigirRegla(reglas, clave));
    const [titulo, codigo, recuadro, pie, cuantosRecuadros] = maximos;
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error('Falta el formato de impresión');
    const recuadros = Array.isArray(datos.recuadros) ? datos.recuadros : [];
    const errores = {};
    const anotar = (campo, error) => { if (error) errores[campo] = error; };
    anotar('titulo', revisarCampoFormato(datos.titulo, { obligatorio: true, vacio: 'Escriba el título de la hoja.', maximo: titulo,
      largo: (max, n) => `El título lleva hasta ${max} caracteres; tiene ${n}.` }));
    anotar('codigo', revisarCampoFormato(datos.codigo, { maximo: codigo, largo: (max, n) => `El código lleva hasta ${max} caracteres; tiene ${n}.` }));
    if (recuadros.length > cuantosRecuadros) anotar('recuadros', `Hasta ${cuantosRecuadros} recuadros de firma.`);
    else {
      recuadros.forEach((texto, i) => anotar(`recuadro${i + 1}`, revisarCampoFormato(texto, { obligatorio: i === 0, vacio: 'Escriba quién firma en el primer recuadro.',
        maximo: recuadro, largo: (max, n) => `Cada recuadro lleva hasta ${max} caracteres; tiene ${n}.` })));
      if (recuadros.length === 0) anotar('recuadro1', 'Escriba quién firma en el primer recuadro.');
    }
    anotar('pie', revisarCampoFormato(datos.pie, { maximo: pie, largo: (max, n) => `La nota al pie lleva hasta ${max} caracteres; tiene ${n}.` }));
    return errores;
  }

  const limpiarFormato = (texto) => String(texto === undefined || texto === null ? '' : texto).trim();

  // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): la hoja recibe la identidad ya dicha, dos textos (fecha de nacimiento y documento);
  // sin ellos no se imprime: una hoja suelta tiene que volver a su paciente con los dos identificadores.
  function exigirIdentidadImpresa(paciente) {
    const identidad = paciente ? paciente.identidad : null;
    const esTextoVisible = (v) => typeof v === 'string' && v.trim() !== '';
    if (!identidad || !esTextoVisible(identidad.fechaNacimiento) || !esTextoVisible(identidad.documento)) {
      throw new Error('Falta la identidad del paciente (fecha de nacimiento y documento) para imprimir la hoja');
    }
    return identidad;
  }

  function armarHojaImpresa({ paciente, hoja, contexto, impresoEl, formato }, ajustes) {
    if (!puedeImprimirHoja(hoja, ajustes)) throw new Error('Solo se imprime una hoja de materiales aprobada');
    const freno = describirFrenoImpresion({ paciente, hoja }, ajustes);
    if (freno) throw new Error(freno);
    const identidad = exigirIdentidadImpresa(paciente);
    const alergias = String(paciente.alergias || '').trim();
    // loop_029 (M12): el lado de este momento, con la misma regla que las pantallas (A1, A3).
    const cirugia = R.describirCirugiaConLado({ cirugia: paciente.cirugia, lado: paciente.lado }, ajustes);
    const base = `${paciente.nombre} · Nació el ${identidad.fechaNacimiento} · ${identidad.documento}`;
    const f = formato || FORMATO_IMPRESION_DE_FABRICA;
    const notaPie = limpiarFormato(f.pie);
    const pieQuiro = `QUIRO · maqueta con datos inventados · impresa el ${R.formatearFechaHora(impresoEl)}`;
    return {
      titulo: limpiarFormato(f.titulo),
      codigo: limpiarFormato(f.codigo),
      // Paso 3b (H-QA4-2): va en la cabecera de la tabla, que se repite en cada hoja: una hoja suelta vuelve a su paciente.
      // loop_029 (D-L12): con el lado, una página suelta con implantes no queda sin lado.
      identificacion: `${base}${cirugia.lado ? ` · ${cirugia.lado}` : ''}`,
      // Paso 3b (Q4-2): las partes, para que la vista dibuje el lado en negrita (desde la página 2 es lo único que lo dice)
      identificacionPartes: { base, lado: cirugia.lado },
      cirugia,
      encabezado: [['Hospital', contexto.hospital], ['Servicio', contexto.servicio], ['Lista', contexto.lista], ['Paciente', paciente.nombre],
        ['Fecha de nacimiento', identidad.fechaNacimiento], ['Documento', identidad.documento], ['Cirugía', cirugia.texto], ['Fecha de quirófano', describirFechaQuirofanoImpresa(paciente.quirofano)]],
      alergia: alergias ? { hay: true, texto: alergias } : { hay: false, texto: 'Alergias: ninguna anotada' },
      columnas: ['N.º', 'Material', 'Cantidad', 'Quién lo pone', 'Nota'],
      renglones: hoja.items.map((m, i) => ({
        numero: i + 1, material: m.nombre, cantidad: m.cantidad, quienPone: QUIENES_PONEN[m.quienPone] || m.quienPone, nota: m.nota || '',
      })),
      aprobacion: hoja.aprobacion ? `Aprobada por ${hoja.aprobacion.nombre} el ${describirMomento(hoja.aprobacion.cuando)}` : 'Aprobada (sin firma registrada)',
      recuadros: (f.recuadros || []).map(limpiarFormato).filter((r) => r !== ''),
      lineasRecuadro: ['Nombre', 'Firma y sello', 'Fecha'],
      // El pie de QUIRO no se quita: la nota del hospital va antes
      pie: notaPie ? `${notaPie} · ${pieQuiro}` : pieQuiro,
    };
  }

  const api = Object.freeze({
    QUIENES_PONEN,
    describirRiesgoMateriales,
    puedeImprimirHoja,
    armarHojaImpresa,
    FORMATO_IMPRESION_DE_FABRICA,
    validarFormatoImpresion,
    asignarEquivalentePropuesto,
    MEDIOS_PEDIDO,
    ESTADOS_HOJA,
    validarMaterial,
    transicionarHoja,
    sePuedeEditarHoja,
    validarEnvioHoja,
    validarMotivoDevolucion,
    proponerDesdePlantilla,
    validarNombrePlantilla,
    crearPlantillaDesdeHoja,
    ordenarPlantillas,
    buscarLoPedidoLaUltimaVez,
    validarPedido,
    calcularLimitePedido,
    listarPorPedirHoy,
    calcularStockViejo,
    buscarMismoMaterialMismoDia,
    listarMaterialesCompartidosDelDia,
    calcularLlegada,
    calcularEstadoMateriales,
    calcularPartesMateriales,
    describirMedio,
    listarLoQueTraeElPaciente,
    esPlantillaValida,
    evaluarMateriales,
    sePuedeEditarMateriales,
    validarConstanciaLlegada,
    esHojaDeSoloLectura,
    evaluarMaterialesDePaciente,
    calcularEstadoLlegadaMaterial,
    quitarMaterialDeHoja,
    deshacerQuitarMaterial,
    DURACION_DESHACER_MS,
    crearPlazoDeshacer,
    actualizarPlazoDeshacer,
    elegirFocoTrasCerrarAviso,
    ESTADOS_PROPUESTA,
    revisarNombrePlantilla,
    guardarPlantilla,
    crearRenglonDesdeTabla,
    crearRenglonNuevo,
    actualizarRenglon,
    validarRenglones,
    describirCambiosHoja,
    esRenglonValido,
    listarPropuestosPendientes,
    aceptarPropuesto,
    rechazarPropuesto,
    hayCambiosHoja,
    corregirHoja,
    agregarRenglonesDePlantilla,
    copiarResolucionPropuestos,
    devolverHojaPorCambioDeLado,
    describirFrenoImpresion,
    describirAvisoCambioLado,
    esCambioLadoValido,
  });

  raiz.QuiroMateriales = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
