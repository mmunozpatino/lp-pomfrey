// Objetivos y lo recomendado según el perfil y las últimas semanas.
import { store } from '../app-store.js';
import { choices, el, field, go, icon, openSheet, pageHead, render, stepper, toast } from '../dom.js';
import { ACTIVITY, GOAL_INFO, addDays, average, clampGoal, dailyKcal, dayMove, dec, goalAdvice, goalText, goalsFor, hm, joinWords, lastDays, num, parseNumber, plural, stepGoal, weekStart, weekday } from '../health.js';

const currentKg = () => store.weights()[0]?.kg ?? null;
/** Las calorías para mantener el peso. null si faltan datos o no registra comidas. */
const maintain = () => {
  if (!store.tracksFood) return null;
  const kg = currentKg();
  return kg && store.hasProfile ? dailyKcal(store.state.profile, kg) : null;
};
const noteOf = (goal, days) => {
  const judged = days.map((key) => store.status(key).find((s) => s.goal === goal)).filter((s) => s.state === 'ok' || s.state === 'miss');
  return judged.length ? `${judged.filter((s) => s.state === 'ok').length} de ${plural(judged.length, goal === 'sleep' ? 'noche' : 'día', goal === 'sleep' ? 'noches' : 'días')}` : 'Sin datos';
};

function change(patch, message = null) {
  try {
    const undo = store.setGoals(patch);
    if (message) toast(message, undo);
  } catch (error) {
    toast(error.message);
  }
}

async function typeGoal(goal) {
  const info = GOAL_INFO[goal];
  const now = store.goals()[goal];
  const value = await openSheet(info.name, (close) => {
    const isSleep = goal === 'sleep';
    const main = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'huge', value: isSleep ? String(Math.floor(now / 60)) : String(now), 'aria-label': isSleep ? 'Horas' : info.name, autofocus: true, onfocus: (event) => event.target.select() });
    const rest = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'huge', value: String(now % 60), 'aria-label': 'Minutos' });
    const error = el('p', { class: 'hint text-out', role: 'alert' });
    return el('form', { class: 'stack', onsubmit: (event) => {
      event.preventDefault();
      const [a, b] = [parseNumber(main.value.replace(/\.(?=\d{3}$)/, '')), isSleep ? parseNumber(rest.value || '0') : 0];
      const total = a == null || b == null || (isSleep && b > 59) ? null : isSleep ? a * 60 + b : a;
      if (total == null || total < info.min || total > info.max) error.textContent = `Poné un valor entre ${goalText(goal, info.min)} y ${goalText(goal, info.max)}.`;
      else close(clampGoal(goal, total));
    } }, el('div', { class: 'type-goal' }, main, el('span', {}, isSleep ? 'h' : info.unit), isSleep && [rest, el('span', {}, 'min')]), error, el('button', { class: 'button primary large' }, 'Guardar'));
  });
  if (value != null && value !== now) change({ [goal]: value });
}

export const goals = {
  draw() {
    const today = store.today();
    const values = store.goals();
    const week = lastDays(today, 7);
    const kcalFor = maintain();
    let strengthDone = 0;
    for (let key = weekStart(today); key <= today; key = addDays(key, 1)) if (store.day(key).workouts.some((w) => w.type === 'fuerza')) strengthDone += 1;
    return el('div', { class: 'stack' }, el('h1', {}, 'Objetivos'),
      el('button', { type: 'button', class: 'hero-button', onclick: () => go('advice') }, el('span', { class: 'grow' }, el('strong', {}, 'Recomendado para vos'), el('span', {}, 'Según tus datos y tus últimas semanas')), icon('next', 22)),
      goalsFor(store.tracksFood).map((goal) => {
        const info = GOAL_INFO[goal];
        const advice = goalAdvice(goal, values[goal], kcalFor);
        return el('section', { class: 'card goal' }, el('div', { class: 'goal-top' }, icon(goal), el('h2', {}, info.name), el('span', {}, noteOf(goal, week))),
          el('div', { class: 'goal-main' }, el('button', { type: 'button', class: 'goal-value', 'aria-label': `${info.name}: ${goalText(goal, values[goal])} ${info.unit}. Tocá para escribirlo`, onclick: () => typeGoal(goal) }, el('strong', {}, goalText(goal, values[goal])), el('span', {}, info.unit)),
            stepper(info.name, (direction) => { const next = stepGoal(goal, store.goals()[goal], direction); if (next !== store.goals()[goal]) change({ [goal]: next }); })),
          el('div', { class: 'goal-note' }, el('span', { class: advice.ok ? 'text-ok' : 'text-low' }, advice.text), !advice.ok && el('button', { type: 'button', class: 'button light small', onclick: () => change({ [goal]: advice.use }) }, `Usar ${goalText(goal, advice.use)}`)));
      }),
      values.strength && el('section', { class: 'card goal' }, el('div', { class: 'goal-top' }, icon('strength'), el('h2', {}, 'Fuerza'), el('span', {}, `${strengthDone} esta semana`)),
        el('div', { class: 'goal-main' }, el('div', { class: 'goal-value' }, el('strong', {}, String(values.strength)), el('span', {}, `${values.strength === 1 ? 'día' : 'días'} por semana`)),
          stepper('Fuerza', (direction) => change({ strength: Math.min(7, Math.max(1, store.goals().strength + direction)) }))),
        el('div', { class: 'goal-note' }, el('span', { class: values.strength >= 2 ? 'text-ok' : 'text-low' }, values.strength >= 2 ? 'Dentro de lo recomendado' : 'Recomendado: 2 por semana'), el('button', { type: 'button', class: 'link', onclick: () => change({ strength: null }, 'Objetivo de fuerza quitado') }, 'Quitar'))),
      el('p', { class: 'hint' }, 'Los cambios valen desde hoy. Los días anteriores se siguen midiendo con el objetivo que tenías.'));
  },
};

// ---------- Recomendado ----------

function advices() {
  const today = store.today();
  const values = store.goals();
  const month = lastDays(addDays(today, -1), 28).map((key) => ({ key, day: store.day(key) }));
  const week = month.slice(-7);
  const steps = average(month.map(({ day }) => day.steps).filter((v) => v != null));
  const sleeps = week.filter(({ day }) => day.sleep);
  const short = sleeps.filter(({ day }) => day.sleep.minutes < 420).map(({ key }) => weekday(key));
  const weeks = [0, 1, 2, 3].map((i) => month.slice(i * 7, i * 7 + 7).reduce((sum, { day }) => sum + dayMove(day), 0));
  const strong = week.filter(({ day }) => day.workouts.some((w) => w.type === 'fuerza')).map(({ key }) => weekday(key));
  const kcalFor = maintain();
  const [low, high] = [Math.min(...weeks), Math.max(...weeks)];
  return [
    { name: 'Pasos', value: '7.000 o más', source: 'Fuente: The Lancet Public Health, 2025', on: values.steps >= 7000, use: { steps: 7000 },
      why: steps == null ? 'Desde ahí se ve la mayor parte del beneficio para la salud.' : steps >= 7000 ? `Venís haciendo unos ${num(Math.round(steps / 100) * 100)} por día: ya estás ahí.` : `Venís haciendo unos ${num(Math.round(steps / 100) * 100)} por día. Sumar de a 1.000 es un buen comienzo.` },
    { name: 'Sueño', value: '7 h o más', source: 'Fuente: CDC, de 18 a 60 años', on: values.sleep >= 420, use: { sleep: 420 },
      why: sleeps.length ? `Tu promedio de la semana es ${hm(average(sleeps.map(({ day }) => day.sleep.minutes)))}. ${short.length ? `Dormiste menos de 7 h ${short.length > 3 ? `${short.length} noches` : `el ${joinWords(short)}`}.` : 'Llegaste todas las noches.'}` : 'Es lo que necesita la mayoría de las personas adultas.' },
    { name: 'Ejercicio por semana', value: '150 a 300 min', source: 'Fuente: Organización Mundial de la Salud', on: values.move >= 30, use: { move: 30 },
      why: high ? `En las últimas 4 semanas hiciste entre ${num(low)} y ${num(high)}. Con 30 minutos, 5 días, llegás.` : 'Con 30 minutos, 5 días por semana, llegás.' },
    { name: 'Fuerza', value: '2 días por semana', source: 'Fuente: Organización Mundial de la Salud', on: (values.strength ?? 0) >= 2, use: { strength: 2 }, action: 'Agregar',
      why: strong.length ? `En los últimos 7 días hiciste ${strong.length === 1 ? 'uno' : strong.length}: ${joinWords(strong)}.` : 'En los últimos 7 días no hiciste. Puede ser con pesas, bandas o tu propio peso.' },
    kcalFor && { name: 'Calorías', value: `${num(kcalFor)} kcal por día`, source: 'Cálculo: fórmula de Mifflin-St Jeor', on: values.kcal === kcalFor, use: { kcal: kcalFor }, why: 'Es lo que gastás por día, más o menos: sirve para mantener tu peso.' },
  ].filter(Boolean);
}

export const advice = {
  tab: 'goals',
  draw() {
    const { age, height, activity } = store.state.profile;
    const kg = currentKg();
    const food = store.tracksFood;
    const about = store.hasProfile ? `Actividad ${ACTIVITY[activity].name.toLowerCase()}. ${kg ? 'El peso es el último que se anotó.' : food ? 'Falta tu peso para calcular las calorías.' : ''}`
      : food ? 'Con tu edad, tu altura y tu peso puedo calcular las calorías.' : 'Con tu edad puedo calcular tus zonas de pulsaciones al entrenar.';
    return el('div', { class: 'stack' }, pageHead('Recomendado para vos'),
      el('section', { class: 'card pad profile-card' }, el('div', { class: 'grow' }, el('strong', {}, store.hasProfile ? `${age} años, ${dec(height / 100, 2)} m${kg ? `, ${dec(kg)} kg` : ''}` : 'Faltan tus datos'), el('p', { class: 'sub' }, about)), el('button', { type: 'button', class: 'link', onclick: profileSheet }, store.hasProfile ? 'Editar' : 'Completar')),
      advices().map((r) => el('section', { class: 'card pad advice' }, el('div', { class: 'advice-top' }, el('div', { class: 'grow' }, el('h2', { class: 'label' }, r.name), el('strong', {}, r.value)),
        r.on ? el('span', { class: 'pill ok' }, icon('check', 16), 'En uso') : el('button', { type: 'button', class: 'button light', onclick: () => change(r.use, `${r.name}: objetivo actualizado`) }, r.action ?? 'Usar')),
        el('p', {}, r.why), el('p', { class: 'hint' }, r.source))),
      el('p', { class: 'hint' }, 'Son guías generales para personas adultas. No reemplazan una consulta médica.'));
  },
};

export async function profileSheet() {
  const saved = await openSheet('Tus datos', (close) => {
    const profile = { ...store.state.profile };
    const known = store.hasProfile;
    const age = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', value: known ? String(profile.age) : '', placeholder: 'Años' });
    const height = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', value: known ? String(profile.height) : '', placeholder: '165' });
    const sex = el('div');
    const activity = el('div', { class: 'stack-tight' });
    const error = el('p', { class: 'hint text-out', role: 'alert' });
    const draw = () => {
      sex.replaceChildren(choices([['f', 'Mujer'], ['m', 'Varón'], ['x', 'Promedio de ambos']], profile.sex, (v) => { profile.sex = v; draw(); }, 'chips', 'Sexo para la fórmula'));
      activity.replaceChildren(...Object.entries(ACTIVITY).map(([id, a]) => el('button', { type: 'button', class: 'option', 'aria-pressed': String(id === profile.activity), onclick: () => { profile.activity = id; draw(); } }, el('span', { class: 'grow' }, el('strong', {}, a.name), el('span', {}, a.hint)), id === profile.activity && icon('check', 20))));
    };
    draw();
    return el('form', { class: 'stack', onsubmit: (event) => {
      event.preventDefault();
      const [a, h] = [parseNumber(age.value), parseNumber(height.value)];
      if (a == null || a < 18 || a > 110) error.textContent = 'La edad va de 18 a 110: las guías que usa la app son para personas adultas.';
      else if (h == null || h < 120 || h > 230) error.textContent = 'La altura va en centímetros, por ejemplo 165.';
      else close({ ...profile, age: Math.round(a), height: Math.round(h) });
    } }, el('div', { class: 'two' }, field('Edad', age), field('Altura en cm', height)), store.tracksFood && el('div', { class: 'field' }, el('span', {}, 'La fórmula de calorías usa'), sex), el('div', { class: 'field' }, el('span', {}, 'Cuánto te movés'), activity), error, el('button', { class: 'button primary large' }, 'Guardar'));
  });
  if (!saved) return;
  try {
    store.setProfile(saved);
    render();
    toast('Datos guardados');
  } catch (error) {
    toast(error.message);
  }
}
