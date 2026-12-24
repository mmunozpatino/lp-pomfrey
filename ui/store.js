// Lo que se guarda en el dispositivo (localStorage): perfil, objetivos y lo que la persona anota, cambia o borra. Los datos
// de prueba no se guardan: salen de demo.js, y acá solo van los cambios encima (null = borrado). Con una cuenta no hay
// datos de prueba: lo que se leyó de Health Connect y, encima, lo que carga la persona.

import { DEFAULT_GOALS, DEFAULT_PROFILE, addDays, changeGoals, dayKey, goalStatus, goalsAt, goalsFor, atMinutes } from './health.js';
import { cleanHome, originalHome, restoreFood, sameHome, withoutFood } from './home.js';
import { SCENES, dayUntil, emptyDay, fullDay, historyStart, perfectDay } from './demo.js';

const LISTS = ['meals', 'workouts', 'weights'];

const fresh = () => ({
  profile: { ...DEFAULT_PROFILE },
  goalLog: [{ from: '2000-01-01', ...DEFAULT_GOALS, strength: null }],
  changes: { meals: {}, workouts: {}, weights: {} },
  scene: 'ahora',
  photoTurn: 0,
  // Si registra comidas. En false no se ve nada de comida, pero lo cargado sigue en `changes`.
  food: true,
  // Cómo ordenó Hoy: [{ id, size, style? }]. null = como viene de fábrica.
  home: null,
});

export function createStore(storage, clock = () => new Date(), { key: KEY = 'lp-pomfrey:datos-v1', demo = true } = {}) {
  let state = fresh();
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (saved && Array.isArray(saved.goalLog) && saved.goalLog.length) {
      state = { ...state, ...saved, changes: { ...state.changes, ...saved.changes } };
      state.home = cleanHome(state.home);
      state.food = state.food !== false;
      if (!demo || !SCENES[state.scene]) state.scene = 'ahora';
    }
  } catch {
    // Datos rotos: se empieza de nuevo.
  }
  // Lo que se leyó de Health Connect y de Garmin (lo guardan aparte health-sync.js y garmin-sync.js; los junta real.js).
  let real = {};
  let cache = new Map();
  let cacheStamp = '';
  const listeners = new Set();

  /** Un día con todo, también las comidas que no se muestran. Cada vez que cambian los datos o la hora se arma de nuevo. */
  function wholeDay(key) {
    const stamp = store.now();
    if (stamp !== cacheStamp) {
      cache = new Map();
      cacheStamp = stamp;
    }
    if (cache.has(key)) return cache.get(key);
    const today = store.today();
    let day;
    if (key > today || key < store.firstDay()) day = emptyDay();
    else if (!demo) day = { ...emptyDay(), ...real[key] };
    else if (state.scene === 'vacio') day = emptyDay();
    else if (key < today) day = fullDay(key);
    else day = state.scene === 'redondo' ? perfectDay(key, goalsAt(state.goalLog, key)) : dayUntil(key, store.minutes());
    const merged = { ...day };
    for (const list of LISTS) {
      const changes = state.changes[list];
      merged[list] = [
        ...day[list].filter((entry) => !(entry.id in changes) && !(entry.twin in changes)),
        ...Object.values(changes).filter((entry) => entry?.at.startsWith(key)),
      ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    }
    cache.set(key, merged);
    return merged;
  }

  function commit(patch) {
    const before = state;
    state = { ...state, ...patch };
    cache = new Map();
    try {
      storage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Sin lugar (muchas fotos): vuelve atrás, para no mostrar como guardado algo que se va a perder.
      state = before;
      throw new Error('No hay más lugar para guardar en este dispositivo.');
    }
    listeners.forEach((listener) => listener());
  }

  const store = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get state() { return state; },
    /** Datos inventados, para probar. */
    demo,
    /** Si edad, altura y demás son de verdad: en una cuenta nueva todavía no se sabe. */
    get hasProfile() { return demo || Boolean(state.profileSaved); },
    today: () => dayKey(clock()),
    /** Minutos desde las 0:00, según el momento elegido. */
    minutes() {
      const date = clock();
      return SCENES[state.scene].minutes ?? date.getHours() * 60 + date.getMinutes();
    },
    now: () => atMinutes(store.today(), store.minutes()),
    firstDay: () => historyStart(store.today()),

    /** Lo de un día: los datos de prueba con los cambios encima. */
    day(key) {
      const day = wholeDay(key);
      return state.food ? day : { ...day, meals: [] };
    },
    /** Cambia los datos leídos: { clave: { steps, sleep, workouts, weights, body } }. */
    setReal(days) {
      real = days;
      cache = new Map();
      listeners.forEach((listener) => listener());
    },
    phase(key) {
      if (key !== store.today()) return 'past';
      return store.minutes() >= 21 * 60 ? 'closing' : 'open';
    },
    goals: (key = store.today()) => goalsAt(state.goalLog, key),
    status: (key) => goalStatus(store.day(key), store.goals(key), store.phase(key), state.food),
    /** Si registra comidas: si no, no hay comidas, ni calorías comidas, ni ese objetivo en ningún día. */
    get tracksFood() { return state.food; },
    /** Cuántos objetivos hay para cumplir por día: 4, o 3 sin comidas. */
    get goalCount() { return goalsFor(state.food).length; },

    /** Los pesos hasta hoy, del más nuevo al más viejo. */
    weights(days = 366) {
      const found = [];
      for (let key = store.today(), i = 0; i < days; i += 1, key = addDays(key, -1)) found.push(...store.day(key).weights.toReversed());
      return found;
    },
    /** El último ejercicio, o null. */
    lastWorkout() {
      for (let key = store.today(), i = 0; i < 60; i += 1, key = addDays(key, -1)) {
        const { workouts } = store.day(key);
        if (workouts.length) return { key, workout: workouts.at(-1), more: workouts.length - 1 };
      }
      return null;
    },
    find(list, id) {
      if (id in state.changes[list]) return state.changes[list][id];
      const key = /^d-(\d{4}-\d{2}-\d{2})/.exec(id)?.[1];
      return key ? wholeDay(key)[list].find((entry) => entry.id === id) ?? null : null;
    },

    /** Agrega o cambia (mismo id) una comida, un ejercicio o un peso. Devuelve cómo deshacerlo. */
    put(list, entry) {
      const saved = { ...entry, id: entry.id ?? `m-${clock().getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}` };
      return store.change(list, saved.id, saved);
    },
    remove: (list, id) => store.change(list, id, null),
    change(list, id, value) {
      const had = id in state.changes[list];
      const before = state.changes[list][id];
      commit({ changes: { ...state.changes, [list]: { ...state.changes[list], [id]: value } } });
      return () => {
        const next = { ...state.changes[list] };
        if (had) next[id] = before;
        else delete next[id];
        commit({ changes: { ...state.changes, [list]: next } });
      };
    },
    /** Los objetivos cambian desde hoy: los días anteriores se siguen midiendo con los que tenían. */
    setGoals(patch) {
      const before = state.goalLog;
      commit({ goalLog: changeGoals(state.goalLog, store.today(), patch) });
      return () => commit({ goalLog: before });
    },
    /** Lo que se ve en Hoy, en orden, y cómo viene de fábrica. Sin registrar comidas, sin las calorías (que no pierden su lugar). */
    home: () => (state.home && !state.food ? withoutFood(state.home) : state.home) ?? store.factoryHome(),
    factoryHome: () => (state.food ? originalHome(store.goals().strength) : withoutFood(originalHome(store.goals().strength))),
    setHome(items) {
      if (sameHome(items, store.factoryHome())) return commit({ home: null });
      const before = state.home ?? originalHome(store.goals().strength);
      return commit({ home: cleanHome(state.food ? items : restoreFood(before, withoutFood(items))) });
    },
    setProfile: (patch) => commit({ profile: { ...state.profile, ...patch }, profileSaved: true }),
    /** Registrar comidas o no. No borra nada: al volver a activarlo está todo. */
    setTracksFood: (on) => commit({ food: Boolean(on) }),
    setScene: (scene) => commit({ scene }),
    nextPhoto() {
      const turn = state.photoTurn;
      commit({ photoTurn: turn + 1 });
      return turn;
    },
    reset() {
      const before = state;
      commit(fresh());
      return () => commit(before);
    },
  };
  return store;
}
