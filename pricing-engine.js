/* ============================================================
   pricing-engine.js — MOTOR DE PRECIOS (separado de la UI).
   Recibe una configuración de producto y devuelve un objeto de
   resultado completo y auditable. No conoce el DOM ni React.
   ------------------------------------------------------------
   Aplica en ESTE orden (evita doble descuento):
     regionalPrice  ->  (- descuento manual)  ->  (- efecto promoción)
   El motor de PROMOCIONES decide QUÉ promo aplica; este motor la
   aplica numéricamente sobre el precio.
   ============================================================ */
window.PC = window.PC || {};
window.PC.PricingEngine = (function () {
  "use strict";

  const D = window.PC.pricingData;
  const U = window.PC.utils;
  const CFG = window.PC.config;

  function months(period) {
    return (D.PERIODS[period] && D.PERIODS[period].months) || 1;
  }

  function productQty(cfg) {
    return Math.max(1, Math.round(Number(cfg.quantity) || 1));
  }

  // Destacados/Prime en modo paquete (no personalizado): el precio base es
  // el mensual del paquete completo.
  function isAvisosPackage(cfg) {
    return (cfg.productId === "destacados" || cfg.productId === "prime") && (cfg.pkgOption || "1") !== "personalizado";
  }

  // Destacados/Prime: avisos que se cobran = inventario del cliente, dentro del
  // rango de la cobertura. Sin inventario (o por debajo) se cobra el minimo del rango.
  function avisosUnits(cfg) {
    const lim = inventoryLimits(cfg);
    return lim ? U.clamp(Math.round(Number(cfg.inventory) || 0), lim.min, lim.max == null ? Infinity : lim.max) : Number(cfg.pkgOption || "1");
  }

  // Rango (paquete) de Destacados/Prime que corresponde al inventario del
  // cliente. Es interno: la UI no lo muestra ni lo pide.
  function avisosPackageFor(productId, inventory) {
    const pk = D[productId].packages, inv = Math.round(Number(inventory) || 0);
    return String(pk.filter(n => n <= inv).pop() || pk[0]);
  }

  // Factor sobre el precio del paquete: precio por aviso del rango
  // (paquete / avisos del paquete) x avisos cobrados. 1 para lo demas.
  function avisosFactor(cfg) {
    return isAvisosPackage(cfg) ? avisosUnits(cfg) / Number(cfg.pkgOption || "1") : 1;
  }

  function unitFormulaMonthly(cfg, meta) {
    if (!D.getUnitFormulaMonthlyPrice) return null;
    const zoneObj = (CFG.zones || []).find(z => z.id === cfg.zone) || {};
    return D.getUnitFormulaMonthlyPrice(cfg.productId, meta.name, cfg.zone, zoneObj.label);
  }

  // ---- PERSONALIZADO: precio mensual + cobertura de UN paquete -------
  // Elite y Oportunidades usan el precio de la zona seleccionada.
  // Se comparte entre el total de la combinación
  // (customPackageMonthly) y la UI (detalle de cada fila ya agregada).
  function packageListInfo(productId, value, zone) {
    if (productId === "oportunidades") {
      // Personalizado siempre usa el precio de lista nacional (FULLPRICE),
      // nunca el precio de zona (ver customPackageMonthly).
      const list = D.oportunidades.zones.FULLPRICE;
      const price = list ? list[value] : null;
      return { price: price != null ? price : null, units: Number(value) || 0 };
    }
    if (productId === "elite") {
      const list = D.elite.zones[zone];
      const units = value === "hasta300" ? 300 : (value === "301a500" ? 500 : 0);
      if (!list) return { price: null, units: units };
      if (value === "hasta300") return { price: list.p300, units: units };
      if (value === "301a500") return { price: list.p500, units: units };
      return { price: null, units: units };
    }
    return { price: null, units: 0 };
  }

  // ---- PERSONALIZADO: total mensual + cobertura de una combinación --
  function customPackageMonthly(productId, rows, zone) {
    const warnings = [];
    let monthly = 0, coverage = 0, baseMonthly = 0, extrasMonthly = 0, extraBlocks = 0;
    (rows || []).forEach(row => {
      const qty = Math.max(1, Math.round(Number(row.qty) || 0));
      const info = packageListInfo(productId, row.value, zone);
      coverage += info.units * qty;
      if (productId === "elite") return;
      if (info.price == null) {
        warnings.push("Sin precio para \"" + row.value + "\" en la zona seleccionada: no se incluyó en el total.");
        return;
      }
      baseMonthly += info.price * qty;
      monthly += info.price * qty;
    });

    if (productId === "elite" && coverage > 0) {
      const prices = D.elite.zones[zone];
      if (!prices) {
        warnings.push("Sin precios de Elite para la zona seleccionada: no se incluyó en el total.");
        return { monthly: 0, coverage, warnings, extraBlocks: 0 };
      }

      if (coverage <= 300) baseMonthly = Number(prices.p300);
      else if (coverage <= 500) baseMonthly = Number(prices.p500);
      else {
        extraBlocks = Math.ceil((coverage - 500) / 500);
        baseMonthly = Number(prices.p500);
        extrasMonthly = Number(prices.extra) * extraBlocks;
      }
      monthly = baseMonthly + extrasMonthly;

      if (!(baseMonthly > 0) || !isFinite(monthly)) {
        warnings.push("Falta el precio de Elite para la cobertura y zona seleccionadas: no se incluyó en el total.");
        monthly = 0;
      }
      return { monthly, coverage, warnings, extraBlocks, baseMonthly, extrasMonthly };
    }

    // Oportunidades (y cualquier producto no-Elite): personalizado suma el
    // precio de cada paquete agregado × cantidad, sin redondear la cobertura
    // total al siguiente tier (incluye 2+ "Paquete 500": precio × cantidad).
    return { monthly, coverage, warnings, extraBlocks, baseMonthly, extrasMonthly };
  }

  // ---- ELITE: precio mensual + cobertura de inventario -------------
  function eliteMonthly(cfg) {
    const warnings = [];
    const opt = cfg.eliteOption || "hasta300";

    if (opt === "personalizado") {
      const r = customPackageMonthly("elite", cfg.customPackages, cfg.zone);
      warnings.push.apply(warnings, r.warnings);
      const coveredLabel = (cfg.customPackages || []).length
        ? "Personalizado: " + r.coverage.toLocaleString("es-MX") + " propiedades (" + cfg.customPackages.length + " paquete(s))"
        : "Personalizado (sin paquetes agregados)";
      return { monthly: r.monthly, listMonthly: r.monthly, coveredLabel: coveredLabel, coveredInv: r.coverage, warnings: warnings };
    }

    const z = D.elite.zones[cfg.zone] || {};
    const list = D.elite.zones.FULLPRICE;

    let monthly = null, coveredLabel = "", coveredInv = null;

    if (opt === "hasta300") {
      monthly = z.p300; coveredLabel = "Hasta 300 propiedades"; coveredInv = 300;
    } else { // 301a500
      monthly = z.p500; coveredLabel = "301 a 500 propiedades"; coveredInv = 500;
    }

    // Lista nacional (FullPrice) para el precio original comparativo.
    let listMonthly = null;
    if (!list._todo && list.p300 != null) {
      listMonthly = opt === "hasta300" ? list.p300 : list.p500;
    }
    if (listMonthly == null) listMonthly = monthly;

    if (monthly == null) {
      warnings.push("No hay precio Elite para la zona seleccionada (revisar tabla / FullPrice pendiente).");
      monthly = 0; listMonthly = 0;
    }
    return { monthly, listMonthly, coveredLabel, coveredInv, warnings };
  }

  // ---- OPORTUNIDADES: precio mensual por paquete / personalizado ---
  function oppMonthly(cfg) {
    const warnings = [];
    const opt = cfg.oppOption || "10";

    if (opt === "personalizado") {
      const r = customPackageMonthly("oportunidades", cfg.customPackages, cfg.zone);
      warnings.push.apply(warnings, r.warnings);
      const coveredLabel = (cfg.customPackages || []).length
        ? "Personalizado: " + r.coverage.toLocaleString("es-MX") + " oportunidades (" + cfg.customPackages.length + " paquete(s))"
        : "Personalizado (sin paquetes agregados)";
      return { monthly: r.monthly, listMonthly: r.monthly, coveredLabel: coveredLabel, warnings: warnings };
    }

    const z = D.oportunidades.zones[cfg.zone] || {};
    const list = D.oportunidades.zones.FULLPRICE;
    const monthly = z[opt];
    const listMonthly = list[opt];
    const coveredLabel = "Paquete " + opt + " oportunidades";

    if (monthly == null) {
      warnings.push("No hay precio Oportunidades para la zona/paquete seleccionado.");
      return { monthly: 0, listMonthly: 0, coveredLabel: coveredLabel, warnings: warnings };
    }
    return { monthly: monthly, listMonthly: (listMonthly == null ? monthly : listMonthly), coveredLabel: coveredLabel, warnings: warnings };
  }

  // ---- DESTACADOS / PRIME: paquete (1, 5, 10, 20, 50) o personalizado --
  // Paquete: precio mensual de lista del paquete menos el descuento de la
  // zona. Personalizado: avisos × precio por aviso del rango, a precio de
  // lista (sin descuento de zona). El periodo multiplica el mensual.
  function avisosMonthly(cfg, conf, label) {
    const warnings = [], errors = [];
    const opt = cfg.pkgOption || "1";
    if (opt === "personalizado") {
      const q = Math.round(Number(cfg.quantity) || 0);
      if (q < conf.minQty) errors.push(label + " requiere mínimo " + conf.minQty + " aviso.");
      const qEff = Math.max(q, conf.minQty);
      // Precio de lista (sin descuento de zona) con el precio por aviso del
      // rango: el paquete más grande que no excede los avisos capturados.
      const pkg = conf.packages.filter(n => n <= qEff).pop() || conf.packages[0];
      const listMonthly = (conf.packagePrices[pkg] / pkg) * qEff;
      return { monthly: listMonthly, listMonthly, quantity: q, coveredLabel: q + " aviso(s) " + label + " (personalizado)", warnings, errors };
    }
    const list = conf.packagePrices[opt];
    if (list == null) {
      errors.push("Paquete " + label + " inválido.");
      return { monthly: 0, listMonthly: 0, quantity: null, coveredLabel: "", warnings, errors };
    }
    const pct = (D.zoneDiscountPct && D.zoneDiscountPct[cfg.zone]) || 0;
    const units = avisosUnits(cfg), total = list * avisosFactor(cfg);
    return { monthly: total * (1 - pct / 100), listMonthly: total, quantity: units, coveredLabel: units + " aviso(s) " + label, warnings, errors };
  }

  // ---- INVENTARIO DEL CLIENTE: rango permitido según la cobertura -----
  // Cada paquete cubre desde el siguiente número al paquete anterior hasta su
  // propio tamaño (ej. Oportunidades: paquete 80 -> 41 a 80; de 40 hacia
  // abajo pertenece al paquete 40). Devuelve { min, max } (max null = sin
  // tope) o null si no aplica.
  function inventoryLimits(cfg) {
    const id = cfg.productId;
    if (id === "elite") {
      if (cfg.eliteOption === "personalizado") {
        const c = customPackageMonthly("elite", cfg.customPackages, cfg.zone).coverage;
        return { min: 1, max: c > 0 ? c : null };
      }
      return cfg.eliteOption === "301a500" ? { min: 301, max: 500 } : { min: 1, max: 300 };
    }
    if (id === "oportunidades") {
      if (cfg.oppOption === "personalizado") {
        const c = customPackageMonthly("oportunidades", cfg.customPackages, cfg.zone).coverage;
        return { min: 1, max: c > 0 ? c : null };
      }
      const pk = D.oportunidades.packages, i = pk.indexOf(Number(cfg.oppOption || "10"));
      if (i < 0) return null;
      return { min: i > 0 ? pk[i - 1] + 1 : 1, max: pk[i] };
    }
    if (id === "destacados" || id === "prime") {
      const opt = cfg.pkgOption || "1";
      if (opt === "personalizado") {
        const q = Math.round(Number(cfg.quantity) || 0);
        return { min: 1, max: q > 0 ? q : null };
      }
      const pk = D[id].packages, i = pk.indexOf(Number(opt));
      if (i < 0) return null;
      return { min: pk[i], max: i < pk.length - 1 ? pk[i + 1] - 1 : null };
    }
    return null;
  }

  /* ----------------------------------------------------------------
     computePrice(cfg, appliedPromotion)
     appliedPromotion: objeto de promoción ya resuelto por el motor de
     promociones (o null). Solo se aplican aquí efectos a NIVEL PRODUCTO.
     ---------------------------------------------------------------- */
  function computePrice(cfg, appliedPromotion) {
    const m = months(cfg.period);
    const warnings = [], errors = [];
    const breakdown = [];
    const meta = CFG.productMeta[cfg.productId] || { name: cfg.productId };

    // 1) Precio base y regional (periodo completo)
    let regionalPrice = 0, listPrice = 0, coveredLabel = "", inventory = null, quantity = null;

    if (cfg.productId === "elite") {
      const r = eliteMonthly(cfg);
      regionalPrice = r.monthly * m;
      listPrice = r.listMonthly * m;
      coveredLabel = r.coveredLabel; inventory = r.coveredInv;
      warnings.push(...r.warnings);
      breakdown.push("Mensual zona " + cfg.zone + ": " + U.money(r.monthly) + " × " + m + " mes(es) = " + U.money(regionalPrice));
    } else if (cfg.productId === "oportunidades") {
      const r = oppMonthly(cfg);
      regionalPrice = r.monthly * m;
      listPrice = r.listMonthly * m;
      coveredLabel = r.coveredLabel; inventory = Number(cfg.inventory) || null;
      warnings.push(...r.warnings);
      breakdown.push("Mensual zona " + cfg.zone + ": " + U.money(r.monthly) + " × " + m + " mes(es) = " + U.money(regionalPrice));
    } else if (cfg.productId === "destacados" || cfg.productId === "prime") {
      const label = cfg.productId === "destacados" ? "Destacados" : "Prime";
      const r = avisosMonthly(cfg, D[cfg.productId], label);
      regionalPrice = r.monthly * m; listPrice = r.listMonthly * m;
      coveredLabel = r.coveredLabel; quantity = r.quantity;
      warnings.push(...r.warnings); errors.push(...r.errors);
      breakdown.push(label + " " + (cfg.pkgOption || "1") + " zona " + cfg.zone + ": " + U.money(r.monthly) + " × " + m + " mes(es) = " + U.money(regionalPrice));
    } else {
      // Producto personalizado (admin): se cobra por precio base × cantidad × meses.
      const q = productQty(cfg);
      regionalPrice = (Number(cfg.basePriceOverride) || 0) * q * m;
      listPrice = regionalPrice;
      coveredLabel = q + " unidad(es)"; quantity = q;
      if (!cfg.basePriceOverride) errors.push("El producto personalizado requiere un precio base (admin) o una fila base CSV para unit_formula.");
      breakdown.push("Producto personalizado: base × " + q + " × " + m + " mes(es) = " + U.money(regionalPrice));
    }

    // 1b) Precio base configurado en admin o derivado de CSV exacto.
    //     Si existe, reemplaza el cálculo de fallback y elimina errores de límite de tabla.
    if (cfg.basePriceOverride != null && cfg.basePriceOverride !== "" && Number(cfg.basePriceOverride) > 0) {
      const bp = Number(cfg.basePriceOverride);
      if (cfg.productId === "elite" || cfg.productId === "oportunidades" || isAvisosPackage(cfg)) {
        regionalPrice = bp * avisosFactor(cfg) * m;
      } else {
        const q = productQty(cfg);
        regionalPrice = bp * q * m;
        quantity = q;
      }
      listPrice = regionalPrice;
      errors.length = 0;
      breakdown.push("Precio base configurado / CSV exacto: " + U.money(regionalPrice));
    } else if (cfg.productId !== "elite" && cfg.productId !== "oportunidades" && cfg.productId !== "destacados" && cfg.productId !== "prime") {
      // 1c) Regla global unit_formula:
      //     si no hay detalle exacto, busca Producto + Oferta=1 + Vigencia=Mensual
      //     en los CSV oficiales y calcula unitario × cantidad × meses.
      const unit = unitFormulaMonthly(cfg, meta);
      if (unit != null && Number(unit) > 0) {
        const q = productQty(cfg);
        regionalPrice = Number(unit) * q * m;
        listPrice = regionalPrice;
        quantity = q;
        if (!coveredLabel || coveredLabel === "0 unidad(es)") coveredLabel = q + " unidad(es)";
        errors.length = 0;
        breakdown.push("Regla unit_formula: " + U.money(unit) + " × " + q + " × " + m + " mes(es) = " + U.money(regionalPrice));
      }
    }

    const originalPrice = regionalPrice; // precio tachado (estándar de zona)

    // 2) Descuento manual (0..tope). El tope se configura por producto (admin).
    const maxD = (cfg.maxDiscount != null && cfg.maxDiscount !== "") ? U.clamp(Number(cfg.maxDiscount), 0, 100) : 100;
    let manualPct = U.clamp(Number(cfg.manualDiscountPct) || 0, 0, 100);
    if (manualPct > maxD) { warnings.push("Descuento limitado al tope configurado (" + maxD + "%)."); manualPct = maxD; }
    let manualDiscount = Math.round(regionalPrice * (manualPct / 100));
    let afterManual = regionalPrice - manualDiscount;
    if (manualPct > 0) breakdown.push("Descuento adicional " + manualPct + "%: −" + U.money(manualDiscount));

    // 3) Promoción (solo efectos a nivel producto)
    let promotionDiscount = 0;
    let appliedPromo = null;
    let replacedPrice = false;

    if (appliedPromotion && appliedPromotion.effect) {
      const eff = appliedPromotion.effect;
      const notCombinable = appliedPromotion.stackable === false && manualPct > 0;

      if (notCombinable && appliedPromotion.exclusive) {
        // La promo no se combina con descuento manual -> se descarta el manual.
        warnings.push("La promoción \"" + appliedPromotion.name + "\" no se combina con descuento adicional: se ignoró el " + manualPct + "% manual.");
        manualDiscount = 0; afterManual = regionalPrice; manualPct = 0;
      }

      switch (eff.type) {
        case "discount_pct": {
          promotionDiscount = Math.round(afterManual * (eff.value / 100));
          appliedPromo = appliedPromotion;
          breakdown.push("Promoción " + appliedPromotion.name + " (−" + eff.value + "%): −" + U.money(promotionDiscount));
          break;
        }
        case "discount_fixed": {
          promotionDiscount = Math.min(afterManual, Math.round(eff.value));
          appliedPromo = appliedPromotion;
          breakdown.push("Promoción " + appliedPromotion.name + " (−" + U.money(eff.value) + "): −" + U.money(promotionDiscount));
          break;
        }
        case "fixed_price":
        case "replace_price": {
          replacedPrice = true;
          const fixed = Math.round(eff.value);
          promotionDiscount = Math.max(0, originalPrice - fixed);
          afterManual = originalPrice; manualDiscount = 0; manualPct = 0;
          appliedPromo = appliedPromotion;
          breakdown.push("Promoción " + appliedPromotion.name + ": precio especial " + U.money(fixed));
          break;
        }
        case "extra_months":
        case "bonus_months": {
          appliedPromo = appliedPromotion; // no cambia precio, agrega cobertura
          breakdown.push("Promoción " + appliedPromotion.name + ": +" + eff.value + " mes(es) de bonificación");
          break;
        }
        default:
          // Efectos de paquete (bundle/preferential/free_product) no aplican a nivel producto.
          break;
      }
    }

    let finalPrice = Math.max(0, afterManual - promotionDiscount);
    const visibleDiscountPct = originalPrice > 0
      ? Math.round(((originalPrice - finalPrice) / originalPrice) * 100) : 0;

    breakdown.push("Precio final: " + U.money(finalPrice) + " +IVA");

    return {
      productId: cfg.productId,
      productName: meta.name,
      theme: meta.theme,
      mode: cfg.mode,
      quantity: quantity,
      inventory: inventory,
      coveredLabel: coveredLabel,
      period: cfg.period,
      periodLabel: (D.PERIODS[cfg.period] || {}).label || cfg.period,
      months: m,
      zone: cfg.zone,
      basePrice: Math.round(listPrice),
      regionalPrice: Math.round(regionalPrice),
      manualDiscount: Math.round(manualDiscount),
      manualDiscountPct: manualPct,
      promotionDiscount: Math.round(promotionDiscount),
      originalPrice: Math.round(originalPrice),
      finalPrice: Math.round(finalPrice),
      finalPriceIVA: Math.round(finalPrice * (1 + CFG.iva)),
      visibleDiscountPct: visibleDiscountPct,
      replacedPrice: replacedPrice,
      appliedPromotion: appliedPromo
        ? { id: appliedPromo.id, name: appliedPromo.name, label: (appliedPromo.display || {}).label, description: (appliedPromo.display || {}).description, extraMonths: (appliedPromo.effect.type === "extra_months" || appliedPromo.effect.type === "bonus_months") ? appliedPromo.effect.value : 0 }
        : null,
      calculationBreakdown: breakdown,
      warnings: warnings,
      errors: errors
    };
  }

  /* ----------------------------------------------------------------
     computePackage(results, packagePromotion)
     Suma los precios finales y aplica una promo a NIVEL PAQUETE.
     ---------------------------------------------------------------- */
  function computePackage(results, packagePromotion) {
    const subtotal = results.reduce((s, r) => s + r.finalPrice, 0);
    let packageDiscount = 0, appliedPromo = null, preferentialPrice = null;
    const breakdown = ["Subtotal paquete: " + U.money(subtotal)];

    if (packagePromotion && packagePromotion.effect) {
      const eff = packagePromotion.effect;
      if (eff.type === "bundle_discount_pct") {
        packageDiscount = Math.round(subtotal * (eff.value / 100));
        appliedPromo = packagePromotion;
        breakdown.push("Promo paquete " + packagePromotion.name + " (−" + eff.value + "%): −" + U.money(packageDiscount));
      } else if (eff.type === "preferential_price") {
        preferentialPrice = Math.round(eff.value);
        packageDiscount = Math.max(0, subtotal - preferentialPrice);
        appliedPromo = packagePromotion;
        breakdown.push("Precio preferencial de paquete: " + U.money(preferentialPrice));
      } else if (eff.type === "bundle_discount_fixed") {
        packageDiscount = Math.min(subtotal, Math.round(eff.value));
        appliedPromo = packagePromotion;
        breakdown.push("Promo paquete (−" + U.money(eff.value) + "): −" + U.money(packageDiscount));
      }
    }

    const total = Math.max(0, subtotal - packageDiscount);
    return {
      subtotal: Math.round(subtotal),
      packageDiscount: Math.round(packageDiscount),
      preferentialPrice: preferentialPrice,
      total: Math.round(total),
      totalIVA: Math.round(total * (1 + CFG.iva)),
      appliedPromotion: appliedPromo ? { id: appliedPromo.id, name: appliedPromo.name, label: (appliedPromo.display || {}).label } : null,
      breakdown: breakdown
    };
  }

  return { computePrice, computePackage, months, customPackageMonthly, packageListInfo, inventoryLimits, avisosFactor, avisosPackageFor };
})();
