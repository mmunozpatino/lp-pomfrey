// Ajustes > Fotos de comida: cada persona crea su clave gratis de Gemini, la pega acá, y puede sacarla cuando quiera.
import { store } from '../app-store.js';
import { back, currentView, el, field, icon, openSheet, pageHead, render, sheetOpen, toast } from '../dom.js';
import { connectGemini, disconnectGemini, gemini, openGeminiPage } from '../food-link.js';
import { step } from './garmin.js';

const PAGE = 'aistudio.google.com/apikey';

function keyForm(action, done) {
  const input = el('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', required: true });
  const error = el('p', { class: 'hint text-out', role: 'alert' });
  const button = el('button', { class: 'button primary large' }, action);
  return [
    el('ol', { class: 'card pad guide' },
      step(1, 'Entrá a la página de Google', el('p', {}, 'Se abre en el navegador y pide una cuenta de Google. Hay que ser mayor de 18.'),
        el('button', { type: 'button', class: 'button strong', onclick: () => openGeminiPage().catch((e) => toast(e.message)) }, 'Abrir la página'), el('p', { class: 'hint' }, `También podés entrar desde una computadora: ${PAGE}`)),
      step(2, 'Creá la clave', el('p', {}, 'Leé las condiciones de Google y tocá "Create API key". No hace falta poner una tarjeta.')),
      step(3, 'Copiala y pegala acá')),
    el('form', { class: 'stack', onsubmit: async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      error.textContent = '';
      button.disabled = true;
      button.textContent = 'Probando la clave…';
      try {
        await connectGemini(input.value.trim());
        input.value = '';
        if (currentView().view === 'gemini') await done();
        toast('Listo: ya podés reconocer fotos');
      } catch (e) {
        error.textContent = e.code === 'key' ? 'Google no aceptó esa clave. Fijate que esté entera y sin espacios. Si la creaste recién, esperá un minuto.' : e.message;
      }
      button.disabled = false;
      button.textContent = action;
    } }, field('Tu clave de Gemini', input), error, button),
    el('p', { class: 'hint' }, 'La clave es como una contraseña: no se la pases a nadie. Queda cifrada en este celular y solo se usa para mandarle tus fotos a Google.'),
  ];
}

/** Qué se manda y qué puede hacer Google con eso: se ve antes y después de conectar. */
const privacy = () => el('section', { class: 'card pad stack' }, el('strong', {}, 'Qué pasa con tus fotos'),
  el('p', {}, 'Cuando sacás o elegís una foto para reconocerla, se le manda a Google solo esa foto. Tu nombre, tus datos de salud y lo demás que cargás no se mandan.'),
  el('p', {}, 'En el plan gratis, Google puede usarla para mejorar sus productos y puede verla una persona, sin saber de quién es. Que se vea solo la comida: ni gente ni papeles.'));

async function leave() {
  const sure = await openSheet('¿Dejar de usar Gemini?', (close) => el('div', { class: 'stack' }, el('p', {}, 'Se borra la clave de este celular. Tus comidas y sus fotos quedan. Para anularla del todo, borrala también en la página de Google.'),
    el('button', { type: 'button', class: 'button danger', onclick: () => close(true) }, 'Dejar de usar'), el('button', { type: 'button', class: 'button', onclick: () => close() }, 'Cancelar')));
  if (!sure) return;
  try {
    await disconnectGemini();
    await back();
    toast('Gemini desconectado');
  } catch (error) {
    toast(error.message);
  }
}
const changeKey = () => openSheet('Cambiar la clave', (close) => el('div', { class: 'stack' }, keyForm('Guardar la clave nueva', close)));

gemini.subscribe(() => { if (['gemini', 'settings'].includes(currentView()?.view) && !sheetOpen()) render(); });

export const geminiView = {
  when: () => store.tracksFood,
  draw({ from }) {
    // Si se vino desde la cámara, al conectar se vuelve ahí.
    const done = () => (from === 'food' ? back() : render());
    const head = pageHead('Fotos de comida');
    if (!gemini.possible) return el('div', { class: 'stack' }, head, el('p', { class: 'hint' }, 'Se conecta desde la app instalada en el celular.'), privacy());
    if (gemini.problem) return el('div', { class: 'stack' }, head, el('p', { class: 'banner low' }, 'Gemini dejó de aceptar tu clave. Pegá una nueva.'), keyForm('Conectar', done), el('button', { type: 'button', class: 'button danger', onclick: leave }, 'Dejar de usar'));
    if (!gemini.connected) return el('div', { class: 'stack' }, head, el('p', {}, 'Sacás una foto y Gemini, la inteligencia artificial de Google, estima qué hay en el plato y cuánto. Usa una clave gratis, con un límite de fotos por día.'), privacy(), keyForm('Conectar', done));
    return el('div', { class: 'stack' }, head,
      el('div', { class: 'card row-card' }, icon('check'), el('span', { class: 'grow', role: 'status' }, el('strong', {}, 'Conectado'), el('span', {}, 'Las fotos se reconocen con Gemini'))),
      privacy(),
      el('button', { type: 'button', class: 'button', onclick: changeKey }, 'Cambiar la clave'), el('button', { type: 'button', class: 'button danger', onclick: leave }, 'Dejar de usar'));
  },
};
