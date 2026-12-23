// Un ejercicio: recorrido, ritmo, pulsaciones, kilómetro a kilómetro. Y la hoja para cargar uno a mano.
import { store } from '../app-store.js';
import { back, choices, el, empty, field, icon, openSheet, pageHead, render, roundButton, stepper, toast } from '../dom.js';
import { isRead, sourceText } from '../source.js';
import { heartChart, routeMap } from '../charts.js';
import { WORKOUT_TYPES, atMinutes, dayMove, dec, minutesOf, hrZones, num, pace, parseNumber, relativeDay, timeOf, workoutKcal, workoutName } from '../health.js';

const ZONES = [['Baja', 'var(--zone1)'], ['Suave', 'var(--zone2)'], ['Media', 'var(--ok)'], ['Alta', 'var(--low)'], ['Máxima', 'var(--out)']];

async function share(workout, title) {
  const text = `${title}: ${workout.km ? `${dec(workout.km)} km en ` : ''}${num(workout.min)} min`;
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      toast('Copiado para pegar donde quieras');
    }
  } catch (error) {
    if (error.name !== 'AbortError') toast('No se pudo compartir.');
  }
}

export const workout = {
  tab: 'history',
  draw({ id }) {
    const w = store.find('workouts', id);
    if (!w) return el('div', { class: 'stack' }, pageHead('Ejercicio'), empty('Este ejercicio ya no está', 'Puede que lo hayas borrado.'));
    const name = workoutName(w);
    const key = w.at.slice(0, 10);
    const goal = store.goals(key).move;
    const total = dayMove(store.day(key));
    const stats = [w.km && [dec(w.km), 'km'], [`${num(w.min)}:00`, 'minutos'], w.km && (w.type === 'bici' ? [dec(w.km / (w.min / 60)), 'km por hora'] : [pace(w.min / w.km), 'por km'])].filter(Boolean);
    if (!w.km && w.hrAvg) stats.push([num(w.hrAvg), 'pulsaciones']);
    const extra = [w.kcal != null && [num(w.kcal), 'kcal gastadas'], w.climb != null && [`${num(w.climb)} m`, 'de subida'], w.cadence && [num(w.cadence), 'pasos por min']].filter(Boolean);
    const paces = (w.splits ?? []).map(([, p]) => p);
    const [fast, slow] = [Math.min(...paces), Math.max(...paces)];
    // Las del reloj no llegan: se calculan con la edad, si la persona la cargó.
    const zones = w.zones ?? (w.hr && store.hasProfile ? hrZones(w.hr, w.min, store.state.profile.age) : null);
    const zoneTotal = zones?.reduce((a, b) => a + b, 0);
    const remove = async () => {
      const undo = store.remove('workouts', w.id);
      await back();
      toast('Ejercicio borrado', undo);
    };
    return el('div', { class: 'stack' },
      pageHead(name, `${relativeDay(key, store.today())}, de ${timeOf(w.at)} a ${timeOf(atMinutes(key, minutesOf(w.at) + w.min))}`,
        w.source === 'mano' && roundButton('edit', 'Editar', () => workoutSheet(w)), roundButton('trash', 'Borrar', remove), roundButton('share', 'Compartir', () => share(w, name))),
      w.route && el('div', { class: 'card map' }, routeMap(w.route, { real: isRead(w) })),
      el('div', { class: 'stats' }, stats.map(([value, label]) => el('div', {}, el('strong', {}, value), el('span', {}, label)))),
      total >= goal ? el('p', { class: 'banner ok' }, icon('check', 20), `Objetivo del día cumplido: ${num(total)} de ${num(goal)} min`)
        : el('p', { class: 'banner low' }, icon('target', 20), `${num(total)} de ${num(goal)} min del objetivo del día`),
      (w.hr || (w.zones && w.hrAvg)) && el('section', { class: 'card pad' }, el('div', { class: 'card-title' }, el('h2', {}, 'Pulsaciones'), el('span', {}, el('b', {}, num(w.hrAvg)), ' promedio, ', el('b', {}, num(w.hrMax)), ' máxima')), w.hr && heartChart(w.hr, w.hrAvg, w.hrMax ?? undefined),
        zones && el('div', { class: 'zones' }, zones.map((m, i) => m > 0 && el('i', { style: { flexGrow: String(m / zoneTotal), background: ZONES[i][1] } }))),
        zones && el('div', { class: 'legend zone-legend' }, zones.map((m, i) => el('span', {}, el('i', { style: { background: ZONES[i][1] } }), ZONES[i][0], el('b', {}, `${m} min`))))),
      paces.length > 0 && el('section', { class: 'card pad' }, el('h2', {}, 'Kilómetro a kilómetro'), el('div', { class: 'splits' }, w.splits.map(([km, p], i) => el('div', {}, el('span', {}, km === 1 ? String(i + 1) : dec(km)), el('span', { class: 'split-track' }, el('i', { class: p === fast ? 'best' : '', style: { width: `${100 - ((p - fast) / (slow - fast || 1)) * 45}%` } })), el('b', {}, pace(p)))))),
      extra.length > 0 && el('div', { class: `card three ${extra.length < 3 ? 'fewer' : ''}` }, extra.map(([value, label]) => el('div', {}, el('strong', {}, value), el('span', {}, label)))),
      isRead(w) && el('p', { class: 'hint' }, `De ${sourceText(w)}${w.both ? ' y directo de Garmin' : ''}.${!w.zones && zones ? ' Las zonas son aproximadas, según tu edad.' : ''}`),
      w.source === 'mano' && el('p', { class: 'hint' }, 'Lo cargaste a mano: las calorías son aproximadas y no hay pulsaciones.'));
  },
};

/** Cargar o cambiar un ejercicio a mano. */
export async function workoutSheet(existing = null) {
  const saved = await openSheet(existing ? 'Cambiar el ejercicio' : 'Cargar un ejercicio', (close) => {
    let type = existing?.type ?? 'caminata';
    let min = existing?.min ?? 30;
    const types = el('div');
    const minutes = el('div', { class: 'field' });
    const km = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Opcional', value: existing?.km ? dec(existing.km) : '' });
    const kmField = field('Kilómetros', km);
    const date = el('input', { type: 'date', value: existing?.at.slice(0, 10) ?? store.today(), max: store.today(), min: store.firstDay(), required: true });
    const start = existing ? minutesOf(existing.at) : Math.max(0, store.minutes() - 30);
    const time = el('input', { type: 'time', value: atMinutes('2026-01-01', start).slice(11), required: true });
    const error = el('p', { class: 'hint text-out', role: 'alert' });
    const draw = () => {
      types.replaceChildren(choices(Object.entries(WORKOUT_TYPES).map(([id, t]) => [id, t.name]), type, (id) => { type = id; draw(); }, 'chips', 'Qué hiciste'));
      minutes.replaceChildren(el('span', {}, 'Cuánto tiempo'), stepper('minutos', (d) => { min = Math.min(600, Math.max(5, min + d * 5)); draw(); }, el('b', { class: 'stepper-big' }, `${min} min`)));
      kmField.hidden = !WORKOUT_TYPES[type].distance;
    };
    draw();
    return el('form', { class: 'stack', onsubmit: (event) => {
      event.preventDefault();
      const at = `${date.value}T${time.value}`;
      const distance = WORKOUT_TYPES[type].distance && km.value.trim() ? parseNumber(km.value) : null;
      if (at > store.now()) error.textContent = 'Esa hora todavía no llegó.';
      else if (WORKOUT_TYPES[type].distance && km.value.trim() && (distance == null || distance <= 0 || distance > 500)) error.textContent = 'Los kilómetros van en números, por ejemplo 5,8.';
      else close({ ...(existing ?? {}), type, at, min, km: distance, kcal: workoutKcal(type, min, store.weights()[0]?.kg ?? 65), climb: null, cadence: null, source: 'mano' });
    } }, types, minutes, kmField, el('div', { class: 'two' }, field('Día', date), field('Hora de inicio', time)), error, el('button', { class: 'button primary large' }, existing ? 'Guardar cambios' : 'Guardar ejercicio'));
  });
  if (!saved) return;
  try {
    const undo = store.put('workouts', saved);
    if (existing) render();
    toast(existing ? 'Cambios guardados' : 'Ejercicio guardado', undo);
  } catch (error) {
    toast(error.message);
  }
}
