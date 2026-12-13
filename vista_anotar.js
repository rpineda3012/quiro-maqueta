'use strict';
// Vista «Anotar paciente» (paso 1; decisiones 2 a 7 de loop_016): formulario, tipo de cirugía local,
// repetidos, errores junto al campo y resumen, y guardado.
// loop_022 (decisión 10): las cirugías salen de la tabla de referencia (hospital, luego «De esta lista»); lo retirado no
// se ofrece. El tratante titular agrega un tipo local a la tabla de la lista; los demás escriben la cirugía a mano para
// ese paciente (queda como texto del paciente, sin vínculo, y no entra a la tabla). Se guarda el texto y su cirugiaId.
// loop_022, paso 4 (decisión 6; §8): «Código CIE-10 (opcional)» junto a «Diagnóstico», con el buscador (combobox) por
// palabras o por código; se guarda paciente.cie = { codigo, version } o null. El borrador guarda lo escrito (cieEscrito) y lo
// elegido (cieCodigo), los dos como texto, para que «hayAlgoEscrito» y volver a la pantalla sigan funcionando.
// loop_022, paso 5b (H2 y H3 de la revisión): «refrescar» la vuelve a dibujar con las tablas y el papel vigentes cada vez
// que se muestra, sin perder el borrador; lo elegido que se retiró sale del borrador con aviso.
// loop_043 (DISENO_IDENTIDAD_PACIENTE.md §5 y §7.1; D-150): la identidad nueva. Fecha de nacimiento (la edad la calcula QUIRO),
// nacionalidad (buscador con «No se sabe», P5), documento por tipo (cédula de Ecuador, pasaporte, documento de otro país o «Sin
// documento») con su país y su número en un renglón que se redibuja solo. El mismo documento bloquea; el mismo nombre y la misma
// fecha avisan arriba y dejan seguir con un clic propio, que queda firmado (P1, P2). Las reglas viven en identidad_paciente.js.
// Tanda 2b (§4 «Teléfono», P4): cada teléfono con el código del país de una lista (viene en +593) y el número aparte; se guarda en E.164.
// Recibe el contexto de app.js al crearse (globalThis.QuiroVistaAnotar).

(function iniciarVistaAnotar(raiz) {
  const ID_CAMPO_PACIENTE = Object.freeze({ nombre: 'pac-nombre', diagnostico: 'pac-diagnostico', cirugia: 'pac-cirugia' });
  const ID_CAMPO_CIE = 'pac-cie';
  const ID_CAMPO_LADO = 'pac-lado';
  // loop_043 (§7.1): los campos de la identidad
  const ID_IDENTIDAD = Object.freeze({ nacimiento: 'pac-nacimiento', nacionalidad: 'pac-nacionalidad', documento: 'pac-documento', pais: 'pac-doc-pais',
    numero: 'pac-doc-numero' });
  const ID_ERROR_DOCUMENTO = Object.freeze({ tipo: ID_IDENTIDAD.documento, pais: ID_IDENTIDAD.pais, numero: ID_IDENTIDAD.numero });
  const ID_AVISO_PARECIDO = 'anotar-parecido';
  // loop_027 (§4.2): los teléfonos van al final del orden (son los últimos campos con error posible de la pantalla).
  // loop_029 (§5): «Lado» va justo después de «Cirugía», en la pantalla, en el foco y en el resumen de errores.
  // loop_043 (§7.1): la identidad va después del nombre, en el orden de la pantalla.
  // loop_043, tanda 2b (§7.1): cada teléfono es el código del país y el número; el código va antes del número.
  const ID_CAMPO_CONTACTO = Object.freeze({ telefono: 'pac-telefono', telefonoFamiliar: 'pac-telefono-familiar' });
  const ID_CODIGO_TELEFONO = Object.freeze({ telefono: 'pac-telefono-codigo', telefonoFamiliar: 'pac-telefono-familiar-codigo' });
  const ORDEN_CAMPOS = Object.freeze(['pac-nombre', ID_IDENTIDAD.nacimiento, ID_IDENTIDAD.nacionalidad, ID_IDENTIDAD.documento, ID_IDENTIDAD.pais,
    ID_IDENTIDAD.numero, 'pac-diagnostico', ID_CAMPO_CIE, 'pac-cirugia', ID_CAMPO_LADO, ID_CODIGO_TELEFONO.telefono, ID_CAMPO_CONTACTO.telefono,
    ID_CODIGO_TELEFONO.telefonoFamiliar, ID_CAMPO_CONTACTO.telefonoFamiliar]);
  const TELEFONOS = Object.freeze(['telefono', 'telefonoFamiliar']);
  const codigoDe = (dato) => `${dato}Codigo`;
  // Cambiar el nombre o la fecha borra la decisión «Es otra persona» (§5)
  const DATOS_DEL_PARECIDO = Object.freeze(['nombre', 'fechaNacimiento']);

  function crear(ctx) {
    const { R, D, AJ, I, HOY, vista, nodos, $ } = ctx;
    const { crearElemento, crearCampo, crearBotonIconoTexto, crearBotonAyuda, mostrarErrorCampo } = I;
    const IP = ctx.IP;
    const contextoIdentidad = () => ctx.obtenerContextoIdentidad();

    // loop_034 (§7.4): la cirugía es un buscador; como el CIE, el borrador guarda lo escrito (cirugiaEscrita) y lo elegido (cirugia).
    // loop_043 (§7.1): la identidad. Como en los buscadores, lo escrito (…Escrita/…Escrito) y lo elegido van aparte; parecidoConfirmado =
    // el paciente del que quien anota dijo «es otra persona». Tanda 2b (P4): el código de cada teléfono viene puesto (el del país del
    // catálogo, +593) y el número aparte.
    const crearBorrador = () => {
      const codigo = IP.calcularCodigoPredeterminado(contextoIdentidad());
      return { nombre: '', fechaNacimiento: '', nacionalidadEscrita: '', nacionalidad: '', documentoTipo: '', docPaisEscrito: '', docPaisId: '',
        docNumero: '', diagnostico: '', cieEscrito: '', cieCodigo: '', cirugiaEscrita: '', cirugia: '', lado: '', observaciones: '', telefonoCodigo: codigo, telefono: '',
        telefonoFamiliarCodigo: codigo, telefonoFamiliar: '', alergias: '', parecidoConfirmado: '' };
    };

    const { T, CIE } = ctx;
    const obtenerCirugias = () => ctx.obtenerTablas('cirugias');
    const nombreTitular = () => ctx.nombreDeCuenta(ctx.obtenerDefinicionLista().titularId);
    // ¿Quien mira edita la tabla de la lista? (solo el tratante titular: decisión 2; §4 de la design note)
    // loop_035 (§3.4; D-113 (4)): con la lista bajo el hospital, el titular la sigue agregando a su lista (que la usa ya) y
    // queda propuesta al hospital, que la acepta o le asigna su equivalente.
    const proponeAlHospital = () => {
      const quien = ctx.obtenerQuien();
      return Boolean(quien.listaBajoHospital && quien.esTitular && T.calcularPermisosTablas(quien, { nombreTitular: nombreTitular() }).proponerMaterial);
    };
    const puedeAgregarALaTabla = () => T.calcularPermisosTablas(ctx.obtenerQuien(), { nombreTitular: nombreTitular() }).editarLista || proponeAlHospital();

    // Revisa si alguno de los campos ya se tocó: un dato puede cambiar la regla de otro (el país, la del número del documento)
    const revisarSiYaSeMostro = (...ids) => {
      const f = vista.formularios.anotar;
      if (!ids.some((id) => f.tocados.has(id)) && !f.enviado) return;
      const { errores, acciones } = validar();
      pintarErrores(errores, acciones);
    };

    // ---------- Cirugía (buscador; loop_034, §7.4 de DISENO_CAMBIOS_DE_FLUJO.md; D-125) ----------
    // Busca por palabras en las cirugías que se ofrecen (las de la especialidad de la lista; lo retirado no se ofrece). La
    // última opción siempre es «No está»: abre la zona de tipo local de siempre con lo escrito.
    const TEXTO_NO_ESTA = 'No está: escribirla para este paciente';
    const ESCRITA_SIN_ELEGIR = 'Elija una cirugía de la lista que aparece al escribir, o «No está».';

    function buscarCirugias(texto) {
      const escrito = CIE.acortarConsulta(texto);
      const { resultados, total } = T.buscarOfrecibles(obtenerCirugias(), texto);
      const opciones = [...resultados.map((e) => ({ texto: e.nombre, detalle: e.nivel === 'lista' ? 'Local, de esta lista' : null, entrada: e.nombre, dato: { nombre: e.nombre } })),
        { texto: TEXTO_NO_ESTA, entrada: texto, dato: { noEsta: true } }];
      if (escrito === '') return { opciones, anuncio: '' };
      const ultima = ' La última opción la escribe para este paciente.';
      if (total === 0) return { opciones, anuncio: `No hay cirugías en la tabla con «${escrito}».${ultima}` };
      const cuantas = total === 1 ? '1 cirugía de la tabla' : `${total} cirugías de la tabla`;
      return { opciones, anuncio: `${resultados.length < total ? `${resultados.length} de ${cuantas}` : cuantas}; use las flechas para elegir.${ultima}` };
    }

    function elegirCirugia(dato) {
      const b = vista.borradorAnotar;
      if (dato.noEsta) {
        alternarTipoLocal(true);
        $('tipo-local').value = b.cirugiaEscrita;
        return;
      }
      Object.assign(b, { cirugia: dato.nombre, cirugiaEscrita: dato.nombre });
      vista.formularios.anotar.editados.add(ID_CAMPO_PACIENTE.cirugia);
      revisarSiYaSeMostro(ID_CAMPO_PACIENTE.cirugia);
    }

    function crearCampoCirugia(b) {
      return I.crearCombobox({
        id: ID_CAMPO_PACIENTE.cirugia, etiqueta: 'Cirugía', valor: b.cirugiaEscrita, ancho: 'largo',
        pista: 'Busque por palabras, por ejemplo «rodilla».', atributos: { 'data-dato': 'cirugiaEscrita' }, ayuda: { tema: 'tipoLocal', nombre: 'tipos de cirugía' },
        buscar: buscarCirugias,
        // Escribir después de elegir borra la elección (como el CIE)
        alEscribir: (texto) => {
          vista.borradorAnotar.cirugiaEscrita = texto;
          vista.borradorAnotar.cirugia = '';
        },
        alElegir: elegirCirugia,
      });
    }

    function crearZonaTipoLocal() {
      const titular = puedeAgregarALaTabla();
      // loop_029 (§5): si la lista usa el lado, lo escrito no lo trae (D-L6)
      const sinLado = R.usaLado(AJ) ? ' Sin el lado: el lado se elige aparte.' : '';
      // El botón va en su propia celda (a lo ancho de la rejilla) para que conserve su ancho natural, a la izquierda.
      return [
        crearElemento('div', { clase: 'acciones-form' }, [crearBotonIconoTexto({ icono: 'plus', texto: titular ? 'Agregar tipo local' : 'Escribir otra cirugía',
          atributos: { id: 'boton-tipo-local', 'aria-expanded': 'false', 'aria-controls': 'tipo-local-zona' } })]),
        crearElemento('div', { clase: 'tipo-local', id: 'tipo-local-zona', hidden: true }, [
          titular
            ? crearCampo({ id: 'tipo-local', etiqueta: 'Nombre del tipo local', pista: proponeAlHospital()
              ? `Se agrega a esta lista y queda propuesto a ${ctx.obtenerHospital().nombre}, que lo acepta o le asigna su equivalente.${sinLado}`
              : `Se agrega a la tabla de cirugías de esta lista, marcado «local». Lo del hospital no cambia.${sinLado}` })
            : crearCampo({ id: 'tipo-local', etiqueta: 'Cirugía de este paciente', pista: `Queda solo en este paciente: no entra a la tabla. Para que se ofrezca a todos, pídale a ${nombreTitular()} que la agregue.${sinLado}` }),
          crearElemento('div', { clase: 'acciones-form' }, [
            crearElemento('button', { type: 'button', clase: 'boton boton--secundario', id: 'boton-cancelar-tipo', texto: 'Cancelar' }),
            crearBotonIconoTexto({ icono: 'check', texto: titular ? 'Agregar a la lista' : 'Usar para este paciente', clase: 'boton--principal', atributos: { id: 'boton-agregar-tipo' } }),
          ]),
        ]),
      ];
    }

    // ---------- Código CIE (combobox; §7 de la design note) ----------
    const nombreVersionCie = () => T.VERSIONES_CIE[ctx.obtenerTablasHospital().versionCie].nombre;

    const buscarEnMuestraCie = (texto) => CIE.armarOpcionesCie(texto, D.MUESTRA_CIE10);

    function crearElegidoCie(codigo) {
      const elegido = codigo ? CIE.describirCie(codigo, D.MUESTRA_CIE10) : null;
      return elegido
        ? [crearElemento('span', { texto: 'Elegido: ' }), crearElemento('strong', { texto: elegido.codigo }), ` · ${elegido.descripcion}`,
          crearBotonIconoTexto({ icono: 'x', texto: 'Quitar el código', textoOculto: ` ${elegido.codigo}`, atributos: { id: 'pac-cie-quitar' } })]
        : [];
    }

    function pintarElegidoCie() {
      const nodo = $('pac-cie-elegido');
      const hijos = crearElegidoCie(vista.borradorAnotar.cieCodigo);
      nodo.replaceChildren(...hijos);
      nodo.hidden = hijos.length === 0;
    }

    function crearCampoCie(b) {
      return I.crearCombobox({
        id: ID_CAMPO_CIE, etiqueta: `Código ${nombreVersionCie()} del diagnóstico`, opcional: true, valor: b.cieEscrito, ancho: 'largo',
        pista: `Busque por palabras o por código (s820 encuentra S82.0). ${D.ROTULO_MUESTRA_CIE10}.`,
        atributos: { 'data-dato': 'cieEscrito' },
        despues: [crearElemento('p', { clase: 'combobox-elegido', id: 'pac-cie-elegido', hidden: !b.cieCodigo }, crearElegidoCie(b.cieCodigo))],
        buscar: buscarEnMuestraCie,
        // Escribir después de elegir borra la elección (§7).
        alEscribir: (texto) => {
          vista.borradorAnotar.cieEscrito = texto;
          if (vista.borradorAnotar.cieCodigo) {
            vista.borradorAnotar.cieCodigo = '';
            pintarElegidoCie();
          }
        },
        alElegir: (c) => {
          Object.assign(vista.borradorAnotar, { cieEscrito: c.codigo, cieCodigo: c.codigo });
          vista.formularios.anotar.editados.add(ID_CAMPO_CIE);
          pintarElegidoCie();
          revisarSiYaSeMostro(ID_CAMPO_CIE);
        },
      });
    }

    function quitarCie() {
      Object.assign(vista.borradorAnotar, { cieEscrito: '', cieCodigo: '' });
      $(ID_CAMPO_CIE).value = '';
      pintarElegidoCie();
      revisarSiYaSeMostro(ID_CAMPO_CIE);
      $(ID_CAMPO_CIE).focus();
      ctx.mostrarAvisoBreve('Se quitó el código. Es opcional: puede dejarlo vacío.');
    }

    // loop_029 (§5): obligatorio y sin valor por defecto. loop_034 (E5, D-125): 4 opciones fijas, botones; con 4 botones no
    // cabe a media rejilla: va en su renglón entero, debajo de «Cirugía».
    function crearCampoLado(b) {
      return I.crearEleccion({ id: ID_CAMPO_LADO, leyenda: 'Lado', valor: b.lado, vacio: 'Elija el lado', opciones: R.LADOS.map((lado) => ({ valor: lado, texto: lado })),
        pista: 'Derecho, izquierdo o bilateral. Si la cirugía no tiene lado, elija «No aplica».', ayuda: { tema: 'lado', nombre: 'lado de la cirugía' },
        atributos: { 'data-dato': 'lado' }, ancho: 'completo' });
    }

    // loop_034 (§11.2): la cirugía (buscador) a medias con el CIE a su lado; debajo, «Escribir otra cirugía» con su zona (van
    // con la cirugía); después el lado, si la lista lo usa.
    function crearCamposCirugiaYLado(b) {
      const cirugia = [crearCampoCirugia(b), ...crearZonaTipoLocal()];
      return R.usaLado(AJ) ? [...cirugia, crearCampoLado(b)] : cirugia;
    }

    // ---------- loop_043 (§7.1): fecha de nacimiento, nacionalidad y documento ----------
    // La lectura bajo la fecha dice la fecha y la edad que calcula QUIRO («Se lee: 7 mar 1958 · 68 años»); vacía o inválida, nada.
    function pintarLecturaNacimiento() {
      const lectura = $(`${ID_IDENTIDAD.nacimiento}-lectura`);
      if (!lectura) return;
      const texto = vista.borradorAnotar.fechaNacimiento;
      const vale = IP.validarFechaNacimiento(texto, contextoIdentidad()) === null;
      lectura.textContent = vale ? `Se lee: ${IP.describirFechaNacimiento(texto)} · ${IP.describirEdad(texto, HOY)}` : '';
    }

    function crearCampoNacimiento(b) {
      return crearCampo({ id: ID_IDENTIDAD.nacimiento, etiqueta: 'Fecha de nacimiento', tipo: 'date', valor: b.fechaNacimiento, pista: 'Día, mes y año. QUIRO calcula la edad.',
        atributos: { max: ctx.aTexto(HOY), 'data-dato': 'fechaNacimiento' }, ancho: 'largo' });
    }

    // Un buscador de países: por nombre, sin tildes; opciones extra al final (la nacionalidad suma «No se sabe»)
    function armarBuscadorPaises({ excluir, extras, cuantos }) {
      return (texto) => {
        const paises = IP.buscarPaises(texto, contextoIdentidad().paises, { excluir });
        const opciones = [...paises.map((p) => ({ texto: p.nombre, entrada: p.nombre, dato: { paisId: p.paisId, nombre: p.nombre } })), ...extras];
        if (String(texto).trim() === '') return { opciones, anuncio: '' };
        const extra = extras.length > 0 ? ` La última opción es «${extras[0].texto}».` : '';
        if (paises.length === 0) return { opciones, anuncio: `No hay países con «${String(texto).trim()}».${extra}` };
        return { opciones, anuncio: `${cuantos(paises.length)}; use las flechas para elegir.${extra}` };
      };
    }
    const contarPaises = (n) => (n === 1 ? '1 país' : `${n} países`);
    const TEXTO_NO_SE_SABE = 'No se sabe';

    function crearCampoNacionalidad(b) {
      return I.crearCombobox({
        id: ID_IDENTIDAD.nacionalidad, etiqueta: 'Nacionalidad', valor: b.nacionalidadEscrita, ancho: 'completo',
        pista: `Busque el país. Si no se sabe, elija «No se sabe». ${D.ROTULO_PAISES_IDENTIDAD}.`, atributos: { 'data-dato': 'nacionalidadEscrita' },
        buscar: armarBuscadorPaises({ excluir: [], cuantos: contarPaises,
          extras: [{ texto: TEXTO_NO_SE_SABE, entrada: TEXTO_NO_SE_SABE, dato: { paisId: IP.NACIONALIDAD_DESCONOCIDA, nombre: TEXTO_NO_SE_SABE } }] }),
        alEscribir: (texto) => Object.assign(vista.borradorAnotar, { nacionalidadEscrita: texto, nacionalidad: '' }),
        alElegir: (dato) => {
          Object.assign(vista.borradorAnotar, { nacionalidadEscrita: dato.nombre, nacionalidad: dato.paisId });
          vista.formularios.anotar.editados.add(ID_IDENTIDAD.nacionalidad);
          revisarSiYaSeMostro(ID_IDENTIDAD.nacionalidad);
        },
      });
    }

    function crearCampoDocumento(b) {
      return I.crearEleccion({ id: ID_IDENTIDAD.documento, leyenda: 'Documento', valor: b.documentoTipo, vacio: 'Elija el documento',
        opciones: IP.listarOpcionesDocumento(contextoIdentidad()), atributos: { 'data-dato': 'documentoTipo' }, ancho: 'completo',
        pista: 'Si no tiene o no lo trae, elija «Sin documento». QUIRO avisa si ya hay alguien en la lista con el mismo nombre y la misma fecha de nacimiento.',
        ayuda: { tema: 'documentoPaciente', nombre: 'documento del paciente' } });
    }

    // Renglón 4: el país (pasaporte u otro país) y el número. Las dos celdas viven siempre en la rejilla y ajustarRenglonDocumento
    // las muestra y les pone rótulo, pista y tamaño según el documento: la cédula, corta y sola en su renglón (E1); «Sin documento», nada.
    const CLASES_NUMERO_SOLO = Object.freeze(['ancho-corto', 'campo-solo']);
    const CLASES_NUMERO_CON_PAIS = Object.freeze(['ancho-largo']);
    const listarPaisesExcluidos = (tipo) => (tipo === 'otroPais' ? [contextoIdentidad().catalogo.paisPredeterminado] : []);

    function crearRenglonDocumento(b) {
      const pais = I.crearCombobox({
        id: ID_IDENTIDAD.pais, etiqueta: IP.describirRotuloPais('pasaporte'), valor: b.docPaisEscrito, ancho: 'largo', pista: 'Busque por el nombre del país.',
        atributos: { 'data-dato': 'docPaisEscrito' },
        // El país que se excluye sale del documento elegido en ese momento (otro país no ofrece el predeterminado)
        buscar: (texto) => armarBuscadorPaises({ excluir: listarPaisesExcluidos(vista.borradorAnotar.documentoTipo), extras: [], cuantos: contarPaises })(texto),
        alEscribir: (texto) => Object.assign(vista.borradorAnotar, { docPaisEscrito: texto, docPaisId: '' }),
        alElegir: (dato) => {
          Object.assign(vista.borradorAnotar, { docPaisEscrito: dato.nombre, docPaisId: dato.paisId });
          vista.formularios.anotar.editados.add(ID_IDENTIDAD.pais);
          ajustarRenglonDocumento();
          revisarSiYaSeMostro(ID_IDENTIDAD.pais, ID_IDENTIDAD.numero);
        },
      });
      // Nace con el rótulo y la pista del pasaporte; ajustarRenglonDocumento los pone según el documento elegido
      const numero = crearCampo({ id: ID_IDENTIDAD.numero, etiqueta: IP.describirRotuloNumero('pasaporte', contextoIdentidad()), valor: b.docNumero,
        pista: IP.describirPistaNumero('pasaporte', '', contextoIdentidad()), ancho: 'largo', atributos: { 'data-dato': 'docNumero', maxlength: 20, spellcheck: 'false' } });
      return [pais, numero];
    }

    const fijarRotulo = (celda, texto) => celda.querySelector('label').replaceChildren(texto);

    function cambiarClasesNumero(celda, solo) {
      const quitar = new Set([...CLASES_NUMERO_SOLO, ...CLASES_NUMERO_CON_PAIS]);
      const propias = (celda.getAttribute('class') || '').split(/\s+/).filter((c) => c && !quitar.has(c));
      celda.setAttribute('class', [...propias, ...(solo ? CLASES_NUMERO_SOLO : CLASES_NUMERO_CON_PAIS)].join(' '));
    }

    // Lo que dice el renglón 4 sigue al documento elegido (y la pista del número, al país: la regla de otro país es la de ese país)
    function ajustarRenglonDocumento() {
      const b = vista.borradorAnotar;
      const tipo = b.documentoTipo;
      const contexto = contextoIdentidad();
      const conPais = tipo === 'pasaporte' || tipo === 'otroPais';
      const conNumero = conPais || tipo === 'nacional';
      const celdaPais = $(ID_IDENTIDAD.pais).closest('[data-campo]');
      const celdaNumero = $(ID_IDENTIDAD.numero).closest('[data-campo]');
      celdaPais.hidden = !conPais;
      celdaNumero.hidden = !conNumero;
      if (conPais) {
        fijarRotulo(celdaPais, IP.describirRotuloPais(tipo));
        $(`${ID_IDENTIDAD.pais}-lista`).setAttribute('aria-label', IP.describirRotuloPais(tipo));
      }
      if (!conNumero) return;
      fijarRotulo(celdaNumero, IP.describirRotuloNumero(tipo, contexto));
      $(`${ID_IDENTIDAD.numero}-pista`).textContent = IP.describirPistaNumero(tipo, b.docPaisId, contexto);
      cambiarClasesNumero(celdaNumero, tipo === 'nacional');
      if (tipo === 'nacional') $(ID_IDENTIDAD.numero).setAttribute('inputmode', 'numeric');
      else $(ID_IDENTIDAD.numero).removeAttribute('inputmode');
    }

    // ---------- loop_043 (§5, §7.1; P2): el aviso de parecido ----------
    function crearAvisoParecido() {
      return crearElemento('div', { clase: 'aviso aviso--caduca', id: ID_AVISO_PARECIDO, tabindex: '-1', hidden: true });
    }

    function pintarAvisoParecido(parecido) {
      const aviso = $(ID_AVISO_PARECIDO);
      if (!aviso) return;
      if (!parecido) {
        aviso.hidden = true;
        aviso.replaceChildren();
        return;
      }
      aviso.replaceChildren(I.crearIconoEstado('caduca', 20), crearElemento('div', { clase: 'aviso-texto' }, [
        crearElemento('p', {}, [crearElemento('strong', { texto: 'Ya hay alguien en esta lista con el mismo nombre y la misma fecha de nacimiento.' })]),
        crearElemento('p', { texto: `${IP.describirParecido(parecido, contextoIdentidad())}. Si es la misma persona, no la anote otra vez: abra su ficha.` }),
        crearElemento('div', { clase: 'acciones-form' }, [
          crearBotonIconoTexto({ icono: 'file-user', texto: `Abrir la ficha de ${parecido.nombre}`, atributos: { 'data-abrir-ficha': parecido.id } }),
          crearBotonIconoTexto({ icono: 'user-plus', texto: 'Es otra persona: anotar', atributos: { id: 'anotar-otra-persona', 'data-parecido': parecido.id } }),
        ]),
      ]));
      aviso.hidden = false;
    }

    // ---------- loop_043, tanda 2b (§7.1; P4): cada teléfono, el código del país (viene en +593) y el número ----------
    // A medias en la rejilla; en la compacta, a lo ancho para que el código y el número sigan lado a lado. La leyenda es el rótulo
    // del dato en reglas.js (el mismo que dice el historial), como antes en crearCamposTelefonos.
    function crearCampoTelefonoAnotar(dato, b) {
      return I.crearCampoTelefono({ id: ID_CAMPO_CONTACTO[dato], leyenda: R.CAMPOS_DATOS_PACIENTE[dato], codigos: IP.listarCodigosTelefono(contextoIdentidad().paises),
        codigo: b[codigoDe(dato)], numero: b[dato], datos: { codigo: codigoDe(dato), numero: dato }, ancho: 'largo', enCompacto: 'entero' });
    }

    function validarTelefonos(b, errores) {
      const paises = contextoIdentidad().paises;
      TELEFONOS.forEach((dato) => {
        const encontrados = IP.validarTelefonoPaciente(b[codigoDe(dato)], b[dato], paises);
        if (encontrados.codigo) errores[ID_CODIGO_TELEFONO[dato]] = encontrados.codigo;
        if (encontrados.numero) errores[ID_CAMPO_CONTACTO[dato]] = encontrados.numero;
      });
    }

    // loop_030 (§4.1): «Datos básicos» es UNA rejilla de 12 columnas, en el orden de siempre. loop_034 (§11.2): CIE y cirugía a
    // medias · lado. loop_043 (§7.1): nombre · fecha de nacimiento (6·6), nacionalidad (12), documento (12), país · número.
    function pintar() {
      const b = vista.borradorAnotar;
      const cuerpo = $('anotar-cuerpo');
      cuerpo.replaceChildren(
        I.crearResumenErrores('anotar-resumen'),
        crearAvisoParecido(),
        crearElemento('fieldset', { clase: 'grupo-campos' }, [
          crearElemento('legend', { texto: 'Datos básicos' }),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            crearCampo({ id: 'pac-nombre', etiqueta: 'Nombres y apellidos', valor: b.nombre, atributos: { 'data-dato': 'nombre' }, ancho: 'largo' }),
            crearCampoNacimiento(b),
            crearCampoNacionalidad(b),
            crearCampoDocumento(b),
            ...crearRenglonDocumento(b),
            crearCampo({ id: 'pac-diagnostico', etiqueta: 'Diagnóstico', valor: b.diagnostico, atributos: { 'data-dato': 'diagnostico' }, ancho: 'completo' }),
            crearCampoCie(b),
            ...crearCamposCirugiaYLado(b),
            // loop_027 (D-84; D-10): dato de seguridad, en los datos básicos
            I.crearCampoAlergias('pac-alergias', b.alergias),
          ]),
        ]),
        crearElemento('fieldset', { clase: 'grupo-campos' }, [
          crearElemento('legend', {}, ['Datos que usa esta lista', crearBotonAyuda('camposLista', 'datos que usa esta lista')]),
          crearElemento('div', { clase: 'rejilla-campos' }, [
            ...TELEFONOS.map((dato) => crearCampoTelefonoAnotar(dato, b)),
            crearCampo({ id: 'pac-observaciones', etiqueta: 'Observaciones', tipo: 'textarea', valor: b.observaciones, opcional: true, ancho: 'completo' }),
          ]),
        ]),
      );
      $('pac-observaciones').dataset.dato = 'observaciones';
      pintarLecturaNacimiento();
      ajustarRenglonDocumento();
    }

    const pintarErrores = (errores, acciones) => I.pintarErroresFormulario($('form-paciente'), vista.formularios.anotar, errores, acciones);

    // El candidato a repetido: el documento solo si no tiene errores (matriz cerrada: con errores no se busca exacto)
    function armarCandidato(b, erroresDocumento) {
      const contexto = contextoIdentidad();
      const documento = Object.keys(erroresDocumento).length === 0 ? IP.armarDocumento(b, contexto) : null;
      return { nombre: b.nombre, fechaNacimiento: String(b.fechaNacimiento).trim(), documento };
    }

    function validar() {
      const errores = {};
      const acciones = {};
      const b = vista.borradorAnotar;
      const contexto = contextoIdentidad();
      const encontrados = R.validarPaciente(b, AJ);
      Object.entries(encontrados).forEach(([dato, mensaje]) => { errores[ID_CAMPO_PACIENTE[dato]] = mensaje; });
      // loop_043 (§7.1): la identidad
      const errorFecha = IP.validarFechaNacimiento(b.fechaNacimiento, contexto);
      if (errorFecha) errores[ID_IDENTIDAD.nacimiento] = errorFecha;
      const errorNacionalidad = IP.validarNacionalidad(b, contexto.paises);
      if (errorNacionalidad) errores[ID_IDENTIDAD.nacionalidad] = errorNacionalidad;
      const erroresDocumento = IP.validarDocumento(b, contexto);
      Object.entries(erroresDocumento).forEach(([campo, mensaje]) => { errores[ID_ERROR_DOCUMENTO[campo]] = mensaje; });
      // loop_034 (§7.4): lo escrito en el buscador sin elegir una opción no es una cirugía
      if (!b.cirugia && String(b.cirugiaEscrita).trim() !== '') errores[ID_CAMPO_PACIENTE.cirugia] = ESCRITA_SIN_ELEGIR;
      const errorCie = CIE.validarEleccionCie(b.cieEscrito, b.cieCodigo ? { codigo: b.cieCodigo } : null);
      if (errorCie) errores[ID_CAMPO_CIE] = errorCie;
      const errorLado = R.validarLado(b.lado, AJ);
      if (errorLado) errores[ID_CAMPO_LADO] = errorLado;
      validarTelefonos(b, errores);
      // §5: el mismo documento es la misma persona: no se anota dos veces; se dice quién es y se ofrece su ficha
      const { exacto, parecido } = IP.buscarRepetido(ctx.registro.pacientes, armarCandidato(b, erroresDocumento));
      if (exacto) {
        errores[ID_IDENTIDAD.numero] = IP.describirRepetidoExacto(exacto);
        acciones[ID_IDENTIDAD.numero] = crearBotonIconoTexto({ icono: 'file-user', texto: `Abrir la ficha de ${exacto.nombre}`, atributos: { 'data-abrir-ficha': exacto.id } });
      }
      // El resumen sigue el orden de la pantalla (el código CIE va justo después del diagnóstico).
      const enOrden = Object.fromEntries(ORDEN_CAMPOS.filter((id) => errores[id]).map((id) => [id, errores[id]]));
      return { errores: enOrden, acciones, parecido };
    }

    function guardarPaciente() {
      // loop_034 (§5.3, amenaza A6): la escritura revisa otra vez el permiso (lista en espera, cerrada o solo para mirar):
      // aunque se fuerce el envío, no se anota a nadie
      if (!ctx.obtenerPermisos().anotarPaciente) {
        ctx.mostrarAvisoBreve(ctx.describirSinPermisoAnotar());
        return;
      }
      vista.formularios.anotar.enviado = true;
      const { errores, acciones, parecido } = validar();
      pintarErrores(errores, acciones);
      if (Object.keys(errores).length > 0) {
        pintarAvisoParecido(null);
        I.pintarResumenErrores('anotar-resumen', errores);
        return;
      }
      const b = vista.borradorAnotar;
      // §5 (P2): con un parecido, «Guardar» no anota: el aviso pide su propio clic, que queda firmado
      if (parecido && b.parecidoConfirmado !== parecido.id) {
        pintarAvisoParecido(parecido);
        $(ID_AVISO_PARECIDO).focus();
        return;
      }
      const contexto = contextoIdentidad();
      const numero = ctx.registro.siguienteNumero;
      ctx.registro.siguienteNumero += 1;
      const paciente = ctx.crearPacienteNuevo({
        id: `p${numero}`,
        nombre: b.nombre.trim(),
        fechaNacimiento: b.fechaNacimiento.trim(),
        documento: IP.armarDocumento(b, contexto),
        nacionalidad: b.nacionalidad,
        diagnostico: b.diagnostico.trim(),
        cie: b.cieCodigo ? { codigo: b.cieCodigo, version: ctx.obtenerTablasHospital().versionCie } : null,
        cirugia: b.cirugia,
        cirugiaId: T.vincularTexto(obtenerCirugias(), b.cirugia).id,
        lado: R.usaLado(AJ) ? b.lado : '',
        observaciones: b.observaciones.trim(),
        // loop_043, tanda 2b (§4): con su código, en E.164; sin número, ''
        telefono: IP.armarTelefono(b.telefonoCodigo, b.telefono, contexto.paises),
        telefonoFamiliar: IP.armarTelefono(b.telefonoFamiliarCodigo, b.telefonoFamiliar, contexto.paises),
        alergias: b.alergias.trim(),
        ingresoEl: ctx.aTexto(HOY),
      });
      ctx.firmar(paciente, 'Anotado en la lista');
      if (parecido) ctx.firmar(paciente, IP.describirParecidoEnHistorial(parecido));
      ctx.registro.pacientes.push(paciente);
      ctx.guardarRegistro();
      ctx.evaluarTodos();
      reiniciar();
      Object.assign(vista, { texto: '', filtro: 'todos', desenlace: 'pendientes' });
      nodos.busqueda.value = '';
      ctx.cambiarHash('lista');
      ctx.irAPantalla('lista', false);
      if (!ctx.lista.enfocarFila(paciente.id)) $('titulo-lista').focus();
      ctx.mostrarAvisoBreve(`Se anotó a ${paciente.nombre}. Le falta el chequeo, el material y la fecha.`);
    }

    function anotarOtraPersona(boton) {
      vista.borradorAnotar.parecidoConfirmado = boton.dataset.parecido;
      guardarPaciente();
    }

    // Lo elegido en el borrador que se retiró de la tabla mientras tanto sale del borrador (no se anota a nadie con algo
    // retirado: criterio 2). Devuelve su nombre para decirlo, o null.
    function quitarCirugiaRetirada() {
      const b = vista.borradorAnotar;
      const { estado, elemento } = T.clasificarTextoElegido(obtenerCirugias(), b ? b.cirugia : '');
      if (estado !== 'retirado') return null;
      Object.assign(b, { cirugia: '', cirugiaEscrita: '' });
      vista.formularios.anotar.tocados.add(ID_CAMPO_PACIENTE.cirugia);
      return elemento.nombre;
    }

    // Cada vez que se muestra (y al cambiar de papel estando en ella) se vuelve a dibujar con las tablas y el papel de ese
    // momento (H2 y H3 de la revisión de loop_022), sin perder el borrador: lo escrito, la zona «otra cirugía» abierta con
    // su texto y los errores que ya se veían.
    // Redibujar no mueve el foco (N1 de la re-revisión de loop_022): si lo tenía algo de Anotar, que el redibujo reemplaza,
    // se devuelve a su equivalente (el mismo id o, sin id, el mismo lugar entre los enfocables); si estaba fuera, no se toca.
    function recordarFocoEnAnotar() {
      const cuerpo = $('anotar-cuerpo');
      const activo = document.activeElement;
      if (!cuerpo || !activo || !cuerpo.contains(activo)) return null;
      return { id: activo.id, posicion: I.obtenerEnfocables(cuerpo).indexOf(activo) };
    }

    function devolverFocoEnAnotar(recordado) {
      if (!recordado || $('anotar-cuerpo').contains(document.activeElement)) return;
      const equivalente = recordado.id ? $(recordado.id) : I.obtenerEnfocables($('anotar-cuerpo'))[recordado.posicion];
      if (equivalente) equivalente.focus();
    }

    function refrescar() {
      const focoRecordado = recordarFocoEnAnotar();
      const zona = $('tipo-local-zona');
      const abierta = Boolean(zona) && !zona.hidden;
      const tipoEscrito = abierta ? $('tipo-local').value : '';
      const retirada = quitarCirugiaRetirada();
      pintar();
      if (abierta) {
        $('tipo-local-zona').hidden = false;
        $('boton-tipo-local').setAttribute('aria-expanded', 'true');
        $('tipo-local').value = tipoEscrito;
      }
      const f = vista.formularios.anotar;
      if (f.enviado || f.tocados.size > 0) {
        const { errores, acciones } = validar();
        pintarErrores(errores, acciones);
        if (f.enviado) I.pintarResumenErrores('anotar-resumen', errores, { enfocar: false });
      }
      devolverFocoEnAnotar(focoRecordado);
      if (retirada) ctx.mostrarAvisoBreve(`«${retirada}» se retiró de la tabla de cirugías: elija otra.`);
    }

    function reiniciar() {
      vista.borradorAnotar = crearBorrador();
      vista.formularios.anotar = ctx.crearEstadoFormulario();
      pintar();
    }

    // loop_043, tanda 2b (§7.1): lo que difiere del borrador nuevo; el código del teléfono puesto no cuenta como escrito (cambiarlo, sí).
    // app.js usa la misma regla al cambiar de lista.
    function hayAlgoEscrito(borrador) {
      const nuevo = crearBorrador();
      return Object.entries(borrador).some(([clave, valor]) => String(valor).trim() !== String(Object.hasOwn(nuevo, clave) ? nuevo[clave] : '').trim());
    }

    function cancelar() {
      const volver = () => {
        reiniciar();
        globalThis.location.hash = '#lista';
      };
      if (!hayAlgoEscrito(vista.borradorAnotar)) {
        volver();
        return;
      }
      ctx.pedirConfirmacion({
        titulo: '¿Descartar lo escrito?',
        texto: 'Se borra lo que escribió en este formulario y el paciente no se anota.',
        accion: 'Descartar',
        alConfirmar: () => { volver(); return null; },
      });
    }

    function alternarTipoLocal(abrir) {
      const zona = $('tipo-local-zona');
      const boton = $('boton-tipo-local');
      zona.hidden = !abrir;
      boton.setAttribute('aria-expanded', String(abrir));
      if (abrir) {
        $('tipo-local').focus();
      } else {
        $('tipo-local').value = '';
        mostrarErrorCampo('tipo-local', null);
        boton.focus();
      }
    }

    // El titular agrega el tipo a la tabla de la lista (firmado en su historial); quien no edita tablas lo escribe solo
    // para este paciente. En los dos casos, si ya hay una cirugía activa con ese nombre, se elige esa; una retirada no se
    // usa para un paciente nuevo (el titular la reactiva en Tablas; los demás se lo piden).
    function revisarTipoEscrito(escrito, titular) {
      const { estado, elemento } = T.clasificarTextoElegido(obtenerCirugias(), escrito);
      if (estado === 'activo') return { existente: elemento, error: null };
      if (estado === 'retirado' && !titular) {
        return { existente: null, error: `«${elemento.nombre}» se retiró de la tabla: no se usa para pacientes nuevos. Elija otra o pídale a ${nombreTitular()} que la reactive.` };
      }
      // loop_029 (M4, A5): lo escrito no trae el lado si la lista lo usa (el lado se elige en «Lado»)
      const conLado = R.validarCirugiaSinLado(escrito, AJ);
      if (conLado) return { existente: null, error: conLado };
      const errores = T.validarElemento('cirugias', { nombre: escrito }, titular ? ctx.obtenerChoques('cirugias', 'lista') : []);
      return { existente: null, error: errores ? errores.nombre : null };
    }

    function agregarTipoLocal() {
      const escrito = $('tipo-local').value.trim();
      const titular = puedeAgregarALaTabla();
      const { existente, error } = revisarTipoEscrito(escrito, titular);
      mostrarErrorCampo('tipo-local', error);
      if (error) {
        $('tipo-local').focus();
        return;
      }
      const nombre = existente ? existente.nombre : escrito;
      if (titular && !existente) {
        const persona = ctx.obtenerPersona();
        const firma = { papel: persona.papel, nombre: persona.nombre, cuando: R.convertirMomentoATexto(new Date()) };
        const { tabla } = T.agregarElemento(ctx.registro.tablas.cirugias, 'cirugias', ctx.obtenerDefinicionLista().id, { nombre }, firma, 'manual');
        ctx.anotarNovedadDeLista();
        ctx.registrarCambioTabla('cirugias', 'lista', tabla); // guarda el registro
      }
      Object.assign(vista.borradorAnotar, { cirugia: nombre, cirugiaEscrita: nombre });
      const buscador = $('pac-cirugia');
      buscador.value = nombre;
      vista.formularios.anotar.tocados.add('pac-cirugia');
      pintarErrores(validar().errores);
      $('tipo-local-zona').hidden = true;
      $('tipo-local').value = '';
      $('boton-tipo-local').setAttribute('aria-expanded', 'false');
      buscador.focus();
      let aviso = `Se escribió «${nombre}» para este paciente y quedó elegida. No entra a la tabla.`;
      if (existente) aviso = `«${nombre}» ya estaba en la tabla y quedó elegida.`;
      else if (titular) aviso = `Se agregó el tipo local «${nombre}» y quedó elegido.`;
      ctx.mostrarAvisoBreve(aviso);
    }

    // loop_043 (§5, §7.1): lo que hace cada dato de la identidad al escribirse
    function atenderIdentidad(dato) {
      const b = vista.borradorAnotar;
      if (DATOS_DEL_PARECIDO.includes(dato) && b.parecidoConfirmado !== '') b.parecidoConfirmado = '';
      if (DATOS_DEL_PARECIDO.includes(dato)) pintarAvisoParecido(null);
      if (dato === 'fechaNacimiento') pintarLecturaNacimiento();
      if (dato === 'documentoTipo') ajustarRenglonDocumento();
    }

    function conectarEventos() {
      const formulario = $('form-paciente');
      formulario.addEventListener('input', (evento) => {
        const dato = evento.target.dataset.dato;
        if (dato) vista.borradorAnotar[dato] = evento.target.value;
        if (dato) atenderIdentidad(dato);
        // loop_034 (E5): un botón del lado es una casilla dentro de su grupo: cuenta el campo (el grupo), no la casilla
        const campo = evento.target.closest('[data-campo]');
        const id = campo ? campo.dataset.campo : evento.target.id;
        vista.formularios.anotar.editados.add(id);
        // Si el campo ya mostraba un error, se revisa mientras se corrige (no antes: nada de errores al escribir por primera vez).
        // loop_043, tanda 2b: cambiar el código del país revisa también su número (cuántas cifras lleva depende del código).
        // Paso 3b (R-1): cambiar el documento revisa también su número, por la misma razón.
        const telefono = TELEFONOS.find((d) => codigoDe(d) === dato);
        const tocado = (idCampo) => vista.formularios.anotar.tocados.has(idCampo);
        const reglaDelNumero = (telefono && tocado(ID_CAMPO_CONTACTO[telefono])) || (dato === 'documentoTipo' && tocado(ID_IDENTIDAD.numero));
        if (tocado(id) || reglaDelNumero || vista.formularios.anotar.enviado) {
          const { errores, acciones } = validar();
          pintarErrores(errores, acciones);
        }
      });
      formulario.addEventListener('focusout', (evento) => {
        const campo = evento.target.closest('[data-campo]');
        if (!campo || !evento.target.dataset.dato || !vista.formularios.anotar.editados.has(campo.dataset.campo)) return;
        vista.formularios.anotar.tocados.add(campo.dataset.campo);
        const { errores, acciones } = validar();
        pintarErrores(errores, acciones);
      });
      formulario.addEventListener('submit', (evento) => {
        evento.preventDefault();
        guardarPaciente();
      });
      formulario.addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter' && evento.target.id === 'tipo-local') {
          evento.preventDefault();
          agregarTipoLocal();
        }
      });
      formulario.addEventListener('click', (evento) => {
        const objetivo = evento.target.closest('button, a');
        if (!objetivo) return;
        if (objetivo.id === 'boton-tipo-local') alternarTipoLocal($('tipo-local-zona').hidden);
        else if (objetivo.id === 'boton-cancelar-tipo') alternarTipoLocal(false);
        else if (objetivo.id === 'boton-agregar-tipo') agregarTipoLocal();
        else if (objetivo.id === 'boton-cancelar-anotar') cancelar();
        else if (objetivo.id === 'pac-cie-quitar') quitarCie();
        else if (objetivo.id === 'anotar-otra-persona') anotarOtraPersona(objetivo);
      });
    }

    return Object.freeze({ crearBorrador, hayAlgoEscrito, pintar, refrescar, reiniciar, guardarPaciente, conectarEventos });
  }

  raiz.QuiroVistaAnotar = Object.freeze({ crear });
})(typeof globalThis !== 'undefined' ? globalThis : this);
