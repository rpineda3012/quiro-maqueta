'use strict';
// Página «Hoja de materiales» de un paciente (pasos 5 a 7; decisiones 2, 3 y 5 a 8 de loop_017): la hoja con
// quién pone cada material, plantillas que proponen y no deciden, envío, aprobación o devolución por papel,
// pedido (QUIRO no le escribe a la casa comercial), llegada por material, stock viejo y mismo material el
// mismo día. Banda fija con la identidad del paciente, cuerpo que se desplaza y pie de acciones fijo.
// loop_018 (decisiones 9 y 13): si la lista no usa hoja revisada (ajuste 5.1), la página es «Pedido de materiales» (solo
// se anota qué se pide, cuándo y si llegó); si el hospital pide constancia de llegada (7.2), marcar que llegó la pide;
// y además de las plantillas de la lista se ven las del hospital.
// loop_019 (decisiones 4 y 5): la hoja de quien salió o se operó es de solo lectura y lo que faltaba va en texto neutro;
// cada renglón se quita con un tacho y se puede deshacer durante 8 segundos. Iteración 1: el aviso no vence con el foco
// o el puntero dentro, y al vencer se quita solo el aviso (lo escrito en la página y el foco no se tocan).
// loop_022, paso 4 (decisiones 6 a 9; §3, §7 y §8 de DISENO_TABLAS_REFERENCIA.md): cada renglón se edita aquí mismo
// (descripción, cantidad, medida o nota, quién lo pone). Lo editado vive en memoria (vista.hojaEdicion) hasta «Guardar
// borrador» o «Enviar», que dejan UNA entrada firmada con lo que cambió. Se agrega buscando en la tabla (combobox) o con
// una plantilla; lo que no está en la tabla entra a ella si lo escribe el titular o queda «propuesto» si lo escribe la
// postgradista; el titular lo acepta o lo rechaza. «Guardar como plantilla» pregunta si reemplaza. «Corregir hoja» deja
// quién y cuándo. El código CIE del paciente se busca con el mismo combobox. N3 de loop_019: quitar, deshacer y agregar
// tocan solo su renglón (nunca se redibuja la hoja entera mientras se edita), así lo escrito en otros campos queda.
// loop_025 (D-75; §12.7): «Usar una plantilla» ofrece solo las de la especialidad de la lista: a la vista, las de la
// cirugía del paciente (de la lista, «lo que se pidió la última vez» y del hospital); «Buscar otra plantilla» encuentra
// las demás de la especialidad. La regla de qué se ofrece vive en plantillas_hospital.js (armarOfertaPlantillas).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaMateriales).

(function iniciarVistaMateriales(raiz) {
  const ULTIMA_VEZ = 'ultimaVez';
  const CAMPOS_RENGLON = Object.freeze(['nombre', 'cantidad', 'nota', 'quienPone']);

  function crear(ctx) {
    const { E, R, M, D, T, P, CIE, AJ, I, HOY, vista, $ } = ctx;
    const { crearElemento, crearCampo, crearIconoEstado, crearIcono, crearBotonIconoTexto, crearEtiquetaEstado, crearBotonAyuda, mostrarErrorCampo } = I;
    const { aTexto, describirFecha, describirMomento } = ctx;

    const obtenerPaciente = () => ctx.obtenerPaciente(vista.hojaPacienteId);
    // loop_043 (§7.2): «Nació el 7 mar 1958 · Cédula 0000000001 (dato inventado)»; sin documento no hay número inventado que avisar
    function describirIdentidadBanda(paciente) {
      const identidad = ctx.IP.describirIdentidad(paciente, ctx.obtenerContextoIdentidad());
      return `${identidad.nacimiento} · ${identidad.documento}${identidad.tieneNumero ? ' (dato inventado)' : ''}`;
    }
    const sigueEnLista = (p) => !M.esHojaDeSoloLectura(p);
    let temporizadorDeshacer = null;
    let plazoDeshacer = M.crearPlazoDeshacer();
    // loop_022 (paso 3): el CIE ya no es de la hoja sino del paciente (paciente.cie); la hoja lleva su «Corregir hoja».
    const crearHojaVacia = () => ({ estado: 'borrador', items: [], pedido: null, devolucion: null, aprobacion: null, envio: null, correccion: null });
    const hojaDe = (p) => p.materiales.hoja || crearHojaVacia();
    const firmaDe = (entrada) => ({ papel: entrada.papel, nombre: entrada.nombre, cuando: entrada.cuando });
    const copiar = (valor) => JSON.parse(JSON.stringify(valor));
    const crearFirma = () => {
      const persona = ctx.obtenerPersona();
      return { papel: persona.papel, nombre: persona.nombre, cuando: R.convertirMomentoATexto(new Date()) };
    };
    const nombreTitular = () => ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId);
    // Qué puede este papel con la tabla de materiales de la lista (§4): el titular agrega y resuelve; los demás proponen.
    const obtenerPermisosTablas = () => T.calcularPermisosTablas(ctx.obtenerQuien(), { nombreTitular: nombreTitular() });
    const visiblesMateriales = () => ctx.obtenerTablas('materiales');
    // loop_035 (§3.4; D-113 (4)): con la lista bajo el hospital, lo propuesto lo resuelve el hospital en su catálogo (no el titular)
    const describirQuienAcepta = () => (ctx.obtenerQuien().listaBajoHospital ? { quien: ctx.obtenerHospital().nombre, donde: 'en el catálogo' } : { quien: nombreTitular(), donde: 'en la tabla' });
    const plural = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

    function asegurarHoja(paciente) {
      if (!paciente.materiales.hoja) {
        paciente.materiales.hoja = crearHojaVacia();
        ctx.firmar(paciente, 'Hoja de materiales empezada (borrador)');
      }
      return paciente.materiales.hoja;
    }

    const tituloPagina = () => (AJ.usaHojaMateriales ? 'Hoja de materiales' : 'Pedido de materiales');

    function puedeEditar(paciente) {
      return sigueEnLista(paciente) && M.sePuedeEditarMateriales(hojaDe(paciente), AJ) && ctx.obtenerPermisos().armarHoja;
    }

    // El CIE es del paciente: se elige o se corrige mientras sigue en la lista, sea cual sea el estado de la hoja (§4).
    const puedeElegirCie = (paciente) => sigueEnLista(paciente) && ctx.obtenerPermisos().armarHoja;

    // ---------- La hoja en edición (en memoria hasta «Guardar borrador» o «Enviar»; §3) ----------
    // Si la hoja dejó de ser editable (se envió, se aprobó, el paciente salió), lo que estaba en memoria se descarta.
    function obtenerEdicion(paciente) {
      if (!puedeEditar(paciente)) {
        if (vista.hojaEdicion && vista.hojaEdicion.pacienteId === paciente.id) vista.hojaEdicion = null;
        return null;
      }
      const guardados = hojaDe(paciente).items;
      if (!vista.hojaEdicion || vista.hojaEdicion.pacienteId !== paciente.id) vista.hojaEdicion = { pacienteId: paciente.id, items: copiar(guardados) };
      else vista.hojaEdicion.items = M.copiarResolucionPropuestos(vista.hojaEdicion.items, guardados);
      return vista.hojaEdicion;
    }

    function haySinGuardar() {
      const ed = vista.hojaEdicion;
      if (!ed) return false;
      const paciente = ctx.registro.pacientes.find((p) => p.id === ed.pacienteId);
      return Boolean(paciente) && M.hayCambiosHoja(hojaDe(paciente).items, ed.items);
    }

    // Cambiar de lista, de papel o reiniciar descarta lo que no se guardó (app.js avisa). Devuelve si había algo.
    function descartarEdicion() {
      const habia = haySinGuardar();
      olvidarDeshacer();
      vista.hojaEdicion = null;
      return habia;
    }

    // Ids nuevos sin chocar con la hoja guardada ni con la que se edita.
    const idsOcupados = (paciente) => [...vista.hojaEdicion.items, ...hojaDe(paciente).items];

    // Plantillas de la lista y del hospital de la lista (decisión 13): se usan igual, proponen y no deciden.
    function obtenerPlantillas() {
      const hospitalId = ctx.obtenerDefinicionLista().hospitalId;
      const delHospital = Object.hasOwn(ctx.registroCompleto.plantillasHospital, hospitalId) ? ctx.registroCompleto.plantillasHospital[hospitalId] : [];
      return { deLaLista: ctx.registro.plantillas, delHospital };
    }

    // ---------- Banda fija ----------
    function describirCieBanda(paciente) {
      if (!paciente.cie) return '';
      const elegido = CIE.describirCie(paciente.cie.codigo, D.MUESTRA_CIE10);
      return ` · ${T.VERSIONES_CIE[paciente.cie.version].nombre}: ${elegido ? `${elegido.codigo} · ${elegido.descripcion}` : paciente.cie.codigo}`;
    }

    function pintarBanda(paciente, evaluado) {
      const q = paciente.quirofano;
      const fecha = q.fecha ? `${describirFecha(q.fecha)}${q.aprobada ? '' : ' (sin aprobar)'}` : 'sin fecha';
      const estado = M.esHojaDeSoloLectura(paciente) ? M.evaluarMaterialesDePaciente(paciente, AJ).estado : evaluado.indicadores.materiales;
      // «(retirado)» si la cirugía del paciente se retiró de la tabla (decisión del Director tras el paso 3).
      const cirugia = evaluado.cirugiaEtiqueta || paciente.cirugia;
      // D-81: dos tarjetas, el título con «Volver a la ficha» y los datos del paciente con el estado de los materiales
      $('banda-materiales').replaceChildren(
        crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
          crearElemento('div', {}, [
            crearElemento('h1', { id: 'titulo-materiales', tabindex: '-1' }, [tituloPagina(), crearBotonAyuda('hoja', tituloPagina().toLowerCase())]),
          ]),
          crearBotonIconoTexto({ icono: 'arrow-left', texto: 'Volver a la ficha', atributos: { id: 'hoja-volver' } }),
        ]),
        // loop_029 (§4, fila 3): la cirugía con su lado, con la misma pieza que las demás pantallas
        crearElemento('div', { clase: 'tarjeta tarjeta--datos' }, [
          crearElemento('p', { clase: 'hoja-identidad', id: 'hoja-identidad' }, [
            crearElemento('strong', { texto: paciente.nombre }),
            // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): nombre y fecha de nacimiento, y el documento
            ` · ${describirIdentidadBanda(paciente)} · `,
            I.crearCirugiaConLado(R.describirCirugiaConLado({ cirugia, lado: paciente.lado }, AJ), { cerrado: R.estaCerrado(paciente) }),
            ` · Quirófano: ${fecha}${describirCieBanda(paciente)}`,
          ]),
          crearElemento('p', { clase: 'hoja-estado' }, [
            crearElemento('span', { clase: 'hoja-estado-rotulo', texto: 'Materiales:' }), estado.estado === 'neutro' ? null : crearEtiquetaEstado(estado),
            crearElemento('span', { texto: estado.estado === 'neutro' ? I.capitalizar(estado.detalle) : estado.detalle }),
          ]),
        ]),
      );
    }

    // ---------- Avisos ----------
    function crearAvisoInfo(hijos, extra) {
      return crearElemento('div', Object.assign({ clase: 'aviso-info' }, extra || {}), [crearIcono('info', 20), crearElemento('div', { clase: 'aviso-info-texto' }, hijos)]);
    }

    // Paso 3b de loop_029 (Q4-4): con el lado sin anotar en una lista que lo usa, el mensaje va en lugar del botón
    function crearAccionImprimir(paciente, hoja) {
      if (!M.puedeImprimirHoja(hoja, AJ)) return null;
      const freno = M.describirFrenoImpresion({ paciente, hoja }, AJ);
      return freno
        ? crearElemento('p', { clase: 'aviso-freno-imprimir', id: 'hoja-imprimir-freno' }, [crearElemento('strong', { texto: freno })])
        : crearBotonIconoTexto({ icono: 'clipboard-list', texto: 'Imprimir hoja', atributos: { id: 'hoja-imprimir' } });
    }

    function crearAvisos(paciente, hoja) {
      const avisos = [];
      if (M.esHojaDeSoloLectura(paciente)) {
        const cierre = paciente.operadoEl ? `El paciente se operó el ${describirFecha(paciente.operadoEl)}` : `El paciente salió de la lista el ${describirFecha(paciente.salidaEl)}`;
        avisos.push(crearAvisoInfo([crearElemento('strong', { texto: 'Solo lectura. ' }), `${cierre}: la hoja, el pedido y la llegada quedan como estaban. Nada se borra.`], { id: 'hoja-solo-lectura' }));
      }
      if (!AJ.usaHojaMateriales) {
        avisos.push(crearAvisoInfo([crearElemento('strong', { texto: 'Esta lista no usa hoja revisada por el tratante' }),
          ' (ajuste 5.1): se anota qué se pide, cuándo y si llegó.']));
      }
      // loop_029 (§7.4): primero entre los avisos de estado: es el que pide volver a mirar los materiales
      const cambioLado = AJ.usaHojaMateriales ? M.describirAvisoCambioLado(hoja) : null;
      if (cambioLado) {
        avisos.push(crearElemento('div', { clase: 'aviso aviso--falta', id: 'hoja-cambio-lado' }, [crearIconoEstado('falta', 20),
          crearElemento('p', {}, [crearElemento('strong', { texto: cambioLado.titulo }), ' ', cambioLado.detalle])]));
      }
      if (!AJ.usaHojaMateriales) {
        // sin revisión: no hay devolución, envío ni aprobación que mostrar
      } else if (hoja.estado === 'devuelta' && hoja.devolucion) {
        avisos.push(crearElemento('div', { clase: 'aviso aviso--falta' }, [crearIconoEstado('falta', 20), crearElemento('p', {}, [
          crearElemento('strong', { texto: `Devuelta por ${hoja.devolucion.nombre} el ${describirMomento(hoja.devolucion.cuando)}: ` }),
          `${hoja.devolucion.motivo} Corríjala y vuelva a enviarla.`])]));
      } else if (hoja.estado === 'borrador' && hoja.correccion) {
        // «Corregir hoja» (§3): quién y cuándo, hasta que se envíe otra vez.
        avisos.push(crearAvisoInfo([crearElemento('strong', { texto: `Corregida por ${hoja.correccion.nombre} el ${describirMomento(hoja.correccion.cuando)}: ` }),
          'hay que enviarla otra vez.'], { id: 'hoja-correccion' }));
      }
      if (AJ.usaHojaMateriales && hoja.estado === 'revision' && hoja.envio) {
        avisos.push(crearAvisoInfo([`Enviada a revisión por ${hoja.envio.nombre} el ${describirMomento(hoja.envio.cuando)}. ${ctx.obtenerModo() === 'dirigida' ? `La revisa y la aprueba ${D.CONTEXTO.tratante}.` : `La puede aprobar quien lleva la lista; ${D.CONTEXTO.tratante} la ve y puede revisarla.`}`]));
      }
      if (AJ.usaHojaMateriales && hoja.estado === 'aprobada' && hoja.aprobacion) {
        // loop_027 (§6.2): «Imprimir hoja» va aquí porque se ve en todo estado de la hoja aprobada, también en solo lectura.
        avisos.push(crearElemento('div', { clase: 'aviso aviso--listo aviso--imprimir' }, [crearIconoEstado('listo', 20),
          crearElemento('p', { texto: `Aprobada por ${hoja.aprobacion.nombre} el ${describirMomento(hoja.aprobacion.cuando)}.` }),
          crearAccionImprimir(paciente, hoja)]));
      }
      const stock = M.calcularStockViejo(ctx.registro.stock.informadoEl, HOY, AJ);
      const textoStock = stock.sinDato ? 'No hay un listado de stock anotado.'
        : `Stock informado el ${E.formatearFecha(stock.informadoEl)} por ${ctx.registro.stock.nombre}.`;
      const botonStock = sigueEnLista(paciente) && ctx.obtenerPermisos().armarHoja
        ? crearBotonIconoTexto({ icono: 'check', texto: 'Anotar que llegó un listado nuevo', atributos: { id: 'hoja-stock-nuevo' } }) : null;
      avisos.push(crearAvisoInfo([textoStock, stock.viejo ? crearElemento('strong', { texto: ' El listado de stock puede estar viejo.' }) : null,
        crearBotonAyuda('stock', 'stock viejo'), botonStock], { id: 'hoja-stock' }));
      const compartidos = M.buscarMismoMaterialMismoDia(ctx.registro.pacientes, paciente.id);
      if (compartidos.length) {
        avisos.push(crearAvisoInfo([
          crearElemento('strong', { texto: 'Mismo material, mismo día. ' }),
          crearElemento('ul', { clase: 'lista-simple' }, compartidos.map((c) => crearElemento('li', {
            texto: `${c.material}: también lo pide ${c.otros.map((o) => o.nombre).join(' y ')} el mismo día.` }))),
          'El equipo decide; QUIRO no reasigna.',
        ], { id: 'hoja-mismo-material' }));
      }
      return crearElemento('div', { clase: 'hoja-avisos' }, avisos);
    }

    // ---------- Plantillas (decisión 3; loop_025, D-75: solo las de la especialidad de la lista) ----------
    // A la vista, las de la cirugía del paciente; «Buscar otra plantilla» encuentra las demás de la especialidad.
    function obtenerOferta(paciente) {
      const { deLaLista, delHospital } = obtenerPlantillas();
      return P.armarOfertaPlantillas({
        deLaLista, delHospital, cirugias: T.resolverTabla('cirugias', ctx.obtenerTablasHospital(), null),
        especialidadId: ctx.obtenerDefinicionLista().especialidadId, paciente: { cirugia: paciente.cirugia, cirugiaId: paciente.cirugiaId },
      });
    }

    const nombreEspecialidad = () => D.ESPECIALIDADES[ctx.obtenerDefinicionLista().especialidadId];

    function crearBuscadorPlantilla(paciente) {
      const especialidad = nombreEspecialidad();
      const buscar = (texto) => {
        if (texto.trim() === '') return { opciones: [], anuncio: '' };
        const { resultados, total } = P.buscarPlantillas(obtenerOferta(paciente).buscables, texto);
        const opciones = resultados.map((p) => ({ texto: p.nombre, clase: 'combobox-opcion--plantilla', dato: p,
          detalle: `${p.cirugia} · ${p.nivel === 'lista' ? 'de la lista' : 'del hospital'} · ${plural(p.items.length, 'material', 'materiales')}` }));
        if (total === 0) return { opciones, anuncio: `No hay plantillas de ${especialidad} con «${CIE.acortarConsulta(texto)}».` };
        return { opciones, anuncio: `${resultados.length < total ? `${resultados.length} de ${total}` : total} ${total === 1 ? 'plantilla' : 'plantillas'}; use las flechas para elegir.` };
      };
      return crearElemento('div', { clase: 'rejilla-campos' }, [I.crearCombobox({ id: 'hoja-buscar-plantilla', etiqueta: `Buscar otra plantilla de ${especialidad}`,
        pista: 'Por nombre de la plantilla o de la cirugía.', buscar, alElegir: proponerDesdePlantilla, ancho: 'completo' })]);
    }

    function crearSeccionPlantilla(paciente) {
      const { deEstaCirugia } = obtenerOferta(paciente);
      const ultima = M.buscarLoPedidoLaUltimaVez(ctx.registro.pacientes, paciente.cirugia, paciente.id);
      // loop_034 (E15, D-125): con grupos (origen). Si caben en botones, cada botón dice su origen en el texto.
      const cirugia = paciente.cirugia.toLowerCase();
      const deOrigen = (grupo, origen) => (p) => ({ valor: p.id, texto: `${p.nombre} (${p.items.length} materiales)`, grupo, origen });
      const opciones = deEstaCirugia.lista.map(deOrigen(`De la lista, para ${cirugia}`, 'de la lista'));
      if (ultima) {
        const quien = ctx.obtenerVista(ultima.pacienteId);
        opciones.push({ valor: ULTIMA_VEZ, grupo: 'Lo que se pidió la última vez para esta cirugía',
          texto: `Lo pedido para ${quien ? quien.nombre : 'otro paciente'}, el ${E.formatearFecha(R.leerMomentoTexto(ultima.pedidoCuando))}` });
      }
      opciones.push(...deEstaCirugia.hospital.map(deOrigen(`Del hospital, para ${cirugia}`, 'del hospital')));
      const hayParaEsta = opciones.length > 0;
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'hoja-plantilla-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-plantilla-titulo' }, ['Usar una plantilla', crearBotonAyuda('plantilla', 'plantillas de materiales')]),
        hayParaEsta ? crearElemento('div', { clase: 'agregar-autorizacion' }, [
          I.crearEleccion({ id: 'hoja-plantilla', leyenda: 'Plantilla', opciones, vacio: 'Elija una plantilla',
            pista: 'Propone materiales; usted revisa cada uno antes de agregarlo. Se agregan a lo que ya tiene la hoja.' }),
          crearBotonIconoTexto({ icono: 'clipboard-list', texto: 'Ver lo que propone', atributos: { id: 'hoja-usar-plantilla' } }),
        ]) : crearElemento('p', { clase: 'nota', id: 'hoja-sin-plantillas', texto: `No hay plantillas para ${paciente.cirugia.toLowerCase()}.` }),
        crearBuscadorPlantilla(paciente),
      ]);
    }

    const describirQuien = (clave) => M.QUIENES_PONEN[clave] || String(clave || '');
    const describirCantidad = (m) => `${m.cantidad}${m.nota ? ` · ${m.nota}` : ''}`;

    function crearSeccionPropuesta() {
      const propuesta = vista.propuesta;
      return crearElemento('section', { clase: 'hoja-seccion hoja-propuesta', 'aria-labelledby': 'hoja-propuesta-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-propuesta-titulo', tabindex: '-1', texto: `Propuesta de «${propuesta.nombre}»` }),
        crearAvisoInfo([crearElemento('strong', { texto: 'La plantilla propone; revise lo que necesita este paciente.' }),
          ' Quite lo que no corresponda; lo demás se agrega a la hoja.']),
        propuesta.items.length
          ? crearElemento('ul', { clase: 'materiales' }, propuesta.items.map((m, i) => crearElemento('li', { clase: 'material' }, [
            crearElemento('span', { clase: 'material-nombre', texto: m.nombre }),
            crearElemento('span', { clase: 'material-dato', texto: `Lo pone: ${describirQuien(m.quienPone)}` }),
            crearElemento('span', { clase: 'material-dato', texto: `Cantidad: ${describirCantidad(m)}` }),
            crearElemento('span', { clase: 'material-quitar' }, [crearTacho({ 'data-quitar-propuesto': i }, `${m.nombre} de la propuesta`)]),
          ])))
          : crearElemento('p', { clase: 'texto-bloque', texto: 'No queda nada en la propuesta.' }),
        propuesta.yaEstaban.length ? crearElemento('p', { clase: 'nota', texto: `Ya estaban en la hoja (no se repiten): ${propuesta.yaEstaban.join(', ')}.` }) : null,
        propuesta.retirados.length ? crearElemento('p', { clase: 'nota', texto: `Retirados de la tabla (no se ofrecen para lo nuevo): ${propuesta.retirados.join(', ')}.` }) : null,
        crearElemento('div', { clase: 'acciones-form' }, [
          crearBotonIconoTexto({ icono: 'x', texto: 'Descartar la propuesta', atributos: { id: 'hoja-descartar-propuesta' } }),
          propuesta.items.length ? crearBotonIconoTexto({ icono: 'plus', texto: `Agregar ${plural(propuesta.items.length, 'material', 'materiales')} a la hoja`,
            clase: 'boton--principal', atributos: { id: 'hoja-agregar-propuesta' } }) : null,
        ]),
      ]);
    }

    // ---------- Materiales de la hoja ----------
    // Quitar un renglón (fila 68 de §7; antes solo el tacho): «Quitar» visible y el material en texto oculto.
    function crearTacho(atributos, objeto) {
      return crearBotonIconoTexto({ icono: 'trash-2', texto: 'Quitar', clase: 'boton--fila', textoOculto: ` ${objeto}`, atributos });
    }

    function crearLlegada(m, hoja, soloLectura) {
      const estado = M.calcularEstadoLlegadaMaterial(m, hoja, soloLectura);
      if (estado === 'paciente') return crearElemento('span', { clase: 'material-dato material-llegada', texto: 'Lo trae el paciente: se le dice en la llamada.' });
      if (estado === 'llego') {
        return crearElemento('span', { clase: 'material-llegada' }, [I.crearEtiqueta('listo', 'Llegó'), ` el ${describirMomento(m.llegoEl)}${m.constancia ? ` · constancia: ${m.constancia}` : ''}`]);
      }
      if (estado === 'falta') return crearElemento('span', { clase: 'material-llegada' }, [I.crearEtiqueta('falta', 'Falta'), ' aún no llega']);
      // Caso cerrado: se pidió y nadie marcó que llegara. Texto neutro, no el rojo «Falta» (decisión 4 de loop_019).
      if (estado === 'sinMarcar') return crearElemento('span', { clase: 'material-llegada material-neutro', texto: 'No se marcó que llegara.' });
      return null;
    }

    // Marca del renglón (§8): propuesto (con Aceptar / Rechazar para el titular), resuelto o retirado de la tabla. Es
    // información, no un estado: va en texto neutro con borde gris, nunca en colores de estado.
    function crearMarcaRenglon(m, paciente) {
      const p = m.propuesta;
      const visibles = visiblesMateriales();
      const elemento = m.materialId ? T.buscarElemento(visibles, m.materialId) : null;
      let texto = null;
      let acciones = [];
      const acepta = describirQuienAcepta();
      // loop_035 (§3.4): lo resuelto por quien administra el hospital lo dice con el nombre del hospital
      const delHospital = Boolean(p && p.resueltaPor && p.resueltaPor.papel === 'administrador');
      if (p && p.estado === 'pendiente') {
        texto = `Propuesto por ${p.propuestaPor.nombre} el ${describirMomento(p.propuestaPor.cuando)}: no está ${acepta.donde}; espera que ${acepta.quien} lo acepte.`;
        const guardado = hojaDe(paciente).items.some((x) => x.id === m.id && x.propuesta && x.propuesta.estado === 'pendiente');
        if (guardado && sigueEnLista(paciente) && obtenerPermisosTablas().resolverPropuesto) {
          acciones = [
            crearBotonIconoTexto({ icono: 'check', texto: 'Aceptar en la tabla', textoOculto: `: ${m.nombre}`, atributos: { 'data-aceptar-propuesto': m.id } }),
            crearBotonIconoTexto({ icono: 'x', texto: 'Rechazar', textoOculto: `: ${m.nombre}`, atributos: { 'data-rechazar-propuesto': m.id } }),
          ];
        } else if (!guardado) {
          texto = `Material nuevo: al guardar, queda propuesto para que ${acepta.quien} lo acepte ${acepta.donde}.`;
        }
      } else if (p && p.estado === 'aceptada' && delHospital) {
        texto = `Propuesto por ${p.propuestaPor.nombre}; ${ctx.obtenerHospital().nombre} lo aceptó en el catálogo.`;
      } else if (p && p.estado === 'equivalente') {
        texto = `Propuesto por ${p.propuestaPor.nombre}; ${ctx.obtenerHospital().nombre} le asignó «${elemento ? elemento.nombre : m.nombre}» del catálogo.`;
      } else if (p && p.estado === 'aceptada') {
        texto = `Propuesto por ${p.propuestaPor.nombre}; ${p.resueltaPor.nombre} lo aceptó en la tabla.`;
      } else if (p && p.estado === 'rechazada') {
        texto = `Propuesto por ${p.propuestaPor.nombre}; ${p.resueltaPor.nombre} no lo agregó a la tabla: queda solo en esta hoja.`;
      } else if (elemento && elemento.estado === 'retirado') {
        texto = 'Ya no se ofrece en la tabla para lo nuevo; en esta hoja queda como estaba.';
      }
      if (!texto) return null;
      return crearElemento('div', { clase: 'renglon-marca' }, [crearElemento('span', { clase: 'etiqueta-neutra', texto: p ? 'Propuesto' : 'Retirado' }),
        crearElemento('span', { clase: 'renglon-marca-texto', texto }), acciones.length ? crearElemento('span', { clase: 'acciones-form' }, acciones) : null]);
    }

    function crearMaterial(m, paciente, hoja) {
      const pedida = Boolean(hoja.pedido);
      const acciones = [];
      if (pedida && !m.llegoEl && m.quienPone !== 'paciente' && sigueEnLista(paciente) && ctx.obtenerPermisos().marcarLlegada) {
        acciones.push(crearBotonIconoTexto({ icono: 'package-check', texto: 'Marcar que llegó', textoOculto: `: ${m.nombre}`, atributos: { 'data-llego': m.id } }));
      }
      return crearElemento('li', { clase: 'material', 'data-material': m.id }, [
        crearElemento('span', { clase: 'material-nombre', texto: m.nombre }),
        crearElemento('span', { clase: 'material-dato', texto: `Lo pone: ${describirQuien(m.quienPone)}` }),
        crearElemento('span', { clase: 'material-dato', texto: `Cantidad: ${describirCantidad(m)}` }),
        crearMarcaRenglon(m, paciente),
        crearLlegada(m, hoja, !sigueEnLista(paciente)),
        acciones.length ? crearElemento('span', { clase: 'material-acciones' }, acciones) : null,
      ]);
    }

    // Renglón editable (§8): descripción, cantidad, medida o nota y quién lo pone, en la misma pantalla. Cada rótulo dice
    // además, para el lector de pantalla, de qué material es («Cantidad de Vendas»).
    // loop_030 (§4.3): una rejilla de 8 · 4 / 6 · 6 (paso 3b: el error de «Cantidad» no cabía en 3 renglones en el 4 · 2 · 3 · 3
    // de la variante V1); en compacto, la descripción y quién lo pone a lo ancho, y cantidad y medida juntas.
    const idCampoRenglon = (idRenglon, campo) => `ren-${idRenglon}-${campo}`;

    function crearRenglonEditable(m, paciente) {
      const rotulo = (texto) => crearElemento('span', {}, [texto, crearElemento('span', { clase: 'visualmente-oculto renglon-de', texto: ` de ${m.nombre}` })]);
      const atributos = (campo, extra) => Object.assign({ 'data-renglon': m.id, 'data-campo-renglon': campo }, extra || {});
      const opcionesQuien = [crearElemento('option', { value: '', texto: 'Elija quién' }),
        ...Object.entries(M.QUIENES_PONEN).map(([valor, texto]) => crearElemento('option', { value: valor, texto }))];
      return crearElemento('li', { clase: 'material material--editable', 'data-material': m.id }, [
        crearElemento('div', { clase: 'rejilla-campos renglon-campos' }, [
          crearCampo({ id: idCampoRenglon(m.id, 'nombre'), etiqueta: rotulo('Descripción'), valor: m.nombre, atributos: atributos('nombre'), ancho: 'amplio' }),
          crearCampo({ id: idCampoRenglon(m.id, 'cantidad'), etiqueta: rotulo('Cantidad'), valor: String(m.cantidad), atributos: atributos('cantidad', { inputmode: 'numeric' }),
            ancho: 'medio' }),
          crearCampo({ id: idCampoRenglon(m.id, 'nota'), etiqueta: rotulo('Medida o nota'), opcional: true, valor: m.nota || '', atributos: atributos('nota'),
            ancho: 'largo', enCompacto: 'mitad' }),
          crearCampo({ id: idCampoRenglon(m.id, 'quienPone'), etiqueta: rotulo('Quién lo pone'), tipo: 'select', opcionesSelect: opcionesQuien, valor: m.quienPone,
            atributos: atributos('quienPone'), ancho: 'largo' }),
        ]),
        crearElemento('span', { clase: 'material-quitar' }, [crearTacho({ 'data-quitar-material': m.id }, m.nombre)]),
        crearMarcaRenglon(m, paciente),
      ]);
    }

    // Aviso «Se quitó <material>. Deshacer» en el lugar del renglón quitado, durante 8 segundos. El <li> sigue siendo un
    // elemento de la lista; la región role="status" va dentro (hallazgo 4 de la revisión).
    function crearAvisoQuitado(quitado) {
      return crearElemento('li', { clase: 'material-quitado', id: 'hoja-aviso-quitado' }, [
        crearElemento('div', { clase: 'material-quitado-estado', role: 'status' }, [
          crearIcono('trash-2', 20),
          crearElemento('span', { id: 'material-quitado-texto', texto: `Se quitó ${quitado.material.nombre}. Queda al guardar.` }),
          crearBotonIconoTexto({ icono: 'undo-2', texto: 'Deshacer', atributos: { id: 'hoja-deshacer', 'aria-describedby': 'material-quitado-texto' } }),
        ]),
      ]);
    }

    const crearTextoListaVacia = (editable) => {
      const vacia = AJ.usaHojaMateriales ? 'La hoja no tiene materiales' : 'Todavía no se anota qué se pide';
      return crearElemento('p', { clase: 'texto-bloque', id: 'hoja-lista-vacia', texto: editable ? `${vacia} todavía. Use una plantilla o búsquelos en la tabla.` : `${vacia}.` });
    };

    function obtenerDeshacerPendiente(paciente) {
      const pendiente = vista.hojaDeshacer;
      return pendiente && pendiente.pacienteId === paciente.id ? pendiente.quitado : null;
    }

    // Catálogo 7.2: si el hospital pide la constancia, se anota una vez y vale para lo que se marca como llegado.
    function crearCampoConstancia(paciente, hoja) {
      const llegada = M.calcularLlegada(hoja);
      if (!AJ.constanciaLlegada || !hoja.pedido || llegada.todo || !sigueEnLista(paciente) || !ctx.obtenerPermisos().marcarLlegada) return null;
      return crearElemento('div', { clase: 'hoja-campo-constancia' }, [crearCampo({ id: 'hoja-constancia', etiqueta: 'Constancia de llegada',
        pista: 'Hoja de recepción, hoja de ruta o guía (la pide el hospital: ajuste 7.2). Se anota con lo que marque como llegado.' })]);
    }

    const describirTituloMateriales = (cuantos, resumen) => `Materiales (${cuantos})${resumen}`;

    function crearSeccionMateriales(paciente, hoja, edicion) {
      const llegada = M.calcularLlegada(hoja);
      const resumen = hoja.pedido && llegada.aPedir ? ` · llegó ${llegada.llegados} de ${llegada.aPedir}` : '';
      const items = edicion ? edicion.items : hoja.items;
      const renglones = items.map((m) => (edicion ? crearRenglonEditable(m, paciente) : crearMaterial(m, paciente, hoja)));
      const quitado = edicion ? obtenerDeshacerPendiente(paciente) : null;
      if (quitado) renglones.splice(Math.min(quitado.indice, renglones.length), 0, crearAvisoQuitado(quitado));
      return crearElemento('section', { clase: 'hoja-seccion hoja-seccion--materiales', 'aria-labelledby': 'hoja-materiales-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-materiales-titulo', tabindex: '-1', texto: describirTituloMateriales(items.length, resumen) }),
        edicion ? crearElemento('p', { clase: 'nota', id: 'hoja-materiales-nota', texto: `Cada material se cambia aquí mismo (nombre genérico, sin marcas). Lo cambiado queda al apretar «${AJ.usaHojaMateriales ? 'Guardar borrador' : 'Guardar cambios'}» o «Enviar».` }) : null,
        crearCampoConstancia(paciente, hoja),
        renglones.length
          ? crearElemento('ul', { clase: 'materiales', id: 'hoja-lista-materiales', 'aria-labelledby': 'hoja-materiales-titulo' }, renglones)
          : crearTextoListaVacia(Boolean(edicion)),
      ]);
    }

    // ---------- Agregar un material: buscar en la tabla (combobox; §7 y §8) ----------
    function buscarMateriales(texto) {
      const permisos = obtenerPermisosTablas();
      const visibles = visiblesMateriales();
      const r = T.armarOpcionesMaterial(visibles, texto, { agregaALaTabla: permisos.editarLista });
      const nuevo = r.opciones.find((o) => o.tipo === 'nuevo') || null;
      const elementos = r.opciones.filter((o) => o.tipo === 'elemento');
      const opciones = r.opciones.map((o) => (o.tipo === 'elemento'
        ? { texto: o.elemento.nombre, detalle: `Lo pone: ${describirQuien(o.elemento.quienPone)} · ${o.elemento.nivel === 'lista' ? 'de esta lista' : 'del hospital'}`, dato: o }
        : { texto: `Agregar «${o.nombre}» como material nuevo`, detalle: o.propone ? `Queda propuesto hasta que ${describirQuienAcepta().quien} lo acepte ${describirQuienAcepta().donde}.` : 'Entra a la tabla de esta lista y a la hoja.', clase: 'combobox-opcion--nuevo', dato: o }));
      let anuncio = T.describirAnuncioMaterial({ total: r.total, mostrados: elementos.length, texto, nuevo: nuevo ? (nuevo.propone ? 'proponer' : 'agregar') : null });
      if (r.total === 0 && !nuevo) {
        const alta = T.decidirAltaMaterial(visibles, texto, { agregaALaTabla: permisos.editarLista });
        if (alta.accion === 'error' && String(texto).trim() !== '') anuncio = alta.error;
      }
      return { opciones, anuncio };
    }

    function crearSeccionAgregar() {
      const permisos = obtenerPermisosTablas();
      const pista = permisos.editarLista
        ? 'Por nombre, sin tildes ni mayúsculas. Si no está, la última opción lo agrega a la tabla de esta lista.'
        : `Por nombre, sin tildes ni mayúsculas. Si no está, la última opción lo escribe como material nuevo: queda propuesto ${ctx.obtenerQuien().listaBajoHospital ? `a ${ctx.obtenerHospital().nombre}` : `hasta que ${nombreTitular()} lo acepte`}.`;
      return crearElemento('section', { clase: 'hoja-seccion', id: 'hoja-agregar', 'aria-labelledby': 'hoja-agregar-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-agregar-titulo' }, ['Agregar un material', crearBotonAyuda('propuesto', 'materiales de la tabla y propuestos')]),
        crearElemento('div', { clase: 'rejilla-campos' }, [
          I.crearCombobox({ id: 'material-buscar', etiqueta: 'Buscar en la tabla de materiales', pista, buscar: buscarMateriales, alElegir: elegirMaterial, ancho: 'completo' }),
        ]),
        crearElemento('form', { id: 'form-material', clase: 'formulario-ficha material-nuevo', novalidate: true, hidden: true, 'aria-labelledby': 'material-nuevo-titulo' }, [
          crearElemento('h3', { clase: 'subtitulo-bloque', id: 'material-nuevo-titulo', tabindex: '-1', texto: permisos.editarLista ? 'Material nuevo para la tabla de esta lista' : 'Material nuevo (queda propuesto)' }),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            crearCampo({ id: 'material-nombre', etiqueta: 'Descripción', pista: 'Nombre genérico, sin marcas.', ancho: 'largo' }),
            // Paso 3b (regla de los 3 renglones): el error de «Cantidad» pide un tercio; 6 · 6 / 4 · 8
            // loop_034 (E16, D-125): 3 opciones fijas, botones
            I.crearEleccion({ id: 'material-quien', leyenda: 'Quién lo pone', vacio: 'Elija quién', ayuda: { tema: 'quienPone', nombre: 'quién pone cada material' },
              opciones: Object.entries(M.QUIENES_PONEN).map(([valor, texto]) => ({ valor, texto })), ancho: 'largo', enCompacto: 'mitad' }),
            crearCampo({ id: 'material-cantidad', etiqueta: 'Cantidad', valor: '1', atributos: { inputmode: 'numeric' }, ancho: 'medio' }),
            crearCampo({ id: 'material-nota', etiqueta: 'Medida o nota', opcional: true, pista: 'Por ejemplo, la medida.', ancho: 'amplio' }),
          ]),
          crearElemento('div', { clase: 'acciones-form' }, [
            crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'material-nuevo-cancelar', texto: 'Cancelar' }),
            crearBotonIconoTexto({ icono: 'plus', texto: permisos.editarLista ? 'Agregar a la tabla y a la hoja' : 'Agregar a la hoja (queda propuesto)',
              clase: 'boton--principal', atributos: { type: 'submit' } }),
          ]),
        ]),
      ]);
    }

    // ---------- Diagnóstico y código CIE del paciente (combobox; §7 y §8) ----------
    const nombreVersionCie = () => T.VERSIONES_CIE[ctx.obtenerTablasHospital().versionCie].nombre;
    const leerCiePaciente = (paciente) => (paciente.cie ? paciente.cie.codigo : '');

    function crearTextoCie(paciente) {
      if (!paciente.cie) return null;
      const elegido = CIE.describirCie(paciente.cie.codigo, D.MUESTRA_CIE10);
      // Un código migrado de la versión 4 que no está en la muestra se muestra tal cual (no se pierde).
      return elegido ? [crearElemento('strong', { texto: elegido.codigo }), ` · ${elegido.descripcion}`]
        : [crearElemento('strong', { texto: paciente.cie.codigo }), ' (escrito a mano antes; no está en la muestra)'];
    }

    function crearElegidoCie(paciente) {
      const texto = crearTextoCie(paciente);
      if (!texto) return [];
      return [crearElemento('span', { texto: 'Anotado: ' }), ...texto,
        crearBotonIconoTexto({ icono: 'x', texto: 'Quitar el código', textoOculto: ` ${paciente.cie.codigo}`, atributos: { id: 'hoja-cie-quitar' } })];
    }

    const buscarEnMuestraCie = (texto) => CIE.armarOpcionesCie(texto, D.MUESTRA_CIE10);

    function crearSeccionCie(paciente) {
      const titulo = crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-cie-titulo' }, [`Diagnóstico y código ${nombreVersionCie()}`, crearBotonAyuda('cie', 'códigos CIE')]);
      const diagnostico = crearElemento('p', { clase: 'texto-bloque' }, [crearElemento('strong', { texto: 'Diagnóstico: ' }), paciente.diagnostico]);
      if (!puedeElegirCie(paciente)) {
        const texto = crearTextoCie(paciente);
        return crearElemento('section', { clase: 'hoja-seccion', id: 'hoja-seccion-cie', 'aria-labelledby': 'hoja-cie-titulo' }, [titulo, diagnostico,
          crearElemento('p', { clase: 'texto-bloque' }, [crearElemento('strong', { texto: `Código ${nombreVersionCie()}: ` }), ...(texto || ['sin anotar (no es obligatorio)'])])]);
      }
      const elegido = crearElegidoCie(paciente);
      return crearElemento('section', { clase: 'hoja-seccion', id: 'hoja-seccion-cie', 'aria-labelledby': 'hoja-cie-titulo' }, [titulo, diagnostico,
        crearElemento('div', { clase: 'rejilla-campos' }, [I.crearCombobox({
          id: 'hoja-cie', etiqueta: `Código ${nombreVersionCie()} del diagnóstico`, opcional: true, valor: leerCiePaciente(paciente), ancho: 'completo',
          pista: `Busque por palabras o por código (s820 encuentra S82.0) y elija de la lista: se guarda al elegirlo. ${D.ROTULO_MUESTRA_CIE10}.`,
          despues: [crearElemento('p', { clase: 'combobox-elegido', id: 'hoja-cie-elegido', hidden: elegido.length === 0 }, elegido)],
          buscar: buscarEnMuestraCie,
          alEscribir: () => mostrarErrorCampo('hoja-cie', null),
          alElegir: elegirCie,
        })]),
      ]);
    }

    function crearSeccionPedido(hoja, soloLectura) {
      if (!hoja.pedido && soloLectura && M.calcularLlegada(hoja).aPedir > 0) {
        return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'hoja-pedido-titulo' }, [
          crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-pedido-titulo', texto: 'Pedido' }),
          crearElemento('p', { clase: 'texto-bloque material-neutro', texto: 'No se llegó a pedir.' }),
        ]);
      }
      if (!hoja.pedido) return null;
      return crearElemento('section', { clase: 'hoja-seccion', 'aria-labelledby': 'hoja-pedido-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-pedido-titulo', texto: 'Pedido' }),
        crearElemento('p', { clase: 'texto-bloque', texto: `Pedido el ${describirMomento(hoja.pedido.cuando)}, por ${M.describirMedio(hoja.pedido)}. Lo anotó ${hoja.pedido.nombre}.` }),
      ]);
    }

    // ---------- Formularios del pie (pedido, devolver, guardar plantilla) ----------
    function crearFormPedido() {
      const ahora = new Date();
      const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
      const opciones = Object.entries(M.MEDIOS_PEDIDO).map(([valor, texto]) => ({ valor, texto: I.capitalizar(texto) }));
      return crearElemento('form', { id: 'form-pedido', clase: 'hoja-seccion formulario-ficha', novalidate: true, 'aria-labelledby': 'hoja-form-pedido-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-form-pedido-titulo', texto: 'Marcar como pedido' }),
        crearElemento('p', { clase: 'nota', texto: 'QUIRO no le escribe a la casa comercial: el pedido sale por el medio de siempre y aquí se anota cuándo y por dónde.' }),
        // loop_034 (E18, D-125): «Por dónde» son 5 botones: su renglón entero; la fecha y la hora, a medias (6 · 6 / 12)
        crearElemento('div', { clase: 'rejilla-campos' }, [
          crearCampo({ id: 'pedido-fecha', etiqueta: 'Se pidió el', tipo: 'date', valor: aTexto(HOY), atributos: { max: aTexto(HOY) }, ancho: 'largo' }),
          crearCampo({ id: 'pedido-hora', etiqueta: 'A las', tipo: 'time', valor: hora, ancho: 'largo' }),
          I.crearEleccion({ id: 'pedido-medio', leyenda: 'Por dónde', vacio: 'Elija por dónde', opciones, ancho: 'completo' }),
          // La zona es la celda: a lo ancho, debajo de los tres datos del pedido
          crearElemento('div', { id: 'pedido-otro-zona', hidden: true }, [crearCampo({ id: 'pedido-otro', etiqueta: 'Cuál' })]),
        ]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-hoja': 'pedido', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'shopping-cart', texto: 'Anotar el pedido', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearFormDevolver() {
      return crearElemento('form', { id: 'form-devolver-hoja', clase: 'hoja-seccion formulario-ficha', novalidate: true, 'aria-labelledby': 'hoja-devolver-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-devolver-titulo', texto: 'Devolver la hoja' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [crearCampo({ id: 'hoja-devolver-motivo', etiqueta: 'Motivo para devolverla', tipo: 'textarea',
          pista: 'Lo ve quien la armó; queda en el historial con su nombre.', ancho: 'completo' })]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-hoja': 'devolver', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'corner-up-left', texto: 'Devolver la hoja', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function crearFormPlantilla(paciente) {
      return crearElemento('form', { id: 'form-plantilla', clase: 'hoja-seccion formulario-ficha', novalidate: true, 'aria-labelledby': 'hoja-guardar-plantilla-titulo' }, [
        crearElemento('h2', { clase: 'hoja-seccion-titulo', id: 'hoja-guardar-plantilla-titulo', texto: 'Guardar como plantilla de la lista' }),
        crearElemento('div', { clase: 'rejilla-campos' }, [crearCampo({ id: 'plantilla-nombre', etiqueta: 'Nombre de la plantilla', valor: paciente.cirugia, ancho: 'completo',
          pista: 'Guarda los materiales que se ven en la hoja: qué, quién lo pone y cuánto. No guarda nada del paciente. Si el nombre ya existe, se pregunta si la reemplaza.' })]),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-hoja': 'plantilla', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'bookmark-plus', texto: 'Guardar plantilla', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    // ---------- Pie fijo con las acciones según el estado y el papel ----------
    function crearAccionesPie(paciente, hoja) {
      const permisos = ctx.obtenerPermisos();
      // Filas 78 a 85 de §7: ícono y texto; «Corregir hoja», antes terciario, pasa a contorno (§3.2).
      const boton = (id, icono, texto, clase) => crearBotonIconoTexto({ icono, texto, clase, atributos: { id } });
      const nota = (texto) => crearElemento('p', { clase: 'nota pie-nota', texto });
      if (!sigueEnLista(paciente)) return [nota('Solo lectura: el paciente ya no está en espera.')];
      if (!permisos.armarHoja && !permisos.marcarPedido) return [nota('Solo lectura: la lista está solo para mirar.')];
      if (vista.hojaModo) return [];
      const llegada = M.calcularLlegada(hoja);
      const edicion = vista.hojaEdicion && vista.hojaEdicion.pacienteId === paciente.id ? vista.hojaEdicion : null;
      const sinGuardar = crearElemento('p', { clase: 'nota pie-nota pie-sin-guardar', id: 'hoja-sin-guardar', hidden: !haySinGuardar(), texto: 'Hay cambios sin guardar.' });
      const conPlantilla = edicion && edicion.items.length && permisos.guardarPlantilla ? boton('hoja-guardar-plantilla', 'bookmark-plus', 'Guardar como plantilla') : null;
      const marcarPedido = () => (permisos.marcarPedido ? boton('hoja-pedido', 'shopping-cart', 'Marcar como pedido', 'boton--principal') : null);
      const llegoTodo = () => boton('hoja-llego-todo', 'package-check', 'Llegó todo', 'boton--principal');
      const corregir = () => boton('hoja-corregir', 'pencil', 'Corregir hoja');
      if (!AJ.usaHojaMateriales) {
        // Sin hoja revisada (5.1 = no): se anota lo que se pide y se marca el pedido, sin enviar ni aprobar.
        if (!hoja.pedido) {
          return [sinGuardar, conPlantilla, edicion ? boton('hoja-guardar-borrador', 'save', 'Guardar cambios') : null, marcarPedido()];
        }
        if (!llegada.todo && llegada.aPedir && permisos.marcarLlegada) return [llegoTodo()];
        return [nota(llegada.todo ? `Llegó todo el ${E.formatearFecha(R.leerMomentoTexto(llegada.ultimaLlegada))}.` : 'No hay nada que pedir: todo lo trae el paciente.')];
      }
      if (M.sePuedeEditarHoja(hoja.estado)) {
        return [sinGuardar, conPlantilla, edicion ? boton('hoja-guardar-borrador', 'save', 'Guardar borrador') : null,
          boton('hoja-enviar', 'send', 'Enviar a revisión', 'boton--principal')];
      }
      if (hoja.estado === 'revision') {
        if (permisos.aprobarHoja) {
          return [boton('hoja-devolver', 'corner-up-left', 'Devolver con motivo'), corregir(), boton('hoja-aprobar', 'check', 'Aprobar la hoja', 'boton--principal')];
        }
        return [nota(`La aprueba ${D.CONTEXTO.tratante}. Para probarlo, cambie «Ver como» a Tratante.`), corregir()];
      }
      if (llegada.aPedir === 0) return [nota('No hay nada que pedir: todo lo trae el paciente.')];
      if (!hoja.pedido) return [corregir(), marcarPedido()];
      if (!llegada.todo && permisos.marcarLlegada) return [llegoTodo()];
      return [nota(llegada.todo ? `Llegó todo el ${E.formatearFecha(R.leerMomentoTexto(llegada.ultimaLlegada))}.` : 'Esperando que llegue el material.')];
    }

    function pintarPie(paciente, hoja) {
      const acciones = crearAccionesPie(paciente, hoja).filter(Boolean);
      $('materiales-pie').hidden = acciones.length === 0;
      $('materiales-pie').replaceChildren(
        crearElemento('div', { clase: 'campo-error pie-error', id: 'hoja-error', hidden: !vista.hojaError },
          vista.hojaError ? [crearElemento('p', { clase: 'campo-error-texto', role: 'alert' }, [crearIconoEstado('falta'), crearElemento('span', { texto: vista.hojaError })])] : []),
        ...acciones,
      );
    }

    function pintar(enfocar) {
      const paciente = obtenerPaciente();
      const evaluado = ctx.obtenerVista(paciente.id);
      const hoja = hojaDe(paciente);
      const edicion = obtenerEdicion(paciente);
      const desplazamiento = $('materiales-cuerpo').scrollTop;
      pintarBanda(paciente, evaluado);
      let modo = null;
      if (vista.hojaModo === 'pedido') modo = crearFormPedido();
      else if (vista.hojaModo === 'devolver') modo = crearFormDevolver();
      else if (vista.hojaModo === 'plantilla') modo = crearFormPlantilla(paciente);
      $('materiales-cuerpo').replaceChildren(...[
        crearAvisos(paciente, hoja),
        modo,
        edicion ? crearSeccionPlantilla(paciente) : null,
        edicion && vista.propuesta ? crearSeccionPropuesta() : null,
        edicion ? crearSeccionAgregar() : null,
        crearSeccionMateriales(paciente, hoja, edicion),
        crearSeccionCie(paciente),
        crearSeccionPedido(hoja, !sigueEnLista(paciente)),
      ].filter(Boolean));
      $('materiales-cuerpo').scrollTop = desplazamiento;
      pintarPie(paciente, hoja);
      if (enfocar) {
        const destino = document.querySelector(enfocar) || $('titulo-materiales');
        destino.focus();
      }
      sincronizarPlazoConPantalla();
    }

    // ---------- Cambios puntuales (N3: nunca se redibuja la hoja entera mientras se edita) ----------
    function actualizarTituloMateriales() {
      const titulo = $('hoja-materiales-titulo');
      if (titulo && vista.hojaEdicion) titulo.textContent = describirTituloMateriales(vista.hojaEdicion.items.length, '');
    }

    function actualizarPie() {
      const paciente = obtenerPaciente();
      pintarPie(paciente, hojaDe(paciente));
    }

    function actualizarSinGuardar() {
      const nodo = $('hoja-sin-guardar');
      if (nodo) nodo.hidden = !haySinGuardar();
    }

    // La lista de renglones existe aunque esté vacía: si solo estaba el texto «La hoja no tiene materiales», se cambia por ella.
    function asegurarListaRenglones() {
      const lista = $('hoja-lista-materiales');
      if (lista) return lista;
      const nueva = crearElemento('ul', { clase: 'materiales', id: 'hoja-lista-materiales', 'aria-labelledby': 'hoja-materiales-titulo' });
      $('hoja-lista-vacia').replaceWith(nueva);
      return nueva;
    }

    function agregarRenglonEnPantalla(renglon) {
      const paciente = obtenerPaciente();
      vista.hojaEdicion.items = [...vista.hojaEdicion.items, renglon];
      asegurarListaRenglones().append(crearRenglonEditable(renglon, paciente));
      vista.hojaError = null;
      actualizarTituloMateriales();
      actualizarPie();
      $(idCampoRenglon(renglon.id, 'cantidad')).focus();
    }

    // ---------- Acciones ----------
    function abrir(id, origen) {
      ctx.obtenerPaciente(id);
      const otra = vista.hojaEdicion && vista.hojaEdicion.pacienteId !== id && haySinGuardar();
      if (otra) {
        const quien = ctx.obtenerPaciente(vista.hojaEdicion.pacienteId);
        ctx.pedirConfirmacion({
          titulo: '¿Descartar los cambios sin guardar?',
          texto: `La hoja de materiales de ${quien.nombre} tiene cambios sin guardar. Si abre otra hoja, se descartan.`,
          accion: 'Descartar y abrir',
          alConfirmar: () => {
            descartarEdicion();
            abrirSinPreguntar(id, origen);
            return $('titulo-materiales');
          },
        });
        return;
      }
      abrirSinPreguntar(id, origen);
    }

    function abrirSinPreguntar(id, origen) {
      olvidarDeshacer();
      if (vista.hojaPacienteId !== id) Object.assign(vista, { propuesta: null, hojaModo: null });
      if (vista.hojaEdicion && vista.hojaEdicion.pacienteId !== id) vista.hojaEdicion = null;
      vista.hojaPacienteId = id;
      vista.hojaError = null;
      vista.hojaOrigen = origen || vista.pantalla;
      $('materiales-cuerpo').scrollTop = 0;
      ctx.ficha.cerrar(false);
      ctx.cambiarHash('materiales');
      ctx.irAPantalla('materiales', true);
    }

    function volverALaFicha() {
      const id = vista.hojaPacienteId;
      const origen = ['lista', 'calendario'].includes(vista.hojaOrigen) ? vista.hojaOrigen : 'lista';
      ctx.cambiarHash(origen);
      ctx.irAPantalla(origen, false);
      ctx.ficha.abrir(id, document.querySelector(`.fila[data-paciente="${id}"]`));
      if (haySinGuardar()) ctx.mostrarAvisoBreve('La hoja de materiales tiene cambios sin guardar: siguen ahí al volver.');
    }

    function cambiarEstado(accion, que, aviso, enfocar) {
      const paciente = obtenerPaciente();
      const hoja = asegurarHoja(paciente);
      hoja.estado = M.transicionarHoja(hoja.estado, accion, ctx.obtenerPermisos(), { pedida: Boolean(hoja.pedido) });
      const entrada = ctx.firmar(paciente, que);
      if (accion === 'enviar') hoja.envio = firmaDe(entrada);
      // loop_029 (D-L5): al aprobar se borra el cambio de lado; un «Corregir» posterior no resucita un aviso viejo
      if (accion === 'aprobar') Object.assign(hoja, { aprobacion: firmaDe(entrada), cambioLado: null });
      vista.hojaError = null;
      ctx.guardarYRepintar();
      pintar(enfocar || '#titulo-materiales');
      ctx.mostrarAvisoBreve(aviso);
    }

    function mostrarErrorPie(mensaje, idBoton) {
      vista.hojaError = mensaje;
      actualizarPie();
      const boton = $(idBoton);
      if (boton) {
        boton.setAttribute('aria-describedby', 'hoja-error');
        boton.focus();
      }
    }

    // Errores de los renglones junto a cada campo; el foco va al primero (lo escrito nunca se borra).
    function mostrarErroresRenglones(errores) {
      vista.hojaEdicion.items.forEach((m) => CAMPOS_RENGLON.forEach((campo) => mostrarErrorCampo(idCampoRenglon(m.id, campo), errores && errores[m.id] ? errores[m.id][campo] || null : null)));
      if (!errores) return null;
      const primero = vista.hojaEdicion.items.find((m) => errores[m.id]);
      const campo = CAMPOS_RENGLON.find((c) => errores[primero.id][c]);
      return idCampoRenglon(primero.id, campo);
    }

    // «Guardar borrador» (§3): valida cada renglón y deja UNA entrada firmada con lo que cambió. Devuelve 'guardado',
    // 'sinCambios' o 'error'.
    function guardarEdicion(idBoton) {
      const paciente = obtenerPaciente();
      const ed = vista.hojaEdicion;
      if (vista.propuesta) {
        mostrarErrorPie('Termine de revisar la propuesta de la plantilla: agréguela o descártela.', idBoton);
        return 'error';
      }
      const errores = M.validarRenglones(ed.items, AJ);
      const primero = mostrarErroresRenglones(errores);
      if (primero) {
        vista.hojaError = `Revise ${plural(Object.keys(errores).length, 'material', 'materiales')} antes de guardar: el error está junto a cada campo.`;
        actualizarPie();
        $(primero).focus();
        return 'error';
      }
      const nueva = !paciente.materiales.hoja;
      const antes = hojaDe(paciente).items;
      if (!M.hayCambiosHoja(antes, ed.items)) return 'sinCambios';
      const cambios = M.describirCambiosHoja(antes, ed.items) || 'se actualizaron los materiales';
      if (nueva) paciente.materiales.hoja = crearHojaVacia();
      paciente.materiales.hoja.items = copiar(ed.items);
      ctx.firmar(paciente, nueva ? `Hoja de materiales empezada (borrador): ${cambios}` : `Hoja de materiales guardada: ${cambios}`);
      olvidarDeshacer();
      vista.hojaError = null;
      return 'guardado';
    }

    function guardarBorrador() {
      const r = guardarEdicion('hoja-guardar-borrador');
      if (r === 'error') return;
      if (r === 'sinCambios') {
        vista.hojaError = null;
        actualizarPie();
        ctx.mostrarAvisoBreve('No hay cambios que guardar.');
        return;
      }
      ctx.guardarYRepintar();
      pintar('#hoja-guardar-borrador');
      ctx.mostrarAvisoBreve(AJ.usaHojaMateriales ? 'Se guardó el borrador de la hoja.' : 'Se guardaron los cambios.');
    }

    function enviarHoja() {
      const paciente = obtenerPaciente();
      const ed = vista.hojaEdicion;
      const items = ed ? ed.items : hojaDe(paciente).items;
      const vacia = M.validarEnvioHoja({ items });
      if (vista.propuesta || vacia) {
        mostrarErrorPie(vista.propuesta ? 'Termine de revisar la propuesta de la plantilla: agréguela o descártela.' : vacia, 'hoja-enviar');
        return;
      }
      if (ed && guardarEdicion('hoja-enviar') === 'error') return;
      cambiarEstado('enviar', 'Hoja de materiales enviada a revisión', `Se envió la hoja a ${D.CONTEXTO.tratante}.`);
    }

    // «Corregir hoja» (§3): vuelve a borrador y anota quién y cuándo (en la hoja y en el historial del paciente).
    function corregirHoja() {
      const paciente = obtenerPaciente();
      const firma = crearFirma();
      paciente.materiales.hoja = M.corregirHoja(hojaDe(paciente), ctx.obtenerPermisos(), firma);
      ctx.firmar(paciente, 'Hoja de materiales vuelta a borrador para corregirla');
      vista.hojaError = null;
      vista.hojaEdicion = null;
      ctx.guardarYRepintar();
      pintar('#hoja-materiales-titulo');
      ctx.mostrarAvisoBreve(`La hoja volvió a borrador, corregida por ${firma.nombre}: al terminar, hay que enviarla otra vez.`);
    }

    // La plantilla elegida en «Usar plantilla» (o null si no hay una válida elegida)
    function buscarPlantillaElegida() {
      const elegida = I.leerEleccion('hoja-plantilla');
      const paciente = obtenerPaciente();
      if (elegida === ULTIMA_VEZ) {
        const ultima = M.buscarLoPedidoLaUltimaVez(ctx.registro.pacientes, paciente.cirugia, paciente.id);
        return ultima ? { nombre: 'Lo que se pidió la última vez', items: ultima.items } : null;
      }
      const { deEstaCirugia } = obtenerOferta(paciente);
      return [...deEstaCirugia.lista, ...deEstaCirugia.hospital].find((p) => p.id === elegida) || null;
    }

    const SIN_PLANTILLA = 'Elija una plantilla de la lista.';

    function usarPlantilla() {
      const plantilla = buscarPlantillaElegida();
      if (!plantilla) {
        mostrarErrorCampo('hoja-plantilla', SIN_PLANTILLA);
        $('hoja-plantilla').focus();
        return;
      }
      proponerDesdePlantilla(plantilla);
    }

    // «Ver lo que propone» o elegir en «Buscar otra plantilla»: propone, no decide; se revisa antes de agregar.
    function proponerDesdePlantilla(plantilla) {
      const r = M.proponerDesdePlantilla(plantilla, vista.hojaEdicion.items, visiblesMateriales());
      vista.propuesta = { nombre: plantilla.nombre, items: r.propuestos, yaEstaban: r.yaEstaban, retirados: r.retirados };
      pintar('#hoja-propuesta-titulo');
    }

    function quitarPropuesto(indice) {
      vista.propuesta.items.splice(indice, 1);
      pintar(`[data-quitar-propuesto="${Math.min(indice, vista.propuesta.items.length - 1)}"]`);
      if (!document.activeElement || document.activeElement === document.body || document.activeElement.id === 'titulo-materiales') {
        ($('hoja-agregar-propuesta') || $('hoja-descartar-propuesta')).focus();
      }
    }

    // Lo revisado de la plantilla se agrega a lo que ya tiene la hoja (decisión 8: agrega, no reemplaza) y queda al guardar.
    function agregarPropuesta() {
      const paciente = obtenerPaciente();
      const propuesta = vista.propuesta;
      vista.hojaEdicion.items = M.agregarRenglonesDePlantilla(vista.hojaEdicion.items, propuesta.items, hojaDe(paciente).items);
      vista.propuesta = null;
      vista.hojaError = null;
      pintar('#hoja-materiales-titulo');
      ctx.mostrarAvisoBreve(`Se agregaron ${plural(propuesta.items.length, 'material', 'materiales')} de «${propuesta.nombre}». Quedan al guardar.`);
    }

    // Del buscador: un material de la tabla entra vinculado; «Agregar … como material nuevo» abre sus datos.
    function elegirMaterial(opcion) {
      if (opcion.tipo === 'elemento') {
        const paciente = obtenerPaciente();
        agregarRenglonEnPantalla(M.crearRenglonDesdeTabla(idsOcupados(paciente), opcion.elemento));
        ctx.mostrarAvisoBreve(`Se agregó ${opcion.elemento.nombre} a la hoja. Revise la cantidad; queda al guardar.`);
        return;
      }
      const form = $('form-material');
      form.hidden = false;
      $('material-nombre').value = opcion.nombre;
      $('material-cantidad').value = '1';
      ['material-nombre', 'material-quien', 'material-cantidad'].forEach((id) => mostrarErrorCampo(id, null));
      $('material-quien').focus();
    }

    function cerrarMaterialNuevo(enfocar) {
      const form = $('form-material');
      form.hidden = true;
      ['material-nombre', 'material-nota'].forEach((id) => { $(id).value = ''; });
      I.fijarEleccion('material-quien', '');
      $('material-cantidad').value = '1';
      if (enfocar) $('material-buscar').focus();
    }

    // Material que no estaba en la tabla: el titular lo agrega a la tabla de la lista (firmado) y a la hoja, vinculado; la
    // postgradista lo deja «propuesto» (respuesta 2 del dueño). Lo que ya está activo se vincula; lo retirado no se acepta.
    // ---------- loop_033 (D-126, F22 a F27): validadores sin efectos (leen la pantalla; no pintan ni enfocan) ----------
    function revisarMaterialNuevo() {
      const datos = { nombre: $('material-nombre').value.trim(), quienPone: I.leerEleccion('material-quien'), cantidad: $('material-cantidad').value.trim(), nota: $('material-nota').value.trim() };
      const errores = M.validarMaterial(datos, AJ);
      const visibles = visiblesMateriales();
      const alta = T.decidirAltaMaterial(visibles, datos.nombre, { agregaALaTabla: obtenerPermisosTablas().editarLista });
      if (!errores.nombre && alta.accion === 'error') errores.nombre = alta.error;
      return { ids: { nombre: 'material-nombre', quienPone: 'material-quien', cantidad: 'material-cantidad' }, errores, datos, visibles, alta };
    }

    function revisarPedido() {
      const datos = { fecha: $('pedido-fecha').value, hora: $('pedido-hora').value, medio: I.leerEleccion('pedido-medio'), otroMedio: $('pedido-otro').value.trim() };
      return { ids: { fecha: 'pedido-fecha', hora: 'pedido-hora', medio: 'pedido-medio', otroMedio: 'pedido-otro' }, errores: M.validarPedido(datos, new Date()), datos };
    }

    function revisarDevolucion() {
      const error = M.validarMotivoDevolucion($('hoja-devolver-motivo').value.trim());
      return { ids: { motivo: 'hoja-devolver-motivo' }, errores: error ? { motivo: error } : {} };
    }

    function revisarNombrePlantilla() {
      const { error, existente } = M.revisarNombrePlantilla($('plantilla-nombre').value.trim(), ctx.registro.plantillas);
      return { ids: { nombre: 'plantilla-nombre' }, errores: error ? { nombre: error } : {}, existente };
    }

    function revisarConstancia() {
      const error = M.validarConstanciaLlegada($('hoja-constancia').value.trim(), AJ);
      return { ids: { constancia: 'hoja-constancia' }, errores: error ? { constancia: error } : {} };
    }

    const VALIDADORES = Object.freeze({
      'form-material': revisarMaterialNuevo,
      'form-pedido': revisarPedido,
      'form-devolver-hoja': revisarDevolucion,
      'form-plantilla': revisarNombrePlantilla,
      // F26 y F27: campos fuera de formulario (el ámbito es su data-campo)
      'hoja-plantilla': () => ({ ids: { plantilla: 'hoja-plantilla' }, errores: buscarPlantillaElegida() ? {} : { plantilla: SIN_PLANTILLA } }),
      'hoja-constancia': revisarConstancia,
    });

    function agregarMaterialNuevo() {
      const { ids, errores, datos, visibles, alta } = revisarMaterialNuevo();
      Object.entries(ids).forEach(([clave, idCampo]) => mostrarErrorCampo(idCampo, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) {
        $(ids[primero]).focus();
        return;
      }
      const paciente = obtenerPaciente();
      const firma = crearFirma();
      let renglon;
      let aviso;
      if (alta.accion === 'proponer') {
        renglon = M.crearRenglonNuevo(idsOcupados(paciente), datos, firma);
        aviso = `Se agregó ${datos.nombre} a la hoja. Al guardar, queda propuesto para que ${describirQuienAcepta().quien} lo acepte ${describirQuienAcepta().donde}.`;
      } else {
        let elemento = alta.elemento;
        if (alta.accion === 'agregarATabla') {
          const r = T.agregarElemento(ctx.registro.tablas.materiales, 'materiales', ctx.obtenerDefinicionLista().id, { nombre: alta.nombre, quienPone: datos.quienPone }, firma, 'manual');
          ctx.anotarNovedadDeLista();
          ctx.registrarCambioTabla('materiales', 'lista', r.tabla); // la tabla se guarda ya, firmada; la hoja, al guardar
          elemento = r.elemento;
        }
        const desdeTabla = M.crearRenglonDesdeTabla(idsOcupados(paciente), elemento);
        renglon = M.actualizarRenglon([desdeTabla], desdeTabla.id, { cantidad: datos.cantidad, nota: datos.nota, quienPone: datos.quienPone }, visibles)[0];
        aviso = alta.accion === 'vincular' ? `«${elemento.nombre}» ya estaba en la tabla: se agregó a la hoja.` : `Se agregó «${elemento.nombre}» a la tabla de esta lista y a la hoja.`;
      }
      cerrarMaterialNuevo(false);
      $('material-buscar').value = '';
      agregarRenglonEnPantalla(renglon);
      ctx.mostrarAvisoBreve(aviso);
    }

    // Lo escrito en un renglón va al borrador en memoria. Un campo que ya mostraba su error se revisa mientras se corrige.
    function editarRenglon(control) {
      const id = control.dataset.renglon;
      const campo = control.dataset.campoRenglon;
      vista.hojaEdicion.items = M.actualizarRenglon(vista.hojaEdicion.items, id, { [campo]: control.value }, visiblesMateriales());
      const renglon = vista.hojaEdicion.items.find((m) => m.id === id);
      if (campo === 'nombre') {
        const li = control.closest('[data-material]');
        li.querySelectorAll('.renglon-de').forEach((n) => { n.textContent = ` de ${renglon.nombre}`; });
        li.querySelector('[data-quitar-material] .visualmente-oculto').textContent = `Quitar ${renglon.nombre}`;
      }
      // loop_033 (F28): con la marca «error visto» (no aria-invalid) el error también vuelve si el valor deja de valer
      if (control.getAttribute('data-error-visto') === 'true') mostrarErrorCampo(control.id, M.validarMaterial(renglon, AJ)[campo] || null);
      actualizarSinGuardar();
    }

    function guardarCambioCie(paciente, cie, que, aviso) {
      paciente.cie = cie;
      ctx.firmar(paciente, que);
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      pintarBanda(paciente, ctx.obtenerVista(paciente.id));
      const elegido = crearElegidoCie(paciente);
      $('hoja-cie-elegido').replaceChildren(...elegido);
      $('hoja-cie-elegido').hidden = elegido.length === 0;
      ctx.mostrarAvisoBreve(aviso);
    }

    // El código se guarda al elegirlo (firmado en el historial del paciente): no es parte del borrador de la hoja.
    function elegirCie(c) {
      const paciente = obtenerPaciente();
      mostrarErrorCampo('hoja-cie', null);
      const antes = leerCiePaciente(paciente);
      if (antes === c.codigo) return;
      guardarCambioCie(paciente, { codigo: c.codigo, version: ctx.obtenerTablasHospital().versionCie },
        `Código ${nombreVersionCie()} del paciente: ${antes ? `${antes} → ` : ''}${c.codigo} (${c.descripcion})`, `Se anotó el código ${c.codigo}.`);
    }

    function quitarCie() {
      const paciente = obtenerPaciente();
      const antes = leerCiePaciente(paciente);
      guardarCambioCie(paciente, null, `Código ${nombreVersionCie()} del paciente borrado (era ${antes})`, 'Se quitó el código. Es opcional.');
      $('hoja-cie').value = '';
      $('hoja-cie').focus();
    }

    // Al salir del buscador CIE con algo escrito que no se eligió: se dice cómo corregir; vacío, vuelve el código anotado.
    function revisarCieAlSalir() {
      const control = $('hoja-cie');
      if (!control) return;
      const paciente = obtenerPaciente();
      const anotado = leerCiePaciente(paciente);
      if (control.value.trim() === '' || control.value === anotado) {
        control.value = anotado;
        mostrarErrorCampo('hoja-cie', null);
        return;
      }
      mostrarErrorCampo('hoja-cie', CIE.validarEleccionCie(control.value, null));
    }

    // ---------- Propuestos: el titular los acepta (entran a la tabla de la lista) o los rechaza ----------
    // Lo usan la hoja y la sección «Propuestos por el equipo» de Tablas de referencia. Devuelve un aviso o un error.
    function aceptarPropuesto(pacienteId, renglonId) {
      const paciente = ctx.obtenerPaciente(pacienteId);
      const renglon = hojaDe(paciente).items.find((m) => m.id === renglonId);
      if (!renglon || !renglon.propuesta || renglon.propuesta.estado !== 'pendiente') return { error: 'Ese material ya no está propuesto.' };
      const alta = T.decidirAltaMaterial(visiblesMateriales(), renglon.nombre, { agregaALaTabla: true });
      if (alta.accion === 'error') return { error: alta.error };
      const firma = crearFirma();
      let elemento = alta.elemento;
      if (alta.accion === 'agregarATabla') {
        const r = T.agregarElemento(ctx.registro.tablas.materiales, 'materiales', ctx.obtenerDefinicionLista().id, { nombre: alta.nombre, quienPone: renglon.quienPone }, firma, 'propuesta');
        ctx.registrarCambioTabla('materiales', 'lista', r.tabla);
        elemento = r.elemento;
      }
      const antes = ctx.registro.pacientes;
      const despues = M.aceptarPropuesto(antes, renglon.nombre, elemento.id, firma);
      ctx.registro.pacientes = despues;
      const cambiados = despues.filter((p, i) => p !== antes[i]);
      cambiados.forEach((p) => ctx.firmar(p, `Material propuesto «${renglon.nombre}» aceptado en la tabla de la lista`));
      if (vista.hojaEdicion) {
        const editado = despues.find((p) => p.id === vista.hojaEdicion.pacienteId);
        if (editado) vista.hojaEdicion.items = M.copiarResolucionPropuestos(vista.hojaEdicion.items, hojaDe(editado).items);
      }
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      const hojas = cambiados.length === 1 ? '1 hoja' : `${cambiados.length} hojas`;
      return { aviso: alta.accion === 'vincular' ? `«${elemento.nombre}» ya estaba en la tabla: quedó vinculado en ${hojas}.` : `«${elemento.nombre}» entró a la tabla de esta lista y quedó vinculado en ${hojas}.` };
    }

    function rechazarPropuesto(pacienteId, renglonId) {
      const paciente = ctx.obtenerPaciente(pacienteId);
      const hoja = paciente.materiales.hoja;
      const renglon = hoja ? hoja.items.find((m) => m.id === renglonId) : null;
      if (!renglon || !renglon.propuesta || renglon.propuesta.estado !== 'pendiente') return { error: 'Ese material ya no está propuesto.' };
      hoja.items = M.rechazarPropuesto(hoja.items, renglonId, crearFirma());
      ctx.firmar(paciente, `Material propuesto «${renglon.nombre}» no se agregó a la tabla: queda solo en esta hoja`);
      if (vista.hojaEdicion && vista.hojaEdicion.pacienteId === pacienteId) vista.hojaEdicion.items = M.copiarResolucionPropuestos(vista.hojaEdicion.items, hoja.items);
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      return { aviso: `«${renglon.nombre}» no entra a la tabla: queda solo en la hoja de ${paciente.nombre}.` };
    }

    function resolverEnLaHoja(resultado, enfocar) {
      if (resultado.error) {
        ctx.mostrarAvisoBreve(resultado.error);
        return;
      }
      pintar(enfocar);
      ctx.mostrarAvisoBreve(resultado.aviso);
    }

    function anotarPedido() {
      const { ids, errores, datos } = revisarPedido();
      Object.entries(ids).forEach(([clave, idCampo]) => mostrarErrorCampo(idCampo, errores[clave] || null));
      const primero = Object.keys(ids).find((clave) => errores[clave]);
      if (primero) {
        $(ids[primero]).focus();
        return;
      }
      const paciente = obtenerPaciente();
      const hoja = asegurarHoja(paciente);
      const persona = ctx.obtenerPersona();
      hoja.pedido = { cuando: `${datos.fecha}T${datos.hora}:00`, medio: datos.medio, otroMedio: datos.otroMedio, papel: persona.papel, nombre: persona.nombre };
      ctx.firmar(paciente, `Material pedido el ${describirMomento(hoja.pedido.cuando)}, por ${M.describirMedio(hoja.pedido)}`);
      vista.hojaModo = null;
      ctx.guardarYRepintar();
      pintar('#hoja-pedido-titulo');
      ctx.mostrarAvisoBreve('Quedó anotado el pedido. Falta que llegue el material.');
    }

    function marcarLlegada(idsMateriales, que, origen) {
      const campo = $('hoja-constancia');
      const constancia = campo ? campo.value.trim() : '';
      const error = M.validarConstanciaLlegada(constancia, AJ);
      if (error) {
        mostrarErrorCampo('hoja-constancia', error);
        if (origen) origen.setAttribute('aria-describedby', 'hoja-constancia-error');
        $('hoja-constancia').focus();
        return;
      }
      const paciente = obtenerPaciente();
      const hoja = asegurarHoja(paciente);
      const momento = R.convertirMomentoATexto(new Date());
      hoja.items.filter((m) => idsMateriales.includes(m.id) && !m.llegoEl && m.quienPone !== 'paciente').forEach((m) => {
        m.llegoEl = momento;
        if (constancia) m.constancia = constancia;
      });
      ctx.firmar(paciente, constancia ? `${que} (constancia: ${constancia})` : que);
      ctx.guardarYRepintar();
      const todo = M.calcularLlegada(hoja).todo;
      pintar(todo ? '#hoja-materiales-titulo' : '[data-llego]');
      ctx.mostrarAvisoBreve(todo ? 'Llegó todo: los materiales quedan Listo.' : 'Quedó anotado lo que llegó.');
    }

    function devolverHoja() {
      const motivo = $('hoja-devolver-motivo').value.trim();
      const error = revisarDevolucion().errores.motivo || null;
      mostrarErrorCampo('hoja-devolver-motivo', error);
      if (error) {
        $('hoja-devolver-motivo').focus();
        return;
      }
      const paciente = obtenerPaciente();
      const hoja = asegurarHoja(paciente);
      vista.hojaModo = null;
      hoja.estado = M.transicionarHoja(hoja.estado, 'devolver', ctx.obtenerPermisos());
      const entrada = ctx.firmar(paciente, `Hoja de materiales devuelta. Motivo: ${motivo}`);
      hoja.devolucion = Object.assign({ motivo }, firmaDe(entrada));
      ctx.guardarYRepintar();
      pintar('#titulo-materiales');
      ctx.mostrarAvisoBreve('Se devolvió la hoja con su motivo.');
    }

    // «Guardar como plantilla»: guarda lo que se ve en la hoja (también lo que aún no se guardó), si cada renglón vale.
    function pedirGuardarPlantilla() {
      if (vista.hojaEdicion && mostrarErroresRenglones(M.validarRenglones(vista.hojaEdicion.items, AJ))) {
        mostrarErrorPie('Revise los materiales marcados antes de guardarlos como plantilla.', 'hoja-guardar-plantilla');
        return;
      }
      entrarEnModo('plantilla', '#plantilla-nombre');
    }

    function guardarPlantilla() {
      const nombre = $('plantilla-nombre').value.trim();
      const { errores, existente } = revisarNombrePlantilla();
      const error = errores.nombre || null;
      mostrarErrorCampo('plantilla-nombre', error);
      if (error) {
        $('plantilla-nombre').focus();
        return;
      }
      if (!existente) {
        escribirPlantilla(nombre, false);
        return;
      }
      ctx.pedirConfirmacion({
        titulo: `¿Reemplazar la plantilla «${existente.nombre}»?`,
        texto: `Ya hay una plantilla con ese nombre en esta lista (${plural(existente.items.length, 'material', 'materiales')}). Si la reemplaza, pasa a tener los materiales de esta hoja. No se guarda nada del paciente.`,
        accion: 'Reemplazar',
        alConfirmar: () => {
          escribirPlantilla(nombre, true);
          return $('hoja-guardar-plantilla') || $('titulo-materiales');
        },
      });
    }

    function escribirPlantilla(nombre, reemplazar) {
      const paciente = obtenerPaciente();
      const items = vista.hojaEdicion ? vista.hojaEdicion.items : hojaDe(paciente).items;
      ctx.registro.plantillas = M.guardarPlantilla(ctx.registro.plantillas, { nombre, cirugia: paciente.cirugia, items }, crearFirma(), reemplazar);
      ctx.anotarNovedadDeLista();
      vista.hojaModo = null;
      ctx.guardarRegistro();
      pintar('#hoja-guardar-plantilla');
      ctx.mostrarAvisoBreve(reemplazar ? `Se reemplazó la plantilla «${nombre}».` : `Se guardó la plantilla «${nombre}». La puede usar cualquiera de la lista.`);
    }

    function anotarStockNuevo() {
      const persona = ctx.obtenerPersona();
      ctx.registro.stock = { informadoEl: R.convertirMomentoATexto(new Date()), papel: persona.papel, nombre: persona.nombre };
      ctx.anotarNovedadDeLista();
      ctx.guardarRegistro();
      pintar('#hoja-stock');
      ctx.mostrarAvisoBreve('Quedó anotado que llegó un listado de stock nuevo.');
    }

    function entrarEnModo(modo, enfocar) {
      vista.hojaModo = modo;
      vista.hojaError = null;
      pintar(enfocar);
    }

    // ---------- Quitar con el tacho y deshacer (decisión 5 de loop_019) ----------
    // loop_022: quitar y deshacer cambian el borrador en memoria (se firman al guardar) y tocan solo su renglón (N3).
    function detenerCuenta() {
      globalThis.clearTimeout(temporizadorDeshacer);
      temporizadorDeshacer = null;
    }

    function empezarCuenta() {
      detenerCuenta();
      temporizadorDeshacer = globalThis.setTimeout(vencerDeshacer, M.DURACION_DESHACER_MS);
    }

    function olvidarDeshacer() {
      detenerCuenta();
      plazoDeshacer = M.crearPlazoDeshacer();
      vista.hojaDeshacer = null;
    }

    // Pausa o reanuda la cuenta según dónde estén el foco y el puntero (la regla vive en materiales.js, con pruebas).
    function actualizarPlazo(presencia) {
      if (!vista.hojaDeshacer) return;
      const r = M.actualizarPlazoDeshacer(plazoDeshacer, presencia);
      plazoDeshacer = r.plazo;
      if (r.accion === 'pausar') detenerCuenta();
      if (r.accion === 'reanudar') empezarCuenta();
    }

    const estaEnAviso = (nodo) => Boolean(nodo && typeof nodo.closest === 'function' && nodo.closest('#hoja-aviso-quitado'));

    // Tras repintar, el aviso es otro elemento: se lee de nuevo si el foco o el puntero quedaron dentro.
    function sincronizarPlazoConPantalla() {
      const aviso = $('hoja-aviso-quitado');
      if (!aviso) return;
      actualizarPlazo({ focoDentro: aviso.contains(document.activeElement), punteroDentro: aviso.matches(':hover') });
    }

    // Quita del DOM el aviso (si está): si la lista queda vacía, vuelve el texto de lista vacía.
    function quitarAvisoDeLaPantalla() {
      const aviso = $('hoja-aviso-quitado');
      if (!aviso) return null;
      const teniaFoco = aviso.contains(document.activeElement);
      const lista = aviso.parentElement;
      aviso.remove();
      if (lista.children.length === 0) lista.replaceWith(crearTextoListaVacia(true));
      return teniaFoco;
    }

    // Al vencer se quita solo el aviso: la hoja no se repinta, lo escrito en cualquier campo queda y el foco no se mueve
    // (hallazgo 1). Si el foco estaba dentro del aviso, va al tacho que quedó en su lugar o al título de la sección.
    function vencerDeshacer() {
      const indice = vista.hojaDeshacer ? vista.hojaDeshacer.quitado.indice : 0;
      olvidarDeshacer();
      if (!quitarAvisoDeLaPantalla()) return;
      const tachos = document.querySelectorAll('[data-quitar-material]');
      const lugar = M.elegirFocoTrasCerrarAviso(indice, tachos.length);
      (lugar === null ? $('hoja-materiales-titulo') : tachos[lugar]).focus();
    }

    function quitarMaterial(idMaterial) {
      const paciente = obtenerPaciente();
      const ed = vista.hojaEdicion;
      const { items, quitado } = M.quitarMaterialDeHoja(ed.items, idMaterial);
      // Un aviso anterior se cierra sin deshacer (como al vencer): un solo «Deshacer» a la vez.
      olvidarDeshacer();
      quitarAvisoDeLaPantalla();
      ed.items = items;
      vista.hojaDeshacer = { pacienteId: paciente.id, quitado };
      document.querySelector(`[data-material="${idMaterial}"]`).replaceWith(crearAvisoQuitado(quitado));
      vista.hojaError = null;
      actualizarTituloMateriales();
      actualizarPie();
      empezarCuenta();
      $('hoja-deshacer').focus();
    }

    function deshacerQuitar() {
      const paciente = obtenerPaciente();
      const quitado = obtenerDeshacerPendiente(paciente);
      if (!quitado) return;
      vista.hojaEdicion.items = M.deshacerQuitarMaterial(vista.hojaEdicion.items, quitado);
      olvidarDeshacer();
      $('hoja-aviso-quitado').replaceWith(crearRenglonEditable(quitado.material, paciente));
      actualizarTituloMateriales();
      actualizarPie();
      document.querySelector(`[data-quitar-material="${quitado.material.id}"]`).focus();
      ctx.mostrarAvisoBreve(`${quitado.material.nombre} volvió a la hoja.`);
    }

    // ---------- loop_027 (§6.2): hoja aprobada impresa con el diálogo del navegador; ningún pedido de red ----------
    function pintarHojaImpresa(m) {
      const celda = (texto, clase) => crearElemento('td', { clase, texto });
      $('hoja-impresion').replaceChildren(
        // loop_035, tanda 2f (§3.5; D-107 (2)): el título y, arriba a la derecha, el código del formulario del hospital (si tiene)
        crearElemento('div', { clase: 'impresion-cabecera' }, [
          crearElemento('h1', { clase: 'impresion-titulo', texto: m.titulo }),
          m.codigo ? crearElemento('p', { clase: 'impresion-codigo', texto: m.codigo }) : null,
        ]),
        // loop_029 (§4, fila 4): la fila «Cirugía» con el lado en negrita (en papel el color no cuenta)
        crearElemento('dl', { clase: 'impresion-encabezado' }, m.encabezado.flatMap(([dt, dd]) => [crearElemento('dt', { texto: dt }),
          dt === 'Cirugía' ? crearElemento('dd', {}, [I.crearCirugiaConLado(m.cirugia)]) : crearElemento('dd', { texto: dd })])),
        crearElemento('p', { clase: 'impresion-alergia' }, [m.alergia.hay ? I.crearLineaAlergia(m.alergia.texto) : m.alergia.texto]),
        crearElemento('table', { clase: 'impresion-tabla' }, [
          // Paso 3b (H-QA4-2): la primera fila de la cabecera (que se repite en cada hoja) dice de qué paciente es
          crearElemento('thead', {}, [
            // Paso 3b de loop_029 (Q4-2): el lado en negrita; desde la página 2 es lo único que dice el lado (m.identificacion, en partes)
            crearElemento('tr', { clase: 'impresion-identificacion' }, [crearElemento('th', { colspan: m.columnas.length, scope: 'colgroup' }, [
              m.identificacionPartes.base,
              ...(m.identificacionPartes.lado ? [' · ', crearElemento('strong', { clase: 'lado-cirugia', texto: m.identificacionPartes.lado })] : []),
            ])]),
            crearElemento('tr', {}, m.columnas.map((c) => crearElemento('th', { scope: 'col', texto: c }))),
          ]),
          // loop_040, tanda 2e (§8.2): las casillas de la pieza (como «Recibido en bodega») van vacías, para marcarlas a mano en el papel
          crearElemento('tbody', {}, m.renglones.map((r) => crearElemento('tr', {}, [
            celda(r.numero, 'impresion-numero'), celda(r.material), celda(r.cantidad, 'impresion-cantidad'), celda(r.quienPone), celda(r.nota),
            ...(m.casillas || []).map(() => celda('', 'impresion-casilla')),
          ]))),
        ]),
        crearElemento('p', { clase: 'impresion-aprobacion', texto: m.aprobacion }),
        // loop_040, tanda 2i (§19, C-54; H-QA4-2): «Paciente · Cédula» encima de los recuadros, en un bloque que no se parte: si las
        // firmas caen solas en otra hoja (la de bodega sale en 2), esa hoja también dice de qué paciente es
        m.recuadros.length ? crearElemento('div', { clase: 'impresion-firmas' }, [
          crearElemento('p', { clase: 'impresion-identificacion-firmas', texto: m.identificacionPartes.base }),
          crearElemento('div', { clase: 'impresion-recuadros' }, m.recuadros.map((titulo) => crearElemento('section', { clase: 'impresion-recuadro', 'aria-label': titulo }, [
            crearElemento('h2', { texto: titulo }),
            ...m.lineasRecuadro.map((linea) => crearElemento('p', { clase: 'impresion-linea', texto: `${linea}:` })),
          ]))),
        ]) : null,
        crearElemento('p', { clase: 'impresion-pie', texto: m.pie }),
      );
    }

    // La clase se quita en «afterprint», nunca justo después de print(): en algunos navegadores print() no espera (R-6).
    function imprimirHoja() {
      const paciente = obtenerPaciente();
      // loop_035, tanda 2f (§3.5): el formato del hospital solo con la lista bajo el hospital; si no, el de fábrica (lo decide app.js)
      // loop_040, tanda 2e (§8.6): y la pieza asignada al hospital de la lista, con los datos de ese paciente (app.js; la vista solo dibuja)
      pintarHojaImpresa(ctx.armarHojaImpresa(paciente, hojaDe(paciente)));
      const quitarClase = () => document.body.classList.remove('imprimiendo-hoja');
      document.body.classList.add('imprimiendo-hoja');
      globalThis.addEventListener('afterprint', quitarClase, { once: true });
      globalThis.print();
    }

    function conectarEventos() {
      const pantalla = $('pantalla-materiales');
      pantalla.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button');
        if (!objetivo || objetivo.disabled) return;
        const acciones = {
          'hoja-volver': volverALaFicha,
          'hoja-usar-plantilla': usarPlantilla,
          'hoja-agregar-propuesta': agregarPropuesta,
          'hoja-descartar-propuesta': () => { vista.propuesta = null; pintar('#hoja-plantilla'); },
          'hoja-guardar-borrador': guardarBorrador,
          'hoja-enviar': enviarHoja,
          'hoja-aprobar': () => cambiarEstado('aprobar', 'Hoja de materiales aprobada', 'Se aprobó la hoja. Ya se puede pedir el material.'),
          'hoja-corregir': corregirHoja,
          'hoja-devolver': () => entrarEnModo('devolver', '#hoja-devolver-motivo'),
          'hoja-pedido': () => {
            const paciente = obtenerPaciente();
            const items = vista.hojaEdicion ? vista.hojaEdicion.items : hojaDe(paciente).items;
            if (!AJ.usaHojaMateriales && items.length === 0) {
              mostrarErrorPie('Anote al menos un material antes de marcar el pedido.', 'hoja-pedido');
              return;
            }
            if (haySinGuardar()) {
              mostrarErrorPie('Guarde los cambios antes de marcar el pedido.', 'hoja-pedido');
              return;
            }
            entrarEnModo('pedido', '#pedido-fecha');
          },
          'hoja-guardar-plantilla': pedirGuardarPlantilla,
          'hoja-llego-todo': () => marcarLlegada(hojaDe(obtenerPaciente()).items.map((m) => m.id), 'Llegó todo el material', objetivo),
          'hoja-stock-nuevo': anotarStockNuevo,
          'hoja-deshacer': deshacerQuitar,
          'material-nuevo-cancelar': () => cerrarMaterialNuevo(true),
          'hoja-cie-quitar': quitarCie,
          'hoja-imprimir': imprimirHoja,
        };
        if (Object.hasOwn(acciones, objetivo.id)) {
          acciones[objetivo.id]();
          return;
        }
        const d = objetivo.dataset;
        if (d.quitarPropuesto !== undefined) quitarPropuesto(Number(d.quitarPropuesto));
        else if (d.quitarMaterial) quitarMaterial(d.quitarMaterial);
        else if (d.aceptarPropuesto) resolverEnLaHoja(aceptarPropuesto(vista.hojaPacienteId, d.aceptarPropuesto), '#hoja-materiales-titulo');
        else if (d.rechazarPropuesto) resolverEnLaHoja(rechazarPropuesto(vista.hojaPacienteId, d.rechazarPropuesto), '#hoja-materiales-titulo');
        else if (d.llego) {
          const material = hojaDe(obtenerPaciente()).items.find((m) => m.id === d.llego);
          marcarLlegada([d.llego], `Material llegó: ${material.nombre}`, objetivo);
        } else if (d.cancelarHoja) {
          const volver = { pedido: '#hoja-pedido', devolver: '#hoja-devolver', plantilla: '#hoja-guardar-plantilla' };
          const destino = Object.hasOwn(volver, d.cancelarHoja) ? volver[d.cancelarHoja] : '#titulo-materiales';
          vista.hojaModo = null;
          pintar(destino);
        }
      });
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        const formularios = { 'form-material': agregarMaterialNuevo, 'form-pedido': anotarPedido, 'form-devolver-hoja': devolverHoja, 'form-plantilla': guardarPlantilla };
        if (Object.hasOwn(formularios, evento.target.id)) formularios[evento.target.id]();
      });
      // loop_033 (D-126): un error ya mostrado se borra en cuanto el campo vale (listas y fechas: también «change»)
      pantalla.addEventListener('change', (evento) => {
        // loop_034 (E18): botones o desplegable, los dos con name = id
        if (evento.target.name === 'pedido-medio') $('pedido-otro-zona').hidden = evento.target.value !== 'otro';
        if (evento.target.id === 'pedido-fecha') I.pintarLecturaFecha(evento.target);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      pantalla.addEventListener('input', (evento) => {
        if (evento.target.id === 'pedido-fecha') I.pintarLecturaFecha(evento.target);
        if (evento.target.dataset.renglon && vista.hojaEdicion) editarRenglon(evento.target);
        I.atenderCorreccion(evento, VALIDADORES);
      });
      // El aviso «Deshacer» no vence con el foco o el puntero dentro (hallazgo 2; WCAG 2.2.1).
      pantalla.addEventListener('focusin', (evento) => actualizarPlazo({ focoDentro: estaEnAviso(evento.target), punteroDentro: plazoDeshacer.punteroDentro }));
      pantalla.addEventListener('focusout', (evento) => {
        actualizarPlazo({ focoDentro: estaEnAviso(evento.relatedTarget), punteroDentro: plazoDeshacer.punteroDentro });
        if (evento.target.id === 'hoja-cie') revisarCieAlSalir();
      });
      pantalla.addEventListener('pointerover', (evento) => actualizarPlazo({ focoDentro: plazoDeshacer.focoDentro, punteroDentro: estaEnAviso(evento.target) }));
      pantalla.addEventListener('pointerout', (evento) => actualizarPlazo({ focoDentro: plazoDeshacer.focoDentro, punteroDentro: estaEnAviso(evento.relatedTarget) }));
    }

    return Object.freeze({ pintar, abrir, conectarEventos, entrarEnModo, descartarEdicion, haySinGuardar, aceptarPropuesto, rechazarPropuesto, validadores: VALIDADORES });
  }

  raiz.QuiroVistaMateriales = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
