// Comidas y cuánto aportan cada 100 g (ver USDA y RECIPES, abajo): k kcal, p proteínas, c carbohidratos, f grasas.
// unit: cuánto pesa una porción o unidad; step: de a cuántos gramos suma el botón +.

const F = (id, name, k, p, c, f, unit, step, words = '') => ({ id, name, k, p, c, f, unit, step, words });

export const FOODS = [
  F('pollo', 'Pollo a la plancha', 165, 31, 0, 3.6, 150, 25, 'pechuga suprema'),
  F('milanesa', 'Milanesa de carne', 275, 22.5, 14.5, 13.5, 150, 25, 'mila ternera'),
  F('milapollo', 'Milanesa de pollo', 263, 22.2, 14.5, 12.3, 150, 25, 'mila suprema'),
  F('milasoja', 'Milanesa de soja', 200, 15, 18, 8, 100, 25, 'mila'),
  F('bife', 'Bife de carne', 202, 27.6, 0, 9.3, 180, 25, 'churrasco asado vacio carne lomo'),
  F('hamburguesa', 'Hamburguesa', 272, 25.4, 0, 18.2, 110, 25, 'paty medallon'),
  F('merluza', 'Merluza al horno', 116, 23.5, 0, 1.7, 180, 25, 'pescado filet'),
  F('salmon', 'Salmón', 206, 22.1, 0, 12.3, 150, 25, 'pescado'),
  F('atun', 'Atún al natural', 116, 25.5, 0, 0.8, 100, 25, 'lata'),
  F('huevo', 'Huevo', 155, 12.6, 1.1, 10.6, 50, 50, 'duro revuelto frito huevos'),
  F('jamon', 'Jamón cocido', 107, 16.9, 0.7, 4, 30, 15, 'fiambre'),
  F('arroz', 'Arroz blanco', 129, 2.7, 28, 0.3, 150, 25, ''),
  F('fideos', 'Fideos', 157, 5.8, 30.7, 0.9, 200, 25, 'pasta tallarines spaghetti'),
  F('ravioles', 'Ravioles', 173, 7.4, 21.7, 6.2, 220, 25, 'pasta sorrentinos'),
  F('noquis', 'Ñoquis', 135, 2.4, 17.2, 6.3, 220, 25, 'pasta'),
  F('pure', 'Puré de papa', 114, 2.1, 17.6, 4.1, 180, 25, 'papas'),
  F('papa', 'Papa al horno', 93, 1.9, 21.4, 0.1, 180, 25, 'papas hervida'),
  F('fritas', 'Papas fritas', 289, 3.5, 37.2, 14, 120, 25, 'papa'),
  F('batata', 'Batata al horno', 82, 1.6, 18, 0.4, 150, 25, ''),
  F('lentejas', 'Lentejas', 116, 9, 20.1, 0.4, 200, 25, 'guiso legumbres'),
  F('garbanzos', 'Garbanzos', 164, 8.9, 27.4, 2.6, 150, 25, 'legumbres'),
  F('pizza', 'Pizza de muzzarella', 266, 11.4, 33.3, 9.7, 120, 60, 'porcion mozzarella'),
  F('empanada', 'Empanada de carne', 333, 12.1, 27.4, 19.2, 85, 85, 'empanadas'),
  F('tarta', 'Tarta de verdura', 211, 7, 17.8, 12.8, 180, 30, 'acelga espinaca zapallitos'),
  F('wok', 'Wok de pollo y verduras', 95, 8.2, 5.4, 4.6, 320, 40, 'salteado'),
  F('sopa', 'Sopa de verduras', 27, 0.8, 5.1, 0.5, 300, 50, 'caldo'),
  F('ensalada', 'Ensalada', 24, 1.1, 4.6, 0.2, 100, 25, 'mixta lechuga tomate verde'),
  F('verduras', 'Verduras al horno', 72, 0.9, 10.1, 3.9, 200, 25, 'calabaza zapallo zapallito berenjena'),
  F('brocoli', 'Brócoli', 41, 2.7, 6.5, 0.3, 120, 20, ''),
  F('zanahoria', 'Zanahoria', 41, 0.9, 9.6, 0.2, 80, 20, ''),
  F('tomate', 'Tomate', 18, 0.9, 3.9, 0.2, 120, 20, ''),
  F('palta', 'Palta', 160, 2, 8.5, 14.7, 60, 15, 'aguacate guacamole'),
  F('aceite', 'Aceite de oliva', 884, 0, 0, 100, 10, 5, ''),
  F('tuco', 'Salsa de tomate', 51, 1.4, 8.1, 1.5, 80, 20, 'tuco fileto'),
  F('crema', 'Salsa de crema', 150, 2.1, 1.8, 15, 60, 15, 'blanca'),
  F('mayonesa', 'Mayonesa', 680, 1, 0.6, 74.8, 12, 6, ''),
  F('pan', 'Pan', 272, 10.8, 51.9, 2.4, 50, 25, 'frances pancito'),
  F('tostada', 'Tostadas integrales', 279, 13.5, 47.4, 3.9, 30, 30, 'tostada pan'),
  F('medialuna', 'Medialuna', 406, 8.2, 45.8, 21, 45, 45, 'medialunas factura facturas croissant'),
  F('galletitas', 'Galletitas de agua', 418, 9.5, 74, 8.6, 30, 10, 'galletas'),
  F('dulces', 'Galletitas dulces', 464, 5.3, 67.3, 19.6, 30, 10, 'galletas'),
  F('alfajor', 'Alfajor de chocolate', 430, 6.2, 62.2, 17.5, 55, 55, 'alfajores'),
  F('chocolate', 'Chocolate', 535, 7.7, 59.4, 29.7, 25, 5, ''),
  F('helado', 'Helado', 207, 3.5, 23.6, 11, 100, 25, ''),
  F('ddl', 'Dulce de leche', 315, 6.8, 55.4, 7.3, 20, 10, ''),
  F('mermelada', 'Mermelada', 278, 0.4, 68.9, 0.1, 20, 10, 'dulce'),
  F('queso', 'Queso cremoso', 299, 18.1, 3, 23.8, 30, 10, 'fresco port salut muzzarella'),
  F('untable', 'Queso untable', 264, 9.1, 5.6, 22.7, 25, 10, 'crema blanco'),
  F('manteca', 'Manteca', 717, 0.8, 0.1, 81.1, 10, 5, 'mantequilla'),
  F('cafeleche', 'Café con leche', 43, 2.8, 4.3, 1.6, 250, 50, 'cortado latte'),
  F('cafe', 'Café', 1, 0.1, 0, 0, 200, 50, 'negro expreso'),
  F('te', 'Té', 1, 0, 0.3, 0, 200, 50, ''),
  F('mate', 'Mate', 3, 0.1, 0.5, 0, 500, 100, 'amargo'),
  F('leche', 'Leche', 50, 3.4, 4.9, 1.9, 200, 50, 'descremada'),
  F('yogur', 'Yogur natural', 61, 3.5, 4.7, 3.2, 170, 25, 'yogurt'),
  F('granola', 'Granola', 420, 9.8, 67.3, 13, 30, 10, 'cereales'),
  F('avena', 'Avena', 379, 13.2, 67.7, 6.5, 40, 10, 'porridge'),
  F('banana', 'Banana', 89, 1.1, 22.8, 0.3, 120, 60, 'platano'),
  F('manzana', 'Manzana', 52, 0.3, 13.8, 0.2, 170, 85, ''),
  F('naranja', 'Naranja', 47, 0.9, 11.8, 0.1, 160, 80, 'mandarina'),
  F('frutillas', 'Frutillas', 32, 0.7, 7.7, 0.3, 120, 30, 'frutilla fresas'),
  F('frutas', 'Ensalada de frutas', 63, 0.8, 16.1, 0.2, 180, 30, 'fruta'),
  F('nueces', 'Nueces', 654, 15.2, 13.7, 65.2, 20, 5, 'frutos secos almendras mani'),
  F('jugo', 'Jugo de naranja', 45, 0.7, 10.4, 0.2, 200, 50, 'exprimido'),
  F('gaseosa', 'Gaseosa', 42, 0, 10.4, 0.2, 250, 50, 'coca'),
  F('vino', 'Vino', 85, 0.1, 2.6, 0, 150, 50, 'copa'),
  F('cerveza', 'Cerveza', 43, 0.5, 3.5, 0, 330, 110, 'birra pinta'),
  F('sandwich', 'Sándwich de jamón y queso', 213, 14.1, 22.4, 7.5, 130, 65, 'sanguche tostado'),
  F('tarta-jyq', 'Tarta de jamón y queso', 309, 14, 20.4, 18.9, 160, 30, ''),
  F('tortilla', 'Tortilla de papas', 147, 5.1, 15.8, 7.2, 160, 40, 'omelette'),
  F('tofu', 'Tofu', 144, 17.3, 2.8, 8.7, 120, 20, ''),
  F('agua', 'Agua', 0, 0, 0, 0, 250, 250, 'soda'),
];

/** De dónde sale cada valor: el número de la comida en USDA FoodData Central (fdc.nal.usda.gov, de uso libre), copiado el 2026-12-24. */
export const USDA = {
  pollo: 171477, bife: 169435, hamburguesa: 2705855, merluza: 175161, salmon: 175168, atun: 171986, huevo: 173424, jamon: 173863,
  arroz: 2708408, fideos: 2708357, ravioles: 2708767, noquis: 2708722, pure: 2709492, papa: 2709384, fritas: 2709462, batata: 2709699,
  lentejas: 172421, garbanzos: 173757, pizza: 2708616, empanada: 2708711, wok: 167678, sopa: 2710113, ensalada: 2709822, brocoli: 2709645,
  zanahoria: 170393, tomate: 170457, palta: 171705, aceite: 171413, tuco: 2709745, crema: 2705809, mayonesa: 171009, pan: 172675,
  tostada: 2707710, medialuna: 174987, galletitas: 172746, dulces: 2707970, chocolate: 167587, helado: 167575, ddl: 173461,
  mermelada: 169641, queso: 172223, untable: 2705762, manteca: 173430, cafeleche: 2710386, cafe: 171890, te: 173227, leche: 2705386,
  yogur: 171284, granola: 2708461, avena: 2708489, banana: 173944, manzana: 171688, naranja: 169097, frutillas: 167762, nueces: 170187,
  jugo: 169098, gaseosa: 174852, vino: 173190, cerveza: 168746, sandwich: 2706965, tofu: 172475, agua: 173647,
};
/** Lo que USDA no tiene, calculado con sus ingredientes: [con qué, gramos que quedan ya cocido, [[número de USDA, gramos]...]]. */
export const RECIPES = {
  milanesa: ['carne magra, pan rallado, huevo y aceite', 125, [[171816, 100], [174928, 25], [171287, 15], [171411, 10]]],
  milapollo: ['pechuga, pan rallado, huevo y aceite', 125, [[171077, 100], [174928, 25], [171287, 15], [171411, 10]]],
  tarta: ['masa, espinaca, huevo y queso', 1000, [[167932, 300], [168463, 500], [171287, 150], [172223, 150]]],
  'tarta-jyq': ['masa, jamón, muzzarella y huevo', 790, [[167932, 300], [173863, 200], [170845, 250], [171287, 100]]],
  tortilla: ['papa, huevo y aceite', 690, [[2709384, 500], [171287, 200], [171413, 30]]],
  verduras: ['calabaza y aceite', 520, [[169296, 500], [171413, 20]]],
  alfajor: ['galletita, dulce de leche y chocolate', 58, [[2707970, 30], [173461, 18], [167587, 10]]],
  frutas: ['manzana, banana y naranja', 300, [[171688, 100], [173944, 100], [169097, 100]]],
};
// Lo que no está en ninguna de las dos (milanesa de soja y mate) es un valor típico, sin fuente.

const byId = new Map(FOODS.map((food) => [food.id, food]));
export const foodById = (id) => byId.get(id) ?? null;

/** Un renglón de una comida: guarda los valores, así una comida vieja no cambia si cambia la lista. */
export function itemOf(food, g = food.unit) {
  const { id, name, k, p, c, f, step } = food;
  return { id, name, k, p, c, f, step, g };
}

/** Qué tan firme es el valor de una comida de la lista: 'usda', 'receta' o 'aprox'. null si no salió de la lista de ahora. */
export function sourceOf({ id, k }) {
  if (foodById(id)?.k !== k) return null;
  return Object.hasOwn(USDA, id) ? 'usda' : Object.hasOwn(RECIPES, id) ? 'receta' : 'aprox';
}

/** De dónde salen las calorías de estos renglones, para mostrar; '' si ninguno es de la lista. */
export function sourceText(items) {
  const named = (kind) => [...new Set(items.filter((item) => sourceOf(item) === kind).map((item) => item.name.toLowerCase()))].join(', ');
  const [usda, recipe, rough] = [named('usda'), named('receta'), named('aprox')];
  return [
    (usda || recipe) && 'Calorías según USDA, la base de alimentos de Estados Unidos.',
    recipe && `Calculado con una receta típica: ${recipe}.`,
    rough && `Aproximado, sin fuente oficial: ${rough}.`,
  ].filter(Boolean).join(' ');
}

/** Platos de ejemplo: los usan los datos de prueba y el reconocimiento de fotos de prueba. */
export const PLATES = {
  Desayuno: [
    ['Café y tostadas con queso', ['cafeleche', 250], ['tostada', 60], ['untable', 25]],
    ['Avena con banana', ['avena', 45], ['leche', 200], ['banana', 100]],
    ['Yogur con granola y frutillas', ['yogur', 200], ['granola', 35], ['frutillas', 100]],
    ['Tostadas con palta y huevo', ['tostada', 60], ['palta', 50], ['huevo', 50], ['cafe', 200]],
    ['Café con leche y medialunas', ['cafeleche', 250], ['medialuna', 90]],
  ],
  Almuerzo: [
    ['Milanesa con ensalada', ['milanesa', 180], ['ensalada', 150], ['aceite', 10], ['pan', 30]],
    ['Fideos con tuco', ['fideos', 260], ['tuco', 100], ['queso', 20]],
    ['Ensalada con atún y arroz', ['atun', 100], ['arroz', 150], ['ensalada', 150], ['huevo', 50], ['aceite', 10]],
    ['Bife con puré', ['bife', 170], ['pure', 180], ['tomate', 100]],
    ['Empanadas y ensalada', ['empanada', 170], ['ensalada', 120], ['aceite', 5]],
    ['Guiso de lentejas', ['lentejas', 350], ['pan', 40], ['naranja', 160]],
    ['Merluza con papas al horno', ['merluza', 200], ['papa', 220], ['aceite', 10]],
  ],
  Merienda: [
    ['Café con leche y tostadas', ['cafeleche', 250], ['tostada', 45], ['mermelada', 20]],
    ['Yogur con granola', ['yogur', 170], ['granola', 30]],
    ['Fruta y mate', ['mate', 500], ['banana', 120], ['nueces', 15]],
    ['Mate con galletitas', ['mate', 500], ['galletitas', 30], ['untable', 25]],
  ],
  Cena: [
    ['Pollo con arroz y ensalada', ['pollo', 150], ['arroz', 150], ['ensalada', 100], ['aceite', 5]],
    ['Tarta de verdura', ['tarta', 240], ['ensalada', 120], ['aceite', 5]],
    ['Wok de pollo', ['wok', 380], ['arroz', 100]],
    ['Salmón con brócoli', ['salmon', 150], ['brocoli', 180], ['papa', 120]],
    ['Sopa y tortilla', ['sopa', 300], ['tortilla', 180], ['ensalada', 100]],
    ['Pizza', ['pizza', 240], ['cerveza', 330]],
    ['Hamburguesa con ensalada', ['hamburguesa', 110], ['pan', 60], ['queso', 25], ['ensalada', 120]],
  ],
  Colación: [
    ['Manzana y nueces', ['manzana', 170], ['nueces', 20]],
    ['Yogur', ['yogur', 170]],
    ['Banana', ['banana', 120]],
  ],
};
export function plateMeal([title, ...items], factor = 1) {
  return { title, items: items.map(([id, g]) => {
    const food = foodById(id);
    return itemOf(food, factor === 1 ? g : Math.max(food.step, Math.round(g * factor / 5) * 5));
  }) };
}

/** Productos inventados para probar el lector de códigos. */
export const PRODUCTS = [
  { code: '7790000000017', name: 'Yogur bebible de frutilla', k: 78, p: 2.9, c: 13, f: 1.6, g: 200, step: 50 },
  { code: '7790000000024', name: 'Barrita de cereal con maní', k: 420, p: 9, c: 64, f: 14, g: 25, step: 25 },
  { code: '7790000000031', name: 'Galletas de arroz', k: 385, p: 8, c: 82, f: 3, g: 20, step: 10 },
  { code: '7790000000048', name: 'Hummus', k: 210, p: 7, c: 15, f: 14, g: 40, step: 10 },
  { code: '7790000000055', name: 'Postre de chocolate', k: 130, p: 4, c: 21, f: 3.5, g: 95, step: 95 },
];

// ---------- Buscar y entender lo escrito ----------

export const plain = (text) => String(text ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9,.+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const LINK = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'a', 'al', 'con', 'en', 'y', 'un', 'una', 'unos', 'unas', 'plato', 'porcion', 'porciones', 'taza', 'tazas', 'vaso', 'vasos', 'rodaja', 'rodajas', 'feta', 'fetas']);
const stem = (word) => (word.length > 4 ? word.replace(/(es|s)$/, '') : word);
const wordsOf = (text) => plain(text).replace(/[.,+]/g, ' ').split(' ').filter((word) => word && !LINK.has(word)).map(stem);
const index = FOODS.map((food) => ({ food, name: wordsOf(food.name), extra: wordsOf(food.words) }));

/** Busca comidas por nombre, de la más parecida a la menos. */
export function searchFoods(text, limit = 8) {
  const words = wordsOf(text);
  if (!words.length) return [];
  return index
    .map(({ food, name, extra }) => {
      let score = 0;
      for (const word of words) {
        if (name.includes(word)) score += name[0] === word ? 5 : 4;
        else if (extra.includes(word)) score += 3;
        else if (word.length >= 3 && name.some((w) => w.startsWith(word))) score += 2;
        else if (word.length >= 3 && extra.some((w) => w.startsWith(word))) score += 1;
        else return null;
      }
      return { food, score: score / words.length - name.length * 0.1 };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ food }) => food);
}

const NUMBERS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, media: 0.5, medio: 0.5 };

/**
 * "2 huevos, 150 g de pollo con ensalada" -> { items, unknown }. Separa por comas, "con", "y" y "+"; primero prueba
 * cada parte entera, así "café con leche" y "sándwich de jamón y queso" no se parten.
 */
export function parseMeal(text) {
  const items = [];
  const unknown = [];
  const read = (chunk) => {
    let rest = chunk.trim();
    if (!rest) return true;
    let amount = null;
    let grams = null;
    const measured = /^(\d+(?:[.,]\d+)?)\s*(gramos|gramo|grs|gr|g|ml|cc)\b\s*(?:de\s+)?/.exec(rest);
    const counted = /^(\d+(?:[.,]\d+)?|un|una|dos|tres|cuatro|cinco|seis|media|medio)\s+/.exec(rest);
    if (measured) {
      grams = Number(measured[1].replace(',', '.'));
      rest = rest.slice(measured[0].length);
    } else if (counted) {
      amount = NUMBERS[counted[1]] ?? Number(counted[1].replace(',', '.'));
      rest = rest.slice(counted[0].length);
    }
    const [food] = searchFoods(rest, 1);
    if (!food) return false;
    items.push(itemOf(food, Math.min(2000, Math.max(1, Math.round(grams ?? food.unit * (amount ?? 1))))));
    return true;
  };
  for (const part of plain(text).split(/\s*[,+]\s*(?!\d)|\s*\+\s*/)) {
    if (!part) continue;
    const tokens = part.split(/\s+(con|y)\s+/);
    // De izquierda a derecha, el pedazo más largo que se entienda.
    let i = 0;
    while (i < tokens.length) {
      let done = false;
      for (let end = tokens.length; end > i && !done; end -= 2) {
        if (read(tokens.slice(i, end).join(' '))) {
          i = end + 1;
          done = true;
        }
      }
      if (!done) {
        unknown.push(tokens[i]);
        i += 2;
      }
    }
  }
  return { items, unknown };
}

/** El nombre de una comida a partir de lo que tiene: "Pollo a la plancha, arroz blanco y ensalada". */
export function titleOf(items) {
  const names = items.filter((item) => item.id !== 'aceite').map((item) => item.name);
  if (!names.length) return items[0]?.name ?? 'Comida';
  const lower = names.map((name, i) => (i ? name.charAt(0).toLowerCase() + name.slice(1) : name));
  if (lower.length > 3) return `${lower.slice(0, 3).join(', ')} y más`;
  return lower.length === 1 ? lower[0] : `${lower.slice(0, -1).join(', ')} y ${lower.at(-1)}`;
}
