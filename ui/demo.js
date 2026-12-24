// Datos de prueba: un año de una persona inventada. Cada día sale de su fecha, siempre igual, así no hace falta
// guardarlos y mañana hay un día nuevo. Cuando la app lea Health Connect, otra fuente con la misma forma ocupa este lugar:
// dayOf(clave) -> { steps, sleep, workouts, meals, weights, body }.

import { addDays, atMinutes, dateOf, dayKcal, daysBetween, minutesOf } from './health.js';
import { PLATES, plateMeal } from './foods.js';

/** Números al azar que se repiten para la misma semilla. */
export function randomOf(seed) {
  let h = 2166136261;
  for (const char of seed) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (random, min, max) => min + random() * (max - min);
const whole = (random, min, max) => Math.round(between(random, min, max));

/** Etapas del sueño: [tipo, minutos], que suman justo el total. */
function sleepStages(random, total) {
  const stages = [];
  let left = total;
  let cycle = 0;
  const push = (type, minutes) => {
    const m = Math.min(left, Math.round(minutes));
    if (m > 0) {
      stages.push([type, m]);
      left -= m;
    }
  };
  while (left > 0) {
    push('light', between(random, 18, 38));
    push('deep', Math.max(0, between(random, 26, 44) - cycle * 9));
    push('light', between(random, 14, 34));
    push('rem', between(random, 8, 16) + cycle * 7);
    if (random() < 0.4 && left > 40) push('awake', between(random, 2, 7));
    cycle += 1;
  }
  return stages;
}

function makeSleep(key, random, total = null) {
  const inBed = total ?? whole(random, 400, 500);
  const end = whole(random, 405, 460);
  const stages = sleepStages(random, inBed);
  const awake = stages.filter(([type]) => type === 'awake').reduce((sum, [, m]) => sum + m, 0);
  return { start: atMinutes(key, end - inBed), end: atMinutes(key, end), minutes: inBed - awake, stages };
}

/** Recorrido cerrado, en un cuadro de 100 x 60. */
function makeRoute(random) {
  const points = [];
  const count = 11;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.PI * 0.8;
    const radius = between(random, 0.62, 1);
    points.push([Math.round(50 + Math.cos(angle) * 40 * radius), Math.round(30 + Math.sin(angle) * 23 * radius)]);
  }
  return points;
}

export function makeWorkout(key, type, start, min, random) {
  const speed = { carrera: 7.2, caminata: 12.2, bici: 3.1 }[type];
  const base = { carrera: 150, caminata: 108, bici: 132, fuerza: 118, movilidad: 88 }[type];
  const km = speed ? Math.round((min / (speed * between(random, 0.95, 1.06))) * 10) / 10 : null;
  const hr = Array.from({ length: 30 }, (_, i) => {
    const warm = Math.min(1, 0.62 + i / 14);
    const wave = type === 'fuerza' ? Math.sin(i * 1.25) * 14 : Math.sin(i * 0.8) * 3;
    return Math.round(base * warm + wave + between(random, -3, 4) + (i / 30) * 10);
  });
  const zones = [0, 0, 0, 0, 0];
  hr.forEach((beat) => { zones[beat < 100 ? 0 : beat < 120 ? 1 : beat < 145 ? 2 : beat < 162 ? 3 : 4] += min / hr.length; });
  const splits = [];
  if (km) {
    const mean = min / km;
    for (let i = 0; i < Math.floor(km); i += 1) splits.push([1, mean * between(random, 0.965, 1.035)]);
    const rest = Math.round((km % 1) * 10) / 10;
    if (rest >= 0.1) splits.push([rest, mean * between(random, 0.97, 1.03)]);
  }
  return {
    id: `d-${key}-${type}`, type, at: atMinutes(key, start), min, km, hr, zones: zones.map(Math.round),
    hrAvg: Math.round(hr.reduce((a, b) => a + b, 0) / hr.length), hrMax: Math.max(...hr), splits,
    kcal: Math.round(min * { carrera: 9.3, caminata: 4.3, bici: 7, fuerza: 5.4, movilidad: 2.6 }[type]),
    climb: km ? whole(random, 8, 60) : null, cadence: { carrera: whole(random, 158, 168), caminata: whole(random, 104, 116) }[type] ?? null,
    route: km ? makeRoute(random) : null, source: 'prueba',
  };
}

function makeWorkouts(key, random, wake) {
  const chance = random();
  const add = (type, start, min) => [makeWorkout(key, type, start, min, random)];
  switch (dateOf(key).getDay()) {
    case 1: return add('caminata', whole(random, 1120, 1160), whole(random, 31, 46));
    case 2: return chance < 0.35 ? add('bici', whole(random, 1080, 1130), whole(random, 32, 48)) : [];
    case 3: return add('carrera', wake + whole(random, 14, 30), whole(random, 36, 46));
    case 4: return chance < 0.7 ? add('fuerza', whole(random, 1110, 1150), whole(random, 40, 52)) : [];
    case 5: return chance < 0.6 ? add('caminata', whole(random, 1080, 1140), whole(random, 18, 38)) : [];
    case 6: return [...add('fuerza', whole(random, 620, 660), whole(random, 42, 54)), ...(chance < 0.25 ? add('caminata', whole(random, 1080, 1120), whole(random, 25, 40)) : [])];
    default: return chance < 0.75 ? add('movilidad', whole(random, 620, 680), whole(random, 10, 22)) : [];
  }
}

const MEAL_TIMES = { Desayuno: [485, 535], Almuerzo: [765, 825], Merienda: [995, 1055], Cena: [1240, 1290] };

function makeMeals(key, random, ready) {
  const treat = random() < 0.2;
  return Object.entries(MEAL_TIMES).map(([kind, [from, to]]) => {
    const plates = PLATES[kind];
    // Rota por día para no repetir seguido.
    const index = (daysBetween('2026-01-01', key) * 3 + whole(random, 0, 1) + 7000) % plates.length;
    return { id: `d-${key}-${kind.toLowerCase()}`, at: atMinutes(key, kind === 'Desayuno' ? Math.max(ready + whole(random, 12, 26), from) : whole(random, from, to)), kind, via: 'foto', source: 'prueba',
      ...plateMeal(plates[index], treat ? 1.2 : between(random, 0.86, 1.02)) };
  });
}

function makeWeights(key, random, wake) {
  const n = daysBetween('2026-01-01', key);
  if (n % 4 !== 0 && random() > 0.12) return [];
  const kg = Math.round((65.1 + 0.95 * Math.cos(((n - 240) / 270) * Math.PI) + between(random, -0.2, 0.2)) * 10) / 10;
  const fat = Math.round((28.1 + (kg - 64.2) * 0.9 + between(random, -0.2, 0.2)) * 10) / 10;
  return [{ id: `d-${key}-peso`, at: atMinutes(key, wake + whole(random, 3, 9)), kg, fat, lean: Math.round(kg * (1 - fat / 100) * 10) / 10, bone: 2.4, source: 'prueba' }];
}

/** Lo que daría el reloj del cuerpo. Con su propia semilla, para no cambiar el resto del día. */
function makeBody(key) {
  const random = randomOf(`cuerpo-${key}`);
  const charged = whole(random, 44, 72);
  const drained = whole(random, 38, 66);
  return { battery: whole(random, 32, 78), charged, drained, stress: whole(random, 20, 44), rest: whole(random, 52, 58), hrv: whole(random, 41, 50), hrvStatus: 'equilibrada', spo2: whole(random, 95, 98), water: whole(random, 14, 24) * 100, waterGoal: 2000 };
}

/** El puntaje que daría el reloj: más alto cuanto más se durmió. Con su propia semilla, para no cambiar el resto del día. */
const makeScore = (key, minutes) => Math.min(98, Math.max(35, Math.round(54 + (minutes - 390) * 0.3 + between(randomOf(`puntaje-${key}`), -9, 9))));

/** Los factores que daría el reloj, con los rangos ideales de una noche así. */
function makeFactors(key, { minutes, stages }) {
  const random = randomOf(`factores-${key}`);
  const sum = (type) => stages.reduce((total, [t, m]) => total + (t === type ? m : 0), 0);
  // Adentro del ideal es bueno o mejor; afuera, según cuánto se aleja.
  const rate = (value, [from, to]) => {
    if (value >= from && value <= to) return value <= from + (to - from) * 0.75 ? 'great' : 'good';
    const away = value < from ? (from - value) / from : (value - to) / to;
    return away < 0.08 ? 'good' : away < 0.3 ? 'fair' : 'poor';
  };
  const factor = (type, value, ideal, extra) => ({ type, value, level: rate(extra ? extra.times : value, ideal), ideal, ...extra });
  const share = (from, to) => [Math.round(minutes * from), Math.round(minutes * to)];
  return [
    factor('duration', minutes, [420, 540]), factor('stress', whole(random, 9, 30), [0, 15]), factor('deep', sum('deep'), share(0.16, 0.33)),
    factor('light', sum('light'), share(0.3, 0.64)), factor('rem', sum('rem'), share(0.21, 0.31)), factor('awake', sum('awake'), [0, 1], { times: stages.filter(([type]) => type === 'awake').length }),
  ];
}

/** El día completo, como si ya hubiera terminado. */
export function fullDay(key) {
  const random = randomOf(`pomfrey-${key}`);
  const night = makeSleep(key, random);
  const sleep = { ...night, score: makeScore(key, night.minutes), factors: makeFactors(key, night) };
  const wake = minutesOf(sleep.end);
  const workouts = makeWorkouts(key, random, wake);
  // El desayuno, después de levantarse o de correr.
  const early = workouts.find((w) => minutesOf(w.at) < 540);
  const ready = early ? minutesOf(early.at) + early.min : wake;
  const walked = workouts.reduce((sum, w) => sum + (w.type === 'carrera' ? w.km * 1150 : w.type === 'caminata' ? w.km * 1300 : 0), 0);
  const steps = whole(random, 5600, 10400) + Math.round(walked * 0.75);
  return { steps, sleep, workouts, meals: makeMeals(key, random, ready), weights: makeWeights(key, random, wake), body: makeBody(key) };
}

/** Qué parte de los pasos del día ya se dio a esa hora. */
const stepsShare = (minutes) => Math.min(1, Math.max(0, (minutes - 400) / (1320 - 400)));

/** El día de hoy hasta `minutes`: lo que todavía no pasó no está. */
export function dayUntil(key, minutes) {
  const day = fullDay(key);
  const limit = atMinutes(key, minutes);
  const past = (list) => list.filter((entry) => entry.at <= limit);
  return {
    steps: Math.round(day.steps * stepsShare(minutes)),
    sleep: day.sleep.end <= limit ? day.sleep : null,
    workouts: day.workouts.filter((w) => atMinutes(key, minutesOf(w.at) + w.min) <= limit),
    meals: past(day.meals),
    weights: past(day.weights),
    body: day.sleep.end <= limit ? { ...day.body, water: Math.round(day.body.water * stepsShare(minutes) / 100) * 100 } : null,
  };
}

/** Un día con los cuatro objetivos cumplidos, sean los que sean. */
export function perfectDay(key, goals) {
  const random = randomOf(`redondo-${key}`);
  const day = fullDay(key);
  const run = makeWorkout(key, 'carrera', 450, Math.max(goals.move + 6, 35), random);
  // Sin despertares, así los minutos dormidos son los pedidos.
  const total = goals.sleep + 12;
  const stages = sleepStages(random, total).map(([type, m]) => [type === 'awake' ? 'light' : type, m]);
  const sleep = { start: atMinutes(key, 430 - total), end: atMinutes(key, 430), minutes: total, stages, score: 93 };
  sleep.factors = makeFactors(key, sleep);
  const factor = (goals.kcal - 60) / dayKcal(day);
  const meals = factor >= 1 ? day.meals : day.meals.map((meal) => ({ ...meal, items: meal.items.map((item) => ({ ...item, g: Math.max(1, Math.floor(item.g * factor)) })) }));
  return { ...day, steps: Math.round(goals.steps * 1.08), sleep, workouts: [run], meals };
}

export const emptyDay = () => ({ steps: null, sleep: null, workouts: [], meals: [], weights: [], body: null });

/** Momentos para probar la app sin esperar a que pase el día. minutes null = la hora real. */
export const SCENES = {
  ahora: { name: 'La hora real', hint: 'El día avanza con el reloj', minutes: null },
  manana: { name: 'A la mañana', hint: 'Son las 9:15, recién empieza', minutes: 555 },
  tarde: { name: 'A la tarde', hint: 'Son las 18:00', minutes: 1080 },
  noche: { name: 'A la noche', hint: 'Son las 22:15', minutes: 1335 },
  redondo: { name: 'Día redondo', hint: 'Todos los objetivos cumplidos', minutes: 1335 },
  vacio: { name: 'Sin datos', hint: 'Como la primera vez que se abre', minutes: null },
};
export const HISTORY_DAYS = 365;
export const historyStart = (today) => addDays(today, -HISTORY_DAYS);
