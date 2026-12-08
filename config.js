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
    monthlyPromo: { label: "Promo del mes", pct: 40, productId: "oportunidades" },
    // Bonificación de diciembre: solo Oportunidades Ilimitadas con periodo
    // Bimestral. No cambia el precio; agrega estos beneficios a la tarjeta.
    decemberBonus: {
      label: "Promo del mes (Bonificación de Dic)",
      productId: "oportunidades",
      period: "bimestral",
      // Vigencia (YYYY-MM-DD): fuera de este rango el switch se oculta y no se aplica.
      startsAt: "2026-12-01",
      endsAt: "2026-12-31",
      benefits: [
        "Desbloquea tus leads",
        "Te regalamos **Diciembre**",
        "Servicio hasta el **28 de febrero**"
      ]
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
    legalNote: "Precios expresados en pesos mexicanos (MXN) más IVA. Esta propuesta es de carácter informativo y no constituye un contrato. Precios y promociones sujetos a cambios sin previo aviso una vez vencida la vigencia indicada.",
    proposalValidityBusinessDays: 7,
    benefits: {
      elite: [
    'Etiqueta distintiva **"Exclusivo"**',
    'Posiciónate sobre los anuncios simples',
    'Leads por **WhatsApp incluidos**'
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
      elite:         { name: "Elite",                    theme: "green", icon: "star",    badge: "Complemento", valueLabel: "Cobertura", tagline: "Publicaciones con etiqueta Exclusivo · Primeros resultados de búsqueda" },
      oportunidades: { name: "Oportunidades Ilimitadas", theme: "green", icon: "bolt",    badge: "Complemento", valueLabel: "Cobertura", tagline: "No pierdas de vista a quienes están buscando." },
      destacados:    { name: "Destacados",               theme: "gold",  icon: "arrowup", badge: "Complemento", valueLabel: "Cobertura", tagline: "Posiciona tus mejores propiedades al tope de los resultados" },
      prime:         { name: "Prime",                    theme: "blue",  icon: "diamond", badge: "Complemento", valueLabel: "Cobertura", tagline: "Posiciona tus mejores propiedades al tope de los resultados" }
    },
    // Overrides de producto guardados desde el panel de administración
    // (nombre, tema, ícono, beneficios, tope de descuento, precio base,
    // estados, oculto, productos personalizados). Vacío = sin overrides.
    productOverrides: {}
  };
})();
