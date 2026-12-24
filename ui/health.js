// La lógica de LP Pomfrey, sin pantalla ni almacenamiento: fechas, textos, objetivos cumplidos, resúmenes y
// recomendaciones. Los días son claves "2026-12-23"; las horas, "2026-12-23T07:30" (hora local).

export const GOALS = ['steps', 'sleep', 'move', 'kcal'];

/** Cada objetivo: cómo se llama, de a cuánto cambia y entre qué valores puede estar. Sueño, en minutos. */
export const GOAL_INFO = {
  steps: { name: 'Pasos', unit: 'por día', step: 500, min: 1000, max: 40000 },
  sleep: { name: 'Sueño', unit: 'por noche', step: 15, min: 300, max: 660 },
  move: { name: 'Ejercicio', unit: 'min por día', step: 5, min: 5, max: 240 },
  kcal: { name: 'Calorías', unit: 'kcal por día', step: 50, min: 1200, max: 5000 },
};

/** Los objetivos que se siguen: sin registrar comidas, el de calorías no está. */
export const goalsFor = (food = true) => (food ? GOALS : GOALS.filter((goal) => goal !== 'kcal'));

export const DEFAULT_GOALS = { steps: 10000, sleep: 450, move: 30, kcal: 1900 };
export const DEFAULT_PROFILE = { age: 35, height: 165, sex: 'f', activity: 'moderada' };

export const MEAL_KINDS = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Colación'];

export const WORKOUT_TYPES = {
  carrera: { name: 'Carrera', verb: 'Corriste', distance: true, met: 9 },
  caminata: { name: 'Caminata', verb: 'Caminaste', distance: true, met: 3.8 },
  bici: { name: 'Bici', verb: 'Pedaleaste', distance: true, met: 6.5 },
  fuerza: { name: 'Fuerza', verb: 'Hiciste fuerza', distance: false, met: 5 },
  movilidad: { name: 'Movilidad', verb: 'Hiciste movilidad', distance: false, met: 2.5 },
  natacion: { name: 'Natación', verb: 'Nadaste', distance: true, met: 7 },
  otro: { name: 'Otro ejercicio', verb: 'Hiciste ejercicio', distance: true, met: 5 },
};
/** "Carrera", o el nombre propio si vino con uno ("Tenis", "Senderismo"). */
export const workoutName = (workout) => workout.name ?? WORKOUT_TYPES[workout.type].name;

// ---------- Fechas ----------

const two = (n) => String(n).padStart(2, '0');
export const dayKey = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/** El mediodía de ese día: así sumar días no falla con los cambios de hora. */
export const dateOf = (key) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)), 12);
export const addDays = (key, n) => {
  const date = dateOf(key);
  date.setDate(date.getDate() + n);
  return dayKey(date);
};
export const daysBetween = (from, to) => Math.round((dateOf(to) - dateOf(from)) / 86400000);
/** Los últimos `n` días hasta `end`, del más viejo al más nuevo. */
export const lastDays = (end, n) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
/** El lunes de esa semana. */
export const weekStart = (key) => addDays(key, -((dateOf(key).getDay() + 6) % 7));

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const weekday = (key) => WEEKDAYS[dateOf(key).getDay()];
export const weekdayLetter = (key) => weekday(key).charAt(0).toUpperCase();

/** "Miércoles 23"; si es de otro mes que `today`, "Miércoles 23 de noviembre". */
export function dayName(key, today = key) {
  const date = dateOf(key);
  const month = key.slice(0, 7) === today.slice(0, 7) ? '' : ` de ${MONTHS[date.getMonth()]}`;
  return `${capital(weekday(key))} ${date.getDate()}${month}`;
}
/** "Hoy", "Ayer" o el nombre del día. */
export function relativeDay(key, today) {
  const n = daysBetween(key, today);
  return n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : dayName(key, today);
}

export const timeOf = (at) => `${Number(at.slice(11, 13))}:${at.slice(14, 16)}`;
export const minutesOf = (at) => Number(at.slice(11, 13)) * 60 + Number(at.slice(14, 16));
/** ("2026-12-23", 1450) -> "2026-12-24T00:10". Acepta minutos negativos (la noche anterior). */
export function atMinutes(key, minutes) {
  const extra = Math.floor(minutes / 1440);
  const rest = minutes - extra * 1440;
  return `${addDays(key, extra)}T${two(Math.floor(rest / 60))}:${two(Math.round(rest % 60))}`;
}

// ---------- Textos ----------

export const num = (value) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const dec = (value, digits = 1) => Number(value).toFixed(digits).replace('.', ',');
/** 430 -> "7 h 10"; 420 -> "7 h"; 20 -> "20 min". */
export function hm(minutes) {
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h${total % 60 ? ` ${two(total % 60)}` : ''}`;
}
export const pace = (minutesPerKm) => {
  const seconds = Math.round(minutesPerKm * 60);
  return `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
};
export const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
export const goalText = (goal, value) => (goal === 'sleep' ? hm(value) : num(value));

/** Lo que escribe la persona en un campo: "64,2" o "64.2" -> 64.2; null si no es un número. */
export function parseNumber(text) {
  const clean = String(text ?? '').trim().replace(/\s/g, '');
  if (!/^\d+([.,]\d+)?$/.test(clean)) return null;
  return Number(clean.replace(',', '.'));
}

// ---------- Objetivos ----------

export const mealKcal = (meal) => Math.round(meal.items.reduce((sum, item) => sum + item.g * item.k / 100, 0));
export const macrosOf = (items) => ['p', 'c', 'f'].map((m) => Math.round(items.reduce((sum, item) => sum + item.g * (item[m] ?? 0) / 100, 0)));
export const dayKcal = (day) => day.meals.reduce((sum, meal) => sum + mealKcal(meal), 0);
export const dayMove = (day) => day.workouts.reduce((sum, workout) => sum + workout.min, 0);
export const goalValue = (goal, day) => ({ steps: day.steps, sleep: day.sleep?.minutes ?? null, move: dayMove(day), kcal: dayKcal(day) })[goal];
export const hasData = (day) => day.steps != null || Boolean(day.sleep) || day.workouts.length > 0 || day.meals.length > 0;

/**
 * Cómo va cada objetivo un día. `phase`: 'past' (terminó), 'open' (hoy) o 'closing' (hoy, de noche).
 * state: 'ok' (cumplido), 'open' (todavía se puede), 'miss' (no se cumplió) o 'none' (sin datos).
 * Las calorías son un tope: mientras el día sigue no se dan por cumplidas, y sin al menos dos comidas anotadas no
 * cuentan (un día sin anotar no es un día cumplido). `food`: si se registran comidas.
 */
export function goalStatus(day, goals, phase = 'past', food = true) {
  const today = phase !== 'past';
  return goalsFor(food).map((goal) => {
    const value = goalValue(goal, day);
    const target = goals[goal];
    const result = (state, text) => ({ goal, value, target, state, text });
    if (goal === 'kcal') {
      if (!day.meals.length) return result(today ? 'open' : 'none', today ? `Quedan ${num(target)}` : 'Sin anotar');
      if (value > target) return result('miss', `${today ? 'Te pasaste' : 'Pasaste'} por ${num(value - target)}`);
      const counts = day.meals.length >= (today ? 3 : 2);
      if (phase === 'open' || (phase === 'closing' && !counts)) return result('open', `Quedan ${num(target - value)}`);
      return counts ? result('ok', 'Cumplido') : result('none', 'Faltó anotar');
    }
    if (value == null) return result('none', 'Sin datos');
    if (value >= target) return result('ok', 'Cumplido');
    const missing = target - value;
    if (goal === 'sleep') return result('miss', `Faltaron ${hm(missing)}`);
    if (goal === 'move') {
      if (!today && !hasData(day)) return result('none', 'Sin datos');
      return result(today ? 'open' : 'miss', `${today ? 'Faltan' : 'Faltaron'} ${num(missing)} min`);
    }
    return result(today ? 'open' : 'miss', `${today ? 'Faltan' : 'Faltaron'} ${num(missing)}`);
  });
}
/** Qué tan bueno es el puntaje del sueño de Garmin (0 a 100), con los cortes de Garmin. */
export function sleepScoreLevel(score) {
  if (score >= 90) return { level: 'great', text: 'Excelente' };
  if (score >= 80) return { level: 'good', text: 'Bueno' };
  return score >= 60 ? { level: 'fair', text: 'Regular' } : { level: 'poor', text: 'Malo' };
}
export const metCount = (status) => status.filter((s) => s.state === 'ok').length;
/** El color de un día, de 0 a 4: cumplir todos es siempre el 4, sean cuatro objetivos o tres. */
export const metLevel = (met, count = GOALS.length) => Math.round((met / count) * 4);

/** El registro de cambios de los objetivos: cada día se mide con los que tenía ese día. */
export function goalsAt(log, key) {
  let found = log[0];
  for (const entry of log) if (entry.from <= key) found = entry;
  return found;
}
/** Cambia objetivos desde `key` en adelante. Devuelve un registro nuevo, ordenado. */
export function changeGoals(log, key, patch) {
  const next = { ...goalsAt(log, key), ...patch, from: key };
  if (key < log[0].from) next.from = log[0].from;
  return [...log.filter((entry) => entry.from !== next.from), next].sort((a, b) => (a.from < b.from ? -1 : 1));
}
export const clampGoal = (goal, value) => Math.min(GOAL_INFO[goal].max, Math.max(GOAL_INFO[goal].min, Math.round(value)));

/** El próximo valor al tocar − o +: siempre cae en un múltiplo del paso (7.250 con + va a 7.500). */
export function stepGoal(goal, value, direction) {
  const { step } = GOAL_INFO[goal];
  const next = direction > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
  return clampGoal(goal, next);
}

// ---------- Recomendaciones ----------

export const ACTIVITY = {
  baja: { name: 'Baja', hint: 'Casi todo el día sentada o sentado', factor: 1.2 },
  ligera: { name: 'Ligera', hint: 'Ejercicio 1 a 3 días por semana', factor: 1.375 },
  moderada: { name: 'Moderada', hint: 'Ejercicio 3 a 5 días por semana', factor: 1.55 },
  alta: { name: 'Alta', hint: 'Ejercicio 6 o 7 días por semana', factor: 1.725 },
};

/** Lo que se gasta por día, más o menos (Mifflin-St Jeor por el nivel de actividad), redondeado a 10. */
export function dailyKcal({ age, height, sex, activity }, kg) {
  const base = 10 * kg + 6.25 * height - 5 * age + ({ f: -161, m: 5 }[sex] ?? -78);
  return Math.round(base * ACTIVITY[activity].factor / 10) * 10;
}

/** Lo que dicen las guías para personas adultas, y si un objetivo está adentro. */
export function goalAdvice(goal, value, maintain) {
  if (goal === 'kcal') {
    if (maintain == null) return { ok: true, text: '' };
    const ok = Math.abs(value - maintain) <= 100;
    return { ok, text: ok ? 'Dentro de lo recomendado' : `Para mantener tu peso: ${num(maintain)}`, use: maintain };
  }
  const rec = {
    steps: { from: 7000, use: 7000, text: 'Recomendado: 7.000 o más' },
    sleep: { from: 420, use: 420, text: 'Recomendado: 7 h o más' },
    move: { from: 22, use: 30, text: 'Recomendado: 150 por semana' },
  }[goal];
  const ok = value >= rec.from;
  return { ok, text: ok ? 'Dentro de lo recomendado' : rec.text, use: rec.use };
}

// ---------- Resúmenes ----------

export const average = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** Une "a", "b", "c" -> "a, b y c". */
export function joinWords(words) {
  if (words.length < 2) return words.join('');
  const last = words.at(-1);
  return `${words.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(last) ? 'e' : 'y'} ${last}`;
}

/** Todo lo de un día en una línea de tiempo, lo último primero. El sueño va a la hora de despertarse. */
export function timeline(day) {
  const events = [
    ...day.meals.map((meal) => ({ type: 'meal', at: meal.at, item: meal })),
    ...day.workouts.map((workout) => ({ type: 'workout', at: workout.at, item: workout })),
    ...day.weights.map((weight) => ({ type: 'weight', at: weight.at, item: weight })),
    ...(day.sleep ? [{ type: 'sleep', at: day.sleep.end, item: day.sleep }] : []),
  ];
  return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** "0,2 kg menos que el domingo". previous: el peso anterior o null. */
export function weightChange(weight, previous, today) {
  if (!previous) return 'Primera vez';
  const diff = Math.round((weight.kg - previous.kg) * 10) / 10;
  const when = daysBetween(previous.at.slice(0, 10), weight.at.slice(0, 10));
  const since = when === 0 ? 'la vez anterior' : when === 1 ? 'el día anterior' : when < 7 ? `el ${weekday(previous.at.slice(0, 10))}` : `el ${dayName(previous.at.slice(0, 10), today).toLowerCase()}`;
  if (diff === 0) return `Igual que ${since}`;
  return `${dec(Math.abs(diff))} kg ${diff < 0 ? 'menos' : 'más'} que ${since}`;
}
/** "Bajó 0,4 kg", "Subió 0,2 kg" o "Igual". */
export function trend(from, to) {
  const diff = Math.round((to - from) * 10) / 10;
  return diff === 0 ? 'Igual' : `${diff < 0 ? 'Bajó' : 'Subió'} ${dec(Math.abs(diff))} kg`;
}

/**
 * Lo habitual de cada persona: entre qué valores cae casi siempre (8 de cada 10 días). Con menos de `min` días no se puede decir: null.
 * Da { low, high, state: 'in' | 'over' | 'under' | null, from, to, at }; from, to y at son lugares de la barra, de 0 a 1.
 */
export function usualRange(past, now, min = 7) {
  const sorted = past.filter((v) => v != null).sort((a, b) => a - b);
  if (sorted.length < min) return null;
  const cut = (share) => {
    const place = share * (sorted.length - 1);
    const below = sorted[Math.floor(place)];
    return below + (sorted[Math.ceil(place)] - below) * (place % 1);
  };
  const [low, high] = [cut(0.1), cut(0.9)];
  const room = (high - low) * 0.9 || Math.abs(low) * 0.05 || 1;
  const [start, end] = [Math.min(low - room, now ?? low), Math.max(high + room, now ?? high)];
  const place = (v) => (v - start) / (end - start);
  return { low, high, state: now == null ? null : now < low ? 'under' : now > high ? 'over' : 'in', from: place(low), to: place(high), at: now == null ? null : place(now) };
}

/** Qué comida es según la hora. */
export function mealKindAt(minutes) {
  if (minutes < 300) return 'Colación';
  if (minutes < 11 * 60 + 30) return 'Desayuno';
  if (minutes < 15 * 60 + 30) return 'Almuerzo';
  if (minutes < 19 * 60 + 30) return 'Merienda';
  return 'Cena';
}
/** kcal gastadas en un ejercicio cargado a mano (aproximado, por tipo, tiempo y peso). */
export const workoutKcal = (type, min, kg) => Math.round(WORKOUT_TYPES[type].met * kg * min / 60);

/** Minutos en cada zona de pulsaciones, con la máxima estimada por la edad (220 − edad): 60, 70, 80 y 90%. */
export function hrZones(hr, min, age) {
  const top = 220 - age;
  const zones = [0, 0, 0, 0, 0];
  hr.forEach((beat) => { zones[[0.6, 0.7, 0.8, 0.9].filter((limit) => beat >= top * limit).length] += min / hr.length; });
  return zones.map(Math.round);
}
