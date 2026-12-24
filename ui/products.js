// Los productos con código de barras: revisar el código y entender la ficha de Open Food Facts. Sin pantalla ni internet.

/** Un código de 8, 12 o 13 números con su dígito de control bien; si no, null (se leyó mal o se escribió mal). */
export function cleanCode(text) {
  const code = String(text ?? '').replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12,13})$/.test(code)) return null;
  const digits = [...code].map(Number);
  const control = digits.pop();
  const sum = digits.reverse().reduce((total, digit, i) => total + digit * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === control ? code : null;
}

const number = (value) => {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const round1 = (n) => Math.round(n * 10) / 10;
const plainText = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** De a cuántos gramos suma el botón +: hasta un tercio de la porción, en números redondos. */
export const stepFor = (g) => [100, 50, 25, 10].find((step) => step <= g / 3) ?? 5;

/**
 * La ficha -> { name, item }. item null: el producto está pero sin calorías. null: no está. El renglón guarda los
 * valores cada 100 g, como los de la lista de comidas.
 */
export function productOf(json, code) {
  const product = json?.product;
  if (!product || json.status === 0) return null;
  const pick = (...keys) => keys.map((key) => String(product[key] ?? '').replace(/\s+/g, ' ').trim()).find(Boolean) ?? '';
  const brand = String(product.brands ?? '').split(',')[0].trim();
  const base = pick('product_name_es', 'product_name', 'generic_name_es', 'generic_name');
  const name = (base && brand && !plainText(base).includes(plainText(brand)) ? `${base}, ${brand}` : base || brand || 'Producto').slice(0, 80);
  const per100 = (key) => number(product.nutriments?.[`${key}_100g`]);
  let k = per100('energy-kcal');
  const kj = per100('energy');
  if (k == null && kj != null) k = kj / 4.184;
  // Hay fichas con los kJ cargados como si fueran calorías: nada pasa de 900 kcal cada 100 g.
  if (k > 900) k /= 4.184;
  if (k == null || k > 900) return { name, item: null };
  const macro = (key) => round1(Math.min(100, per100(key) ?? 0));
  const serving = number(product.serving_quantity);
  const g = serving >= 1 && serving <= 1000 ? Math.round(serving) : 100;
  return { name, item: { id: code, name, k: Math.round(k), p: macro('proteins'), c: macro('carbohydrates'), f: macro('fat'), step: stepFor(g), g }, guessed: g !== Math.round(serving ?? 0) };
}
