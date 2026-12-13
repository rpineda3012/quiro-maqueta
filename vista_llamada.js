'use strict';
// Llamada de confirmación (paso 8; decisión 9 de loop_017), dentro de la ficha: estado de la llamada de la
// fecha vigente, «Llamar al paciente» con lo que hay que decirle (material que trae, antiagregante, lo que le
// vence antes) como lista de verificación, el antiagregante del paciente y qué pasó en la llamada.
// QUIRO no le escribe al paciente (D-50): llama una persona del equipo; aquí se anota.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaLlamada).

(function iniciarVistaLlamada(raiz) {
  function crear(ctx) {
    const { E, R, M, AJ, I, HOY, vista, $ } = ctx;
    const { crearElemento, crearCampo, crearGrupoOpciones, crearBotonIconoTexto, leerOpcionElegida, crearEtiqueta } = I;
    const { describirFecha, describirMomento } = ctx;

    const llamadasDeLaFecha = (paciente) => (paciente.llamadas || []).filter((l) => l.fecha === paciente.quirofano.fecha);

    function describirMaterial(m) {
      return `${m.nombre} (${m.cantidad}${m.nota ? `, ${m.nota}` : ''})`;
    }

    // ---------- Lo que hay que decirle (catálogos 5.4, 8.2 y 2.7) ----------
    function armarGuion(paciente, antiagregante) {
      const fecha = paciente.quirofano.fecha;
      const hoja = paciente.materiales.hoja;
      let material;
      if (!hoja || hoja.estado !== 'aprobada') material = 'La hoja de materiales aún no está aprobada: confirme después qué debe traer.';
      else {
        const trae = M.listarLoQueTraeElPaciente(hoja);
        material = trae.length ? `Que traiga el día de la cirugía: ${trae.map(describirMaterial).join('; ')}.` : 'No tiene que traer material.';
      }
      const indicacion = R.calcularIndicacionAntiagregante(antiagregante, fecha, AJ);
      let textoAntiagregante = null;
      if (indicacion.aplica) {
        const yaPaso = E.calcularDiasEntre(HOY, indicacion.dejarDesde) < 0 ? '; esa fecha ya pasó: dígaselo hoy' : '';
        const desde = `desde el ${R.formatearFechaConDia(indicacion.dejarDesde)}${yaPaso}`;
        if (indicacion.preguntar) {
          textoAntiagregante = `Pregúntele si toma un antiagregante o anticoagulante. Si toma, que lo deje ${indicacion.dias} días antes: ${desde} (nunca menos).`;
        } else {
          let cuales = `no tiene días anotados: ${AJ.diasAntiagreganteSinDato}, nunca menos`;
          if (indicacion.anotados && indicacion.diasAnotados >= AJ.diasAntiagreganteSinDato) cuales = 'sus días anotados';
          else if (indicacion.anotados) cuales = `anotó ${indicacion.diasAnotados}; nunca menos de ${AJ.diasAntiagreganteSinDato}`;
          textoAntiagregante = `Que deje el ${indicacion.nombre || 'antiagregante'} ${indicacion.dias} días antes: ${desde} (${cuales}).`;
        }
      }
      const vencen = R.listarLoQueVenceAntesDe(paciente.indicadores.chequeo.partes, fecha);
      const vencimientos = vencen.length
        ? `Antes de su fecha vence: ${vencen.map((p) => `${p.nombre} (${p.estado === 'vencido' ? 'ya venció' : `vence el ${E.formatearFecha(p.venceEl)}`})`).join('; ')}.`
        : 'Nada de su chequeo vence antes de la fecha.';
      return { material, antiagregante: textoAntiagregante, vencimientos, antiagreganteAplica: indicacion.aplica };
    }

    // ---------- Bloque de la ficha ----------
    function describirEstado(paciente) {
      const q = paciente.quirofano;
      if (!q.fecha || !q.aprobada) return { etiqueta: null, texto: `Se llama cuando la fecha está autorizada, ${AJ.diasAnticipacionLlamada} días antes (valor de prueba).` };
      const llamadas = llamadasDeLaFecha(paciente);
      const confirmo = llamadas.find((l) => l.resultado === 'confirmo');
      if (confirmo) return { etiqueta: crearEtiqueta('listo', 'Confirmó'), texto: `el ${describirMomento(confirmo.cuando)}, con ${confirmo.nombre}.` };
      const intentos = llamadas.filter((l) => l.resultado === 'noContesta');
      const dias = E.calcularDiasEntre(HOY, R.leerFechaTexto(q.fecha));
      const cuando = dias <= AJ.diasAnticipacionLlamada ? 'Ya toca llamar.' : `Toca llamar desde el ${R.formatearFechaConDia(E.sumarDias(R.leerFechaTexto(q.fecha), -AJ.diasAnticipacionLlamada))}.`;
      if (intentos.length) {
        const ultimo = intentos.map((l) => l.cuando).sort().at(-1);
        return { etiqueta: crearEtiqueta('falta', 'Sin confirmar'), texto: `No contesta: ${intentos.length === 1 ? '1 intento' : `${intentos.length} intentos`}, el último el ${describirMomento(ultimo)}. ${cuando}` };
      }
      return { etiqueta: crearEtiqueta('falta', 'Sin confirmar'), texto: `Todavía no se llama. ${cuando}` };
    }

    function describirAntiagregante(antiagregante) {
      const a = antiagregante || {};
      if (a.toma === false) return 'No toma (anotado).';
      if (a.toma === true) {
        const piso = AJ.diasAntiagreganteSinDato;
        let dias = `sin días anotados: ${piso}, nunca menos`;
        if (Number.isInteger(a.dias) && a.dias >= piso) dias = `${a.dias} días anotados`;
        else if (Number.isInteger(a.dias)) dias = `anotó ${a.dias} días; se le indican ${piso}, nunca menos`;
        return `Toma ${a.nombre || 'un antiagregante'} · ${dias}.`;
      }
      return `No se sabe: se pregunta en la llamada (si toma, ${AJ.diasAntiagreganteSinDato} días, nunca menos).`;
    }

    function crearBloque(paciente, crearBloqueFicha) {
      if (vista.fichaModo === 'llamada') return crearBloqueFicha('llamada', 'Llamada de confirmación', { tema: 'llamada', nombre: 'llamada de confirmación' }, [crearForm(paciente)]);
      const estado = describirEstado(paciente);
      const puede = paciente.quirofano.fecha && paciente.quirofano.aprobada && ctx.obtenerPermisos().llamarPaciente;
      const confirmada = llamadasDeLaFecha(paciente).some((l) => l.resultado === 'confirmo');
      return crearBloqueFicha('llamada', 'Llamada de confirmación', { tema: 'llamada', nombre: 'llamada de confirmación' }, [
        crearElemento('p', { clase: 'texto-bloque linea-estado' }, [estado.etiqueta, estado.texto]),
        crearElemento('p', { clase: 'nota', texto: `Antiagregante: ${describirAntiagregante(paciente.antiagregante)}` }),
        puede ? crearElemento('div', {}, [crearBotonIconoTexto({ icono: 'phone', texto: confirmada ? 'Anotar otra llamada' : 'Llamar al paciente',
          clase: confirmada ? 'boton--secundario' : 'boton--principal', atributos: { id: 'ficha-llamar' } })]) : null,
      ]);
    }

    // ---------- Formulario de la llamada ----------
    function crearPunto(id, texto, nota) {
      return crearElemento('li', { clase: 'guion-punto' }, [
        crearElemento('label', { clase: 'opcion opcion--guion', for: id }, [crearElemento('input', { type: 'checkbox', id }),
          crearElemento('span', {}, [crearElemento('span', { clase: 'guion-texto', id: `${id}-texto`, texto }),
            nota ? crearElemento('span', { clase: 'guion-nota', texto: nota }) : null])]),
      ]);
    }

    // loop_029 (§4, fila 6; M11): la cirugía y su lado, para confirmarlos con el paciente (OMS 2009). Sin casilla (DV-6).
    function crearLineaCirugia(paciente) {
      const partes = R.describirCirugiaConLado({ cirugia: paciente.cirugia, lado: paciente.lado }, AJ);
      const { antes, despues } = R.describirConfirmacionLadoLlamada(partes);
      return crearElemento('p', { clase: 'texto-bloque', id: 'llamada-cirugia' }, [antes, I.crearCirugiaConLado(partes), despues]);
    }

    function crearForm(paciente) {
      const a = paciente.antiagregante || { toma: null };
      const guion = armarGuion(paciente, a);
      const toma = a.toma === true ? 'si' : a.toma === false ? 'no' : 'noSe';
      return crearElemento('form', { id: 'form-llamada', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Llamar al paciente' }, [
        I.crearResumenErrores('llamada-resumen'),
        crearElemento('p', { clase: 'texto-bloque' }, [crearElemento('strong', { texto: `Fecha: ${describirFecha(paciente.quirofano.fecha)}. ` }),
          'Llame usted al paciente y marque lo que le dijo; QUIRO no le escribe.']),
        crearLineaCirugia(paciente),
        crearElemento('fieldset', { clase: 'grupo-campos grupo-campos--interno guion', id: 'llamada-guion', tabindex: '-1' }, [
          crearElemento('legend', { texto: 'Lo que hay que decirle en esta llamada' }),
          crearElemento('ul', { clase: 'guion-lista' }, [
            crearPunto('llamada-dicho-material', guion.material),
            crearPunto('llamada-dicho-antiagregante', guion.antiagregante || 'No toma antiagregante: no hay nada que decirle de esto.',
              'Este recordatorio no se apaga.'),
            crearPunto('llamada-dicho-vencimientos', guion.vencimientos),
          ]),
          crearElemento('div', { clase: 'campo-error', id: 'llamada-guion-error', hidden: true }),
        ]),
        crearElemento('fieldset', { clase: 'grupo-campos grupo-campos--interno' }, [
          crearElemento('legend', { texto: 'Antiagregante del paciente' }),
          crearGrupoOpciones({ id: 'llamada-toma', leyenda: '¿Toma un antiagregante o anticoagulante?', tipo: 'radio', valor: toma,
            opciones: [{ valor: 'si', texto: 'Sí' }, { valor: 'no', texto: 'No' }, { valor: 'noSe', texto: 'No se sabe' }] }),
          crearElemento('div', { clase: 'rejilla-campos', id: 'llamada-toma-datos', hidden: toma !== 'si' }, [
            crearCampo({ id: 'llamada-antiagregante-nombre', etiqueta: 'Cuál', valor: a.nombre || '', opcional: true, ancho: 'medio' }),
            crearCampo({ id: 'llamada-antiagregante-dias', etiqueta: 'Días para dejarlo', valor: Number.isInteger(a.dias) ? String(a.dias) : '', opcional: true,
              pista: `Los de este paciente. Si se deja vacío: ${AJ.diasAntiagreganteSinDato}, nunca menos.`, atributos: { inputmode: 'numeric' }, ancho: 'minimo' }),
          ]),
        ]),
        crearGrupoOpciones({ id: 'llamada-resultado', leyenda: '¿Qué pasó en la llamada?', tipo: 'radio',
          pista: '«No contesta» queda con la hora; puede volver a llamar. «Ya no desea» y «Se operó en otro lugar» lo sacan de la lista con ese motivo.',
          opciones: Object.entries(R.RESULTADOS_LLAMADA).map(([valor, texto]) => ({ valor, texto })) }),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--secundario', 'data-cancelar-modo': 'llamada', texto: 'Cancelar' }),
          crearBotonIconoTexto({ icono: 'phone', texto: 'Anotar la llamada', clase: 'boton--principal', atributos: { type: 'submit' } }),
        ]),
      ]);
    }

    function leerAntiagregante() {
      const toma = leerOpcionElegida('llamada-toma');
      const diasTexto = $('llamada-antiagregante-dias').value.trim();
      return {
        toma: toma === 'si' ? true : toma === 'no' ? false : null,
        nombre: toma === 'si' ? $('llamada-antiagregante-nombre').value.trim() : '',
        dias: toma === 'si' && diasTexto && !R.validarDiasAntiagregante(diasTexto) ? Number(diasTexto) : null,
        diasTexto,
      };
    }

    // Si cambia lo que se sabe del antiagregante, la frase del guion se vuelve a armar.
    function alCambiar(evento) {
      if (!evento.target.closest('#form-llamada')) return;
      if (evento.target.name === 'llamada-toma' || evento.target.id.startsWith('llamada-antiagregante')) {
        $('llamada-toma-datos').hidden = leerOpcionElegida('llamada-toma') !== 'si';
        const paciente = ctx.obtenerVista(vista.pacienteAbiertoId);
        const guion = armarGuion(paciente, leerAntiagregante());
        $('llamada-dicho-antiagregante-texto').textContent = guion.antiagregante || 'No toma antiagregante: no hay nada que decirle de esto.';
      }
    }

    // loop_033 (D-126, F17): validador sin efectos; las claves son los ids de los campos, con el resumen de arriba
    const IDS_LLAMADA = Object.freeze(Object.fromEntries(['llamada-resultado', 'llamada-guion', 'llamada-antiagregante-dias'].map((id) => [id, id])));

    function revisarLlamada() {
      const antiagregante = leerAntiagregante();
      const paciente = ctx.obtenerVista(vista.pacienteAbiertoId);
      const aplica = R.calcularIndicacionAntiagregante(antiagregante, paciente.quirofano.fecha, AJ).aplica;
      const datos = { resultado: leerOpcionElegida('llamada-resultado'), antiagreganteAplica: aplica, antiagreganteDicho: $('llamada-dicho-antiagregante').checked };
      const errores = {};
      const resultado = R.validarResultadoLlamada(datos);
      if (resultado.resultado) errores['llamada-resultado'] = resultado.resultado;
      if (resultado.antiagregante) errores['llamada-guion'] = resultado.antiagregante;
      const errorDias = antiagregante.toma === true ? R.validarDiasAntiagregante(antiagregante.diasTexto) : null;
      if (errorDias) errores['llamada-antiagregante-dias'] = errorDias;
      return { ids: IDS_LLAMADA, errores, resumen: 'llamada-resumen', antiagregante, paciente, datos };
    }

    // La ficha (que tiene los oyentes) los reúne con los suyos y los de desenlace
    const VALIDADORES = Object.freeze({ 'form-llamada': revisarLlamada });

    function enviar() {
      const { errores, antiagregante, paciente, datos } = revisarLlamada();
      I.pintarErroresFormulario($('form-llamada'), { enviado: true, tocados: new Set() }, errores);
      I.mostrarErrorCampo('llamada-guion', errores['llamada-guion'] || null);
      if (Object.keys(errores).length > 0) {
        I.pintarResumenErrores('llamada-resumen', errores);
        return;
      }
      $('llamada-resumen').hidden = true;
      const dichos = ['material', 'antiagregante', 'vencimientos'].filter((clave) => $(`llamada-dicho-${clave}`).checked);
      if (R.sacaDeLaLista(datos.resultado)) {
        confirmarSalida(paciente, datos.resultado, antiagregante, dichos);
        return;
      }
      aplicar(paciente.id, datos.resultado, antiagregante, dichos);
    }

    function confirmarSalida(paciente, resultado, antiagregante, dichos) {
      const motivo = { causa: 'pacienteDesiste' };
      ctx.pedirConfirmacion({
        titulo: `¿Sacar de la lista a ${paciente.nombre}?`,
        texto: R.describirPacienteParaConfirmar(paciente, AJ),
        detalle: [`Qué pasó en la llamada: ${R.RESULTADOS_LLAMADA[resultado]}.`, `Se cierra la fecha del ${describirFecha(paciente.quirofano.fecha)} como suspendida. Motivo: ${R.describirMotivo(motivo)}.`,
          'Sale de la lista: su fecha queda libre para otro paciente. Queda en el historial y en la medición.'],
        accion: 'Sacar de la lista',
        alConfirmar: () => {
          aplicar(paciente.id, resultado, antiagregante, dichos);
          return ctx.nodos.ficha;
        },
      });
    }

    const PALABRAS_DICHO = Object.freeze({ material: 'el material', antiagregante: 'el antiagregante', vencimientos: 'lo que le vence' });

    function aplicar(id, resultado, antiagregante, dichos) {
      const paciente = ctx.obtenerPaciente(id);
      const fecha = paciente.quirofano.fecha;
      const persona = ctx.obtenerPersona();
      const ahora = new Date();
      const antes = paciente.antiagregante || { toma: null };
      const nuevo = { toma: antiagregante.toma, nombre: antiagregante.nombre, dias: antiagregante.dias };
      if (antes.toma !== nuevo.toma || (antes.nombre || '') !== nuevo.nombre || (antes.dias || null) !== nuevo.dias) {
        paciente.antiagregante = nuevo;
        ctx.firmar(paciente, `Antiagregante: ${describirAntiagregante(nuevo)}`);
      }
      paciente.llamadas = [...(paciente.llamadas || []), { fecha, resultado, dichos, cuando: R.convertirMomentoATexto(ahora), papel: persona.papel, nombre: persona.nombre }];
      const intentos = paciente.llamadas.filter((l) => l.fecha === fecha && l.resultado === 'noContesta').length;
      const dijo = dichos.length ? ` Le dijo: ${dichos.map((d) => PALABRAS_DICHO[d]).join(', ')}.` : '';
      let aviso;
      if (resultado === 'confirmo') {
        ctx.firmar(paciente, `Llamada de confirmación de la fecha del ${describirFecha(fecha)}: confirmó.${dijo}`);
        aviso = `${paciente.nombre} confirmó su fecha.`;
      } else if (resultado === 'noContesta') {
        ctx.firmar(paciente, `Llamada de confirmación de la fecha del ${describirFecha(fecha)}: no contesta (intento ${intentos}).`);
        aviso = `Quedó anotado: no contesta (intento ${intentos}). Puede volver a llamar.`;
      } else {
        const motivo = { causa: 'pacienteDesiste' };
        paciente.fechasCerradas = [...(paciente.fechasCerradas || []),
          ctx.desenlace.crearRegistroDeFecha(paciente, Object.assign({ desenlace: 'suspendida', quienAviso: persona.papel === 'tratante' ? 'tratante' : 'postgradista' }, motivo))];
        paciente.quirofano = { fecha: null, aprobada: false, propuestaPor: null };
        paciente.salidaEl = ctx.aTexto(HOY);
        paciente.salida = { motivo: `${R.RESULTADOS_LLAMADA[resultado]} (llamada de confirmación)` };
        ctx.firmar(paciente, `Llamada de confirmación de la fecha del ${describirFecha(fecha)}: ${R.RESULTADOS_LLAMADA[resultado].toLowerCase()}. Fecha suspendida; motivo: ${R.describirMotivo(motivo)}. Sale de la lista.`);
        aviso = `${paciente.nombre} salió de la lista: ${R.RESULTADOS_LLAMADA[resultado].toLowerCase()}.`;
      }
      ctx.ficha.salirDeModo();
      ctx.guardarYRepintar();
      ctx.mostrarAvisoBreve(aviso);
      const destino = $('ficha-llamar');
      if (destino) destino.focus();
    }

    return Object.freeze({ crearBloque, enviar, alCambiar, armarGuion, describirAntiagregante, validadores: VALIDADORES });
  }

  raiz.QuiroVistaLlamada = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
