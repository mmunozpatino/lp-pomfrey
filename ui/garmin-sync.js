// Garmin Connect en la app: probar la clave, leer por tramos y guardar lo leído en el dispositivo (aparte por cuenta). La
// clave la guarda cifrada LpGarminPlugin.kt; acá no queda. La conversión está en garmin.js.
import { store } from './app-store.js';
import { session } from './auth.js';
import { garminDays } from './garmin.js';
import { mergeDays, readPlan } from './health-connect.js';
import { showReal } from './real.js';

const uid = session.mode === 'account' ? session.user.uid : null;
const KEY = uid && `lp-pomfrey:garmin:${uid}`;
const native = () => Boolean(window.Capacitor?.isNativePlatform?.());
const call = (method, options = {}) => window.Capacitor.nativePromise('LpGarmin', method, { uid, ...options });
// Al sumar un dato nuevo de Garmin, subir este número: vuelve a leer todo una vez, sin borrar lo que ya se ve.
const VERSION = 2;
const fresh = () => ({ version: VERSION, connected: false, days: {}, done: null, last: null, at: null });

let saved = fresh();
let running = null;
let problem = null;
const listeners = new Set();
const changed = () => listeners.forEach((listener) => listener());

function save() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Sin lugar: se ve igual, y la próxima vez se vuelve a leer.
  }
}

export const garmin = {
  get possible() { return Boolean(uid) && native(); },
  get connected() { return saved.connected; },
  get reading() { return Boolean(running); },
  /** { code, text } o null. code 'key': hay que pegar una clave nueva. */
  get problem() { return problem; },
  get days() { return saved.days; },
  get at() { return saved.at; },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

const ask = async (kind, from, to, start = 0) => {
  const { body } = await call('read', { kind, from, to, start });
  return body ? JSON.parse(body) : null;
};
async function readPart(from, to) {
  const raw = { days: await ask('days', from, to), sleep: await ask('sleep', from, to), hrv: await ask('hrv', from, to), weights: await ask('weights', from, to), workouts: [] };
  for (let page = []; ; ) {
    page = await ask('workouts', from, to, raw.workouts.length) ?? [];
    raw.workouts.push(...page);
    if (page.length < 99) return raw;
  }
}

async function readAll() {
  const today = store.today();
  const before = saved.last;
  for (const [from, to] of readPlan(saved, today, store.firstDay())) {
    const raw = await readPart(from, to);
    if (!saved.connected) return; // Se desconectó mientras leía.
    saved = { ...saved, days: mergeDays(saved.days, garminDays(raw, from, to), from, to), done: saved.done && saved.done < from ? saved.done : from, last: !before || from <= before ? today : before, at: Date.now() };
    save();
    showReal('garmin', saved.days);
    changed();
  }
}

const TEXTS = {
  key: 'Garmin ya no acepta tu clave: venció o la borraste. Creá otra y pegala acá.',
  limit: 'Garmin pidió una pausa. Lo que falta se lee la próxima vez que abras la app.',
};
/** Lee lo nuevo. Sin `now`, no más de una vez cada 5 minutos (Garmin limita cuánto se consulta, sin decir cuánto). */
export function syncGarmin({ now = false } = {}) {
  if (!garmin.possible || !saved.connected) return Promise.resolve();
  if (running) return running;
  if (!now && (problem?.code === 'key' || (saved.at && Date.now() - saved.at < 5 * 60000))) return Promise.resolve();
  problem = null;
  running = readAll().catch((error) => {
    problem = { code: error.code ?? 'error', text: TEXTS[error.code] ?? (error instanceof SyntaxError ? 'Garmin respondió algo que no se entiende.' : error.message) };
  }).finally(() => {
    running = null;
    changed();
  });
  changed();
  return running;
}

export async function startGarmin() {
  if (!KEY) return;
  try {
    const found = JSON.parse(window.localStorage.getItem(KEY));
    if (found?.days && typeof found.days === 'object') saved = { ...fresh(), ...found, ...(found.version !== VERSION && { version: VERSION, done: null, last: null, at: null }) };
  } catch {
    // Datos rotos: se vuelven a leer.
  }
  if (!saved.connected) return;
  showReal('garmin', saved.days);
  await syncGarmin();
}

/** Prueba la clave y, si Garmin la acepta, empieza a leer. Si no, falla con el motivo y no cambia nada. */
export async function connectGarmin(key) {
  await running;
  await call('connect', { key });
  problem = null;
  saved = { ...saved, connected: true, done: null, last: null };
  save();
  syncGarmin({ now: true });
}

/** Borra la clave y lo leído. */
export async function disconnectGarmin() {
  await call('disconnect');
  saved = fresh();
  problem = null;
  window.localStorage.removeItem(KEY);
  showReal('garmin', {});
  changed();
}

export const openKeyPage = () => call('openKeyPage');
