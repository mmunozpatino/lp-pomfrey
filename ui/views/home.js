// La parte de Hoy que arma cada persona, y su modo de edición: ordenar, elegir tamaños y estilos, ocultar y agregar.
import { store } from '../app-store.js';
import { back, currentView, el, go, icon, toast } from '../dom.js';
import { HOME_ITEMS, SIZES, addItem, hiddenItems, hideItem, homeBlocks, moveItem, resizeItem, restyleItem, sameHome, styleOf } from '../home.js';
import { drawItem, homeItem, stylesFor } from './home-items.js';

/** Los renglones. draw(item, shape) dibuja cada dato. */
const grid = (items, draw, cls = '') => el('div', { class: `home-grid ${cls}` }, homeBlocks(items).map(({ type, items: group }) => (type === 'small'
  ? el('div', { class: 'card cells' }, group.map((item) => draw(item, 'small')))
  : group.map((item) => draw(item, type)))));

/** Al levantar el dedo, ese toque no tiene que contar en la pantalla que se acaba de abrir. */
function swallowClick() {
  const swallow = (event) => { event.stopPropagation(); event.preventDefault(); };
  window.addEventListener('click', swallow, { capture: true });
  const done = () => { for (const name of ['pointerup', 'pointercancel']) window.removeEventListener(name, done, true); setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60); };
  for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, done, true);
}

/** Mantener apretada una tarjeta abre la edición con esa tarjeta elegida. */
function holdToEdit(node) {
  let timer = 0;
  let from = null;
  const stop = () => { clearTimeout(timer); from = null; };
  node.addEventListener('pointerdown', (event) => {
    const id = event.target.closest('[data-id]')?.dataset.id;
    if (!id || event.button) return;
    from = [event.clientX, event.clientY];
    timer = setTimeout(() => { stop(); swallowClick(); go('arrange', { id }); }, 500);
  });
  node.addEventListener('pointermove', (event) => { if (from && Math.hypot(event.clientX - from[0], event.clientY - from[1]) > 10) stop(); });
  for (const name of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(name, stop);
  node.addEventListener('contextmenu', (event) => event.preventDefault());
  return node;
}

export function homeItems(key) {
  const shown = store.home().filter(({ id }) => homeItem(id, key).has);
  const draw = (item, shape) => {
    const node = drawItem(item, shape, key);
    node.dataset.id = item.id;
    if (['big', 'wide'].includes(shape)) node.classList.add('full');
    return node;
  };
  return [
    shown.length ? holdToEdit(grid(shown, draw)) : el('p', { class: 'hint home-none' }, 'Hoy está vacío. Agregá lo que quieras ver.'),
    el('button', { type: 'button', class: 'button quiet', onclick: () => go('arrange') }, icon('edit', 19), 'Editar esta pantalla'),
  ];
}

// ---------- Edición ----------

/** Lo que se está armando. Queda acá mientras dura la edición: la pantalla se puede redibujar si llegan datos. */
let editor = null;

const PICTURES = { big: ['M3 0h48a3 3 0 0 1 3 3v26a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z', ''], square: [square(0, 0, 25.5, 32), square(28.5, 0, 25.5, 32)], small: [square(0, 8, 16, 16), square(19, 8, 16, 16) + square(38, 8, 16, 16)] };
function square(x, y, w, h) { return `M${x + 3} ${y}h${w - 6}a3 3 0 0 1 3 3v${h - 6}a3 3 0 0 1-3 3h-${w - 6}a3 3 0 0 1-3-3v-${h - 6}a3 3 0 0 1 3-3z`; }
const NS = 'http://www.w3.org/2000/svg';
function picture(size) {
  const node = document.createElementNS(NS, 'svg');
  for (const [name, value] of [['viewBox', '0 0 54 32'], ['width', 54], ['height', 32], ['class', 'size-picture'], ['aria-hidden', 'true']]) node.setAttribute(name, value);
  PICTURES[size].forEach((d) => { const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); node.append(path); });
  return node;
}

const STYLE_PICTURES = { bars: 'M4 20v-6M9.300 20V9M14.700 20v-8M20 20V4', number: 'M5 8l3.500-3v14M14 8.500a3 3 0 1 1 5.300 2L13.500 19H20', ring: 'M12 3a9 9 0 1 1-8.600 6.300' };
function stylePicture(style) {
  const node = document.createElementNS(NS, 'svg');
  for (const [name, value] of [['viewBox', '0 0 24 24'], ['width', 20], ['height', 20], ['class', 'icon'], ['aria-hidden', 'true']]) node.setAttribute(name, value);
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', STYLE_PICTURES[style]);
  node.append(path);
  return node;
}
function stylePicker(item) {
  const options = stylesFor(item.id, item.size, store.today());
  if (!options.length) return el('p', { class: 'styles-none' }, 'En chico se ve solo el número. Los otros tamaños tienen más estilos.');
  const now = options.some(([style]) => style === styleOf(item)) ? styleOf(item) : 'bars';
  return el('div', { class: 'styles', role: 'group', 'aria-label': 'Estilo' }, options.map(([style, name]) => el('button', { type: 'button', 'data-focus': `style-${style}`, 'aria-pressed': String(style === now), onclick: () => { change(restyleItem(editor.items, item.id, style)); paint(); reveal(item.id); } }, stylePicture(style), name)));
}

function change(items, undo = null) {
  editor.undo = undo;
  editor.items = items;
}
const pick = (id) => { editor.selected = id; editor.undo = null; paint(); reveal(id); };

/** Que la tarjeta elegida no quede debajo del panel ni del encabezado. */
function reveal(id) {
  const node = editor.root.querySelector(`[data-id="${id}"]`);
  if (!node) return;
  const { top, bottom } = node.getBoundingClientRect();
  const from = editor.root.querySelector('.edit-head').getBoundingClientRect().bottom + 12;
  const to = editor.root.querySelector('.edit-panel').getBoundingClientRect().top - 12;
  if (top < from) window.scrollBy(0, top - from);
  else if (bottom > to) window.scrollBy(0, Math.min(bottom - to, top - from));
}

/** Arrastrar desde los puntitos. El orden cambia mientras se arrastra; lo que se toca queda en la raíz, que no se redibuja. */
function drag(id, event) {
  if (event.button || editor.dragging) return;
  event.preventDefault();
  const { root } = editor;
  let point = [event.clientX, event.clientY];
  let over = id;
  let frame = 0;
  const chip = el('div', { class: 'drag-chip', 'aria-hidden': 'true' }, HOME_ITEMS[id]);
  const follow = () => { chip.style.transform = `translate(${Math.max(10, Math.min(point[0] - 150, window.innerWidth - chip.offsetWidth - 10))}px, ${point[1] - 62}px)`; };
  const settle = () => {
    const hit = document.elementFromPoint(...point)?.closest('.edit-item')?.dataset.id;
    if (!hit || hit === over) return;
    over = hit;
    if (hit === id) return;
    change(moveItem(editor.items, id, editor.items.findIndex((item) => item.id === hit)));
    paint();
  };
  // Cerca de los bordes, la pantalla se corre sola.
  const tick = () => {
    const top = editor.root.querySelector('.edit-head').getBoundingClientRect().bottom;
    const push = point[1] < top + 40 ? -9 : point[1] > window.innerHeight - 120 ? 9 : 0;
    if (push) { window.scrollBy(0, push); settle(); }
    frame = requestAnimationFrame(tick);
  };
  const move = (e) => { if (e.pointerId !== event.pointerId) return; point = [e.clientX, e.clientY]; follow(); settle(); };
  const end = (e) => { if (!e || e.pointerId === event.pointerId) editor?.dragging?.stop(); };
  const stop = () => {
    cancelAnimationFrame(frame);
    chip.remove();
    root.removeEventListener('pointermove', move);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) root.removeEventListener(name, end);
    editor.dragging = null;
    paint();
  };
  editor.dragging = { id, stop };
  editor.selected = null;
  editor.undo = null;
  root.setPointerCapture(event.pointerId);
  root.addEventListener('pointermove', move);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(name, end);
  paint();
  root.append(chip);
  follow();
  frame = requestAnimationFrame(tick);
}

function panel() {
  const { items, selected, undo } = editor;
  const at = items.findIndex((item) => item.id === selected);
  if (at < 0) {
    return el('div', { class: 'edit-panel hint-panel', role: 'status' }, el('p', {}, undo?.text ?? 'Tocá una tarjeta para cambiar su tamaño y su estilo. Para moverla, arrastrala desde los puntitos.'),
      undo && el('button', { type: 'button', class: 'link', 'data-focus': 'undo', onclick: () => { change(undo.items); paint(); } }, 'Deshacer'));
  }
  const move = (to) => () => { change(moveItem(items, selected, to)); paint(); reveal(selected); };
  return el('section', { class: 'edit-panel', 'aria-label': HOME_ITEMS[selected] },
    el('div', { class: 'edit-panel-head' }, el('h2', {}, HOME_ITEMS[selected]),
      el('button', { type: 'button', class: 'edit-hide', onclick: () => { editor.selected = null; change(hideItem(items, selected), { items, text: `Ocultaste ${HOME_ITEMS[selected]}.` }); paint(); } }, icon('hide', 20), 'Ocultar')),
    el('div', { class: 'sizes', role: 'group', 'aria-label': 'Tamaño' }, Object.entries(SIZES).map(([size, name]) => el('button', { type: 'button', 'data-focus': size, 'aria-pressed': String(items[at].size === size), onclick: () => { change(resizeItem(items, selected, size)); paint(); reveal(selected); } }, picture(size), name))),
    stylePicker(items[at]),
    el('div', { class: 'two' },
      el('button', { type: 'button', class: 'button strong', 'data-focus': 'before', disabled: at === 0, onclick: move(at - 1) }, icon('up', 18), 'Mover antes'),
      el('button', { type: 'button', class: 'button strong', 'data-focus': 'after', disabled: at === items.length - 1, onclick: move(at + 1) }, icon('down', 18), 'Mover después')));
}

function paint() {
  const { root, items, selected, dragging } = editor;
  const key = store.today();
  const focus = root.contains(document.activeElement) && document.activeElement.dataset.focus;
  const draw = (item, shape) => {
    const { id } = item;
    const on = id === selected || id === dragging?.id;
    const node = drawItem(item, shape, key, () => (editor.selected === id ? pick(null) : pick(id)));
    node.setAttribute('aria-pressed', String(id === selected));
    node.dataset.focus = `item-${id}`;
    return el('div', { class: `edit-item ${['big', 'wide'].includes(shape) ? 'full' : ''} ${shape === 'small' ? 'is-cell' : ''} ${on ? 'on' : ''} ${id === dragging?.id ? 'moving' : ''}`, 'data-id': id }, node,
      // Con teclado o lector de pantalla se mueve desde el panel.
      el('span', { class: 'grip', 'aria-hidden': 'true', onpointerdown: (event) => drag(id, event) }, icon('grip', 22)));
  };
  const hidden = hiddenItems(items, store.tracksFood);
  const original = store.factoryHome();
  const parts = [
    el('header', { class: 'edit-head' }, el('button', { type: 'button', class: 'edit-cancel', onclick: () => leave(false) }, 'Cancelar'), el('h1', {}, 'Editar Hoy'), el('button', { type: 'button', class: 'button primary small', 'data-focus': 'done', onclick: () => leave(true) }, 'Listo')),
    items.length ? grid(items, draw, 'editing') : el('p', { class: 'hint home-none' }, 'Hoy está vacío. Agregá lo que quieras ver.'),
    el('h2', {}, 'Para agregar'),
    hidden.length ? el('div', { class: 'stack-tight' }, hidden.map((id) => {
      const item = homeItem(id, key);
      return el('button', { type: 'button', class: 'add-item', 'aria-label': `Agregar ${HOME_ITEMS[id]}`, onclick: () => { change(addItem(items, id)); pick(id); } },
        el('span', { class: 'grow' }, el('strong', {}, HOME_ITEMS[id]), el('span', {}, item.value === '–' ? item.note : `${item.value}, ${item.note.charAt(0).toLowerCase()}${item.note.slice(1)}`)), el('span', { class: 'step plus' }, icon('plus', 20)));
    })) : el('p', { class: 'hint' }, 'Ya está todo en Hoy. Lo que ocultes queda acá, sin perder sus datos.'),
    !sameHome(items, original) && el('button', { type: 'button', class: 'button quiet', onclick: () => { editor.selected = null; change(original, { items, text: 'Volviste al original.' }); paint(); window.scrollTo(0, 0); } }, icon('repeat', 19), 'Volver al original'),
    panel(),
  ].filter(Boolean);
  const chip = root.querySelector('.drag-chip');
  root.replaceChildren(...parts, ...(chip ? [chip] : []));
  root.classList.toggle('has-panel', Boolean(selected));
  if (focus) root.querySelector(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
}

async function leave(save) {
  editor.dragging?.stop();
  if (save) {
    try {
      store.setHome(editor.items);
    } catch (error) {
      toast(error.message);
      return;
    }
  }
  editor.closed = true;
  await back();
}

export const arrange = {
  full: true,
  draw({ id }, { onLeave }) {
    if (!editor) {
      const items = store.home();
      editor = { root: el('div', { class: 'stack edit-home' }), items, before: items, selected: items.some((item) => item.id === id) ? id : null, undo: null, dragging: null, closed: false };
      if (editor.selected) requestAnimationFrame(() => { if (editor?.selected) reveal(editor.selected); });
    }
    if (!editor.dragging) paint();
    onLeave(() => {
      // También se llama al redibujar la misma pantalla.
      if (currentView().view === 'arrange') return;
      const { items, before, closed, dragging } = editor;
      dragging?.stop();
      editor = null;
      if (!closed && !sameHome(items, before)) toast('No se guardaron los cambios de Hoy.', () => store.setHome(items), 'Guardar');
    });
    return editor.root;
  },
};
