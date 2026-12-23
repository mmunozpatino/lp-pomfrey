// LP Pomfrey: arma la barra de abajo, las pantallas y vuelve a dibujar cuando cambian los datos o la hora.
import { $, currentView, icon, render, sheetOpen, startViews } from './dom.js';
import { store } from './app-store.js';
import { startSplash } from './splash.js';
import { startUpdates } from './update-ui.js';
import { today, day } from './views/today.js';
import { food, meal } from './views/food.js';
import { workout } from './views/workout.js';
import { history, month } from './views/history.js';
import { advice, goals } from './views/goals.js';
import { settings } from './views/settings.js';

startSplash();
for (const [tab, name, text] of [['today', 'today', 'Hoy'], ['food', 'camera', 'Comí'], ['history', 'history', 'Historial'], ['goals', 'target', 'Objetivos']]) {
  const label = document.createElement('span');
  label.className = 'nav-icon';
  label.append(icon(name, 24));
  $(`#nav [data-tab="${tab}"]`).append(label, text);
}

startViews({ today, day, food, meal, workout, history, month, goals, advice, settings });

// La cámara no se redibuja: se apagaría. Las demás pantallas, siempre que cambien los datos.
const redraw = () => { if (currentView().view !== 'food') render(); };
store.subscribe(redraw);

// El día avanza: al volver a la app y cada 5 minutos, si no hay nada a medio cargar.
const idle = () => document.visibilityState === 'visible' && !sheetOpen() && ['today', 'day', 'month'].includes(currentView().view);
setInterval(() => { if (idle()) render(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (idle()) render(); });

startUpdates().catch((error) => console.error('Actualizaciones', error));
