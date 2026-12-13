'use strict';
// Vista «Calendario del quirófano» (paso 4; decisión 14 de loop_016): mes con sus días de quirófano,
// detalle del día, colocar o quitar pacientes, fechas tentativas y aprobación del mes por el tratante.
// loop_017: el detalle del día muestra el material que piden dos cirugías del mismo día (decisión 7) y las
// flechas pasan de mes en el primer y el último día (O3 de loop_016).
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaCalendario).

(function iniciarVistaCalendario(raiz) {
  const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  function crear(ctx) {
    const { E, R, M, D, AJ, I, HOY, vista, $, RESUMEN_GENERAL } = ctx;
    const { crearElemento, crearIcono, crearBotonIconoTexto, crearIconoEstado, crearEtiqueta, crearBotonAyuda, capitalizar, oculto, mostrarErrorCampo } = I;
    const { aTexto, leerFecha, describirFecha, describirMomento, pluralizarCirugias, describirCuentaDia } = ctx;

    const claveMes = () => `${vista.mes.anio}-${String(vista.mes.mes + 1).padStart(2, '0')}`;
    const nombreMes = () => `${MESES_LARGOS[vista.mes.mes]} ${vista.mes.anio}`;
    function nombrarMesDesplazado(paso) {
      const destino = new Date(vista.mes.anio, vista.mes.mes + paso, 1);
      return `${MESES_LARGOS[destino.getMonth()]} ${destino.getFullYear()}`;
    }

    // Fila 41 de §7: deshabilitado, con su motivo en el texto visible.
    function crearBotonAprobarDeshabilitado() {
      const boton = crearBotonIconoTexto({ icono: 'calendar-check', texto: 'Aprobar organización del mes', clase: 'boton--principal', atributos: { disabled: true } });
      boton.append(crearElemento('span', { clase: 'boton-nota', texto: '(no hay fechas sin aprobar)' }));
      return boton;
    }
    const esFechaTentativa = (fecha) => ctx.registro.fechasTentativas.some((f) => f.fecha === fecha);

    function obtenerAprobacionMes() {
      const firmas = Object.hasOwn(ctx.registro.aprobaciones, claveMes()) ? ctx.registro.aprobaciones[claveMes()] : [];
      return firmas.length ? firmas[firmas.length - 1] : null;
    }

    function pintarBanda() {
      const permisos = ctx.obtenerPermisos();
      const estadoMes = R.calcularEstadoMes(ctx.registro.pacientes, vista.mes.anio, vista.mes.mes, obtenerAprobacionMes());
      const cuenta = R.contarCirugiasPorDia(ctx.registro.pacientes);
      const prefijo = `${claveMes()}-`;
      const diasConCirugias = Object.keys(cuenta).filter((d) => d.startsWith(prefijo)).length;
      let textoAprobacion = 'La organización de este mes aún no se aprueba.';
      if (estadoMes.aprobado) textoAprobacion = `Organización aprobada por ${estadoMes.aprobacion.nombre} el ${describirMomento(estadoMes.aprobacion.cuando)}.`;
      else if (estadoMes.aprobacion) textoAprobacion = `Se aprobó el ${describirMomento(estadoMes.aprobacion.cuando)}; desde entonces hay fechas nuevas sin aprobar.`;
      let accion;
      if (permisos.aprobarMes) {
        accion = estadoMes.sinAprobar > 0
          ? crearBotonIconoTexto({ icono: 'calendar-check', texto: 'Aprobar organización del mes', clase: 'boton--principal', atributos: { id: 'boton-aprobar-mes' } })
          : crearBotonAprobarDeshabilitado();
      } else {
        accion = crearElemento('p', { clase: 'nota nota--accion', texto: `La aprueba ${D.CONTEXTO.tratante} (lista dirigida por el tratante). Para probarlo, cambie «Ver como» a Tratante.` });
      }
      // D-81: dos tarjetas, el título y el estado del mes; «Anterior · mes · Siguiente» va sobre la cuadrícula (crearBarraMes)
      $('banda-calendario').replaceChildren(
        crearElemento('div', { clase: 'tarjeta tarjeta--titulo cabecera-pagina' }, [
          crearElemento('div', {}, [
            crearElemento('h1', { id: 'titulo-calendario', tabindex: '-1' }, ['Calendario del quirófano', crearBotonAyuda('calendario', 'calendario del quirófano')]),
          ]),
        ]),
        crearElemento('div', { clase: 'tarjeta mes-estado', id: 'mes-estado', tabindex: '-1' }, [
          crearElemento('p', { clase: 'mes-resumen' }, [
            crearElemento('strong', { texto: `${pluralizarCirugias(estadoMes.conFecha)} en ${diasConCirugias === 1 ? '1 día' : `${diasConCirugias} días`}` }),
            estadoMes.sinAprobar > 0 ? ` · ${estadoMes.sinAprobar} sin aprobar. ` : ' · ninguna sin aprobar. ',
            textoAprobacion,
          ]),
          accion,
        ]),
      );
    }

    // D-81: centrada sobre la cuadrícula que nombra (el h2 es el nombre de la tabla); en el código va justo antes de ella,
    // así el foco pasa de «Siguiente» a los días.
    function crearBarraMes() {
      return crearElemento('div', { clase: 'tarjeta mes-barra' }, [
        // Filas 42 y 43 de §7: texto corto visible; el mes de destino va oculto para quien usa lector (WCAG 2.2, 2.5.3).
        crearBotonIconoTexto({ icono: 'chevron-left', texto: 'Anterior', textoOculto: `: ${nombrarMesDesplazado(-1)}`, atributos: { id: 'mes-anterior' } }),
        crearElemento('h2', { clase: 'mes-titulo', id: 'mes-titulo', 'aria-live': 'polite', texto: capitalizar(nombreMes()) }),
        crearBotonIconoTexto({ icono: 'chevron-right', texto: 'Siguiente', textoOculto: `: ${nombrarMesDesplazado(1)}`, atributos: { id: 'mes-siguiente' } }),
      ]);
    }

    function crearBotonDia(fecha, semana, columna, cuenta) {
      const texto = aTexto(fecha);
      const tentativa = esFechaTentativa(texto);
      const datos = cuenta[texto];
      const esHoy = texto === aTexto(HOY);
      const pasado = E.calcularDiasEntre(HOY, fecha) < 0;
      const elegido = texto === vista.diaElegido;
      const clases = ['dia', tentativa ? 'dia--quirofano' : '', pasado ? 'dia--pasado' : '', esHoy ? 'dia--hoy' : '', elegido ? 'dia--elegido' : ''].filter(Boolean).join(' ');
      return crearElemento('button', {
        type: 'button', clase: clases, 'data-dia': texto, 'data-semana': semana, 'data-columna': columna,
        tabindex: elegido ? '0' : '-1', 'aria-pressed': elegido ? 'true' : 'false',
      }, [
        crearElemento('span', { clase: 'dia-numero' }, [oculto(`${DIAS_LARGOS[fecha.getDay()]} `), String(fecha.getDate()), oculto(` de ${MESES_LARGOS[fecha.getMonth()]}`)]),
        esHoy ? crearElemento('span', { clase: 'dia-hoy', texto: 'hoy' }) : null,
        tentativa ? crearElemento('span', { clase: 'dia-marca', texto: 'Quirófano' }) : null,
        datos ? crearElemento('span', { clase: 'dia-cuenta', texto: pluralizarCirugias(datos.total) }) : null,
        datos && datos.sinAprobar ? crearElemento('span', { clase: 'dia-sin-aprobar' }, [crearIconoEstado('falta', 12), `${datos.sinAprobar} sin aprobar`]) : null,
      ]);
    }

    function crearTablaMes(cuenta) {
      const semanas = R.armarSemanasDelMes(vista.mes.anio, vista.mes.mes, AJ.diasSemanaQuirofano);
      const columnas = [1, 2, 3, 4, 5, 6, 0].filter((d) => AJ.diasSemanaQuirofano.includes(d));
      // Si el día elegido no está en este mes, la tabla igual necesita un día con tabindex 0.
      const enMes = semanas.flat().filter(Boolean).map(aTexto);
      if (!enMes.includes(vista.diaElegido)) vista.diaElegido = enMes.includes(aTexto(HOY)) ? aTexto(HOY) : enMes[0];
      return crearElemento('table', { clase: 'calendario', role: 'grid', 'aria-labelledby': 'mes-titulo', id: 'calendario-mes' }, [
        crearElemento('thead', {}, [crearElemento('tr', {}, columnas.map((d) => crearElemento('th', { scope: 'col' },
          [crearElemento('abbr', { title: DIAS_LARGOS[d], texto: capitalizar(DIAS_LARGOS[d].slice(0, 3)) })])))]),
        crearElemento('tbody', {}, semanas.map((semana, s) => crearElemento('tr', {}, semana.map((fecha, c) => crearElemento('td',
          { 'aria-selected': fecha && aTexto(fecha) === vista.diaElegido ? 'true' : null },
          [fecha ? crearBotonDia(fecha, s, c, cuenta) : null]))))),
      ]);
    }

    const describirCirugia = (p) => R.describirCirugiaConLado({ cirugia: p.cirugia, lado: p.lado }, AJ);

    function crearDetalleDia(cuenta) {
      const dia = vista.diaElegido;
      const fecha = leerFecha(dia);
      const tentativa = esFechaTentativa(dia);
      const pasado = E.calcularDiasEntre(HOY, fecha) < 0;
      const permisos = ctx.obtenerPermisos();
      const enDia = ctx.vistaPacientes.filter((p) => !p.operadoEl && p.quirofano.fecha === dia);
      const hijos = [crearElemento('h2', { id: 'detalle-dia-titulo', clase: 'detalle-titulo', tabindex: '-1', texto: capitalizar(describirFecha(dia)) })];
      // Bajo 1280 px el detalle va debajo de la cuadrícula: elegir un día trae el foco aquí y este botón lo devuelve.
      hijos.push(crearBotonIconoTexto({ icono: 'arrow-up', texto: 'Volver al calendario', clase: 'boton--secundario solo-apilado', atributos: { id: 'boton-volver-dia' } }));
      if (tentativa) {
        const total = cuenta[dia] ? cuenta[dia].total : 0;
        hijos.push(crearElemento('p', { clase: 'texto-bloque' }, [crearElemento('strong', { texto: 'Fecha tentativa de quirófano. ' }),
          total === 0 ? 'Aún no lleva cirugías (sin tope, valor de prueba).' : `Lleva ${pluralizarCirugias(total)} (sin tope, valor de prueba).`]));
      } else {
        hijos.push(crearElemento('p', { clase: 'texto-bloque', texto: pasado ? 'Ese día ya pasó.' : 'Este día no es fecha de quirófano de la lista.' }));
      }
      if (enDia.length > 0) {
        hijos.push(crearElemento('ul', { clase: 'dia-pacientes', 'aria-label': `Pacientes del ${describirFecha(dia)}` }, enDia.map((p) => crearElemento('li', { clase: 'dia-paciente' }, [
          crearElemento('button', { type: 'button', clase: 'boton boton--terciario dia-paciente-nombre', 'data-abrir-ficha': p.id }, [p.nombre]),
          // loop_029 (§4, fila 5): la cirugía con su lado
          // loop_043 (DISENO_IDENTIDAD_PACIENTE.md §7.2): nació el …, el documento y la cirugía
          crearElemento('span', { clase: 'dia-paciente-datos' }, [`${p.identidad.nacimiento} · ${p.identidad.documento} · `, I.crearCirugiaConLado(describirCirugia(p))]),
          crearElemento('span', { clase: 'dia-paciente-estados' }, [
            p.quirofano.aprobada ? crearEtiqueta('listo', 'Autorizada') : crearEtiqueta('falta', 'Sin aprobar'),
            crearElemento('span', { clase: `fila-resumen fila-resumen--${p.estadoGeneral}` }, [crearIconoEstado(p.estadoGeneral), RESUMEN_GENERAL[p.estadoGeneral]]),
          ]),
          !p.quirofano.aprobada && !pasado && permisos.colocarEnCalendario
            ? crearBotonIconoTexto({ icono: 'calendar-minus', texto: 'Quitar', clase: 'boton--fila', textoOculto: ` a ${p.nombre} de este día`, atributos: { 'data-quitar-del-dia': p.id } })
            : null,
        ]))));
      }
      const compartidos = M.listarMaterialesCompartidosDelDia(ctx.registro.pacientes, dia);
      if (compartidos.length) {
        hijos.push(crearElemento('div', { clase: 'aviso-info' }, [crearIcono('info', 20),
          crearElemento('div', { clase: 'aviso-info-texto' }, [
            crearElemento('strong', { texto: 'Mismo material, mismo día. ' }),
            crearElemento('ul', { clase: 'lista-simple' }, compartidos.map((c) => crearElemento('li', { texto: `${c.material}: lo piden ${c.pacientes.map((x) => x.nombre).join(' y ')}.` }))),
            'El equipo decide; QUIRO no reasigna.',
          ])]));
      }
      if (!pasado && tentativa && permisos.colocarEnCalendario) hijos.push(crearFormColocar());
      if (!pasado && !tentativa) {
        hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'calendar-plus', texto: 'Agregar como fecha tentativa', atributos: { id: 'boton-agregar-tentativa' } }),
        ]));
        hijos.push(crearElemento('p', { clase: 'nota', texto: 'Anote aquí las fechas que le dio quien reparte el quirófano.' }));
        hijos.push(crearElemento('div', { clase: 'campo-error', id: 'tentativa-error', hidden: true }));
      }
      if (!pasado && tentativa && enDia.length === 0) {
        hijos.push(crearElemento('div', { clase: 'acciones-bloque' }, [
          crearBotonIconoTexto({ icono: 'calendar-x', texto: 'Quitar esta fecha tentativa', atributos: { id: 'boton-quitar-tentativa' } }),
        ]));
      }
      return crearElemento('section', { clase: 'detalle-dia', id: 'detalle-dia', 'aria-labelledby': 'detalle-dia-titulo' }, hijos);
    }

    function crearFormColocar() {
      const { pendientes } = R.separarPorDesenlace(ctx.vistaPacientes);
      const sinFecha = pendientes.filter((p) => !p.quirofano.fecha);
      const { puestos, resto } = R.ordenarLista(sinFecha, { listosPrimero: false });
      const candidatos = [...puestos, ...resto];
      if (candidatos.length === 0) return crearElemento('p', { clase: 'nota', texto: 'Todos los pendientes ya tienen fecha.' });
      const opcion = (p) => ({ valor: p.id, texto: `${p.nombre} · ${RESUMEN_GENERAL[p.estadoGeneral]}${p.puestoPrimero ? ' · puesto primero' : ''}` });
      return crearElemento('form', { id: 'form-colocar', clase: 'formulario-ficha', novalidate: true, 'aria-label': 'Colocar un paciente en este día' }, [
        // loop_034 (E9, D-125): pocos pendientes sin fecha, botones; muchos, desplegable
        I.crearEleccion({ id: 'colocar-paciente', leyenda: 'Colocar un paciente en este día', vacio: 'Elija un paciente',
          pista: 'Pendientes sin fecha: primero los puestos primero, luego del que más espera. Queda como fecha tentativa, sin aprobar.',
          opciones: candidatos.map(opcion) }),
        crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'calendar-plus', texto: 'Colocar', clase: 'boton--principal', atributos: { type: 'submit' } })]),
      ]);
    }

    function crearListaFechasMes(cuenta) {
      const prefijo = `${claveMes()}-`;
      const fechas = ctx.registro.fechasTentativas.map((f) => f.fecha).filter((f) => f.startsWith(prefijo));
      const hijos = [crearElemento('h2', { clase: 'detalle-titulo', id: 'fechas-mes-titulo', texto: `Fechas de quirófano de ${nombreMes()}` })];
      if (fechas.length === 0) {
        hijos.push(crearElemento('p', { clase: 'nota', texto: 'Este mes no tiene fechas tentativas anotadas.' }));
      } else {
        hijos.push(crearElemento('ol', { clase: 'fechas-mes', 'aria-labelledby': 'fechas-mes-titulo' }, fechas.map((f) => {
          const datos = cuenta[f] || { total: 0, sinAprobar: 0 };
          return crearElemento('li', {}, [crearElemento('button', { type: 'button', clase: 'fecha-mes', 'data-elegir-dia': f, 'aria-current': f === vista.diaElegido ? 'true' : null }, [
            crearElemento('span', { clase: 'fecha-mes-dia', texto: describirFecha(f) }),
            crearElemento('span', { clase: 'fecha-mes-cuenta', texto: `${describirCuentaDia(datos.total)}${datos.sinAprobar ? ` · ${datos.sinAprobar} sin aprobar` : ''}` }),
          ])]);
        })));
      }
      return crearElemento('section', { clase: 'fechas-mes-zona', 'aria-labelledby': 'fechas-mes-titulo' }, hijos);
    }

    function pintar(enfocar) {
      const cuenta = R.contarCirugiasPorDia(ctx.registro.pacientes);
      pintarBanda();
      const tabla = crearTablaMes(cuenta);
      $('calendario-cuerpo').replaceChildren(
        crearElemento('div', { clase: 'calendario-columnas' }, [
          crearElemento('div', { clase: 'calendario-mes' }, [
            crearBarraMes(),
            tabla,
            crearElemento('p', { clase: 'nota', texto: `Sin sábados ni domingos (valor de prueba). «Quirófano»: fecha tentativa de la lista. Cada día dice cuántas cirugías lleva, sin tope.` }),
          ]),
          crearElemento('div', { clase: 'calendario-lado' }, [crearDetalleDia(cuenta), crearListaFechasMes(cuenta)]),
        ]),
      );
      if (enfocar) {
        // Si lo que se quería enfocar ya no está (p. ej., no quedan pacientes por colocar), el foco va al título del día.
        const destino = document.querySelector(enfocar) || $('detalle-dia-titulo');
        destino.focus();
      }
    }

    const estaApilado = () => globalThis.matchMedia('(max-width: 1279px)').matches;

    function elegirDia(fecha, enfocar) {
      vista.diaElegido = fecha;
      pintar(enfocar);
    }

    // extremo: 'primero' o 'ultimo' para las flechas en el borde del mes (O3 de loop_016); si no, el mismo día.
    function cambiarMes(paso, enfocarDia, extremo) {
      const nuevo = new Date(vista.mes.anio, vista.mes.mes + paso, 1);
      vista.mes = { anio: nuevo.getFullYear(), mes: nuevo.getMonth() };
      const dias = R.armarSemanasDelMes(nuevo.getFullYear(), nuevo.getMonth(), AJ.diasSemanaQuirofano).flat().filter(Boolean);
      if (extremo) {
        vista.diaElegido = aTexto(extremo === 'primero' ? dias[0] : dias.at(-1));
      } else {
        const elegido = leerFecha(vista.diaElegido);
        const mismoDia = R.ajustarADiaHabil(new Date(nuevo.getFullYear(), nuevo.getMonth(), Math.min(elegido.getDate(), 28)), AJ.diasSemanaQuirofano);
        vista.diaElegido = aTexto(mismoDia.getMonth() === nuevo.getMonth() ? mismoDia : nuevo);
      }
      pintar(enfocarDia ? '.dia[tabindex="0"]' : `#${paso < 0 ? 'mes-anterior' : 'mes-siguiente'}`);
    }

    // Recorrido con teclado de la cuadrícula del mes (WAI-ARIA APG, patrón «Grid»).
    function moverEnCalendario(evento) {
      const boton = evento.target.closest('.dia');
      if (!boton) return;
      const s = Number(boton.dataset.semana);
      const c = Number(boton.dataset.columna);
      const columnas = AJ.diasSemanaQuirofano.length;
      const buscar = (semana, columna) => document.querySelector(`.dia[data-semana="${semana}"][data-columna="${columna}"]`);
      const todos = Array.from(document.querySelectorAll('.calendario .dia'));
      const indice = todos.indexOf(boton);
      let destino = null;
      switch (evento.key) {
        case 'ArrowRight':
          destino = todos[indice + 1];
          if (!destino) { evento.preventDefault(); cambiarMes(1, true, 'primero'); return; }
          break;
        case 'ArrowLeft':
          destino = todos[indice - 1];
          if (!destino) { evento.preventDefault(); cambiarMes(-1, true, 'ultimo'); return; }
          break;
        case 'ArrowDown': destino = buscar(s + 1, c) || todos.at(-1); break;
        case 'ArrowUp': destino = buscar(s - 1, c) || todos[0]; break;
        case 'Home': destino = Array.from({ length: columnas }, (_, i) => buscar(s, i)).find(Boolean); break;
        case 'End': destino = Array.from({ length: columnas }, (_, i) => buscar(s, columnas - 1 - i)).find(Boolean); break;
        case 'PageUp': evento.preventDefault(); cambiarMes(-1, true); return;
        case 'PageDown': evento.preventDefault(); cambiarMes(1, true); return;
        default: return;
      }
      evento.preventDefault();
      if (!destino) return;
      todos.forEach((b) => b.setAttribute('tabindex', '-1'));
      destino.setAttribute('tabindex', '0');
      destino.focus();
    }

    function agregarFechaTentativa() {
      const fecha = leerFecha(vista.diaElegido);
      const error = R.validarFechaTentativa(fecha, HOY, AJ.diasSemanaQuirofano, ctx.registro.fechasTentativas.map((f) => f.fecha));
      if (error) {
        const zona = $('tentativa-error');
        zona.hidden = false;
        zona.replaceChildren(crearElemento('p', { clase: 'campo-error-texto' }, [crearIconoEstado('falta'), crearElemento('span', { texto: error })]));
        return;
      }
      const firma = R.crearEntradaHistorial('Fecha tentativa anotada', ctx.obtenerPersona(), new Date());
      ctx.registro.fechasTentativas = [...ctx.registro.fechasTentativas, Object.assign({ fecha: vista.diaElegido }, firma)]
        .sort((a, b) => a.fecha.localeCompare(b.fecha));
      ctx.anotarNovedadDeLista();
      ctx.guardarRegistro();
      pintar('#colocar-paciente');
      ctx.mostrarAvisoBreve(`El ${describirFecha(vista.diaElegido)} quedó como fecha tentativa de quirófano.`);
    }

    function quitarFechaTentativa() {
      const dia = vista.diaElegido;
      if (ctx.vistaPacientes.some((p) => !p.operadoEl && p.quirofano.fecha === dia)) throw new Error('No se quita una fecha con pacientes');
      ctx.registro.fechasTentativas = ctx.registro.fechasTentativas.filter((f) => f.fecha !== dia);
      ctx.anotarNovedadDeLista();
      ctx.guardarRegistro();
      pintar(`.dia[data-dia="${dia}"]`);
      ctx.mostrarAvisoBreve(`Se quitó el ${describirFecha(dia)} de las fechas tentativas.`);
    }

    // loop_033 (D-126, F21): validador sin efectos de «Colocar un paciente»
    const SIN_PACIENTE = 'Elija un paciente de la lista.';
    const VALIDADORES = Object.freeze({
      'form-colocar': () => ({ ids: { paciente: 'colocar-paciente' }, errores: I.leerEleccion('colocar-paciente') ? {} : { paciente: SIN_PACIENTE } }),
    });

    function colocarPaciente() {
      const elegido = I.leerEleccion('colocar-paciente');
      if (!elegido) {
        mostrarErrorCampo('colocar-paciente', SIN_PACIENTE);
        $('colocar-paciente').focus();
        return;
      }
      const paciente = ctx.obtenerPaciente(elegido);
      const dia = vista.diaElegido;
      ctx.firmar(paciente, `Colocado en el calendario el ${describirFecha(dia)}: fecha tentativa, sin aprobar`);
      paciente.quirofano = { fecha: dia, aprobada: false, propuestaPor: R.crearEntradaHistorial('Fecha propuesta', ctx.obtenerPersona(), new Date()) };
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      pintar('#colocar-paciente');
      // loop_029 (§4, 7b; DV-2): colocar no tiene diálogo; el aviso breve dice la cirugía con su lado
      ctx.mostrarAvisoBreve(`${paciente.nombre} (${describirCirugia(paciente).texto}) quedó el ${describirFecha(dia)}, sin aprobar.`);
    }

    function quitarDelDia(id) {
      const paciente = ctx.obtenerPaciente(id);
      if (paciente.quirofano.aprobada) throw new Error('Una fecha autorizada no se quita desde el calendario');
      ctx.firmar(paciente, `Quitado del ${describirFecha(paciente.quirofano.fecha)} en el calendario (fecha tentativa retirada)`);
      paciente.quirofano = { fecha: null, aprobada: false, propuestaPor: null };
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      pintar('#colocar-paciente');
      ctx.mostrarAvisoBreve(`${paciente.nombre} ya no tiene fecha. Quedó en su historial.`);
    }

    function aprobarMes() {
      const prefijo = `${claveMes()}-`;
      const sinAprobar = ctx.vistaPacientes.filter((p) => !p.operadoEl && p.quirofano.fecha && p.quirofano.fecha.startsWith(prefijo) && !p.quirofano.aprobada)
        .sort((a, b) => a.quirofano.fecha.localeCompare(b.quirofano.fecha));
      const mes = nombreMes();
      ctx.pedirConfirmacion({
        titulo: `¿Aprobar la organización de ${mes}?`,
        texto: `Se autorizan ${sinAprobar.length === 1 ? '1 fecha' : `${sinAprobar.length} fechas`} sin aprobar. Cada una queda firmada en el historial de su paciente.`,
        // loop_029 (§4, 7e): cada línea con la cirugía y su lado
        detalle: sinAprobar.map((p) => `${describirFecha(p.quirofano.fecha)} · ${p.nombre} · ${describirCirugia(p).texto} · ${RESUMEN_GENERAL[p.estadoGeneral]}`),
        accion: 'Aprobar el mes',
        alConfirmar: () => {
          sinAprobar.forEach((p) => {
            const paciente = ctx.obtenerPaciente(p.id);
            paciente.quirofano.aprobada = true;
            ctx.firmar(paciente, `Fecha autorizada al aprobar la organización de ${mes}: ${describirFecha(paciente.quirofano.fecha)}`);
          });
          const firma = R.crearEntradaHistorial(`Organización de ${mes} aprobada`, ctx.obtenerPersona(), new Date());
          const previas = Object.hasOwn(ctx.registro.aprobaciones, claveMes()) ? ctx.registro.aprobaciones[claveMes()] : [];
          ctx.registro.aprobaciones[claveMes()] = [...previas, firma];
          ctx.guardarRegistro();
          ctx.evaluarTodos();
          pintar();
          ctx.mostrarAvisoBreve(`Se aprobó la organización de ${mes}.`);
          return $('mes-estado');
        },
      });
    }

    function conectarEventos() {
      const pantalla = $('pantalla-calendario');
      pantalla.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button');
        if (!objetivo || objetivo.disabled) return;
        if (objetivo.id === 'mes-anterior') cambiarMes(-1, false);
        else if (objetivo.id === 'mes-siguiente') cambiarMes(1, false);
        else if (objetivo.id === 'boton-aprobar-mes') aprobarMes();
        else if (objetivo.id === 'boton-agregar-tentativa') agregarFechaTentativa();
        else if (objetivo.id === 'boton-quitar-tentativa') quitarFechaTentativa();
        else if (objetivo.id === 'boton-volver-dia') document.querySelector('.dia[tabindex="0"]').focus();
        else if (objetivo.dataset.dia) elegirDia(objetivo.dataset.dia, estaApilado() ? '#detalle-dia-titulo' : `.dia[data-dia="${objetivo.dataset.dia}"]`);
        else if (objetivo.dataset.elegirDia) elegirDia(objetivo.dataset.elegirDia, estaApilado() ? '#detalle-dia-titulo' : `[data-elegir-dia="${objetivo.dataset.elegirDia}"]`);
        else if (objetivo.dataset.quitarDelDia) quitarDelDia(objetivo.dataset.quitarDelDia);
      });
      pantalla.addEventListener('keydown', moverEnCalendario);
      pantalla.addEventListener('submit', (evento) => {
        evento.preventDefault();
        if (evento.target.id === 'form-colocar') colocarPaciente();
      });
      // loop_033 (D-126): un error ya mostrado se borra en cuanto el campo vale (la lista dispara «change»)
      const atenderCorreccion = (evento) => I.atenderCorreccion(evento, VALIDADORES);
      pantalla.addEventListener('input', atenderCorreccion);
      pantalla.addEventListener('change', atenderCorreccion);
    }

    return Object.freeze({ pintar, conectarEventos, validadores: VALIDADORES });
  }

  raiz.QuiroVistaCalendario = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
