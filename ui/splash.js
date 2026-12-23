// La apertura: se ve una vez al abrir la app, dura menos de dos segundos y se saltea tocándola.
const template = document.querySelector('#splash').cloneNode(true);

export function playSplash() {
  document.querySelector('#splash')?.remove();
  const node = template.cloneNode(true);
  document.body.append(node);
  run(node);
}
function run(node) {
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    node.classList.add('bye');
    setTimeout(() => node.remove(), 260);
  };
  node.addEventListener('pointerdown', end);
  setTimeout(end, matchMedia('(prefers-reduced-motion: reduce)').matches ? 700 : 2000);
}
export function startSplash() {
  const node = document.querySelector('#splash');
  // Al recargar la página mientras se programa, sin apertura.
  // Tampoco al entrar o salir de la cuenta, que recarga la página.
  const skip = window.sessionStorage.getItem('lp-pomfrey:sin-apertura');
  window.sessionStorage.removeItem('lp-pomfrey:sin-apertura');
  if (skip || new URLSearchParams(window.location.search).has('sin-apertura')) node.remove();
  else run(node);
}
