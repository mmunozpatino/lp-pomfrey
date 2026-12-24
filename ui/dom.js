// Lo que comparten todas las pantallas: crear elementos, íconos, navegar, hojas que suben desde abajo y avisos.

export const $ = (selector, root = document) => root.querySelector(selector);

function fill(node, props, children) {
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (name === 'style') for (const [k, v] of Object.entries(value)) k.startsWith('--') ? node.style.setProperty(k, v) : (node.style[k] = v);
    else if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (['value', 'checked', 'disabled', 'selected', 'srcObject', 'muted'].includes(name)) node[name] = value;
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat(3).filter((child) => child != null && child !== false));
  return node;
}
/** el('button', { class: 'x', onclick }, 'texto', otroElemento) */
export const el = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const svg = (tag, props, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', tag), props, children);

const ICONS = {
  steps: 'M8 4c2 0 3 1.800 3 4.200 0 2-.8 3.300-.8 4.800H6.200C6 11.200 5 10 5 7.700 5 5.200 6.200 4 8 4zM6.300 16h3.800c0 2-.5 3-1.900 3s-1.900-1-1.900-3zM16.300 6.500c1.800 0 3 1.400 3 3.900 0 2.300-1 3.400-1.200 5.100h-4c0-1.500-.8-2.800-.8-4.800 0-2.400 1-4.200 3-4.200zM14.200 18.500H18c0 1.800-.5 2.500-1.900 2.500s-1.900-.7-1.900-2.500z',
  sleep: 'M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500z',
  move: 'M3 12h4l3-8 4 16 3-8h4',
  kcal: 'M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 3.500-3 6.500V13h3zM17 13v8',
  weight: 'M7.500 3.500h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4zM8 10a5.500 5.500 0 0 1 8 0l-2 2h-4z',
  today: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7v5l3.500 2',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  barcode: 'M4 6v12M8 6v12M11.5 6v12M16 6v12M20 6v12',
  history: 'M4 20V11M10 20V4M16 20v-6M21 20H3',
  target: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  strength: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10',
  carrera: 'M3 12h4l3-8 4 16 3-8h4',
  caminata: 'M13 4.500h.01M13 8l-3 5 3 2.500V20M10 13l-2.500 7M13 8l-3.500 1.500L8.500 13M13 8l2.500 3.500 2.500.5',
  bici: 'M6 13.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM18 13.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM6 17l4-8h5l3 8M10 9l3 8H6M14 5.500h2.500',
  fuerza: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10',
  movilidad: 'M12 4.500h.01M12 8v6M5 9.500l7-1.500 7 1.500M12 14l-5 5.500M12 14l5 5.500',
  natacion: 'M3 17c1.500 1.300 3 1.300 4.500 0s3-1.300 4.500 0 3 1.300 4.500 0 3-1.300 4.500 0M17 7h.01M4 13l6-5 4 5M10 8l3-2',
  otro: 'M12 5v14M5 12h14M7 7l10 10M17 7L7 17',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  minus: 'M6 12h12',
  plus: 'M12 6v12M6 12h12',
  close: 'M7 7l10 10M17 7L7 17',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  hide: 'M4 4l16 16M9.500 5.800A9.500 9.500 0 0 1 12 5.500c5 0 8 4 9 6.500-.4 1-1.200 2.300-2.300 3.500M6 7.500C4.300 8.900 3.400 10.700 3 12c1 2.500 4 6.500 9 6.500 1.500 0 2.800-.3 4-.9M10 10a3 3 0 0 0 4 4',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  image: 'M6.500 4.500h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3zM4 16l5-5 4 4 3-3 4 4',
  edit: 'M5 19h3L19 8l-3-3L5 16z',
  calendar: 'M6.500 5h11a2.500 2.500 0 0 1 2.500 2.500v10a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 17.500v-10A2.500 2.500 0 0 1 6.500 5zM4 10h16M8.500 3v4M15.500 3v4',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 11v5M13.500 11v5',
  share: 'M12 15V4M8 8l4-4 4 4M5 14v5h14v-5',
  repeat: 'M4 11a7 7 0 0 1 12-4.500L19 9M19 4v5h-5M20 13a7 7 0 0 1-12 4.500L5 15M5 20v-5h5',
  spark: 'M12 3c.9 6.300 2.700 8.100 9 9-6.300.9-8.100 2.700-9 9-.9-6.300-2.700-8.100-9-9 6.300-.9 8.100-2.700 9-9z',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20',
};
export const icon = (name, size = 22) => svg('svg', { class: 'icon', viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));

export const roundButton = (name, label, onclick, extra = '') => el('button', { type: 'button', class: `round ${extra}`, 'aria-label': label, onclick }, icon(name, 21));

// ---------- Navegación ----------
// Cada pantalla es un paso del historial del navegador: "Atrás" de Android vuelve a la anterior y, en Hoy, sale. Las
// hojas también son un paso, así que "Atrás" las cierra.

history.scrollRestoration = 'manual';
const TABS = ['today', 'history', 'goals'];
let views = {};
/** Una pantalla con `when` existe solo mientras dé true (las de comida, si se registran comidas). */
const canShow = (view) => Boolean(views[view]) && (views[view].when?.() ?? true);
let current = { view: 'today', params: {} };
let depth = 0;
let leave = null;
const sheets = [];
let afterBack = [];

export const currentView = () => current;

export function render({ keepScroll = true } = {}) {
  const main = $('#view');
  const top = window.scrollY;
  leave?.();
  leave = null;
  const view = views[current.view];
  const node = view.draw(current.params, { onLeave: (fn) => { leave = fn; } });
  main.replaceChildren(node);
  main.className = `view view-${current.view}`;
  document.body.classList.toggle('no-nav', Boolean(view.full));
  document.querySelectorAll('#nav [data-tab]').forEach((button) => {
    const on = button.dataset.tab === (view.tab ?? current.view);
    if (on) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  window.scrollTo(0, keepScroll ? top : 0);
}

const state = () => ({ ...current, depth });
function show(view, params, scroll = 0) {
  if (!canShow(view)) [view, params, scroll] = ['today', {}, 0];
  current = { view, params: params ?? {} };
  render({ keepScroll: false });
  window.scrollTo(0, scroll);
}
const rememberScroll = () => history.replaceState({ ...history.state, scroll: window.scrollY }, '');

/** Abre una pantalla encima de la actual. */
export async function go(view, params = {}) {
  await closeSheets();
  if (!canShow(view)) return;
  $('#toast')?.remove();
  rememberScroll();
  depth += 1;
  current = { view, params };
  history.pushState(state(), '');
  show(view, params);
}
/** Cambia la pantalla actual sin sumar un paso (por ejemplo, otra pestaña del historial). */
export function swap(view, params = {}, { keepScroll = false } = {}) {
  current = { view, params };
  history.replaceState(state(), '');
  render({ keepScroll });
}
/** Las pestañas de abajo: desde Hoy se entra a otra; entre las otras se reemplaza; volver a Hoy desarma el camino. */
export async function goTab(view) {
  await closeSheets();
  if (current.view === view && !Object.keys(current.params).length) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (!TABS.includes(view)) return go(view);
  if (view === 'today') return home();
  if (depth > 0) await back(depth);
  return go(view);
}
/** Vuelve `steps` pasos y espera a que la pantalla haya cambiado. */
export function back(steps = 1) {
  if (depth < steps) steps = depth;
  if (steps <= 0) {
    show('today');
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    afterBack.push(resolve);
    history.go(-steps);
  });
}
export const home = async () => {
  await closeSheets();
  if (depth > 0) await back(depth);
  else show('today');
};

window.addEventListener('popstate', (event) => {
  const next = event.state ?? { view: 'today', params: {}, depth: 0 };
  // Si había hojas abiertas por encima de adonde se volvió, se cierran.
  while (sheets.length > (next.sheet ?? 0)) sheets.pop().finish();
  const moved = next.depth !== depth || next.view !== current.view;
  depth = next.depth;
  if (moved) show(next.view, next.params, next.scroll ?? 0);
  afterBack.splice(0).forEach((resolve) => resolve());
});

export function startViews(map) {
  views = map;
  const saved = history.state;
  if (saved?.view && canShow(saved.view) && !saved.sheet && !views[saved.view].full) {
    depth = saved.depth ?? 0;
    show(saved.view, saved.params, saved.scroll ?? 0);
  } else {
    history.replaceState(state(), '');
    show('today');
  }
  document.querySelectorAll('#nav [data-tab]').forEach((button) => button.addEventListener('click', () => {
    const { menu } = views[button.dataset.tab];
    if (menu) menu();
    else goTab(button.dataset.tab);
  }));
}

// ---------- Hojas ----------

/**
 * Abre una hoja. content(close) devuelve lo de adentro. Resuelve con lo que se le pase a close(valor), o undefined
 * si se cerró con "Atrás", tocando afuera o con la X. kind: 'centered', o 'menu' (flota arriba de la barra).
 */
export function openSheet(title, content, { modal = false, kind = modal ? 'centered' : '' } = {}) {
  return new Promise((resolve) => {
    let result;
    const sheet = {};
    const close = (value) => {
      result = value;
      if (sheets.at(-1) === sheet) closeTop();
    };
    const dialog = el('dialog', { class: `sheet ${kind}`, 'aria-label': title },
      el('div', { class: 'sheet-head' }, el('h2', {}, title), roundButton('close', 'Cerrar', () => close())),
      el('div', { class: 'sheet-body' }));
    sheet.finish = () => {
      if ($('#toast') && dialog.contains($('#toast'))) document.body.append($('#toast'));
      dialog.close();
      dialog.remove();
      resolve(result);
    };
    $('.sheet-body', dialog).append(...[content(close)].flat());
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
    document.body.append(dialog);
    sheets.push(sheet);
    history.pushState({ ...state(), sheet: sheets.length }, '');
    dialog.showModal();
  });
}
function closeTop() {
  return new Promise((resolve) => {
    afterBack.push(resolve);
    history.back();
  });
}
async function closeSheets() {
  while (sheets.length) await closeTop();
}
export const sheetOpen = () => sheets.length > 0;

// ---------- Avisos ----------

let toastTimer = 0;
/** Un aviso abajo, con "Deshacer" (u otra acción) si se le pasa `undo`. */
export function toast(text, undo = null, action = 'Deshacer') {
  $('#toast')?.remove();
  clearTimeout(toastTimer);
  const node = el('div', { id: 'toast', role: 'status' }, el('span', {}, text),
    undo && el('button', { type: 'button', onclick: () => { undo(); node.remove(); } }, action));
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(node);
  toastTimer = setTimeout(() => node.remove(), undo ? 6000 : 3500);
}

// ---------- Piezas ----------

/** − valor +. onStep(-1 | 1). Mantener apretado repite. */
export function stepper(label, onStep, value = null) {
  const button = (direction) => {
    let timer = 0;
    let repeated = false;
    const stop = () => clearTimeout(timer);
    // El dedo se puede levantar cuando la pantalla ya se redibujó y este botón no está: se escucha en la ventana.
    const press = () => {
      repeated = false;
      for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, stop, { once: true });
      again(450);
    };
    const again = (wait) => { timer = setTimeout(() => { repeated = true; onStep(direction); again(90); }, wait); };
    return el('button', { type: 'button', class: `step ${direction > 0 ? 'plus' : ''}`, 'aria-label': `${direction > 0 ? 'Más' : 'Menos'}: ${label}`,
      onpointerdown: press, onpointerleave: stop,
      oncontextmenu: (event) => event.preventDefault(),
      onclick: () => { stop(); if (!repeated) onStep(direction); repeated = false; } }, icon(direction > 0 ? 'plus' : 'minus', 20));
  };
  return el('div', { class: 'stepper' }, button(-1), value, button(1));
}

/** Botones donde se elige uno. options: [[valor, texto]]. */
export const choices = (options, selected, onPick, cls = 'segmented', label = '') => el('div', { class: cls, role: 'group', 'aria-label': label || null },
  options.map(([value, text]) => el('button', { type: 'button', 'aria-pressed': String(value === selected), onclick: () => onPick(value) }, text)));

export const field = (label, input, hint = '') => el('label', { class: 'field' }, el('span', {}, label), input, hint && el('small', {}, hint));
export const empty = (title, text, action = null) => el('div', { class: 'empty' }, icon('spark', 30), el('strong', {}, title), el('p', {}, text), action);
export const pageHead = (title, sub, ...actions) => el('header', { class: 'page-head' }, roundButton('back', 'Volver', () => back()), el('div', { class: 'grow' }, el('h1', {}, title), sub && el('p', {}, sub)), actions);
