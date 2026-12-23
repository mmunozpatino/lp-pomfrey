// Las versiones en la pantalla: buscar, avisar, bajar con su barra y mostrar las novedades. La lógica está en updates.js
// y la descarga la hace la parte nativa.
import { currentView, el, icon, openSheet, sheetOpen } from './dom.js';
import { RELEASES_PAGE, changesOf, installUpdate, isNewer, latestRelease, loadBuildInfo, megabytes, openUrl, parseReleaseNotes } from './updates.js';

const KEYS = { dismissed: 'lp-pomfrey:actualizacion-descartada', newsSeen: 'lp-pomfrey:novedades-vistas' };
/** Mientras está abierta: cada 6 horas. Al volver a la app, si pasaron más de 2 minutos. */
const EVERY = 6 * 60 * 60 * 1000;
const ON_RETURN = 2 * 60 * 1000;

let build = null;
let available = null;
let lastCheck = 0;
let status = { text: '', error: false };
const listeners = new Set();
const native = () => Boolean(window.Capacitor?.isNativePlatform?.());
const versionOf = (tag) => String(tag).replace(/^v/, '');
const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* sin lugar: se vuelve a mostrar */ } };
const say = (text, error = false) => {
  status = { text, error };
  listeners.forEach((listener) => listener());
};

const changeList = (changes) => (changes.length ? changes.map(({ title, body }) => el('div', { class: 'change' }, el('strong', {}, title), body && el('p', {}, body)))
  : [el('p', { class: 'hint' }, 'Sin cambios que contar en esta versión.')]);

/** Los avisos que se abren solos no interrumpen: esperan a que no haya otra hoja ni una comida a medio cargar. */
function whenFree(open) {
  if (sheetOpen() || ['food', 'meal'].includes(currentView().view) || document.querySelector('#splash')) setTimeout(() => whenFree(open), 1500);
  else open();
}

/** Botón "Actualizar ahora" con su barra. */
function installer() {
  const bar = el('i');
  const text = el('p', { class: 'hint', 'aria-live': 'polite' });
  const track = el('div', { class: 'download', role: 'progressbar', 'aria-label': 'Descarga de la versión nueva', 'aria-valuemin': 0, 'aria-valuemax': 100, hidden: true }, bar);
  const button = el('button', { type: 'button', class: 'button primary large', onclick: async () => {
    button.disabled = true;
    button.textContent = 'Bajando…';
    text.classList.remove('text-out');
    text.textContent = 'Conectando con GitHub…';
    track.hidden = false;
    try {
      await installUpdate((progress) => {
        if (progress?.state === 'progress' && progress.total > 0) {
          const percent = Math.min(100, Math.floor((progress.received / progress.total) * 100));
          bar.style.width = `${percent}%`;
          track.setAttribute('aria-valuenow', String(percent));
          text.textContent = `${megabytes(progress.received)} de ${megabytes(progress.total)}`;
        } else if (progress?.state === 'permission') {
          track.hidden = true;
          text.textContent = 'Permití que LP Pomfrey instale apps y después tocá "Actualizar ahora" de nuevo.';
        } else if (progress?.state === 'installing') {
          bar.style.width = '100%';
          text.textContent = 'Lista y comprobada. Confirmá en el cartel de Android. Si Play Protect ofrece analizar la app, aceptá y seguí.';
        }
      });
    } catch (error) {
      track.hidden = true;
      text.classList.add('text-out');
      text.textContent = `${error.message} Podés bajarla a mano desde GitHub.`;
    } finally {
      button.disabled = false;
      button.textContent = 'Actualizar ahora';
    }
  } }, 'Actualizar ahora');
  return [track, text, button];
}

function showUpdate({ tag, notes }) {
  const changes = parseReleaseNotes(notes);
  return openSheet('Hay una versión nueva', (close) => el('div', { class: 'stack' },
    el('p', { class: 'versions' }, build.version, icon('next', 18), el('b', {}, versionOf(tag))),
    changes.length > 0 && el('div', { class: 'changes' }, changeList(changes)),
    installer(), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Más tarde'))).then(() => save(KEYS.dismissed, tag));
}

export async function checkUpdates({ manual = false } = {}) {
  if (!native() || !build) {
    if (manual) say(native() ? 'Esta es una versión de desarrollo y no se actualiza sola. Instalá encima la publicada, desde LP Store o desde GitHub: tus datos quedan.' : 'Las actualizaciones se buscan en la app instalada.');
    return;
  }
  lastCheck = Date.now();
  if (manual) say('Buscando…');
  try {
    const release = await latestRelease();
    if (isNewer(release.tag, build.version)) {
      available = release;
      say(`Hay una versión nueva: ${versionOf(release.tag)}.`);
      if (manual) showUpdate(release);
      else if (load(KEYS.dismissed) !== release.tag) whenFree(() => showUpdate(release));
    } else {
      available = null;
      say(manual ? 'Tenés la última versión.' : '');
    }
  } catch (error) {
    if (manual) say(error.message || 'No se pudo consultar GitHub. Revisá la conexión.', true);
  }
}

/** La parte de Ajustes sobre la versión. */
export function versionSection(onLeave) {
  const line = el('p', { class: 'hint', 'aria-live': 'polite' });
  const install = el('div', { class: 'stack-tight' });
  let ready = false;
  const show = () => {
    line.textContent = status.text;
    line.classList.toggle('text-out', status.error);
    if (available && !ready) {
      ready = true;
      install.append(...installer());
    }
  };
  listeners.add(show);
  onLeave(() => listeners.delete(show));
  const news = el('div', { class: 'changes' });
  if (build) changesOf(build.version).then((changes) => news.replaceChildren(el('h3', {}, `Novedades de la ${build.version}`), ...changeList(changes)));
  show();
  return el('section', { class: 'card pad stack' }, el('div', {}, el('h2', {}, 'Versión'), el('p', { class: 'sub' }, build ? `LP Pomfrey ${build.version}` : 'Versión de desarrollo')),
    el('button', { type: 'button', class: 'button strong', onclick: () => checkUpdates({ manual: true }) }, 'Buscar actualizaciones'), line, install, build && news,
    el('button', { type: 'button', class: 'button', onclick: () => openUrl(RELEASES_PAGE) }, 'Ver versiones anteriores en GitHub'));
}

/** Al abrir: las novedades de la versión recién instalada, una sola vez, y buscar si hay otra. */
export async function startUpdates() {
  build = await loadBuildInfo();
  if (!build || !native()) return;
  const seen = load(KEYS.newsSeen);
  if (!seen || isNewer(build.version, seen)) {
    const changes = await changesOf(build.version);
    save(KEYS.newsSeen, build.version);
    if (seen && changes.length) {
      await new Promise((resolve) => whenFree(() => openSheet('Novedades', (close) => el('div', { class: 'stack' }, el('p', { class: 'sub' }, `Versión ${build.version}`), el('div', { class: 'changes' }, changeList(changes)), el('button', { type: 'button', class: 'button primary large', onclick: () => close() }, 'Listo'))).then(resolve)));
    }
  }
  checkUpdates();
  setInterval(() => checkUpdates(), EVERY);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck > ON_RETURN) checkUpdates(); });
}
