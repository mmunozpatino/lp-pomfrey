// De las respuestas de Garmin Connect (las pide LpGarminPlugin.kt) a los días de la app, y cómo se juntan con lo que llegó
// por Health Connect. Sin pantalla.

const MIN = 60000;
const round1 = (n) => Math.round(n * 10) / 10;
const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const positive = (value) => (number(value) > 0 ? value : null);
const whole = (value) => (positive(value) ? Math.round(value) : null);
const isDay = (key) => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key);

/** Garmin manda la hora local como milisegundos (que se leen como si fueran UTC) o como texto. -> '2026-12-23T08:30' */
function localTime(value) {
  if (number(value)) return new Date(value).toISOString().slice(0, 16);
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value) ? value.slice(0, 16).replace(' ', 'T') : null;
}
/** Un instante, en la hora de este celular. */
function instantTime(ms) {
  const date = new Date(ms);
  return new Date(ms - date.getTimezoneOffset() * MIN).toISOString().slice(0, 16);
}
const minuteOf = (at) => Date.parse(`${at}Z`) / MIN;

// ---------- Ejercicios ----------

// El tipo de Garmin -> [el de la app, su nombre si es distinto]
const TYPES = {
  running: ['carrera'], trail_running: ['carrera'], track_running: ['carrera'], street_running: ['carrera'], ultra_run: ['carrera'], virtual_run: ['carrera', 'Cinta'], treadmill_running: ['carrera', 'Cinta'], indoor_running: ['carrera', 'Cinta'],
  walking: ['caminata'], casual_walking: ['caminata'], speed_walking: ['caminata'], indoor_walking: ['caminata'], hiking: ['caminata', 'Senderismo'], mountaineering: ['otro', 'Montañismo'],
  cycling: ['bici'], road_biking: ['bici'], mountain_biking: ['bici'], gravel_cycling: ['bici'], cyclocross: ['bici'], track_cycling: ['bici'], bmx: ['bici'], e_bike_fitness: ['bici'], e_bike_mountain: ['bici'], indoor_cycling: ['bici', 'Bici fija'], virtual_ride: ['bici', 'Bici fija'],
  strength_training: ['fuerza'], pilates: ['movilidad', 'Pilates'], yoga: ['movilidad', 'Yoga'], mobility: ['movilidad'], breathwork: ['otro', 'Respiración'], meditation: ['otro', 'Meditación'],
  swimming: ['natacion'], lap_swimming: ['natacion'], open_water_swimming: ['natacion'], hiit: ['otro', 'HIIT'], indoor_cardio: ['otro', 'Cardio'], cardio: ['otro', 'Cardio'], elliptical: ['otro', 'Elíptico'],
  stair_climbing: ['otro', 'Escaleras'], floor_climbing: ['otro', 'Escaleras'], rowing: ['otro', 'Remo'], indoor_rowing: ['otro', 'Remo en máquina'], kayaking: ['otro', 'Kayak'], stand_up_paddleboarding: ['otro', 'Paddle surf'],
  bouldering: ['otro', 'Escalada'], rock_climbing: ['otro', 'Escalada'], indoor_climbing: ['otro', 'Escalada'], dance: ['otro', 'Baile'], golf: ['otro', 'Golf'], tennis: ['otro', 'Tenis'], padel: ['otro', 'Pádel'], table_tennis: ['otro', 'Ping pong'], squash: ['otro', 'Squash'],
  badminton: ['otro', 'Bádminton'], basketball: ['otro', 'Básquet'], soccer: ['otro', 'Fútbol'], volleyball: ['otro', 'Vóley'], boxing: ['otro', 'Boxeo'], inline_skating: ['otro', 'Patín'], surfing: ['otro', 'Surf'], resort_skiing: ['otro', 'Esquí'], resort_snowboarding: ['otro', 'Snowboard'],
};

function workoutOf(raw) {
  const at = localTime(raw.startTimeLocal);
  const seconds = positive(raw.duration) ?? positive(raw.elapsedDuration);
  if (!at || !seconds || raw.activityId == null) return null;
  const key = String(raw.activityType?.typeKey ?? '').replace(/_v\d+$/, '');
  const [type, name = null] = TYPES[key] ?? ['otro', typeof raw.activityName === 'string' && raw.activityName.trim() ? raw.activityName.trim() : null];
  const zones = [1, 2, 3, 4, 5].map((n) => Math.round((positive(raw[`hrTimeInZone_${n}`]) ?? 0) / 60));
  return {
    id: `d-${at.slice(0, 10)}-g-${raw.activityId}`, type, name, at, min: Math.max(1, Math.round(seconds / 60)),
    // Cuánto pasó en total, con las pausas: para saber si es el mismo que llegó por otro lado.
    span: Math.max(1, Math.round((positive(raw.elapsedDuration) ?? seconds) / 60)),
    km: raw.distance >= 50 ? Math.round(raw.distance / 10) / 100 : null, hr: null, hrAvg: whole(raw.averageHR), hrMax: whole(raw.maxHR), zones: zones.some(Boolean) ? zones : null, splits: [],
    kcal: whole(raw.calories), climb: raw.elevationGain >= 1 ? Math.round(raw.elevationGain) : null,
    cadence: ['carrera', 'caminata'].includes(type) ? whole(raw.averageRunningCadenceInStepsPerMinute) : null, route: null, source: 'garmin',
  };
}

// ---------- Sueño y peso ----------

const LEVELS = { EXCELLENT: 'great', GOOD: 'good', FAIR: 'fair', POOR: 'poor' };
/**
 * Qué influyó en el puntaje: [{ type, value, level, ideal: [desde, hasta], times }], en minutos (el estrés, de 0 a 100; el ideal de
 * despierta, en veces). Lo que Garmin no manda, no está. null si no hay ninguna calificación ni rango.
 */
function factorsOf(raw, minutes) {
  const scores = raw.sleepScores ?? {};
  const inMinutes = (seconds) => (number(seconds) != null ? Math.round(seconds / 60) : null);
  const factor = (type, value, item, ideal, extra = {}) => {
    if (value == null) return null;
    const [from, to] = [ideal(item?.optimalStart, 'start'), ideal(item?.optimalEnd, 'end')];
    const level = LEVELS[item?.qualifierKey];
    return { type, value, ...(level && { level }), ...(from != null && to > 0 && to >= from && { ideal: [from, to] }), ...extra };
  };
  const stage = (type, seconds, item) => factor(type, inMinutes(seconds), item, (share, side) =>
    inMinutes(side === 'start' ? item?.idealStartInSeconds : item?.idealEndInSeconds) ?? (number(share) != null ? Math.round((minutes * share) / 100) : null));
  const times = number(raw.awakeCount);
  const stress = number(raw.avgSleepStress);
  const found = [
    factor('duration', minutes, scores.totalDuration, inMinutes),
    factor('stress', stress != null && stress >= 0 ? Math.round(stress) : null, scores.stress, number),
    stage('deep', raw.deepSleepSeconds, scores.deepPercentage),
    stage('light', raw.lightSleepSeconds, scores.lightPercentage),
    stage('rem', raw.remSleepSeconds, scores.remPercentage),
    factor('awake', inMinutes(raw.awakeSleepSeconds), scores.awakeCount, number, times != null ? { times } : {}),
  ].filter(Boolean);
  return found.some((f) => f.level || f.ideal) ? found : null;
}

function sleepOf(raw) {
  const [start, end] = [localTime(raw.sleepStartTimestampLocal), localTime(raw.sleepEndTimestampLocal)];
  const minutes = Math.round((positive(raw.sleepTimeSeconds) ?? 0) / 60);
  if (!start || !end || !minutes) return null;
  const stages = [['deep', raw.deepSleepSeconds], ['light', raw.lightSleepSeconds], ['rem', raw.remSleepSeconds]].map(([type, s]) => [type, Math.round((positive(s) ?? 0) / 60)]).filter(([, m]) => m);
  const awake = Math.round((positive(raw.awakeSleepSeconds) ?? 0) / 60);
  const factors = factorsOf(raw, minutes);
  // `loose`: se sabe cuánto hubo de cada etapa, pero no a qué hora.
  return { start, end, minutes, stages: [...(stages.length ? stages : [['asleep', minutes]]), ...(awake ? [['awake', awake]] : [])], loose: true, score: whole(raw.sleepScores?.overall?.value), ...(factors && { factors }), source: 'garmin' };
}

/** Los pesos vienen en gramos, aunque la documentación diga kilos: nadie pesa mil kilos. */
const kilos = (value) => (positive(value) ? round1(value > 1000 ? value / 1000 : value) : null);
function weightOf(raw) {
  const instant = number(raw.timestampGMT);
  const at = instant ? instantTime(instant) : localTime(raw.date);
  const kg = kilos(raw.weight);
  if (!at || !kg) return null;
  const fat = positive(raw.bodyFat) ? round1(raw.bodyFat) : null;
  return { id: `d-${at.slice(0, 10)}-g-${raw.samplePk ?? instant ?? raw.date}`, at, kg, fat, lean: fat ? round1(kg * (1 - fat / 100)) : null, bone: kilos(raw.boneMass), source: 'garmin' };
}

// ---------- Días ----------

const HRV = { BALANCED: 'equilibrada', UNBALANCED: 'despareja', LOW: 'baja', POOR: 'muy baja' };

/**
 * Lo leído entre `from` y `to` -> { '2026-12-23': { steps, sleep, workouts, weights, body } }, solo los días con algo.
 * raw: { days, sleep, hrv, workouts, weights }, cada uno como lo manda Garmin, o null si no tiene nada.
 */
export function garminDays(raw, from, to) {
  const found = {};
  const at = (key) => (isDay(key) && key >= from && key <= to ? (found[key] ??= { steps: null, sleep: null, workouts: [], weights: [], body: null }) : null);
  const add = (key, body) => {
    const known = Object.fromEntries(Object.entries(body).filter(([, value]) => value != null));
    if (Object.keys(known).length && at(key)) at(key).body = { ...at(key).body, ...known };
  };
  const list = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
  for (const day of list(raw.days?.data)) {
    const steps = number(day.movement?.steps?.value ?? day.movement?.steps?.total);
    if (steps != null && steps >= 0 && at(day.calendarDate)) at(day.calendarDate).steps = Math.round(steps);
    const [battery, water] = [day.bodyBattery ?? {}, day.hydration ?? {}];
    add(day.calendarDate, {
      rest: whole(day.heartRate?.restingValue), stress: whole(day.stress?.avgLevel), spo2: whole(day.pulseOx?.avgValue),
      battery: whole(battery.latestValue), charged: whole(battery.chargedValue), drained: whole(battery.drainedValue),
      water: whole(water.consumedInFractionalMl), waterGoal: positive(water.consumedInFractionalMl) && whole(water.goalInFractionalMl ?? water.goalInMl),
    });
  }
  for (const day of list(raw.hrv?.hrvSummaries)) add(day.calendarDate, { hrv: whole(day.lastNightAvg), hrvStatus: whole(day.lastNightAvg) && HRV[day.status] });
  for (const night of list(raw.sleep)) {
    const sleep = sleepOf(night);
    if (sleep && at(night.calendarDate)) at(night.calendarDate).sleep = sleep;
  }
  for (const activity of list(raw.workouts)) {
    // Las partes de un ejercicio múltiple ya están en el que las junta.
    const workout = activity.parentId ? null : workoutOf(activity);
    if (workout) at(workout.at.slice(0, 10))?.workouts.push(workout);
  }
  for (const entry of list(raw.weights)) {
    const weight = weightOf(entry);
    if (weight) at(weight.at.slice(0, 10))?.weights.push(weight);
  }
  for (const day of Object.values(found)) for (const entries of [day.workouts, day.weights]) entries.sort((a, b) => (a.at < b.at ? -1 : 1));
  return found;
}

// ---------- Junto con Health Connect ----------

/** La noche de Health Connect tiene la hora de cada etapa; Garmin, el puntaje. */
function joinSleep(hc, garmin) {
  if (!hc || !garmin) return hc ?? garmin ?? null;
  const staged = hc.stages.some(([type]) => ['light', 'deep', 'rem'].includes(type));
  const same = Math.min(minuteOf(hc.end), minuteOf(garmin.end)) - Math.max(minuteOf(hc.start), minuteOf(garmin.start)) >= garmin.minutes / 2;
  if (!same) return hc.minutes >= garmin.minutes ? hc : garmin;
  return staged ? { ...hc, score: garmin.score, ...(garmin.factors && { factors: garmin.factors }) } : garmin;
}

function joinWorkouts(hc, garmin) {
  const left = [...garmin];
  const joined = hc.map((w) => {
    const [start, end] = [minuteOf(w.at), minuteOf(w.at) + w.min];
    const i = left.findIndex((g) => {
      const from = minuteOf(g.at);
      return Math.min(end, from + g.span) - Math.max(start, from) >= Math.min(w.min, g.span) / 2;
    });
    if (i < 0) return w;
    const [twin] = left.splice(i, 1);
    const more = Object.fromEntries(['min', 'km', 'hrAvg', 'hrMax', 'zones', 'kcal', 'climb', 'cadence'].filter((k) => twin[k] != null).map((k) => [k, twin[k]]));
    const kind = w.type === 'otro' && !w.name ? { type: twin.type, name: twin.name } : {};
    // Conserva el id de Health Connect; `twin` es para que valga lo que se borró cuando solo estaba el de Garmin.
    return { ...w, ...more, ...kind, twin: twin.id, both: true };
  });
  return [...joined, ...left];
}

/** El mismo pesaje por los dos lados: casi a la misma hora, o igual y el mismo día. Queda el de Health Connect, que dice de qué app es. */
const joinWeights = (hc, garmin) => [...hc.map((w) => ({ ...w, twin: garmin.find((g) => sameWeight(w, g))?.id })), ...garmin.filter((g) => !hc.some((w) => sameWeight(w, g)))];
function sameWeight(a, b) {
  const apart = Math.abs(minuteOf(a.at) - minuteOf(b.at));
  return Math.abs(a.kg - b.kg) < 0.11 && (apart <= 10 || (a.at.slice(0, 10) === b.at.slice(0, 10) && a.kg === b.kg));
}

/** Los días de los dos lados en uno. Los pasos son los de Garmin, para que coincidan con Garmin Connect. */
export function joinDays(hc, garmin) {
  const days = { ...hc };
  for (const [key, g] of Object.entries(garmin)) {
    const h = hc[key];
    days[key] = !h ? g : {
      ...h, steps: g.steps || (h.steps ?? g.steps), sleep: joinSleep(h.sleep, g.sleep), body: g.body,
      workouts: joinWorkouts(h.workouts, g.workouts), weights: joinWeights(h.weights, g.weights),
    };
  }
  return days;
}

/** Qué llegó de Garmin, para Ajustes: [{ kind, count, last }]. */
export function garminArrivals(days) {
  const found = { steps: [], sleep: [], score: [], workout: [], battery: [], stress: [], rest: [], hrv: [], spo2: [], water: [], weight: [] };
  for (const key of Object.keys(days).sort()) {
    const { steps, sleep, workouts, weights, body } = days[key];
    const add = (kind, yes) => { if (yes) found[kind].push(key); };
    add('steps', steps != null);
    add('sleep', sleep);
    add('score', sleep?.score);
    workouts.forEach(() => add('workout', true));
    weights.forEach(() => add('weight', true));
    for (const kind of ['battery', 'stress', 'rest', 'hrv', 'spo2', 'water']) add(kind, body?.[kind] != null);
  }
  return Object.entries(found).map(([kind, list]) => ({ kind, count: list.length, last: list.at(-1) ?? null }));
}
