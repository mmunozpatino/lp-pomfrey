// Historial: todo junto en orden, y una sección para cada cosa. También el calendario del mes.
import { store } from '../app-store.js';
import { isRead, sourceName, sourceText } from '../source.js';
import { choices, el, empty, field, go, icon, openSheet, pageHead, roundButton, stepper, swap, toast } from '../dom.js';
import { dayBars, monthName, nightsChart, weightChart } from '../charts.js';
import { addDays, average, dateOf, dayKcal, dayMove, dayName, dec, hasData, hm, lastDays, mealKcal, metCount, metLevel, num, parseNumber, plural, relativeDay, timeOf, trend, weekStart, weekdayLetter, workoutName } from '../health.js';
import { eventList, goalRows, sleepCard } from './today.js';
import { factorsCard } from './sleep-factors.js';
import { workoutSheet } from './workout.js';

const TABS = [['todo', 'Todo'], ['actividad', 'Actividad'], ['comida', 'Comida'], ['sueno', 'Sueño'], ['peso', 'Peso']];
const update = (params, patch) => swap('history', { ...params, ...patch }, { keepScroll: true });
const rangePicker = (params) => choices([[7, '7 d'], [30, '30 d']], params.range ?? 7, (range) => update(params, { range }), 'segmented small', 'Período');
const level = (met) => `level-${metLevel(met, store.goalCount)}`;
const ofGoals = (met) => `${met} de ${store.goalCount} objetivos`;
const none = (what) => empty(`Todavía no hay ${what}`, 'Cuando haya datos, los vas a ver acá.');

function all(params) {
  const today = store.today();
  const count = params.days ?? 7;
  const week = lastDays(today, 7);
  const days = lastDays(today, count).reverse().filter((key) => key >= store.firstDay());
  const shown = days.filter((key) => hasData(store.day(key)) || store.day(key).weights.length);
  const last = days.at(-1) <= store.firstDay();
  return [
    el('section', { class: 'card pad' },
      el('button', { type: 'button', class: 'card-title as-button', onclick: () => go('month') }, el('strong', {}, 'Objetivos cumplidos'), el('span', { class: 'link' }, 'Ver el mes', icon('next', 17))),
      el('div', { class: 'week' }, week.map((key) => {
        const met = metCount(store.status(key));
        return el('button', { type: 'button', class: `week-day ${key === today ? 'is-today' : ''}`, 'aria-label': `${dayName(key, today)}: ${ofGoals(met)}`, onclick: () => go('day', { key }) }, el('b', { class: level(met) }, String(met)), el('span', {}, `${weekdayLetter(key)} ${Number(key.slice(8))}`));
      }))),
    shown.length ? shown.map((key) => el('section', {},
      el('button', { type: 'button', class: 'day-head', onclick: () => go('day', { key }) }, el('h2', {}, key === today ? `Hoy, ${dayName(key).toLowerCase()}` : key === addDays(today, -1) ? `Ayer, ${dayName(key, today).toLowerCase()}` : dayName(key, today)), el('span', {}, ofGoals(metCount(store.status(key))))),
      eventList(store.day(key), today))) : none('nada'),
    shown.length > 0 && !last && el('button', { type: 'button', class: 'button', onclick: () => update(params, { days: count + 14 }) }, 'Ver más días'),
  ];
}

function activity(params) {
  const today = store.today();
  const range = params.range ?? 7;
  const goals = store.goals();
  const weekGoal = goals.move * 5;
  const weeks = [3, 2, 1, 0].map((n) => {
    const start = addDays(weekStart(today), -7 * n);
    const min = lastDays(addDays(start, 6), 7).filter((key) => key <= today).reduce((sum, key) => sum + dayMove(store.day(key)), 0);
    return { start, min, current: n === 0 };
  });
  const max = Math.max(weekGoal * 1.12, ...weeks.map((w) => w.min));
  const current = weeks.at(-1).min;
  const days = lastDays(today, range);
  const past = days.slice(0, -1).map((key) => store.day(key).steps).filter((v) => v != null);
  const workouts = lastDays(today, params.more ? 90 : 14).reverse().flatMap((key) => store.day(key).workouts.toReversed().map((w) => ({ key, w })));
  return [
    el('section', { class: 'card pad' }, el('h2', {}, 'Ejercicio por semana'),
      el('p', { class: 'sub' }, `Esta semana ${num(current)} min, ${current >= weekGoal ? `llegaste a ${num(weekGoal)}` : `faltan ${num(weekGoal - current)} para ${num(weekGoal)}`}`),
      el('div', { class: 'weeks', style: { '--goal': `${(weekGoal / max) * 100}%` } }, weeks.map((w) => el('div', { class: 'week-row' }, el('span', {}, `${Number(w.start.slice(8))}/${Number(w.start.slice(5, 7))}`),
        el('span', { class: 'week-track' }, el('i', { style: { width: `${(w.min / max) * 100}%`, background: w.min >= weekGoal ? 'var(--ok)' : w.current ? 'var(--accent)' : 'var(--bar)' } })), el('b', {}, `${num(w.min)} min`))))),
    el('section', { class: 'card pad' }, el('div', { class: 'card-title' }, el('div', {}, el('h2', {}, 'Pasos'), el('p', { class: 'sub' }, past.length ? ['Promedio: ', el('b', {}, num(average(past)))] : 'Sin datos')), rangePicker(params)),
      dayBars(days.map((key) => {
        const { steps } = store.day(key);
        return { key, name: dayName(key, today), value: steps, today: key === today, color: steps >= store.goals(key).steps ? 'var(--ok)' : key === today ? 'var(--accent)' : 'var(--bar)' };
      }), goals.steps, { format: (v) => (v >= 1000 ? `${dec(Math.floor(v / 100) / 10)}k` : num(v)), onPick: (key) => go('day', { key }), label: 'Pasos por día' })),
    el('div', { class: 'section-head' }, el('h2', {}, 'Ejercicios')),
    workouts.length ? el('div', { class: 'card list' }, workouts.map(({ key, w }) => el('button', { type: 'button', class: 'list-row', onclick: () => go('workout', { id: w.id }) }, el('span', { class: 'text-ok' }, icon(w.type)),
      el('span', { class: 'grow' }, el('strong', {}, workoutName(w)), el('span', {}, `${relativeDay(key, today)}${w.km ? `, ${dec(w.km)} km` : ''}`)), el('b', {}, `${num(w.min)} min`)))) : none('ejercicios'),
    workouts.length > 0 && !params.more && el('button', { type: 'button', class: 'button', onclick: () => update(params, { more: true }) }, 'Ver los últimos 3 meses'),
    el('button', { type: 'button', class: 'button strong', onclick: () => workoutSheet() }, icon('plus', 20), 'Cargar un ejercicio a mano'),
  ];
}

function meals(params) {
  const today = store.today();
  const range = params.range ?? 7;
  const goal = store.goals().kcal;
  const days = lastDays(today, range);
  const past = days.slice(0, -1).filter((key) => store.day(key).meals.length);
  const inside = past.filter((key) => store.status(key)[3].state === 'ok').length;
  const list = lastDays(today, params.days ?? 5).reverse().filter((key) => key === today || store.day(key).meals.length);
  return [
    el('section', { class: 'card pad' }, el('div', { class: 'card-title' }, el('div', {}, el('h2', {}, 'Calorías por día'), el('p', { class: 'sub' }, past.length ? `${plural(inside, 'día', 'días')} de ${past.length} dentro del objetivo` : 'Sin datos')), rangePicker(params)),
      dayBars(days.map((key) => {
        const value = dayKcal(store.day(key));
        return { key, name: dayName(key, today), value: value || null, today: key === today, color: value > store.goals(key).kcal ? 'var(--low)' : key === today ? 'var(--accent)' : 'var(--bar)' };
      }), goal, { onPick: (key) => go('day', { key }), label: 'Calorías por día' })),
    list.map((key) => {
      const day = store.day(key);
      return el('section', { class: 'stack-tight' }, el('div', { class: 'day-head' }, el('h2', {}, relativeDay(key, today)), el('span', {}, `${num(dayKcal(day))} de ${num(store.goals(key).kcal)}`)),
        el('div', { class: 'card list' }, day.meals.toReversed().map((m) => el('button', { type: 'button', class: 'list-row', onclick: () => go('meal', { id: m.id }) },
          el('span', { class: 'thumb' }, m.photo ? el('img', { src: m.photo, alt: '' }) : icon('kcal')),
          el('span', { class: 'grow' }, el('strong', {}, m.kind), el('span', {}, m.title)), el('b', {}, num(mealKcal(m))))),
        el('button', { type: 'button', class: 'list-row add', onclick: () => go('food', { day: key }) }, icon('plus', 20), day.meals.length ? 'Agregar una comida' : 'Cargar la primera comida')));
    }),
    past.length > 0 && el('button', { type: 'button', class: 'button', onclick: () => update(params, { days: (params.days ?? 5) + 10 }) }, 'Ver más días'),
  ];
}

function sleep(params) {
  const today = store.today();
  const range = params.range ?? 7;
  const end = params.night && params.night < addDays(today, -(range - 1)) ? params.night : today;
  const nights = lastDays(end, range).reverse().map((key) => ({ key, name: dayName(key, today), sleep: store.day(key).sleep, ok: store.status(key)[1].state === 'ok' }));
  const slept = nights.filter((n) => n.sleep);
  if (!slept.length) return none('noches');
  const selected = nights.find((n) => n.key === params.night && n.sleep) ?? slept[0];
  const goal = store.goals().sleep;
  // La noche va arriba de todo: al elegir otra, se sube para verla.
  const pick = (night) => {
    update(params, { night });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return [
    sleepCard(selected.sleep, store.status(selected.key)[1], { title: selected.key === today ? 'Anoche' : `Noche del ${dayName(selected.key, today).toLowerCase()}` }),
    factorsCard(selected.sleep),
    el('section', { class: 'card pad' }, el('div', { class: 'card-title' }, el('div', {}, el('span', { class: 'label' }, `Promedio de ${slept.length} noches`), el('strong', { class: 'big' }, hm(average(slept.map((n) => n.sleep.minutes)))), el('p', { class: 'sub' }, `Llegaste a tu objetivo en ${slept.filter((n) => n.ok).length} de ${slept.length}. Tu objetivo: ${hm(goal)}.`)), rangePicker(params))),
    el('section', { class: 'card pad' }, el('h2', {}, 'A qué hora dormiste'), nightsChart(nights, selected.key, pick)),
    el('p', { class: 'hint' }, 'Tocá una noche para ver su detalle.'),
  ];
}

const RANGES = [[30, '1 m'], [90, '3 m'], [365, '1 a']];
function weight(params) {
  const today = store.today();
  const range = params.span ?? 90;
  const weights = store.weights();
  const add = el('button', { type: 'button', class: 'button strong', onclick: () => weightSheet() }, icon('plus', 20), 'Anotar un peso a mano');
  if (!weights.length) return [none('pesos'), add];
  const from = addDays(today, -range);
  const shown = weights.filter((w) => w.at.slice(0, 10) >= from).reverse();
  const last = weights[0];
  const list = weights.slice(0, params.more ? 40 : 6);
  const composition = weights.find((w) => w.fat != null);
  const change = shown.length > 1 ? `${trend(shown[0].kg, last.kg)} en ${{ 30: 'un mes', 90: 'tres meses', 365: 'un año' }[range]}` : 'Con otro peso vas a ver cómo cambia';
  return [
    el('section', { class: 'card pad' }, el('div', { class: 'card-title' }, el('div', {}, el('span', { class: 'label' }, `${relativeDay(last.at.slice(0, 10), today)}, ${timeOf(last.at)}`), el('strong', { class: 'big' }, `${dec(last.kg)} kg`), el('p', { class: 'sub' }, change)),
      choices(RANGES, range, (span) => update(params, { span }), 'segmented small', 'Período')),
      shown.length > 1 && weightChart(shown, `${from}T00:00`, `${today}T23:59`)),
    composition && el('section', { class: 'card pad' }, el('h2', {}, 'Composición'), el('p', { class: 'sub' }, `${relativeDay(composition.at.slice(0, 10), today)}. Fuente: ${sourceName(composition)}`),
      el('div', { class: 'three bare' }, [[`${dec(composition.fat)} %`, 'Grasa'], composition.lean != null && [`${dec(composition.lean)} kg`, 'Masa magra'], composition.bone != null && [`${dec(composition.bone)} kg`, 'Hueso']].filter(Boolean).map(([v, l]) => el('div', {}, el('strong', {}, v), el('span', {}, l))))),
    add,
    el('h2', {}, 'Todas las veces'),
    el('div', { class: 'card list' }, list.map((w, i) => {
      const previous = weights[i + 1];
      const diff = previous ? Math.round((w.kg - previous.kg) * 10) / 10 : null;
      return el('button', { type: 'button', class: 'list-row', onclick: () => weightSheet(w) }, el('span', { class: 'grow' }, el('strong', {}, relativeDay(w.at.slice(0, 10), today)), el('span', {}, timeOf(w.at)), el('span', {}, sourceName(w))),
        diff != null && el('span', { class: 'sub' }, diff === 0 ? 'igual' : `${dec(Math.abs(diff))} ${diff < 0 ? 'menos' : 'más'}`), el('b', {}, `${dec(w.kg)} kg`));
    })),
    weights.length > list.length && !params.more && el('button', { type: 'button', class: 'button', onclick: () => update(params, { more: true }) }, 'Ver más'),
  ];
}

/** Anotar, cambiar o borrar un peso. */
async function weightSheet(existing = null) {
  const result = await openSheet(existing ? 'Cambiar este peso' : 'Anotar un peso', (close) => {
    const input = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'huge', 'aria-label': 'Peso en kilos', value: dec(existing?.kg ?? store.weights()[0]?.kg ?? 65) });
    const bump = (d) => { input.value = dec(Math.min(400, Math.max(20, (parseNumber(input.value) ?? 65) + d * 0.1))); };
    const date = el('input', { type: 'date', value: existing?.at.slice(0, 10) ?? store.today(), max: store.today(), min: store.firstDay(), required: true });
    const time = el('input', { type: 'time', value: (existing?.at ?? store.now()).slice(11), required: true });
    const error = el('p', { class: 'hint text-out', role: 'alert' });
    const source = existing && el('p', { class: 'hint' }, `Fuente: ${sourceText(existing)}`);
    return el('form', { class: 'stack', onsubmit: (event) => {
      event.preventDefault();
      const kg = parseNumber(input.value);
      const at = `${date.value}T${time.value}`;
      if (kg == null || kg < 20 || kg > 400) error.textContent = 'Poné el peso en kilos, por ejemplo 64,2.';
      else if (at > store.now()) error.textContent = 'Esa hora todavía no llegó.';
      else if (existing && existing.kg === Math.round(kg * 10) / 10 && existing.at === at) close();
      else close({ entry: { ...(existing ?? {}), kg: Math.round(kg * 10) / 10, at, source: existing?.source ?? 'mano', ...(existing && isRead(existing) ? { edited: true } : {}) } });
    } }, el('div', { class: 'weight-input' }, stepper('peso', bump, el('span', { class: 'huge-box' }, input, el('span', {}, 'kg')))), el('div', { class: 'two' }, field('Día', date), field('Hora', time)), source, error,
    el('button', { class: 'button primary large' }, existing ? 'Guardar cambios' : 'Guardar peso'),
    existing && el('button', { type: 'button', class: 'button danger', onclick: () => close({ remove: true }) }, 'Borrar este peso'));
  });
  if (!result) return;
  try {
    const undo = result.remove ? store.remove('weights', existing.id) : store.put('weights', result.entry);
    toast(result.remove ? 'Peso borrado' : existing ? 'Cambios guardados' : 'Peso guardado', undo);
  } catch (error) {
    toast(error.message);
  }
}

export const history = {
  draw(params) {
    const tabs = store.tracksFood ? TABS : TABS.filter(([id]) => id !== 'comida');
    const tab = tabs.some(([id]) => id === params.tab) ? params.tab : 'todo';
    const body = { todo: all, actividad: activity, comida: meals, sueno: sleep, peso: weight }[tab](params);
    return el('div', { class: 'stack' },
      el('header', { class: 'home-head' }, el('h1', {}, 'Historial'), roundButton('calendar', 'Ver el mes', () => go('month'))),
      choices(tabs, tab, (next) => swap('history', { tab: next }), 'segmented tabs', 'Qué ver'), body);
  },
};

// ---------- El mes ----------

export const month = {
  tab: 'history',
  draw(params) {
    const today = store.today();
    const shown = params.month ?? today.slice(0, 7);
    const first = `${shown}-01`;
    const count = new Date(Number(shown.slice(0, 4)), Number(shown.slice(5, 7)), 0).getDate();
    const blanks = (dateOf(first).getDay() + 6) % 7;
    const days = Array.from({ length: count }, (_, i) => addDays(first, i));
    const selected = params.key ?? (shown === today.slice(0, 7) ? today : days.at(-1));
    const move = (n) => {
      const date = dateOf(first);
      date.setMonth(date.getMonth() + n);
      swap('month', { month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` }, { keepScroll: true });
    };
    const reached = days.filter((key) => key < today && key >= store.firstDay() && metCount(store.status(key)) === store.goalCount).length;
    const status = store.status(selected);
    return el('div', { class: 'stack' }, pageHead('Tu mes', 'Tocá un día para verlo'),
      el('section', { class: 'card pad' },
        el('div', { class: 'month-head' }, roundButton('back', 'Mes anterior', () => move(-1), first <= store.firstDay() ? 'invisible' : 'plain'), el('h2', {}, `${monthName(first)}${shown.slice(0, 4) === today.slice(0, 4) ? '' : ` ${shown.slice(0, 4)}`}`), roundButton('next', 'Mes siguiente', () => move(1), shown >= today.slice(0, 7) ? 'invisible' : 'plain')),
        el('div', { class: 'month' }, ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => el('span', { class: 'month-letter', 'aria-hidden': 'true' }, d)),
          Array.from({ length: blanks }, () => el('span')),
          days.map((key) => {
            const out = key > today || key < store.firstDay();
            const met = out ? 0 : metCount(store.status(key));
            return el('button', { type: 'button', disabled: out, class: `month-day ${out ? '' : level(met)}`, 'aria-pressed': String(key === selected), 'aria-label': out ? dayName(key) : `${dayName(key)}: ${ofGoals(met)}`, onclick: () => swap('month', { ...params, month: shown, key }, { keepScroll: true }) }, String(Number(key.slice(8))));
          })),
        el('div', { class: 'month-key' }, el('span', {}, reached ? `${plural(reached, 'día completo', 'días completos')}` : 'Objetivos cumplidos'), el('span', {}, '0', Array.from({ length: store.goalCount + 1 }, (_, n) => el('i', { class: level(n) })), String(store.goalCount)))),
      el('div', { class: 'day-head' }, el('h2', {}, selected === today ? `Hoy, ${dayName(selected).toLowerCase()}` : dayName(selected)), el('span', {}, `${metCount(status)} de ${store.goalCount}`)),
      goalRows(status),
      el('button', { type: 'button', class: 'button', onclick: () => go('day', { key: selected }) }, 'Ver el día completo'));
  },
};
