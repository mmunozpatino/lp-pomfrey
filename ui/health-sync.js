// Health Connect en la app: pedir permiso, leer por tramos y guardar lo leído en el dispositivo (aparte por cuenta), para
// abrir al instante. Solo con una cuenta: en modo de prueba no se lee nada. La conversión está en health-connect.js.
import { store } from './app-store.js';
import { session } from './auth.js';
import { daysOf, mergeDays, readPlan } from './health-connect.js';
import { showReal } from './real.js';

const KEY = session.mode === 'account' ? `lp-pomfrey:health-connect:${session.user.uid}` : null;
const native = () => Boolean(window.Capacitor?.isNativePlatform?.());
const call = (method, options = {}) => window.Capacitor.nativePromise('LpHealth', method, options);
const fresh = () => ({ connected: false, days: {}, apps: {}, done: null, last: null, at: null });

let saved = fresh();
let status = null;
let running = null;
let problem = '';
const listeners = new Set();
const changed = () => listeners.forEach((listener) => listener());

function save() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Sin lugar: se ve igual, y la próxima vez se vuelve a leer.
  }
}

export const health = {
  /** Si acá se puede conectar: la app instalada y con una cuenta. */
  get possible() { return Boolean(KEY) && native(); },
  get connected() { return saved.connected; },
  /** { state, granted, history, routes }, o null mientras no se sabe. */
  get status() { return status; },
  get reading() { return Boolean(running); },
  get problem() { return problem; },
  get days() { return saved.days; },
  /** Cuándo se leyó por última vez, en milisegundos. */
  get at() { return saved.at; },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
export const appName = (app) => saved.apps[app] ?? app;

async function readAll() {
  const today = store.today();
  const before = saved.last;
  for (const [from, to] of readPlan(saved, today, store.firstDay())) {
    const raw = await call('read', { from, to });
    // Se desconectó mientras leía.
    if (!saved.connected) return;
    saved = { ...saved, days: mergeDays(saved.days, daysOf(raw, from, to), from, to), apps: { ...saved.apps, ...raw.apps }, done: saved.done && saved.done < from ? saved.done : from,
      // Recién al llegar a lo ya leído: si se corta antes, la próxima vez no quedan días en el medio sin leer.
      last: !before || from <= before ? today : before, at: Date.now() };
    save();
    showReal('hc', saved.days);
    changed();
  }
}

/** Lee lo nuevo. Si ya está leyendo, espera a eso; sin `now`, no más de una vez por minuto. */
export function syncHealth({ now = false } = {}) {
  if (!health.possible || !saved.connected) return Promise.resolve();
  if (running) return running;
  if (!now && saved.at && Date.now() - saved.at < 60000) return Promise.resolve();
  problem = '';
  running = (async () => {
    status = await call('status');
    if (status.state === 'available' && status.granted.length) await readAll();
  })().catch((error) => {
    problem = error.code === 'limit' ? 'Health Connect pidió una pausa. Lo que falta se lee la próxima vez que abras la app.' : error.message;
  }).finally(() => {
    running = null;
    changed();
  });
  changed();
  return running;
}

export async function startHealth() {
  if (!KEY) return;
  try {
    const found = JSON.parse(window.localStorage.getItem(KEY));
    if (found?.days && typeof found.days === 'object') saved = { ...fresh(), ...found };
  } catch {
    // Datos rotos: se vuelven a leer.
  }
  if (saved.connected) showReal('hc', saved.days);
  if (!native()) return;
  if (saved.connected) await syncHealth({ now: true });
  else {
    status = await call('status');
    changed();
  }
}

/** Pide los permisos y lee todo desde el principio (con permisos nuevos puede haber datos viejos nuevos). */
export async function connectHealth() {
  await running;
  status = await call('connect');
  if (status.state === 'available' && status.granted.length) {
    saved = { ...saved, connected: true, done: null, last: null };
    save();
    syncHealth({ now: true });
  }
  changed();
  return status;
}

/** Deja de leer y borra de la app lo leído. Lo cargado a mano queda. */
export function disconnectHealth() {
  saved = fresh();
  problem = '';
  window.localStorage.removeItem(KEY);
  showReal('hc', {});
  changed();
}

export const openHealthSettings = () => call('openSettings');
