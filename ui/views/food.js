// Cargar una comida: foto, código o escrita; después se revisan las porciones y se guarda. La misma pantalla de revisar
// sirve para cambiar o borrar una comida ya guardada.
import { store } from '../app-store.js';
import { back, choices, currentView, el, empty, field, go, home, icon, openSheet, render, roundButton, sheetOpen, stepper, svg, toast } from '../dom.js';
import { MEAL_KINDS, dayKcal, dec, macrosOf, mealKcal, mealKindAt, num, parseNumber, relativeDay, timeOf, addDays } from '../health.js';
import { PLATES, PRODUCTS, itemOf, parseMeal, plateMeal, searchFoods, sourceText, titleOf } from '../foods.js';
import { findProduct, gemini, native, recognizeFood, scanCode } from '../food-link.js';
import { cleanCode } from '../products.js';

/** La comida que se está revisando, y si ya estaba guardada. */
let draft = null;
let picked = { kind: null, mode: 'foto', text: '' };

/** Una ilustración de un plato: lo que se ve cuando no hay cámara o una comida no tiene foto. */
export function plateArt() {
  const grains = [[70, 88, 20], [84, 78, 70], [98, 86, 10], [76, 104, 50], [92, 100, 110], [106, 102, 40], [84, 116, 0], [100, 117, 80], [66, 98, 90], [112, 90, 60]];
  return svg('svg', { viewBox: '0 0 240 240', class: 'plate', 'aria-hidden': 'true' },
    svg('circle', { cx: 120, cy: 124, r: 104, fill: '#1c150f' }), svg('circle', { cx: 120, cy: 120, r: 104, fill: '#ddd8e6' }), svg('circle', { cx: 120, cy: 120, r: 98, fill: '#f6f3fa' }), svg('circle', { cx: 120, cy: 120, r: 76, fill: '#fbfafd', stroke: '#e4dfec' }),
    svg('circle', { cx: 88, cy: 98, r: 36, fill: '#e6dfc9' }), grains.map(([x, y, r]) => svg('ellipse', { cx: x, cy: y, rx: 6, ry: 2.6, fill: '#fffdf4', transform: `rotate(${r} ${x} ${y})` })),
    svg('path', { d: 'M126 92c-2-20 12-30 26-30 2 14-2 26-14 34zM140 92c4-18 20-24 34-18-2 16-14 24-30 24zM140 100c14-10 30-6 36 6-10 12-26 12-36 2z', fill: '#4e9a4a' }), svg('path', { d: 'M134 92c4-10 8-18 14-26M146 94c8-8 14-12 24-16', stroke: '#8bcf76', 'stroke-width': 2.5, fill: 'none' }),
    svg('circle', { cx: 146, cy: 92, r: 11, fill: '#e8543f' }), svg('circle', { cx: 146, cy: 92, r: 6.5, fill: '#ff8069' }), svg('circle', { cx: 164, cy: 104, r: 9.5, fill: '#e8543f' }), svg('circle', { cx: 164, cy: 104, r: 5.5, fill: '#ff8069' }),
    svg('path', { d: 'M76 160c0-18 24-26 48-24 28 2 46 10 44 26s-28 22-50 20c-24-1-42-6-42-22z', fill: '#bd722b' }), svg('path', { d: 'M82 158c0-14 22-20 42-18 24 2 38 8 36 20s-24 17-42 16c-20-1-36-6-36-18z', fill: '#dc9444' }), svg('path', { d: 'M96 146l12 24M116 143l12 27M137 145l10 20', stroke: '#8a4c18', 'stroke-width': 5, 'stroke-linecap': 'round' }));
}

const targetDay = () => currentView().params.day ?? store.today();
const defaultKind = () => mealKindAt(store.minutes());

function startDraft({ title, items, via, photo = null, kind = null, note = '' }) {
  const day = targetDay();
  const hours = { Desayuno: '08:30', Almuerzo: '13:00', Merienda: '17:00', Cena: '21:00', Colación: '11:00' };
  const chosen = kind ?? picked.kind ?? defaultKind();
  draft = { meal: { at: day === store.today() ? store.now() : `${day}T${hours[chosen]}`, kind: chosen, title, items, via, photo, source: 'mano' }, isNew: true, note, ownTitle: Boolean(title) };
  return go('meal', { draft: true });
}

// ---------- La cámara ----------

let camera = { stream: null, error: '', track: null };
function stopCamera() {
  camera.stream?.getTracks().forEach((track) => track.stop());
  camera = { stream: null, error: '', track: null };
}
async function startCamera(holder, hint, torch, scanning) {
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
    if (!holder.isConnected) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    stopCamera();
    camera.stream = stream;
    [camera.track] = stream.getVideoTracks();
    const video = el('video', { autoplay: true, playsinline: true, muted: true, srcObject: stream });
    holder.replaceChildren(video);
    if (!scanning) hint.textContent = 'Que entre todo el plato';
    torch.hidden = !camera.track.getCapabilities?.().torch;
  } catch {
    hint.textContent = native() ? `Sin permiso para la cámara: ${scanning ? 'escribí el código' : 'elegí una imagen'}` : `Sin cámara: uso un ${scanning ? 'código' : 'plato'} de ejemplo`;
  }
}
/** Achica una imagen a un cuadrado de 360 px: alcanza para verla y ocupa poco. */
function shrink(source, width, height) {
  const side = Math.min(width, height);
  const canvas = el('canvas', { width: 360, height: 360 });
  canvas.getContext('2d').drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, 360, 360);
  return canvas.toDataURL('image/jpeg', 0.72);
}
/** La foto entera, para reconocerla: con 1024 px de lado se distingue la comida y pesa poco. */
function whole(source, width, height) {
  const scale = Math.min(1, 1024 / Math.max(width, height));
  const canvas = el('canvas', { width: Math.round(width * scale), height: Math.round(height * scale) });
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}
const bothSizes = (source, width, height) => ({ photo: shrink(source, width, height), large: whole(source, width, height) });
async function photoOf(file) {
  const image = await createImageBitmap(file);
  return bothSizes(image, image.width, image.height);
}

/** Un plato de ejemplo, distinto cada vez: en el navegador, o para ver cómo es antes de conectar Gemini. */
function example(photo, screen) {
  screen.classList.add('looking');
  setTimeout(() => {
    if (!screen.isConnected) return;
    const kind = picked.kind ?? defaultKind();
    const plates = PLATES[kind];
    startDraft({ ...plateMeal(plates[store.nextPhoto() % plates.length]), kind, via: 'foto', photo, note: 'Es un ejemplo: no se miró la foto.' });
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1300);
}

/** Una hoja con una explicación y botones [[valor, texto]]: devuelve el elegido. */
const ask = (title, text, options) => openSheet(title, (close) => el('div', { class: 'stack' }, el('p', {}, text),
  options.map(([value, label], i) => el('button', { type: 'button', class: `button ${i ? '' : 'primary'}`, onclick: () => close(value) }, label))));

const FAILS = {
  limit: ['Se terminaron las fotos gratis', 'Gemini da una cantidad por día y por minuto. Probá en un rato, o cargala a mano con la foto.'],
  busy: ['Gemini no responde', 'Suele durar poco. Probá de nuevo, o cargala a mano con la foto.'],
  offline: ['No hay conexión', 'Para reconocer la foto hace falta internet. También podés cargarla a mano.'],
  key: ['Gemini no aceptó tu clave', 'Puede que la hayas borrado o que esté vencida. Pegá una nueva para seguir.'],
};

/** Mira la foto con Gemini. photo es la chica, que se guarda; large, la que se manda. */
async function recognize({ photo, large }, screen) {
  const byHand = () => startDraft({ title: '', items: [], via: 'foto', photo, note: 'Agregá abajo lo que comiste.' });
  if (!native()) return example(photo, screen);
  if (!gemini.connected) {
    const choice = await ask('Para reconocer fotos, conectá Gemini', 'Es la inteligencia artificial de Google. Se usa con una clave gratis que creás una sola vez.', [['connect', 'Conectar Gemini'], ['hand', 'Cargarla a mano con la foto'], ['example', 'Ver un ejemplo']]);
    if (!screen.isConnected) return undefined;
    if (choice === 'connect') return go('gemini', { from: 'food' });
    if (choice === 'hand') return byHand();
    return choice === 'example' ? example(photo, screen) : render();
  }
  screen.classList.add('looking');
  let failed;
  try {
    const { title, items } = await recognizeFood(large.split(',')[1]);
    if (!screen.isConnected) return undefined;
    if (items.length) return startDraft({ title: title || titleOf(items), items, via: 'foto', photo, note: 'Lo estimó Gemini mirando la foto: puede equivocarse, sobre todo en los gramos. Corregí lo que haga falta.' });
    failed = ['No vi comida en la foto', 'Probá más cerca, con más luz y con todo el plato adentro.'];
  } catch (error) {
    if (!screen.isConnected) return undefined;
    failed = FAILS[error.code] ?? ['No se pudo reconocer la foto', error.message];
    if (error.code === 'key') failed.key = true;
  }
  screen.classList.remove('looking');
  const choice = await ask(failed[0], failed[1], [failed.key ? ['connect', 'Cambiar la clave'] : ['again', 'Sacar otra'], ['hand', 'Cargarla a mano con la foto']]);
  if (!screen.isConnected) return undefined;
  if (choice === 'connect') return go('gemini', { from: 'food' });
  return choice === 'hand' ? byHand() : render();
}

// ---------- Códigos de barras ----------

/** Mira la cámara varias veces por segundo hasta encontrar un código bien leído. */
async function watchCodes(holder, screen, onCode) {
  while (screen.isConnected && !screen.classList.contains('looking')) {
    const video = holder.querySelector('video');
    if (video?.videoWidth && !document.hidden && !sheetOpen()) {
      // Solo la franja del medio, que es lo que muestra el marco.
      const [w, h] = [video.videoWidth, video.videoHeight];
      const canvas = el('canvas', { width: w, height: Math.round(h * 0.6) });
      canvas.getContext('2d').drawImage(video, 0, h * 0.2, w, h * 0.6, 0, 0, w, canvas.height);
      const code = cleanCode(await scanCode(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]).catch(() => null));
      if (code && screen.isConnected && !sheetOpen() && !screen.classList.contains('looking')) return onCode(code);
    }
    await new Promise((resolve) => { setTimeout(resolve, 200); });
  }
  return undefined;
}

/** Busca el producto y lo deja listo para revisar. */
async function lookUp(code, screen) {
  screen.classList.add('looking');
  let found = null;
  let trouble = null;
  try {
    found = await findProduct(code);
  } catch (error) {
    trouble = error;
  }
  if (!screen.isConnected) return undefined;
  if (found?.item) {
    return startDraft({ title: found.name, items: [found.item], via: 'codigo', note: `Los datos son de Open Food Facts, que completa la gente: comparalos con el envase.${found.guessed ? ' No dice cuánto es una porción: puse 100 g.' : ''}` });
  }
  screen.classList.remove('looking');
  const choice = trouble ? await ask(trouble.code === 'offline' ? 'No hay conexión' : 'No se pudo buscar el producto', trouble.code === 'offline' ? 'Para buscar el producto hace falta internet.' : trouble.message, [['retry', 'Probar de nuevo'], ['hand', 'Cargarlo a mano']])
    : await ask(found ? found.name : 'Ese producto no está', found ? 'Está en Open Food Facts, pero sin las calorías. Podés copiarlas del envase.' : `Open Food Facts no tiene el código ${code}. Podés copiar las calorías del envase.`, [['hand', 'Cargarlo a mano'], ['again', 'Leer otro código']]);
  if (!screen.isConnected) return undefined;
  if (choice === 'retry') return lookUp(code, screen);
  const own = choice === 'hand' && await ownFood(found?.name ?? '');
  if (!screen.isConnected) return undefined;
  return own ? startDraft({ title: own.name, items: [own], via: 'codigo' }) : render();
}

async function typeCode(screen) {
  const code = await openSheet('Escribir el código', (close) => {
    const input = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 20, autofocus: true });
    const error = el('p', { class: 'hint text-out', role: 'alert' });
    return el('form', { class: 'stack', onsubmit: (event) => {
      event.preventDefault();
      const clean = cleanCode(input.value);
      if (clean) close(clean);
      else error.textContent = 'Ese número no es de un código de barras. Fijate que estén todos: son 8, 12 o 13.';
    } }, field('Los números de abajo de las barras', input), error, el('button', { class: 'button primary large' }, 'Buscar'));
  });
  if (code && screen.isConnected) lookUp(code, screen);
}

function kcalLeft(kcalAfter = 0) {
  const key = targetDay();
  return store.goals(key).kcal - dayKcal(store.day(key)) - kcalAfter;
}
const leftLine = () => {
  const left = kcalLeft();
  const who = targetDay() === store.today() ? 'Hoy' : 'Ese día';
  return el('p', { class: 'camera-left' }, left >= 0 ? [`${who} te quedan `, el('b', {}, `${num(left)} kcal`)] : [`${who} te pasaste por `, el('b', {}, `${num(-left)} kcal`)]);
};

async function repeatSheet() {
  const seen = new Set();
  const meals = [];
  for (let key = store.today(), i = 0; i < 40 && meals.length < 14; i += 1, key = addDays(key, -1)) {
    for (const meal of store.day(key).meals.toReversed()) {
      if (seen.has(meal.title)) continue;
      seen.add(meal.title);
      meals.push(meal);
    }
  }
  const meal = await openSheet('Repetir una de antes', (close) => (meals.length
    ? el('div', { class: 'card list plain' }, meals.map((m) => el('button', { type: 'button', class: 'list-row', onclick: () => close(m) }, el('span', { class: 'grow' }, el('strong', {}, m.title), el('span', {}, `${m.kind}, ${relativeDay(m.at.slice(0, 10), store.today()).toLowerCase()}`)), el('b', {}, num(mealKcal(m))))))
    : empty('Todavía no hay comidas', 'Cuando cargues algunas, van a aparecer acá.')));
  if (meal) startDraft({ title: meal.title, items: meal.items.map((item) => ({ ...item })), via: 'repetida', photo: meal.photo ?? null });
}

const modeTabs = () => choices([['foto', 'Foto'], ['codigo', 'Código'], ['escribir', 'Escribir']], picked.mode, (mode) => { picked.mode = mode; render({ keepScroll: false }); }, 'segmented dark', 'Cómo cargarla');
function kindTabs() {
  const kind = picked.kind ?? defaultKind();
  const box = el('div', { class: 'kinds' }, choices(MEAL_KINDS.map((k) => [k, k]), kind, (k) => { picked.kind = k; render(); }, 'kind-tabs', 'Qué comida es'));
  // La elegida, siempre a la vista aunque no entren todas.
  requestAnimationFrame(() => {
    const on = box.querySelector('[aria-pressed="true"]');
    box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  });
  return box;
}
const exit = () => back();

/** El menú del botón de comida de la barra: con qué cargarla. */
async function foodMenu() {
  if (sheetOpen()) return;
  const option = (close, mode, name, title, text) => el('button', { type: 'button', class: 'menu-row', onclick: () => close(mode) },
    el('span', { class: 'menu-icon' }, icon(name, 22)), el('span', {}, el('b', {}, title), el('small', {}, text)));
  const mode = await openSheet('Cargar una comida', (close) => [
    option(close, 'foto', 'camera', 'Foto del plato', 'Gemini estima qué hay y cuánto'),
    option(close, 'codigo', 'barcode', 'Código de barras', 'Lee el código del envase'),
    option(close, 'escribir', 'edit', 'Escribir lo que comí', '"2 huevos, media palta"'),
  ], { kind: 'menu' });
  if (!mode) return;
  picked.mode = mode;
  go('food');
}

export const food = {
  menu: foodMenu,
  full: true,
  when: () => store.tracksFood,
  draw(params, { onLeave }) {
    onLeave(() => stopCamera());
    if (picked.mode === 'escribir') return writeScreen();
    const scanning = picked.mode === 'codigo';
    const holder = el('div', { class: 'camera-image' }, scanning ? el('div', { class: 'barcode', 'aria-hidden': 'true' }) : plateArt());
    const hint = el('p', { class: 'camera-hint', role: 'status' }, scanning ? 'Apuntá al código de barras' : 'Que entre todo el plato');
    let lit = false;
    const torch = roundButton('bolt', 'Linterna', () => { lit = !lit; camera.track?.applyConstraints({ advanced: [{ torch: lit }] }).catch(() => {}); torch.classList.toggle('on', lit); }, 'glass');
    torch.hidden = true;
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const [chosen] = file.files;
      if (!chosen) return;
      try {
        const sizes = await photoOf(chosen);
        holder.replaceChildren(el('img', { src: sizes.photo, alt: '' }));
        recognize(sizes, screen);
      } catch {
        toast('No se pudo abrir esa imagen.');
      }
    } });
    const shoot = () => {
      if (screen.classList.contains('looking')) return;
      const video = holder.querySelector('video');
      let sizes = { photo: null };
      if (video?.videoWidth) {
        sizes = bothSizes(video, video.videoWidth, video.videoHeight);
        holder.replaceChildren(el('img', { src: sizes.photo, alt: '' }));
      } else if (native()) {
        toast('La cámara no está lista. Fijate que tenga permiso, o elegí una imagen.');
        return;
      }
      recognize(sizes, screen);
    };
    const readCode = () => {
      const product = PRODUCTS[store.nextPhoto() % PRODUCTS.length];
      startDraft({ title: product.name, items: [itemOf({ ...product, id: product.code }, product.g)], via: 'codigo', note: 'Es un producto de ejemplo: los códigos se leen desde la app instalada en el celular.' });
    };
    const screen = el('div', { class: `camera ${scanning ? 'scanning' : ''}` },
      holder, el('div', { class: 'camera-frame', 'aria-hidden': 'true' }),
      el('div', { class: 'camera-top' }, roundButton('close', 'Cerrar', exit, 'glass'), kindTabs(), torch), hint,
      el('div', { class: 'camera-looking', role: 'status' }, el('p', {}, icon('spark', 24), scanning ? 'Buscando el producto…' : 'Mirando el plato…'), el('button', { type: 'button', class: 'button', onclick: () => render() }, 'Cancelar')),
      el('div', { class: 'camera-panel' }, modeTabs(),
        scanning ? el('div', { class: 'stack-tight' }, native() ? el('button', { type: 'button', class: 'button strong', onclick: () => typeCode(screen) }, 'Escribir los números del código') : el('button', { type: 'button', class: 'button primary large', onclick: readCode }, 'Leer un código de ejemplo'), el('button', { type: 'button', class: 'button', onclick: () => { picked.mode = 'escribir'; render(); } }, 'No tiene código, lo escribo'))
          : el('div', { class: 'shutter-row' }, el('button', { type: 'button', class: 'square', 'aria-label': 'Elegir una imagen', onclick: () => file.click() }, icon('image')), el('button', { type: 'button', class: 'shutter', 'aria-label': 'Sacar la foto', onclick: shoot }), el('button', { type: 'button', class: 'link', onclick: repeatSheet }, 'Repetir una de antes')),
        leftLine(), file));
    startCamera(holder, hint, torch, scanning);
    // Recién cuando la pantalla ya está puesta.
    if (scanning && native()) setTimeout(() => watchCodes(holder, screen, (code) => { navigator.vibrate?.(60); lookUp(code, screen); }), 0);
    return screen;
  },
};

function writeScreen() {
  const found = el('div', { class: 'stack-tight', 'aria-live': 'polite' });
  const next = el('button', { type: 'button', class: 'button primary large', onclick: () => {
    const { items, unknown } = parseMeal(input.value);
    if (!items.length) return;
    picked.text = '';
    startDraft({ title: titleOf(items), items, via: 'escrita', note: unknown.length ? `No reconocí "${unknown.join('", "')}". Podés agregarlo abajo.` : '' });
  } }, 'Revisar porciones');
  const show = () => {
    picked.text = input.value;
    const { items, unknown } = parseMeal(input.value);
    next.disabled = !items.length;
    found.replaceChildren(...[
      items.length && el('div', { class: 'card list' }, items.map((item) => el('div', { class: 'list-row' }, el('span', { class: 'grow' }, el('strong', {}, item.name), el('span', {}, `${num(item.g)} g`)), el('b', {}, `${num(item.g * item.k / 100)} kcal`)))),
      unknown.length && el('p', { class: 'hint text-low' }, `No reconozco "${unknown.join('", "')}".`),
      !items.length && !unknown.length && el('p', { class: 'hint' }, 'Podés poner cantidades: "2 huevos", "150 g de pollo", "media palta".'),
    ].filter(Boolean));
  };
  const input = el('textarea', { rows: 3, placeholder: 'Milanesa con ensalada y una manzana', 'aria-label': 'Qué comiste', value: picked.text, oninput: show });
  const day = targetDay();
  const usual = PLATES[picked.kind ?? defaultKind()].slice(0, 4);
  show();
  return el('div', { class: 'stack write' },
    el('header', { class: 'page-head' }, roundButton('close', 'Cerrar', exit), el('div', { class: 'grow' }, el('h1', {}, '¿Qué comiste?'), day !== store.today() && el('p', {}, relativeDay(day, store.today())))),
    kindTabs(), input, found,
    el('h2', {}, 'Ideas'), el('div', { class: 'chips' }, usual.map((plate) => el('button', { type: 'button', class: 'chip', onclick: () => { input.value = plate[0]; show(); } }, plate[0]))),
    el('div', { class: 'write-foot' }, modeTabs(), next, leftLine()));
}

// ---------- Revisar ----------

/** Algo que no está en la lista, con sus calorías. Devuelve el renglón, o undefined. */
const ownFood = (name0) => openSheet('A mano', (close) => {
  const name = el('input', { type: 'text', value: name0, maxlength: 60, autocomplete: 'off' });
  const kcal = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off' });
  const error = el('p', { class: 'hint text-out', role: 'alert' });
  return el('form', { class: 'stack', onsubmit: (event) => {
    event.preventDefault();
    const value = parseNumber(kcal.value);
    if (!name.value.trim() || value == null || value > 5000) {
      error.textContent = !name.value.trim() ? 'Falta el nombre.' : 'Poné las calorías, entre 0 y 5.000.';
      return;
    }
    close({ id: 'propia', name: name.value.trim(), k: value, p: 0, c: 0, f: 0, g: 100, step: 25, portion: true });
  } }, field('Qué es', name), field('Calorías de una porción', kcal), error, el('button', { class: 'button primary large' }, 'Agregar'));
});

async function addFood(onAdd) {
  const chosen = await openSheet('Agregar algo que falta', (close) => {
    const list = el('div', { class: 'card list plain' });
    const show = () => {
      const text = input.value.trim();
      const foods = text ? searchFoods(text, 12) : ['pan', 'aceite', 'queso', 'palta', 'huevo', 'manzana', 'gaseosa', 'cafe'].map((id) => searchFoods(id, 1)[0]);
      list.replaceChildren(...foods.map((f) => el('button', { type: 'button', class: 'list-row', onclick: () => close(itemOf(f)) }, el('span', { class: 'grow' }, el('strong', {}, f.name), el('span', {}, `${num(f.unit)} g`)), el('b', {}, `${num(f.unit * f.k / 100)} kcal`))),
        el('button', { type: 'button', class: 'list-row', onclick: () => close({ own: text }) }, icon('plus'), el('span', { class: 'grow' }, el('strong', {}, text ? `Cargar "${text}" a mano` : 'Cargarlo a mano'), el('span', {}, 'Si sabés cuántas calorías tiene'))));
    };
    const input = el('input', { type: 'search', placeholder: 'Buscar una comida', 'aria-label': 'Buscar una comida', oninput: show, autofocus: true });
    show();
    return [input, list];
  });
  if (!chosen) return;
  if (!('own' in chosen)) return onAdd(chosen);
  const own = await ownFood(chosen.own);
  if (own) onAdd(own);
}

const amountText = (item) => (item.portion ? `${dec(item.g / 100, item.g % 100 ? 2 : 0).replace(/0$/, (z) => (item.g % 100 ? '' : z))} porc.` : `${num(item.g)} g`);

export const meal = {
  full: true,
  when: () => store.tracksFood,
  draw({ id, draft: isDraft }) {
    if (id && draft?.meal.id !== id) {
      const saved = store.find('meals', id);
      draft = saved ? { meal: { ...saved, items: saved.items.map((item) => ({ ...item })) }, isNew: false, before: mealKcal(saved), note: '', ownTitle: true } : null;
    }
    if (!draft || (!id && !isDraft)) return el('div', { class: 'stack' }, empty('Esta comida ya no está', 'Puede que la hayas borrado.', el('button', { type: 'button', class: 'button', onclick: home }, 'Ir a Hoy')));
    const { meal: m, isNew } = draft;
    const today = store.today();
    const key = m.at.slice(0, 10);
    const change = (patch) => { Object.assign(m, patch); draft.touched = true; render(); };
    const setItems = (items) => change({ items, ...(draft.ownTitle ? {} : { title: titleOf(items) }) });
    const total = mealKcal(m);
    const [p, c, f] = macrosOf(m.items);
    // Lo ya guardado de esta misma comida no se cuenta dos veces.
    const stored = isNew ? 0 : draft.before;
    const left = store.goals(key).kcal - dayKcal(store.day(key)) + (m.id && store.find('meals', m.id)?.at.startsWith(key) ? stored : 0) - total;
    const name = m.kind.toLowerCase();
    const article = name === 'almuerzo' || name === 'desayuno' ? 'este' : 'esta';
    const save = async () => {
      let undo;
      try {
        undo = store.put('meals', { ...m, title: m.title.trim() || titleOf(m.items) });
      } catch (error) {
        toast(error.message);
        return;
      }
      const wasNew = isNew;
      draft = null;
      picked = { kind: null, mode: picked.mode, text: '' };
      // Una nueva vuelve adonde se empezó a cargar: pasa por encima de la cámara.
      await back(wasNew ? 2 : 1);
      toast(wasNew ? `${m.kind} ${article === 'este' ? 'guardado' : 'guardada'}. ${left >= 0 ? `Quedan ${num(left)} kcal` : `Te pasaste por ${num(-left)} kcal`}` : 'Cambios guardados', undo);
    };
    const remove = async () => {
      const undo = store.remove('meals', m.id);
      draft = null;
      await back();
      toast(`${m.kind} ${article === 'este' ? 'borrado' : 'borrada'}`, undo);
    };
    return el('div', { class: 'review' },
      el('div', { class: `review-photo ${m.photo || (isNew && m.via === 'foto') ? '' : 'no-photo'}` }, m.photo ? el('img', { src: m.photo, alt: 'Tu foto' }) : isNew && m.via === 'foto' && plateArt(),
        roundButton('back', 'Volver', () => { const leaving = !isNew; if (leaving) draft = null; back(); }, 'glass'), !isNew && roundButton('trash', 'Borrar esta comida', remove, 'glass')),
      el('div', { class: 'stack review-body' },
        el('div', { class: 'review-title' },
          el('div', { class: 'grow' }, el('button', { type: 'button', class: 'title-button', 'aria-label': `Cambiar el nombre: ${m.title}`, onclick: () => rename(m, change) }, m.title || 'Comida'),
            el('button', { type: 'button', class: 'link', onclick: () => when(m, change) }, `${m.kind} de ${relativeDay(key, today).toLowerCase()}, ${timeOf(m.at)}`)),
          el('div', { class: 'review-total' }, el('strong', {}, num(total)), el('span', {}, 'kcal, estimadas'))),
        draft.note && el('p', { class: 'card notice' }, draft.note),
        el('div', { class: 'card three' }, [[p, 'Proteínas'], [c, 'Carbohidratos'], [f, 'Grasas']].map(([g, label]) => el('div', {}, el('strong', {}, `${num(g)} g`), el('span', {}, label)))),
        el('div', { class: 'card list foods' },
          m.items.map((item, i) => el('div', { class: 'list-row' }, el('span', { class: 'grow' }, el('strong', {}, item.name), el('span', {}, `${num(item.g * item.k / 100)} kcal`)),
            stepper(item.name, (direction) => {
              const current = draft.meal.items[i];
              if (!current) return;
              const g = Math.max(0, direction > 0 ? Math.floor(current.g / current.step) * current.step + current.step : Math.ceil(current.g / current.step) * current.step - current.step);
              if (g > 3000) return;
              setItems(g ? draft.meal.items.map((x, j) => (j === i ? { ...x, g } : x)) : draft.meal.items.filter((_, j) => j !== i));
            }, el('b', {}, amountText(item))))),
          el('button', { type: 'button', class: 'list-row add', onclick: () => addFood((item) => setItems([...draft.meal.items, item])) }, icon('plus', 20), 'Agregar algo que falta')),
        sourceText(m.items) && el('p', { class: 'hint' }, sourceText(m.items)),
        el('div', { class: 'review-foot' },
          el('p', { class: left >= 0 ? 'text-ok' : 'text-low' }, `Con ${article} ${name} ${left >= 0 ? `te quedan ${num(left)}` : `te pasás por ${num(-left)}`} kcal`),
          el('button', { type: 'button', class: 'button primary large', disabled: !m.items.length || (!isNew && !draft.touched), onclick: save }, isNew ? `Guardar ${name}` : 'Guardar cambios'))));
  },
};

async function rename(m, change) {
  const title = await openSheet('Nombre de la comida', (close) => {
    const input = el('input', { type: 'text', value: m.title, maxlength: 80, 'aria-label': 'Nombre', autofocus: true });
    return el('form', { class: 'stack', onsubmit: (event) => { event.preventDefault(); close(input.value.trim()); } }, input, el('button', { class: 'button primary large' }, 'Listo'));
  });
  if (title) {
    draft.ownTitle = true;
    change({ title });
  }
}

async function when(m, change) {
  const patch = await openSheet('Qué comida y cuándo', (close) => {
    let kind = m.kind;
    const kinds = el('div');
    const drawKinds = () => kinds.replaceChildren(choices(MEAL_KINDS.map((k) => [k, k]), kind, (k) => { kind = k; drawKinds(); }, 'chips', 'Qué comida es'));
    drawKinds();
    const date = el('input', { type: 'date', value: m.at.slice(0, 10), max: store.today(), min: store.firstDay(), required: true });
    const time = el('input', { type: 'time', value: m.at.slice(11), required: true });
    const error = el('p', { class: 'hint text-out', role: 'alert' });
    return el('form', { class: 'stack', onsubmit: (event) => {
      event.preventDefault();
      const at = `${date.value}T${time.value}`;
      if (at > store.now()) {
        error.textContent = 'Esa hora todavía no llegó.';
        return;
      }
      close({ kind, at });
    } }, kinds, el('div', { class: 'two' }, field('Día', date), field('Hora', time)), error, el('button', { class: 'button primary large' }, 'Listo'));
  });
  if (patch) change(patch);
}
