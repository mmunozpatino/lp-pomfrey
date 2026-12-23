// La entrada: el mismo corazón de la apertura, quieto, y las dos formas de empezar.
import { $, el, svg } from '../dom.js';
import { setTestMode, signIn } from '../auth.js';
import { signInError } from '../session.js';

const googleLogo = () => svg('svg', { viewBox: '0 0 48 48', width: 22, height: 22, 'aria-hidden': 'true' },
  svg('path', { fill: '#EA4335', d: 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z' }),
  svg('path', { fill: '#4285F4', d: 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z' }),
  svg('path', { fill: '#FBBC05', d: 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z' }),
  svg('path', { fill: '#34A853', d: 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z' }));

/** Botón "Entrar con Google" con su aviso. */
export function googleButton() {
  const error = el('p', { class: 'hint text-out', role: 'alert' });
  const label = el('span', {}, 'Entrar con Google');
  const button = el('button', { type: 'button', class: 'button light large', onclick: async () => {
    error.textContent = '';
    button.disabled = true;
    label.textContent = 'Entrando…';
    try {
      await signIn();
    } catch (failure) {
      error.textContent = signInError(failure);
      button.disabled = false;
      label.textContent = 'Entrar con Google';
    }
  } }, googleLogo(), label);
  return [button, error];
}

export function showLogin() {
  const drawing = document.querySelector('#login-drawing').content.firstElementChild.cloneNode(true);
  document.body.classList.add('no-nav');
  $('#view').className = 'view view-login';
  $('#view').replaceChildren(
    el('div', { class: 'login-hero' }, drawing, el('h1', {}, 'LP Pomfrey'), el('p', {}, 'Tus pasos, tu sueño, lo que comés y tu peso, en un solo lugar.')),
    el('div', { class: 'stack-tight' }, googleButton(),
      el('button', { type: 'button', class: 'button large', onclick: () => setTestMode(true) }, 'Probar con datos inventados'),
      el('p', { class: 'hint login-note' }, 'La cuenta solo dice quién sos. Lo que cargás queda en este celular.')));
}
