// Los pedidos de la pantalla de comidas a la parte nativa (LpFoodPlugin.kt): leer códigos, buscar productos y Gemini. La
// clave de Gemini la guarda cifrada el celular, aparte por cuenta; acá no queda.
import { session } from './auth.js';
import { MODELS, foodRequest, readFood } from './food-ai.js';
import { productOf } from './products.js';

const uid = session.user?.uid ?? 'prueba';
export const native = () => Boolean(window.Capacitor?.isNativePlatform?.());
const call = (method, options = {}) => window.Capacitor.nativePromise('LpFood', method, options);

let connected = false;
/** 'key' si Gemini dejó de aceptar la clave. */
let problem = null;
const listeners = new Set();
const set = (next, trouble = null) => {
  if (connected === next && problem === trouble) return;
  [connected, problem] = [next, trouble];
  listeners.forEach((listener) => listener());
};

export const gemini = {
  get possible() { return native(); },
  get connected() { return connected; },
  get problem() { return problem && { code: problem }; },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
export async function startGemini() {
  if (native()) set((await call('status', { uid })).ready);
}
export async function connectGemini(key) {
  await call('connect', { uid, key, model: MODELS[0] });
  set(true);
}
export async function disconnectGemini() {
  await call('disconnect', { uid });
  set(false);
}
export const openGeminiPage = () => call('openKeyPage');

/** Una foto (JPEG en base64) -> { title, items }. Si un modelo se quedó sin pedidos o no responde, prueba con el otro. */
export async function recognizeFood(image) {
  let failed;
  for (const model of MODELS) {
    try {
      const { body } = await call('ask', { uid, request: JSON.stringify(foodRequest(image, model)) });
      const found = readFood(JSON.parse(body));
      if (found) {
        set(true);
        return found;
      }
      failed = new Error('Gemini contestó algo que no se entiende.');
    } catch (error) {
      if (error.code === 'key') set(true, 'key');
      failed = error;
      if (!['limit', 'busy'].includes(error.code)) break;
    }
  }
  throw failed;
}

export const scanCode = async (image) => (await call('scan', { image })).code;
/** Un código -> { name, item }, o null si Open Food Facts no lo tiene. */
export async function findProduct(code) {
  const { body } = await call('product', { code });
  return body ? productOf(JSON.parse(body), code) : null;
}
