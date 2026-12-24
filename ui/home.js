// Cómo está armada la pantalla Hoy: una sola lista en orden, cada dato con su tamaño. Lo que no está en la lista, está
// oculto. Sin pantalla ni almacenamiento.

/** Todo lo que se puede poner en Hoy. */
export const HOME_ITEMS = {
  ultimo: 'Último ejercicio', sueno: 'Sueño', pasos: 'Pasos', calorias: 'Calorías', ejercicio: 'Minutos de ejercicio', peso: 'Peso',
  battery: 'Body Battery', estres: 'Estrés', reposo: 'Pulsaciones en reposo', variabilidad: 'Variabilidad del pulso', oxigeno: 'Oxígeno', agua: 'Agua',
  fuerza: 'Fuerza de la semana',
};
/** Grande: todo el ancho, con su gráfico. Cuadrado: el número y el objetivo. Chico: solo el número. */
export const SIZES = { big: 'Grande', square: 'Cuadrado', small: 'Chico' };

/** Cómo se dibuja un dato Grande o Cuadrado. Barras es el de fábrica y no se guarda; en Chico siempre es solo el número. */
export const STYLES = { bars: 'Barras', number: 'Número', ring: 'Círculo' };
export const styleOf = (item) => item.style ?? 'bars';
const withStyle = (item, style) => ({ id: item.id, size: item.size, ...(style !== 'bars' && Object.hasOwn(STYLES, style) ? { style } : {}) });

const list = (text) => text.split(' ').map((part) => { const [id, size] = part.split(':'); return { id, size }; });
/** El orden de fábrica. La fuerza está solo si tiene objetivo. */
export const originalHome = (strength) => list(`ultimo:big sueno:big pasos:square calorias:square ejercicio:square peso:square battery:small estres:small reposo:small variabilidad:small oxigeno:small agua:small${strength ? ' fuerza:square' : ''}`);

/** Lo guardado, sin nada que esta versión no conozca ni repetidos. null si no sirve. */
export function cleanHome(saved) {
  if (!Array.isArray(saved)) return null;
  const seen = new Set();
  return saved.filter((item) => item && Object.hasOwn(HOME_ITEMS, item.id) && Object.hasOwn(SIZES, item.size) && !seen.has(item.id) && seen.add(item.id)).map((item) => withStyle(item, item.style));
}
export const sameHome = (a, b) => a.length === b.length && a.every((item, i) => item.id === b[i].id && item.size === b[i].size && styleOf(item) === styleOf(b[i]));

/**
 * Los renglones de la pantalla: los chicos seguidos comparten una tarjeta, los cuadrados van de a dos y el que queda solo
 * se estira. -> [{ type: 'big' | 'square' | 'wide' | 'small', items }]
 */
export function homeBlocks(items) {
  const blocks = [];
  for (let i = 0; i < items.length; i += 1) {
    const { size } = items[i];
    if (size === 'big') blocks.push({ type: 'big', items: [items[i]] });
    else if (size === 'small') {
      const last = blocks.at(-1);
      if (last?.type === 'small') last.items.push(items[i]);
      else blocks.push({ type: 'small', items: [items[i]] });
    } else if (items[i + 1]?.size === 'square') {
      blocks.push({ type: 'square', items: [items[i], items[i + 1]] });
      i += 1;
    } else blocks.push({ type: 'wide', items: [items[i]] });
  }
  return blocks;
}

export function moveItem(items, id, to) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return items;
  const rest = items.filter((entry) => entry !== item);
  rest.splice(Math.min(rest.length, Math.max(0, to)), 0, item);
  return rest;
}
export const resizeItem = (items, id, size) => items.map((item) => (item.id === id ? { ...item, size } : item));
export const restyleItem = (items, id, style) => items.map((item) => (item.id === id ? withStyle(item, style) : item));
export const hideItem = (items, id) => items.filter((item) => item.id !== id);
export const addItem = (items, id, size = 'square') => [...hideItem(items, id), { id, size }];
export const hiddenItems = (items, food = true) => Object.keys(HOME_ITEMS).filter((id) => (food || id !== FOOD) && !items.some((item) => item.id === id));

/** Lo de comida, que no se ve si no se registran comidas. */
const FOOD = 'calorias';
export const withoutFood = (items) => hideItem(items, FOOD);
/** Lo que se ordenó sin ver las calorías, con ellas de vuelta en su lugar: después del mismo dato que antes. */
export function restoreFood(before, items) {
  const at = before.findIndex((item) => item.id === FOOD);
  if (at < 0) return items;
  const previous = before.slice(0, at).findLast((item) => items.some((entry) => entry.id === item.id));
  const next = [...items];
  next.splice(previous ? items.findIndex((item) => item.id === previous.id) + 1 : 0, 0, before[at]);
  return next;
}
