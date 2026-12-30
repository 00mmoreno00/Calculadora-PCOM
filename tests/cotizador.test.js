// Prueba del cotizador compartido con las listas de precios y motores reales (node tests/cotizador.test.js).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const win = { PC: {}, fetch: undefined };
win.window = win;
const ctx = vm.createContext(win);
['utils.js', 'config.js', 'pricing-data.js', 'promotions.js', 'pricing-engine.js', 'promotion-engine.js', 'cotizador.js']
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(raiz, f), 'utf8'), ctx, { filename: f }));
const C = win.PC.Cotizador;
// Fecha simulada: decide qué lista de precios está vigente.
const simulaHoy = iso => { win.PC.utils.todayLocal = () => win.PC.utils.fromISO(iso); };
simulaHoy('2026-12-15');
const rows = [];
const fecha = win.PC.utils.fromISO('2026-11-01');
const cotiza = (p, estado, hoy) => C.calcularProducto(Object.assign({ period: 'mensual', quantity: 1, monthlyPromoOn: false, promoOn: false, manualDiscountPct: 0, customPackages: [] }, p),
  { rows, zone: C.zonaDeEstado(estado), stateName: estado, mode: 'individual', date: fecha, hoy: win.PC.utils.fromISO(hoy || '2026-12-15') }).result;

let r = cotiza({ productId: 'oportunidades', oppOption: '10' }, 'Ciudad de México');
assert.strictEqual(r.finalPrice, 599);
r = cotiza({ productId: 'oportunidades', oppOption: '10' }, 'Jalisco');
assert.strictEqual(r.finalPrice, 300); // 599 con 50%
assert.strictEqual(r.zoneDiscountPct, 50);
r = cotiza({ productId: 'elite', eliteOption: 'hasta300' }, 'Puebla');
assert.strictEqual(r.finalPrice, 2975);
r = cotiza({ productId: 'prime', pkgOption: '1' }, 'Ciudad de México');
assert.strictEqual(r.finalPrice, 700);
// Destacados/Prime: inventario x precio por aviso del rango
[rows].forEach(filas => {
  const av = (productId, pkgOption, inventory, estado, extra) => C.calcularProducto(Object.assign({ productId, pkgOption, inventory, period: 'mensual', quantity: 1, customPackages: [] }, extra),
    { rows: filas, zone: C.zonaDeEstado(estado), stateName: estado, mode: 'individual', date: fecha }).result;
  [['destacados', '1', 600, [1, 2, 4]], ['destacados', '5', 500, [5, 7, 9]], ['destacados', '10', 350, [10, 19]], ['destacados', '20', 300, [20, 49]], ['destacados', '50', 200, [50]],
   ['prime', '1', 700, [1, 4]], ['prime', '5', 600, [5, 9]], ['prime', '10', 450, [10, 19]], ['prime', '20', 400, [20, 49]], ['prime', '50', 350, [50]]]
    .forEach(([id, op, unit, invs]) => invs.forEach(n => [['Ciudad de México', 1], ['Jalisco', 0.5], ['Hidalgo', 0.35]].forEach(([e, k]) =>
      assert.strictEqual(av(id, op, String(n), e).finalPrice, Math.round(unit * n * k), [id, op, n, e].join(' ')))));
  assert.strictEqual(av('destacados', '1', '', 'Ciudad de México').finalPrice, 600); // sin inventario: minimo del rango
  const t = av('destacados', '1', '4', 'Hidalgo', { period: 'trimestral' });
  assert.strictEqual(t.finalPrice, 2520);
  assert.strictEqual(t.finalPriceIVA, 2923);
  assert.strictEqual(av('destacados', '1', '4', 'Hidalgo', { period: 'trimestral', promoOn: true, manualDiscountPct: 10 }).finalPrice, 2268);
  assert.strictEqual(t.zoneListPrice, 7200);
});
// El rango sale solo del inventario; arriba de 50 sigue el precio por aviso de 50
[['', '1'], [4, '1'], [5, '5'], [9, '5'], [10, '10'], [19, '10'], [20, '20'], [49, '20'], [50, '50'], [120, '50']].forEach(([n, op]) =>
  ['destacados', 'prime'].forEach(id => assert.strictEqual(win.PC.PricingEngine.avisosPackageFor(id, n), op)));
assert.strictEqual(cotiza({ productId: 'destacados', pkgOption: '50', inventory: '120' }, 'Ciudad de México').finalPrice, 24000);
// Anual con Promo del mes (40% adicional)
const mensual = cotiza({ productId: 'oportunidades', oppOption: '10', period: 'anual' }, 'Ciudad de México').finalPrice;
const conPromo = cotiza({ productId: 'oportunidades', oppOption: '10', period: 'anual', monthlyPromoOn: true }, 'Ciudad de México').finalPrice;
assert.strictEqual(conPromo, Math.round(mensual * 0.6));
// Vigencia: aplica hasta el 31/dic/2026 y se apaga sola el 1/ene/2027 (igual que Desbloqueo)
const anualPromo = hoy => cotiza({ productId: 'oportunidades', oppOption: '10', period: 'anual', monthlyPromoOn: true }, 'Ciudad de México', hoy).finalPrice;
assert.strictEqual(anualPromo('2026-12-31'), conPromo);
assert.strictEqual(anualPromo('2027-01-01'), mensual);
assert.strictEqual(win.PC.config.leadUnlock.endsAt, '2026-12-31');
// Promos de enero: solo Oportunidades anual, del 1 al 31 de enero de 2027
const ene = (id, hoy, estado, extra) => cotiza(Object.assign({ productId: 'oportunidades', oppOption: '10', period: 'anual', januaryPromo: id }, extra), estado || 'Ciudad de México', hoy || '2027-01-01');
assert.strictEqual(ene('ene1').finalPrice, Math.round(mensual * 0.7));
assert.strictEqual(ene('ene1').promoGift, null);
assert.strictEqual(ene('ene2').finalPrice, 4672);
assert.strictEqual(ene('ene2').finalPriceIVA, 5420);
assert.strictEqual(ene('ene2').promoGift.qty, 5); // 1 por cada $1,000 completos con IVA
assert.strictEqual(ene('ene2').promoGift.period, 'bimestral');
// La cantidad se puede bajar (hasta 0), nunca subir del máximo; el precio no cambia
[[null, 5], ['', 5], ['3', 3], [0, 0], ['0', 0], [9, 5], [-2, 0]].forEach(([q, n]) => {
  const x = ene('ene2', null, null, { januaryGiftQty: q });
  assert.deepStrictEqual([x.promoGift.qty, x.promoGift.max, x.finalPriceIVA], [n, 5, 5420]);
});
['Ciudad de México', 'Jalisco', 'Puebla'].forEach(e => {
  const base = ene('', null, e), p2 = ene('ene2', null, e);
  assert.ok(Math.abs(p2.finalPrice - base.finalPrice * 0.65) <= 1, e); // se suma al descuento de zona
  assert.strictEqual(p2.zoneDiscountPct, base.zoneDiscountPct);
  assert.strictEqual((p2.promoGift || { qty: 0 }).qty, Math.floor(p2.finalPriceIVA / 1000));
});
assert.strictEqual(ene('ene3').finalPrice, mensual);
assert.strictEqual(ene('ene3').promoExtraMonths, 1);
assert.strictEqual(ene('ene1', '2027-01-31').finalPrice, Math.round(mensual * 0.7));
['2026-12-31', '2027-02-01'].forEach(d => ['ene1', 'ene2', 'ene3'].forEach(id => {
  const x = ene(id, d);
  assert.deepStrictEqual([x.finalPrice, x.promoGift, x.promoExtraMonths], [mensual, null, 0]);
}));
assert.strictEqual(ene('ene2', null, null, { period: 'semestral' }).promoGift, null);
assert.strictEqual(ene('ene2', null, null, { productId: 'prime', pkgOption: '1' }).promoGift, null);
// La Promo del mes no aplica fuera del periodo anual
const semestral = cotiza({ productId: 'oportunidades', oppOption: '10', period: 'semestral' }, 'Ciudad de México').finalPrice;
assert.strictEqual(cotiza({ productId: 'oportunidades', oppOption: '10', period: 'semestral', monthlyPromoOn: true }, 'Ciudad de México').finalPrice, semestral);
// Bimestral: 2 × mensual (retirado: ya no se ofrece en ningún producto)
assert.strictEqual(cotiza({ productId: 'oportunidades', oppOption: '10', period: 'bimestral' }, 'Ciudad de México').finalPrice, 1198);
assert.ok(!C.periodos('oportunidades').some(x => x.value === 'bimestral'));
assert.ok(!C.periodos('elite').some(x => x.value === 'bimestral'));
assert.ok(!C.periodos().some(x => x.value === 'bimestral'));
// La Promo del mes solo aplica a Oportunidades
const primeAnual = cotiza({ productId: 'prime', pkgOption: '1', period: 'anual' }, 'Ciudad de México').finalPrice;
assert.strictEqual(cotiza({ productId: 'prime', pkgOption: '1', period: 'anual', monthlyPromoOn: true }, 'Ciudad de México').finalPrice, primeAnual);
// Promoción manual 10%
const p10 = cotiza({ productId: 'prime', pkgOption: '1', promoOn: true, manualDiscountPct: 10 }, 'Ciudad de México').finalPrice;
assert.strictEqual(p10, 630);
// Personalizado Oportunidades: 2 × paquete 10 (lista nacional)
r = cotiza({ productId: 'oportunidades', oppOption: 'personalizado', customPackages: [{ value: '10', qty: 2 }] }, 'Ciudad de México');
assert.strictEqual(r.finalPrice, 1198);
// Elite personalizado: 600 propiedades = p500 + 1 bloque extra (zona CDMX)
r = cotiza({ productId: 'elite', eliteOption: 'personalizado', customPackages: [{ value: '301a500', qty: 1 }, { value: 'hasta300', qty: 1 }] }, 'Ciudad de México');
const cp = win.PC.PricingEngine.customPackageMonthly('elite', [{ value: '301a500', qty: 1 }, { value: 'hasta300', qty: 1 }], 'CDMX_EDOMEX');
assert.strictEqual(cp.coverage, 800);
assert.strictEqual(cp.extraBlocks, 1);
assert.strictEqual(cp.monthly, cp.baseMonthly + cp.extrasMonthly);
assert.ok(r.finalPrice > 0);
// CSV con vigencia Bimestral es válido
assert.strictEqual(C.parseCSV('Producto,Oferta,Vigencia,PrecioFinal\nX,1,Bimestral,100').errors.length, 0);
// Bonificación de Dic: configuración y vigencia
const DB = win.PC.config.decemberBonus;
assert.strictEqual(DB.productId, 'oportunidades');
assert.strictEqual(DB.period, 'bimestral');
assert.strictEqual(DB.benefits.length, 3);
assert.ok(win.PC.utils.fromISO(DB.endsAt) >= win.PC.utils.fromISO(DB.startsAt));
// No cambia el precio: bimestral idéntico con o sin la bonificación (solo agrega beneficios)
assert.strictEqual(cotiza({ productId: 'oportunidades', oppOption: '10', period: 'bimestral', decBonusOn: true }, 'Ciudad de México').finalPrice, 1198);
// Motor de promociones: promo inactiva no aplica; activa dentro de vigencia sí
const PR = win.PC.PromotionEngine;
assert.strictEqual(PR.evaluateForProduct({ mode: 'individual', productId: 'prime', zone: 'CDMX_EDOMEX', period: 'anual', quantity: 1, date: fecha }).applied, null);
const promoTest = { id: 't', name: 't', active: true, startsAt: '2026-11-01', endsAt: '2026-11-30', priority: 1, effect: { type: 'discount_pct', value: 5 }, appliesTo: {} };
assert.strictEqual(PR.matches(promoTest, { date: fecha, mode: 'individual' }).ok, true);
assert.strictEqual(PR.matches(promoTest, { date: win.PC.utils.fromISO('2026-12-05'), mode: 'individual' }).ok, false);
// Teléfonos de asesores sin espacios
win.PC.config.advisors.forEach(a => assert.strictEqual(a.phone, a.phone.trim()));
// Desbloqueo de leads: límites de cada rango, por zona (sin IVA) e IVA
const des = (n, z) => C.calcularDesbloqueo(n, z);
[[1, 50, 35, 18], [50, 50, 35, 18], [51, 35, 25, 13], [99, 35, 25, 13], [100, 30, 20, 12], [499, 30, 20, 12], [500, 25, 12, 8], [999, 25, 12, 8], [1000, 10, 8, 5], [25000, 10, 8, 5]]
  .forEach(([n, a, b, c]) => ['CDMX_EDOMEX', 'JALISCO_NL', 'RESTO'].forEach((z, i) => assert.strictEqual(des(n, z).subtotal, n * [a, b, c][i])));
assert.strictEqual(des(100, 'CDMX_EDOMEX').total, 3480);
assert.strictEqual(des(100, 'CDMX_EDOMEX').iva, 480);
assert.strictEqual(des('', 'RESTO'), null);
assert.strictEqual(des(10, ''), null);
// Un CSV del panel admin sustituye solo los precios de su producto
const csv = C.parseCSV('Producto,Oferta,Zona,Vigencia,PrecioBase,Descuento,PrecioFinal\nPrime,Paquete 1,CDMX / Estado de México,Mensual,999,0,999').rows;
const conCsv = (id) => C.calcularProducto({ productId: id, pkgOption: '1', inventory: '1', period: 'mensual', customPackages: [] }, { rows: csv, zone: 'CDMX_EDOMEX', stateName: 'Ciudad de México', date: fecha }).result.finalPrice;
assert.strictEqual(conCsv('prime'), 999);
assert.strictEqual(conCsv('destacados'), 600);
// Lista 2027: entra sola el 1 de enero. Precio mensual CON IVA por zona (CDMX, Jalisco, resto), del Excel de Mayra.
const OP = 'oportunidades', DE = 'destacados', PR27 = 'prime';
const lista27 = [
  [OP, '10', 868.55, 434.27, 303.99], [OP, '40', 2898.55, 1449.27, 1014.49], [OP, '80', 4348.55, 2174.27, 1521.99],
  [OP, '140', 7248.55, 3624.27, 2536.99], [OP, '300', 11598.55, 5799.27, 4059.49], [OP, '500', 13338.55, 6669.27, 4668.49],
  ['elite', 'hasta300', 11832, 5916, 4141.2], ['elite', '301a500', 15381.6, 7690.8, 5383.56],
  [DE, '1', 835.2, 417.6, 292.32], [DE, '5', 3480, 1740, 1218], [DE, '10', 4872, 2436, 1705.2], [DE, '20', 8352, 4176, 2923.2], [DE, '50', 13920, 6960, 4872],
  [PR27, '1', 974.4, 487.2, 341.04], [PR27, '5', 4176, 2088, 1461.6], [PR27, '10', 6264, 3132, 2192.4], [PR27, '20', 11136, 5568, 3897.6], [PR27, '50', 24360, 12180, 8526]];
const cotiza27 = (id, op, estado, extra) => cotiza(Object.assign({ productId: id, eliteOption: op, oppOption: op, pkgOption: op }, extra), estado, '2027-01-01');
simulaHoy('2026-12-31');
assert.strictEqual(cotiza27(OP, '10', 'Ciudad de México').finalPrice, 599);
simulaHoy('2027-01-01');
lista27.forEach(([id, op, ...precios]) => ['Ciudad de México', 'Jalisco', 'Puebla'].forEach((e, i) => {
  [['mensual', 1], ['trimestral', 3], ['semestral', 6], ['anual', 12]].forEach(([period, m]) => {
    const x = cotiza27(id, op, e, { period });
    assert.ok(Math.abs(x.finalPriceIVA - precios[i] * m) <= 1.1, [id, op, e, period, x.finalPriceIVA, precios[i] * m].join(' ')); // solo redondeo a pesos
    assert.strictEqual(x.zoneDiscountPct || 0, [0, 50, 65][i]);
  });
}));
// Personalizado 2027: Oportunidades a full price; Elite 800 propiedades = 500 + 1 bloque extra
const perso = (id, paquetes, estado) => cotiza27(id, 'personalizado', estado, { customPackages: paquetes }).finalPrice;
assert.strictEqual(perso(OP, [{ value: '40', qty: 2 }], 'Puebla'), 4998);
assert.strictEqual(perso('elite', [{ value: '301a500', qty: 1 }, { value: 'hasta300', qty: 1 }], 'Ciudad de México'), 13260 + 3978);
// Promo 2 sobre precios nuevos: 748.75 x 12 = 8,985 - 35% = 5,840 + IVA = 6,774 -> 6 Destacados
const p2n = cotiza27(OP, '10', 'Ciudad de México', { period: 'anual', januaryPromo: 'ene2' });
assert.deepStrictEqual([p2n.finalPrice, p2n.finalPriceIVA, p2n.promoGift.qty], [5840, 6774, 6]);
console.log('cotizador: OK', { mensual, conPromo });
// Autogestión carga los precios con cargarCatalogo: siempre debe recibir filas de los 4 productos
C.cargarCatalogo('https://ejemplo.test').then(filas => {
  assert.strictEqual([...new Set(filas.map(f => f.productId))].sort().join(), 'destacados,elite,oportunidades,prime');
  console.log('catálogo para Autogestión: OK', filas.length, 'filas');
}).catch(e => { console.error(e); process.exit(1); });
