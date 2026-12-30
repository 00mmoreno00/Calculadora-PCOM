/* ============================================================
   pricing-data.js — LISTAS DE PRECIOS (único lugar donde se cambian).
   ------------------------------------------------------------
   CÓMO CAMBIAR PRECIOS
   1. Copia el último bloque { ... } de LISTAS_DE_PRECIOS y pégalo al final.
   2. En "desde" pon el día en que entra en vigor (AAAA-MM-DD). La lista
      anterior se usa hasta un día antes; el cambio ocurre solo.
   3. Escribe los precios FULL PRICE: MENSUALES, SIN IVA y SIN descuento de zona.
   Lo demás se calcula: descuento de zona, meses del periodo, promos e IVA.
   Para quitar o agregar un paquete, borra o agrega su número.
   ============================================================ */
window.PC = window.PC || {};
window.PC.pricingData = (function () {
  "use strict";

  const LISTAS_DE_PRECIOS = [
    {
      desde: "2026-01-01",
      // % de descuento de cada zona sobre el full price.
      descuentoZona: { CDMX_EDOMEX: 0, JALISCO_NL: 50, RESTO: 65 },
      // Precio del paquete. extra500 = cada bloque adicional de 500.
      oportunidades: { 10: 599, 40: 1999, 80: 2999, 140: 4999, 300: 7999, 500: 9199, extra500: 1380 },
      elite: { hasta300: 8500, hasta500: 11050, extra500: 3315 },
      // Precio POR AVISO según el rango (1 = de 1 a 4, 5 = de 5 a 9, 10 = de 10 a 19, 20 = de 20 a 49, 50 = 50 o más).
      destacados: { 1: 600, 5: 500, 10: 350, 20: 300, 50: 200 },
      prime: { 1: 700, 5: 600, 10: 450, 20: 400, 50: 350 }
    },
    {
      // Lista de precios 2027: Oportunidades +25%; Elite, Destacados y Prime +20%.
      desde: "2027-01-01",
      descuentoZona: { CDMX_EDOMEX: 0, JALISCO_NL: 50, RESTO: 65 },
      oportunidades: { 10: 748.75, 40: 2498.75, 80: 3748.75, 140: 6248.75, 300: 9998.75, 500: 11498.75, extra500: 1656 },
      elite: { hasta300: 10200, hasta500: 13260, extra500: 3978 },
      destacados: { 1: 720, 5: 600, 10: 420, 20: 360, 50: 240 },
      prime: { 1: 840, 5: 720, 10: 540, 20: 480, 50: 420 }
    }
  ];

  // Meses por periodo (base del multiplicador de Elite/Oportunidades).
  // bonusMonths: meses de servicio de regalo que NO se cobran (solo amplían
  // la vigencia). Ningún periodo lo usa por ahora (se retiró la Promo 7 meses).
  const PERIODS = {
    mensual:    { label: "Mensual",       months: 1 },
    // onlyProducts: el periodo solo se ofrece para esos productos ([] = a ninguno; Bimestral retirado el 17/dic/2026).
    bimestral:  { label: "Bimestral",     months: 2, onlyProducts: [] },
    trimestral: { label: "Trimestral",    months: 3 },
    semestral:  { label: "Semestral",     months: 6 },
    anual:      { label: "Anual",         months: 12 }
  };

  // ---- Lista vigente y tablas que se derivan de ella ----
  function listaVigente() {
    const hoy = window.PC.utils.toISO(window.PC.utils.todayLocal());
    return LISTAS_DE_PRECIOS.filter(l => l.desde <= hoy).pop() || LISTAS_DE_PRECIOS[0];
  }

  const r4 = (n) => Math.round(n * 10000) / 10000; // quita ruido de decimales
  const paquetes = (t) => Object.keys(t).map(Number).filter(n => n > 0);

  function construirTablas(L) {
    const descuentos = Object.assign({ FULLPRICE: 0 }, L.descuentoZona);
    const porZona = (precios) => {
      const zones = {};
      Object.keys(descuentos).forEach(z => {
        zones[z] = {};
        Object.keys(precios).forEach(k => { zones[z][k] = r4(precios[k] * (1 - descuentos[z] / 100)); });
      });
      return zones;
    };
    // Destacados/Prime: el paquete es precio por aviso × avisos. Se cobra el
    // inventario del cliente × el precio por aviso del rango. "Personalizado" =
    // avisos × precio por aviso del rango, sin descuento de zona.
    const avisos = (t) => {
      const pk = paquetes(t), ranges = {}, packagePrices = {};
      pk.forEach((n, i) => {
        ranges[n] = i < pk.length - 1 ? n + " a " + (pk[i + 1] - 1) : String(n);
        packagePrices[n] = t[n] * n;
      });
      return { unit: t[pk[0]], packages: pk, ranges, packagePrices, minQty: 1, maxQty: 9999 };
    };
    const O = Object.assign({}, L.oportunidades, { extra: L.oportunidades.extra500 }); delete O.extra500;
    const E = L.elite;
    const tablas = {
      zoneDiscountPct: descuentos,
      elite: { zones: porZona({ p300: E.hasta300, p500: E.hasta500, extra: E.extra500 }) },
      oportunidades: { packages: paquetes(L.oportunidades), zones: porZona(O) },
      destacados: avisos(L.destacados),
      prime: avisos(L.prime)
    };

    // Los mismos precios como renglones (formato CSV) para el cotizador y el panel admin.
    const C = window.PC.config, filas = [];
    const agrega = (id, oferta, precio) => C.zones.forEach(z => filas.push({
      row: 0, productId: id, producto: C.productMeta[id].name, oferta: oferta, zona: z.label, estados: "", vigencia: "Mensual",
      precioBase: String(precio), descuento: String(descuentos[z.id]), precioFinal: String(r4(precio * (1 - descuentos[z.id] / 100)))
    }));
    agrega("elite", "Hasta 300 propiedades", E.hasta300);
    agrega("elite", "301 a 500 propiedades", E.hasta500);
    agrega("elite", "Por cada 500 extras", E.extra500);
    tablas.oportunidades.packages.forEach(n => agrega("oportunidades", "Paquete " + n, L.oportunidades[n]));
    agrega("oportunidades", "Por cada 500 extras", L.oportunidades.extra500);
    ["destacados", "prime"].forEach(id => tablas[id].packages.forEach(n => agrega(id, "Paquete " + n, tablas[id].packagePrices[n])));
    tablas.filas = filas;
    return tablas;
  }

  // Se consulta en cada cálculo: si la página queda abierta, el cambio de lista entra solo.
  const cache = {};
  function tablas() {
    const L = listaVigente();
    return cache[L.desde] || (cache[L.desde] = construirTablas(L));
  }

  // Renglones de precios vigentes. Un CSV cargado desde el panel admin
  // (csvRows) sustituye los renglones de ese producto.
  function catalogRows(csvRows) {
    const extra = csvRows || [];
    if (!extra.length) return tablas().filas;
    const conCsv = extra.map(r => String(r.producto || "").toLowerCase().trim());
    return tablas().filas.filter(f => conCsv.indexOf(f.producto.toLowerCase()) < 0 && conCsv.indexOf(f.productId) < 0).concat(extra);
  }

  const data = {
    PERIODS,
    LISTAS_DE_PRECIOS,
    listaVigente,
    catalogRows,

    // Tablas de la lista vigente: precio MENSUAL por zona (FULLPRICE = sin descuento).
    get zoneDiscountPct() { return tablas().zoneDiscountPct; },
    get elite() { return tablas().elite; },
    get oportunidades() { return tablas().oportunidades; },
    get destacados() { return tablas().destacados; },
    get prime() { return tablas().prime; },

    // Mapa global de precios unitarios mensuales detectados desde CSV.
    // Llave: producto normalizado + zona normalizada. Zona vacía = general.
    unitFormulaPrices: {},

    normalizeKey,
    normalizeZone,
    getUnitFormulaMonthlyPrice
  };

  function normalizeKey(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  function normalizeZone(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[&/,]|(^|\s)y(\s|$)/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  function splitLine(line, delimiter) {
    const out = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; }
          else quoted = false;
        } else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === delimiter) { out.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function delimiter(line) {
    const commas = (line.match(/,/g) || []).length;
    const semis = (line.match(/;/g) || []).length;
    const tabs = (line.match(/\t/g) || []).length;
    if (tabs > 0 && tabs >= commas && tabs >= semis) return "\t";
    return semis > commas ? ";" : ",";
  }

  function num(v) {
    const n = Number(String(v == null ? "" : v).replace(/[$,%\s]/g, ""));
    return isFinite(n) ? n : null;
  }

  function setUnitFormulaPrice(productName, zone, price) {
    const p = normalizeKey(productName);
    const z = normalizeZone(zone);
    if (!p || !(price > 0)) return;
    data.unitFormulaPrices[p + "|" + z] = price;
  }

  function getUnitFormulaMonthlyPrice(productId, productName, zoneId, zoneLabel) {
    const productKeys = [normalizeKey(productId), normalizeKey(productName)].filter(Boolean);
    const zoneKeys = [normalizeZone(zoneId), normalizeZone(zoneLabel), ""].filter((x, i, a) => a.indexOf(x) === i);
    for (let i = 0; i < productKeys.length; i++) {
      for (let j = 0; j < zoneKeys.length; j++) {
        const val = data.unitFormulaPrices[productKeys[i] + "|" + zoneKeys[j]];
        if (val > 0) return val;
      }
    }
    return null;
  }

  function ingestCsv(text) {
    const lines = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n").filter(x => x.trim());
    if (lines.length < 2) return;
    const d = delimiter(lines[0]);
    const h = splitLine(lines[0], d).map(x => normalizeKey(x));
    const idx = name => h.indexOf(normalizeKey(name));
    const pI = idx("Producto"), oI = idx("Oferta"), zI = idx("Zona"), vI = idx("Vigencia"), fI = idx("PrecioFinal");
    if (pI < 0 || oI < 0 || vI < 0 || fI < 0) return;
    for (let i = 1; i < lines.length; i++) {
      const c = splitLine(lines[i], d);
      const oferta = String(c[oI] || "").trim();
      const vigencia = normalizeKey(c[vI]);
      const price = num(c[fI]);
      if (oferta === "1" && vigencia === "mensual" && price > 0) setUnitFormulaPrice(c[pI], zI >= 0 ? c[zI] : "", price);
    }
  }

  // Descarga index.json + los CSV cargados desde el panel admin UNA sola vez (la promesa se
  // cachea y se comparte con quien más la necesite, ej. Calculadora.dc.html,
  // para no duplicar la misma descarga de red).
  // Los precios oficiales NO dependen de esto: viven en LISTAS_DE_PRECIOS.
  let catalogFilesPromise = null;
  function fetchCatalogFiles() {
    if (catalogFilesPromise) return catalogFilesPromise;
    catalogFilesPromise = fetch("data/precios/index.json")
      .then(r => r.ok ? r.json() : null)
      .then(idx => {
        if (!idx || !Array.isArray(idx.files)) return [];
        return Promise.all(idx.files.map(f =>
          fetch(f.file).then(r => r.ok ? r.text() : "").then(text => ({ file: f.file, text: text })).catch(() => ({ file: f.file, text: "" }))
        ));
      })
      .catch(() => []);
    return catalogFilesPromise;
  }

  // Carga ligera de filas base unit_formula desde los CSV oficiales.
  // No reemplaza el catálogo oficial de la calculadora; sólo habilita fórmula
  // cuando no existe una fila exacta para cantidad/vigencia. fetchCatalogFiles()
  // ya degrada a [] si algo falla, así que aquí no queda nada más que hacer.
  try {
    if (typeof fetch === "function") {
      fetchCatalogFiles().then(files => { (files || []).forEach(f => ingestCsv(f.text)); });
    }
  } catch (e) { }

  data.fetchCatalogFiles = fetchCatalogFiles;
  return data;
})();
