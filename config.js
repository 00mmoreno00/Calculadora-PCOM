/* ============================================================
   config.js — Configuración general editable por el equipo comercial.
   TODO_REEMPLAZAR: sustituir los valores marcados por datos reales.
   Nada de lógica de cálculo aquí: solo datos.
   ============================================================ */
window.PC = window.PC || {};
window.PC.config = (function () {
  "use strict";

  return {
    company: {
      name: "Propiedades.com",
      logoSrc: "assets/propiedades-logo.png",
      site: "propiedades.com",
      email: "ventas@propiedades.com"
    },
    iva: 0.16,
    // Descuento único adicional (casilla "Promo del mes" de cada producto).
    // Se calcula sobre el precio ya con descuento de zona.
    // Solo aplica al producto indicado (productId) y en periodo anual.
    // Vigencia (YYYY-MM-DD, ambos dias incluidos): fuera de este rango el switch se oculta y no se aplica.
    monthlyPromo: { label: "Promo del mes", pct: 40, productId: "oportunidades", startsAt: "2026-12-01", endsAt: "2026-12-31" },
    // Promociones de enero: solo Oportunidades Ilimitadas anual, una a la vez.
    // "name" y "detail" solo los ve el asesor en el panel, nunca el cliente.
    //   pct         -> % de descuento sobre el precio ya con descuento de zona.
    //   gift        -> 1 aviso de cortesía por cada "perAmount" pesos del precio final CON IVA.
    //                  El asesor puede bajar la cantidad en el panel, nunca subirla.
    //   extraMonths -> meses de servicio extra sin costo.
    //   design      -> "invierno": tarjeta con copos de nieve.
    //   logo        -> ruta de un logo para el recuadro de promo de la tarjeta ("" = sin logo).
    januaryPromos: {
      productId: "oportunidades",
      period: "anual",
      // Vigencia (YYYY-MM-DD, ambos dias incluidos): fuera de este rango no se muestran ni se aplican.
      startsAt: "2027-01-01",
      endsAt: "2027-01-31",
      options: [
        { id: "ene1", name: "Promo 1", detail: "30% de descuento", pct: 30, design: "invierno" },
        { id: "ene2", name: "Promo 2", detail: "35% de descuento + 1 Destacado bimestral por cada $1,000", pct: 35, design: "invierno", gift: { productId: "destacados", period: "bimestral", perAmount: 1000 } },
        { id: "ene3", name: "Promo3: EasyBroker", detail: "1 mes de servicio extra", pct: 0, extraMonths: 1, logo: "assets/easybroker-logo.png", logoAlt: "EasyBroker" }
      ]
    },
    // Bonificación de diciembre: solo Oportunidades Ilimitadas con periodo
    // Bimestral. No cambia el precio; agrega estos beneficios a la tarjeta.
    decemberBonus: {
      label: "Promo del mes (Bonificación de Dic)",
      productId: "oportunidades",
      period: "bimestral",
      // Vigencia (YYYY-MM-DD): fuera de este rango el switch se oculta y no se aplica.
      startsAt: "2026-12-01",
      // Promo retirada el 17/dic/2026 (terminaba el 2026-12-31).
      endsAt: "2026-12-16",
      benefits: [
        "Desbloquea tus leads",
        "Te regalamos **Diciembre**",
        "Servicio hasta el **28 de febrero**"
      ]
    },
    // Desbloqueo de leads (Sección 04 › "Desbloqueo"): promo independiente de los
    // productos. Todos los leads se cobran al precio del rango alcanzado.
    leadUnlock: {
      // Vigencia (YYYY-MM-DD): fuera de este rango el botón se oculta
      // (con ?admin=true en la URL siempre se ve, para poder revisarlo).
      startsAt: "2026-12-17",
      endsAt: "2026-12-31",
      // Precio POR LEAD, SIN IVA, desde "min" leads. Uso interno: la propuesta
      // del cliente nunca muestra el precio por lead ni los rangos.
      tiers: [
        { min: 1,    prices: { CDMX_EDOMEX: 50, JALISCO_NL: 35, RESTO: 18 } },
        { min: 51,   prices: { CDMX_EDOMEX: 35, JALISCO_NL: 25, RESTO: 13 } },
        { min: 100,  prices: { CDMX_EDOMEX: 30, JALISCO_NL: 20, RESTO: 12 } },
        { min: 500,  prices: { CDMX_EDOMEX: 25, JALISCO_NL: 12, RESTO: 8 } },
        { min: 1000, prices: { CDMX_EDOMEX: 10, JALISCO_NL: 8,  RESTO: 5 } }
      ],
      title: "Recupera tus oportunidades",
      tagline: "Tus próximos clientes ya te buscaron. Sólo falta que los contactes.",
      valueLabel: "Leads a desbloquear",
      benefits: [
        "Prospectos que **ya mostraron interés** en tus propiedades",
        "Retoma la conversación y **dales seguimiento**",
        "**Pago único** por el desbloqueo"
      ],
      conditions: "Vigencia de la promo del 17 al 31 de diciembre. Desbloqueo de leads por única vez. Este producto no desbloqueará los leads generados a futuro. No combinable con otras promociones."
    },
    zones: [
      { id: "CDMX_EDOMEX", label: "CDMX / Estado de México" },
      { id: "JALISCO_NL",  label: "Jalisco / Nuevo León" },
      { id: "RESTO",       label: "Resto del país" }
    ],
    stateToZone: {
      "Ciudad de México": "CDMX_EDOMEX",
      "Estado de México": "CDMX_EDOMEX",
      "Jalisco": "JALISCO_NL",
      "Nuevo León": "JALISCO_NL"
    },
    states: [
      "Aguascalientes", "Baja California", "Baja California Sur", "Campeche",
      "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila", "Colima",
      "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo",
      "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca",
      "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa",
      "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz",
      "Yucatán", "Zacatecas"
    ],
    suggestZone: function (state) { return this.stateToZone[state] || "RESTO"; },
    advisors: [
       { id: "a2", name: "Esteban Jimenez",   email: "esteban.jimenez@propiedades.com",   phone: "5572100087" },
       { id: "a4", name: "Jose Yañez",   email: "jose.yanez@propiedades.com",   phone: "5534391672" },
       { id: "a6", name: "Tanya Sanchez",    email: "tanya.sanchez@propiedades.com",    phone: "5597710411" },
       { id: "a7", name: "Lizzette Benitez",    email: "lizzette.benitez@propiedades.com",    phone: "5594483642" },
       { id: "a8", name: "Marlen Salinas",    email: "marlen.salinas@propiedades.com",    phone: "5658646765" },
      { id: "a9", name: "Claudia Mariscal", email: "claudia.mariscal@propiedades.com", phone: "2205717681" },
      // Sin teléfono (phone: ""): la calculadora les pide su número al momento de usarla (no se guarda).
      { id: "a12", name: "Maribel Mena", email: "maribelmena@propiedades.com", phone: "" },
      { id: "a13", name: "Sandra Olmedo", email: "sandraolmedo@propiedades.com", phone: "" },
      { id: "a14", name: "Leonardo Lechuga", email: "alfonsolechuga@propiedades.com", phone: "" },
      { id: "a15", name: "Jonathan Peralta", email: "jonathanperalta@tuhabi.mx", phone: "" }
    ],
    contactCenter: {
      id: "contactcenter",
      name: "Contact Center",
      email: "contacto@propiedades.com",
      phone: "5520613046"
    },
    payments: {
      msiPaypal: { enabled: true, label: "Meses sin intereses (MSI) vía PayPal", detail: "Disponible con cualquier tarjeta de crédito. El cobro total se aplica en tu tarjeta." },
      transfer: { enabled: true, label: "Transferencia bancaria / depósito" }
    },
    bank: {
      beneficiary: "CORPORATIVO MCNEMEXICO S DE RL DE CV",
      rfc: "CMC210701L19",
      bank: "BBVA BANCOMER",
      clabe: "012180001183819685",
      account: "0118381968",
      reference: "Nombre del cliente"
    },
    introMessage: "Tus propiedades merecen estar donde los compradores ya están buscando.",
    legalNote: "Precios expresados en pesos mexicanos (MXN) con IVA incluido. Esta propuesta es de carácter informativo y no constituye un contrato. Precios y promociones sujetos a cambios sin previo aviso una vez vencida la vigencia indicada.",
    proposalValidityBusinessDays: 7,
    benefits: {
      elite: [
    'Etiqueta distintiva **"Exclusivo"**',
    'Posiciónate sobre los anuncios **gratuitos**'
  ],
  oportunidades: [
    'Aparece **por encima** de los anuncios gratuitos',
    'Recibe todos tus contactos, **sin límite** por propiedad',
    'Seguimiento a cada prospecto **en tiempo real**',
    'Capacitación, actualizaciones y acompañamiento constante'
  ],
  destacados: [
    'Insignia **Destacado** que resalta tu anuncio',
    'Aparece **por encima** de Oportunidades Ilimitadas',
    '**Más vistas** y posibilidades de contacto*',
    'Capacitación, actualizaciones y acompañamiento constante'
  ],
      prime: [
        'Insignia **Prime** que distingue tus anuncios',
        'Aparece **por encima** de los anuncios Destacados',
        '**Máxima exposición** para tus propiedades*',
        'Capacitación, actualizaciones y acompañamiento constante'
      ]
    },
    productMeta: {
      elite:         { name: "Elite",                    theme: "green", icon: "star",    badge: "Exclusivo", valueLabel: "Inventario", tagline: "" },
      oportunidades: { name: "Oportunidades Ilimitadas", theme: "celeste", icon: "bolt",    badge: "", valueLabel: "Inventario", tagline: "Da seguimiento a todas las oportunidades que generan tus propiedades." },
      destacados:    { name: "Destacados",               theme: "gold",  icon: "arrowup", badge: "Destacado", valueLabel: "Inventario", tagline: "Más visibilidad en los resultados de búsqueda y más posibilidades de contacto" },
      prime:         { name: "Prime",                    theme: "blue",  icon: "diamond", badge: "Prime", valueLabel: "Inventario", tagline: "El nivel más alto de exposición en posiciones preferentes en el portal" }
    },
    // Overrides de producto guardados desde el panel de administración
    // (nombre, tema, ícono, beneficios, tope de descuento, precio base,
    // estados, oculto, productos personalizados). Vacío = sin overrides.
    productOverrides: {}
  };
})();
