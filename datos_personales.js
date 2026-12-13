'use strict';
// Qué datos son de la persona, de loop_041, tanda 2b (DISENO_ACCESO_Y_PLAN.md §6.5; D-145, P7; amenazas T4 y T10; LOPDP, derecho a la
// portabilidad): «Descargar mis datos» arma un objeto solo con lo de la persona en uso: su cuenta (sin la huella de la contraseña), sus
// sesiones, lo que firmó en su cuenta, sus pedidos al equipo de QUIRO, su prueba, su plan, sus facturas y el nombre de cada lista donde está
// con su papel. Sin pacientes (son de cada paciente y los cuida el hospital), sin huella y sin códigos. El archivo es JSON (legible por máquina).
// Funciones puras (sin DOM ni reloj): el estado y el momento entran por parámetro; devuelven copias.
// Navegador: globalThis.QuiroDatosPersonales; Node: module.exports.

(function iniciarModuloDatosPersonales(raiz) {
  const enNode = typeof module !== 'undefined' && module.exports;
  const R = enNode ? require('./reglas.js') : raiz.QuiroReglas;
  if (!R) throw new Error('datos_personales.js necesita reglas.js cargado antes');

  // Lo que nunca sale en el archivo, aunque una cuenta lo traiga (T4)
  const CLAVES_FUERA = Object.freeze(['contrasena']);
  const CLAVES_PEDIDO = Object.freeze(['numero', 'tipo', 'detalle', 'cuando', 'venceEl', 'estado', 'respuesta']);
  const PAPEL_TITULAR = 'Tratante titular';
  const PAPELES = Object.freeze({ tratante: 'Tratante', postgradista: 'Postgradista' });
  const copiar = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const deLaCuenta = (mapa, cuentaId) => (mapa && Object.hasOwn(mapa, cuentaId) ? copiar(mapa[cuentaId]) : null);

  function describirPapel(lista, cuentaId) {
    if (lista.titularId === cuentaId) return PAPEL_TITULAR;
    const miembro = (Array.isArray(lista.equipo) ? lista.equipo : []).find((m) => m.cuentaId === cuentaId);
    if (!miembro) return null;
    return Object.hasOwn(PAPELES, miembro.papel) ? PAPELES[miembro.papel] : miembro.papel;
  }

  // entrada = { cuentaId, cuentas (la unión), sesiones, auditoriaCuentas, pedidosQuiro, planes, pruebas, cobros, listas: [{ nombre, titularId, equipo }], momento }
  function armarMisDatos(entrada) {
    const e = entrada || {};
    if (!(e.momento instanceof Date) || Number.isNaN(e.momento.getTime())) throw new Error('Descargar mis datos necesita el momento');
    if (typeof e.cuentaId !== 'string' || !e.cuentas || !Object.hasOwn(e.cuentas, e.cuentaId)) throw new Error(`La cuenta ${e.cuentaId} no existe`);
    const cuentaId = e.cuentaId;
    const cuenta = Object.fromEntries(Object.entries(e.cuentas[cuentaId]).filter(([clave]) => !CLAVES_FUERA.includes(clave)));
    return {
      generadoEl: R.convertirMomentoATexto(e.momento),
      cuenta: copiar(cuenta),
      sesiones: deLaCuenta(e.sesiones, cuentaId) || [],
      loQueFirmo: (Array.isArray(e.auditoriaCuentas) ? e.auditoriaCuentas : []).filter((a) => a.cuentaId === cuentaId).map((a) => ({ cuando: a.cuando, que: a.que })),
      pedidos: (Array.isArray(e.pedidosQuiro) ? e.pedidosQuiro : []).filter((p) => p.cuentaId === cuentaId)
        .map((p) => Object.fromEntries(CLAVES_PEDIDO.map((clave) => [clave, copiar(p[clave])]))),
      prueba: deLaCuenta(e.pruebas, cuentaId),
      plan: deLaCuenta(e.planes, cuentaId),
      facturacion: deLaCuenta(e.cobros, cuentaId),
      listas: (Array.isArray(e.listas) ? e.listas : []).map((l) => ({ nombre: l.nombre, papel: describirPapel(l, cuentaId) })).filter((l) => l.papel !== null),
    };
  }

  function nombrarArchivo(hoy) {
    if (typeof hoy !== 'string' || !R.leerFechaTexto(hoy)) throw new Error('Esa fecha no es válida.');
    return `mis-datos-quiro-${hoy}.json`;
  }

  const api = Object.freeze({ armarMisDatos, nombrarArchivo });

  raiz.QuiroDatosPersonales = api;
  if (enNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
