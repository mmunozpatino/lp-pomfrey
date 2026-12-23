// De los registros de Health Connect (los lee LpHealthPlugin.kt) a los días de la app, sin pantalla: elegir uno cuando el
// mismo dato llega de dos apps, armar la noche y juntar el peso con la grasa, la masa magra y el hueso.

import { addDays, daysBetween } from './health.js';

const MIN = 60000;
const round1 = (n) => Math.round(n * 10) / 10;

// ---------- Sueño ----------

// Los números de SleepSessionRecord. Lo que no dice la etapa cuenta como dormido, igual que en Health Connect.
const STAGE = { 1: 'awake', 3: 'awake', 7: 'awake', 4: 'light', 5: 'deep', 6: 'rem' };

/** Las etapas seguidas, en minutos enteros que suman justo de principio a fin. */
function stagesOf(sessions) {
  const start = sessions[0].startMs;
  const parts = [];
  let at = start;
  const push = (type, until) => {
    if (until <= at) return;
    if (parts.at(-1)?.[0] === type) parts.at(-1)[1] = until;
    else parts.push([type, until]);
    at = until;
  };
  for (const session of sessions) {
    push('awake', session.startMs); // Entre dos sesiones de la misma noche, despierta.
    for (const [type, from, to] of session.stages.toSorted((a, b) => a[1] - b[1])) {
      push('asleep', Math.min(from, session.endMs));
      push(STAGE[type] ?? 'asleep', Math.min(to, session.endMs));
    }
    push('asleep', session.endMs);
  }
  let before = 0;
  const stages = [];
  for (const [type, until] of parts) {
    const total = Math.round((until - start) / MIN);
    if (total > before) {
      if (stages.at(-1)?.[0] === type) stages.at(-1)[1] += total - before;
      else stages.push([type, total - before]);
    }
    before = Math.max(before, total);
  }
  return stages;
}

/** La noche según una app: su sesión más larga, con las que estén a menos de dos horas. Las siestas no suman. */
function nightFrom(sessions) {
  const sorted = sessions.toSorted((a, b) => a.startMs - b.startMs);
  const main = sorted.toSorted((a, b) => (b.endMs - b.startMs) - (a.endMs - a.startMs))[0];
  const near = (gap) => gap >= 0 && gap <= 120 * MIN;
  const night = [main];
  for (const s of sorted.slice(sorted.indexOf(main) + 1)) if (near(s.startMs - night.at(-1).endMs)) night.push(s);
  for (const s of sorted.slice(0, sorted.indexOf(main)).reverse()) if (near(night[0].startMs - s.endMs)) night.unshift(s);
  const stages = stagesOf(night);
  const minutes = stages.reduce((sum, [type, m]) => sum + (type === 'awake' ? 0 : m), 0);
  return { start: night[0].start, end: night.at(-1).end, minutes, stages, app: main.app };
}
/** De todas las apps, la noche más completa: tener las etapas vale por tres horas más. */
function nightOf(sessions) {
  const score = (night) => night.minutes + (night.stages.some(([type]) => ['light', 'deep', 'rem'].includes(type)) ? 180 : 0);
  const apps = [...new Set(sessions.map((s) => s.app))];
  return apps.map((app) => nightFrom(sessions.filter((s) => s.app === app))).filter((night) => night.minutes).sort((a, b) => score(b) - score(a))[0] ?? null;
}

// ---------- Ejercicios ----------

const TYPES = {
  carrera: [56, 57], caminata: [79, 37], bici: [8, 9], fuerza: [70, 81, 13], movilidad: [83, 71, 48, 33], natacion: [73, 74],
};
const TYPE_OF = Object.fromEntries(Object.entries(TYPES).flatMap(([type, ids]) => ids.map((id) => [id, type])));
/** Los que no tienen su propio tipo, y los que se llaman distinto que su tipo. */
const NAMES = {
  2: 'Bádminton', 4: 'Béisbol', 5: 'Básquet', 9: 'Bici fija', 10: 'Entrenamiento', 11: 'Boxeo', 14: 'Críquet', 16: 'Baile', 25: 'Elíptico', 26: 'Clase', 27: 'Esgrima',
  28: 'Fútbol americano', 29: 'Fútbol australiano', 31: 'Frisbee', 32: 'Golf', 33: 'Respiración', 34: 'Gimnasia', 35: 'Handball', 36: 'HIIT', 37: 'Senderismo', 38: 'Hockey', 39: 'Patín sobre hielo',
  44: 'Artes marciales', 46: 'Remo en kayak', 47: 'Parapente', 48: 'Pilates', 50: 'Ráquetbol', 51: 'Escalada', 52: 'Hockey sobre patines', 53: 'Remo', 54: 'Remo en máquina', 55: 'Rugby', 57: 'Cinta',
  58: 'Navegación', 59: 'Buceo', 60: 'Patín', 61: 'Esquí', 62: 'Snowboard', 63: 'Raquetas de nieve', 64: 'Fútbol', 65: 'Sóftbol', 66: 'Squash', 68: 'Escaleras', 69: 'Escaladora', 71: 'Estiramiento',
  72: 'Surf', 75: 'Ping pong', 76: 'Tenis', 78: 'Vóley', 80: 'Waterpolo', 82: 'Silla de ruedas', 83: 'Yoga',
};

/** El recorrido en un cuadro de 100 x 60, sin deformarlo y con el norte arriba. */
export function routeOf(points) {
  if (!points || points.length < 2) return null;
  const shrink = Math.cos((points[0][0] * Math.PI) / 180);
  const flat = points.map(([lat, lon]) => [lon * shrink, -lat]);
  const [xs, ys] = [flat.map((p) => p[0]), flat.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (x1 - x0 < 1e-6 && y1 - y0 < 1e-6) return null;
  const scale = Math.min(84 / (x1 - x0 || 1e-9), 48 / (y1 - y0 || 1e-9));
  return flat.map(([x, y]) => [round1(50 + (x - (x0 + x1) / 2) * scale), round1(30 + (y - (y0 + y1) / 2) * scale)]);
}

function workoutOf(raw) {
  const min = Math.max(1, Math.round((raw.endMs - raw.startMs) / MIN));
  const type = TYPE_OF[raw.type] ?? 'otro';
  const km = raw.meters >= 50 ? Math.round(raw.meters / 10) / 100 : null;
  const hr = (raw.hr ?? []).filter((beat) => beat > 0);
  const kcal = raw.activeKcal || raw.totalKcal;
  const splits = (raw.laps ?? []).filter(([meters, ms]) => meters >= 100 && ms > 0).map(([meters, ms]) => [Math.round(meters / 10) / 100, ms / MIN / (meters / 1000)]);
  return {
    id: `d-${raw.at.slice(0, 10)}-hc-${raw.id}`, type, name: NAMES[raw.type] ?? null, at: raw.at, min, km,
    hr: hr.length > 2 ? hr : null, hrAvg: raw.hrAvg ?? null, hrMax: raw.hrMax ?? null, zones: null, splits, kcal: kcal ? Math.round(kcal) : null,
    climb: raw.climb >= 1 ? Math.round(raw.climb) : null, cadence: ['carrera', 'caminata'].includes(type) && raw.steps ? Math.round(raw.steps / min) : null,
    route: routeOf(raw.route), source: 'hc', app: raw.app,
  };
}

/** Si dos apps anotaron el mismo ejercicio, queda el que tiene más detalle; a igual detalle, el más largo. */
function withoutRepeats(list) {
  const detail = (w) => (w.auto ? 0 : 2) + (w.hrAvg ? 2 : 0) + (w.meters ? 1 : 0) + (w.route ? 1 : 0);
  const kept = [];
  for (const w of list.toSorted((a, b) => detail(b) - detail(a) || (b.endMs - b.startMs) - (a.endMs - a.startMs))) {
    const repeated = kept.some((k) => {
      const shared = Math.min(k.endMs, w.endMs) - Math.max(k.startMs, w.startMs);
      return shared > 0 && shared >= Math.min(k.endMs - k.startMs, w.endMs - w.startMs) / 2;
    });
    if (!repeated) kept.push(w);
  }
  return kept.sort((a, b) => a.startMs - b.startMs);
}

// ---------- Peso ----------

function weightsOf(raw) {
  /** Lo más cercano a ese pesaje (hasta 10 minutos), mejor si es de la misma app. */
  const near = (list, weight) => (list ?? []).filter((m) => Math.abs(m.ms - weight.ms) <= 10 * MIN)
    .sort((a, b) => (b.app === weight.app) - (a.app === weight.app) || Math.abs(a.ms - weight.ms) - Math.abs(b.ms - weight.ms))[0]?.value ?? null;
  const all = raw.weights.map((w) => {
    const own = [raw.fat, raw.lean, raw.bone].filter((list) => list?.some((m) => m.app === w.app && Math.abs(m.ms - w.ms) <= 10 * MIN)).length;
    const fat = near(raw.fat, w);
    const lean = near(raw.lean, w) ?? (fat ? w.value * (1 - fat / 100) : null);
    const bone = near(raw.bone, w);
    return { ms: w.ms, own, entry: { id: `d-${w.at.slice(0, 10)}-hc-${w.id}`, at: w.at, kg: round1(w.value), fat: fat ? round1(fat) : null, lean: lean ? round1(lean) : null, bone: bone ? round1(bone) : null, source: 'hc', app: w.app } };
  });
  const kept = [];
  // El mismo pesaje copiado por otra app: queda el que trae la composición.
  for (const w of all.sort((a, b) => b.own - a.own || a.ms - b.ms)) {
    if (!kept.some((k) => Math.abs(k.ms - w.ms) <= 10 * MIN && Math.abs(k.entry.kg - w.entry.kg) <= 0.1)) kept.push(w);
  }
  return kept.sort((a, b) => a.ms - b.ms).map((w) => w.entry);
}

// ---------- Días ----------

/** Lo leído entre `from` y `to` -> { '2026-12-23': { steps, sleep, workouts, weights } }, solo los días con algo. */
export function daysOf(raw, from, to) {
  const days = {};
  const at = (key) => (key >= from && key <= to ? (days[key] ??= { steps: null, sleep: null, workouts: [], weights: [] }) : null);
  for (const { day, count, apps } of raw.steps) {
    const into = at(day);
    if (into) Object.assign(into, { steps: count, stepsApps: apps ?? [] });
  }
  const nights = raw.sleep.filter((s) => s.endMs > s.startMs);
  for (const key of new Set(nights.map((s) => s.end.slice(0, 10)))) {
    const sleep = nightOf(nights.filter((s) => s.end.startsWith(key)));
    if (sleep && at(key)) at(key).sleep = sleep;
  }
  for (const w of withoutRepeats(raw.workouts)) at(w.at.slice(0, 10))?.workouts.push(workoutOf(w));
  for (const w of weightsOf(raw)) at(w.at.slice(0, 10))?.weights.push(w);
  return days;
}

/** Los días guardados con el tramo recién leído en su lugar: lo que se borró en Health Connect también se va. */
export function mergeDays(saved, fresh, from, to) {
  return { ...Object.fromEntries(Object.entries(saved).filter(([key]) => key < from || key > to)), ...fresh };
}

const CHUNK = 30;
/**
 * Qué tramos leer, el más nuevo primero: lo reciente siempre (el reloj sincroniza tarde), y después para atrás hasta
 * `first` si todavía no se llegó. `done`: el día más viejo ya leído; `last`: el día de la última lectura.
 */
export function readPlan({ done = null, last = null }, today, first) {
  const parts = [];
  const recent = done ? Math.min(Math.max(14, daysBetween(last ?? today, today) + 3), daysBetween(first, today) + 1) : CHUNK;
  let from = addDays(today, 1 - recent);
  for (let to = today; to > addDays(today, -recent); to = addDays(to, -CHUNK)) parts.push([addDays(to, 1 - CHUNK) > from ? addDays(to, 1 - CHUNK) : from, to]);
  if (done && done < from) from = done;
  while (from > first) {
    const to = addDays(from, -1);
    from = addDays(from, -CHUNK) > first ? addDays(from, -CHUNK) : first;
    parts.push([from, to]);
  }
  return parts;
}

/** Qué llegó y de qué app, para Ajustes: [{ kind, count, last, apps }]. */
export function arrivals(days) {
  const found = { steps: [], sleep: [], stages: [], workout: [], heart: [], distance: [], route: [], weight: [], fat: [], bone: [] };
  for (const key of Object.keys(days).sort()) {
    const { steps, stepsApps, sleep, workouts, weights } = days[key];
    const add = (kind, yes, app) => { if (yes) found[kind].push([key, app]); };
    add('steps', steps != null, stepsApps);
    add('sleep', sleep, sleep?.app);
    add('stages', sleep?.stages.some(([type]) => ['light', 'deep', 'rem'].includes(type)), sleep?.app);
    for (const w of workouts) {
      add('workout', true, w.app);
      add('heart', w.hrAvg, w.app);
      add('distance', w.km, w.app);
      add('route', w.route, w.app);
    }
    for (const w of weights) {
      add('weight', true, w.app);
      add('fat', w.fat, w.app);
      add('bone', w.bone, w.app);
    }
  }
  return Object.entries(found).map(([kind, list]) => ({ kind, count: list.length, last: list.at(-1)?.[0] ?? null, apps: [...new Set(list.flatMap(([, app]) => app).filter(Boolean))] }));
}
