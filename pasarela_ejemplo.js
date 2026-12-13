'use strict';
// La «Kushki de ejemplo» de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §6.4, matriz M3; D-95, D-143, D-147, D-041-5; amenaza T2): una pieza
// que cumple el contrato PasarelaPago. app.js recibe una pasarela en su contexto y no sabe cuál es: la Kushki real será otro módulo con el
// mismo contrato (Open/Closed), por eso cobrar es asíncrono aunque esta no espere nada (la real irá por red; LSP).
//   PasarelaPago = { nombre, describirAviso(): texto, validarTarjeta(tarjeta, hoy): errores por campo,
//     async cobrar({ centavos, moneda, tarjeta: { numero, vence, codigo } }, hoy) → { aprobado: true, ultimos4, referencia } | { aprobado: false, error, campo } }
// Esta revisa la forma (Luhn, vence este mes o después, código de 3 o 4 números) y acepta SOLO las tarjetas de prueba que recibe al crearse
// (D.TARJETAS_DE_PRUEBA): cualquier otro número válido se rechaza. Nunca devuelve ni guarda el número entero: solo los 4 últimos. No llama a ninguna red.
// Navegador: globalThis.QuiroPasarelaEjemplo; Node: module.exports.

(function iniciarModuloPasarelaEjemplo(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const NOMBRE = 'Kushki de ejemplo';
  const RESULTADOS = Object.freeze({ aprobada: 'aprobada', rechazada: 'rechazada' });
  const CIFRAS = /^\d{13,19}$/;
  const VENCE = /^(\d{2})\s*\/\s*(\d{2}|\d{4})$/;
  const CODIGO = /^\d{3,4}$/;
  const SIGLO = 2000;
  const TEXTOS = Object.freeze({
    aviso: (ejemplo) => `Formulario de ejemplo de Kushki: esta maqueta no cobra. No escriba una tarjeta real; use la de prueba ${ejemplo}.`,
    numeroVacio: 'Escriba el número de la tarjeta.',
    numeroMal: 'Revise el número de la tarjeta.',
    venceVacio: 'Escriba cuándo vence (mes/año).',
    venceMal: 'Escriba el mes y el año, por ejemplo 08/29.',
    vencida: 'Esa tarjeta ya venció.',
    codigoVacio: 'Escriba el código de seguridad.',
    codigoMal: 'El código de seguridad tiene 3 o 4 números.',
    rechazada: 'La tarjeta no pasó. Revise los datos o use otra.',
    soloPrueba: (ejemplo) => `Esta maqueta solo acepta tarjetas de prueba, por ejemplo ${ejemplo}.`,
    monto: 'El monto es un número entero de centavos mayor que 0',
    moneda: 'Falta la moneda',
    fecha: 'Falta la fecha de hoy',
    sinTarjetas: 'La pasarela de ejemplo necesita al menos una tarjeta de prueba aprobada',
  });

  const quitarSeparadores = (texto) => String(texto === undefined || texto === null ? '' : texto).replace(/[\s-]/g, '');
  const enGrupos = (numero) => numero.replace(/(\d{4})(?=\d)/g, '$1 ');

  // Luhn (ISO/IEC 7812-1): duplicar cada segunda cifra desde la derecha
  function pasaLuhn(numero) {
    const suma = [...numero].reverse().reduce((total, c, i) => {
      const n = Number(c) * (i % 2 === 1 ? 2 : 1);
      return total + (n > 9 ? n - 9 : n);
    }, 0);
    return suma % 10 === 0;
  }

  function revisarNumero(texto) {
    const numero = quitarSeparadores(texto);
    if (numero === '') return TEXTOS.numeroVacio;
    return CIFRAS.test(numero) && pasaLuhn(numero) ? null : TEXTOS.numeroMal;
  }

  // Vale hasta el último día del mes que dice (este mes todavía vale)
  function revisarVence(texto, hoy) {
    const limpio = String(texto === undefined || texto === null ? '' : texto).trim();
    if (limpio === '') return TEXTOS.venceVacio;
    const partes = VENCE.exec(limpio);
    const mes = partes ? Number(partes[1]) : 0;
    if (!partes || mes < 1 || mes > 12) return TEXTOS.venceMal;
    const anio = partes[2].length === 2 ? SIGLO + Number(partes[2]) : Number(partes[2]);
    return anio * 12 + mes < hoy.getFullYear() * 12 + hoy.getMonth() + 1 ? TEXTOS.vencida : null;
  }

  function revisarCodigo(texto) {
    const codigo = String(texto === undefined || texto === null ? '' : texto).trim();
    if (codigo === '') return TEXTOS.codigoVacio;
    return CODIGO.test(codigo) ? null : TEXTOS.codigoMal;
  }

  function exigirHoy(hoy) {
    if (!(hoy instanceof Date) || Number.isNaN(hoy.getTime())) throw new Error(TEXTOS.fecha);
    return hoy;
  }

  // tarjetasDePrueba = [{ numero, resultado: 'aprobada' | 'rechazada' }] (D.TARJETAS_DE_PRUEBA)
  function crear(tarjetasDePrueba) {
    const tarjetas = Array.isArray(tarjetasDePrueba) ? tarjetasDePrueba.filter((t) => t && CIFRAS.test(t.numero) && Object.hasOwn(RESULTADOS, t.resultado)) : [];
    const aprobada = tarjetas.find((t) => t.resultado === RESULTADOS.aprobada);
    if (!aprobada) throw new Error(TEXTOS.sinTarjetas);
    const ejemplo = enGrupos(aprobada.numero);
    let referencias = 0;

    const describirAviso = () => TEXTOS.aviso(ejemplo);

    // → { numero?, vence?, codigo? } (los tres a la vez, para mostrarlos junto a cada campo)
    function validarTarjeta(tarjeta, hoy) {
      exigirHoy(hoy);
      const t = tarjeta || {};
      const errores = {};
      [['numero', revisarNumero(t.numero)], ['vence', revisarVence(t.vence, hoy)], ['codigo', revisarCodigo(t.codigo)]].forEach(([campo, error]) => {
        if (error) errores[campo] = error;
      });
      return errores;
    }

    async function cobrar(pedido, hoy) {
      const p = pedido || {};
      exigirHoy(hoy);
      if (!Number.isSafeInteger(p.centavos) || p.centavos <= 0) throw new Error(TEXTOS.monto);
      if (typeof p.moneda !== 'string' || p.moneda.trim() === '') throw new Error(TEXTOS.moneda);
      const errores = validarTarjeta(p.tarjeta, hoy);
      const campo = Object.keys(errores)[0];
      if (campo) return { aprobado: false, error: errores[campo], campo };
      const numero = quitarSeparadores(p.tarjeta.numero);
      const deEjemplo = tarjetas.find((t) => t.numero === numero);
      if (!deEjemplo) return { aprobado: false, error: TEXTOS.soloPrueba(ejemplo), campo: 'numero' };
      if (deEjemplo.resultado === RESULTADOS.rechazada) return { aprobado: false, error: TEXTOS.rechazada, campo: 'numero' };
      referencias += 1;
      return { aprobado: true, ultimos4: numero.slice(-4), referencia: `ejemplo-${referencias}` };
    }

    return Object.freeze({ nombre: NOMBRE, describirAviso, validarTarjeta, cobrar });
  }

  const api = Object.freeze({ crear, TEXTOS });

  raiz.QuiroPasarelaEjemplo = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
