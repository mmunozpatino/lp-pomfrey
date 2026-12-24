// LP Pomfrey: arma la barra de abajo, las pantallas y vuelve a dibujar cuando cambian los datos o la hora.
import { $, currentView, icon, render, sheetOpen, startViews } from './dom.js';
import { store } from './app-store.js';
import { startSplash } from './splash.js';
import { startUpdates } from './update-ui.js';
import { checkSession, session } from './auth.js';
import { showLogin } from './views/login.js';
import { today, day } from './views/today.js';
import { arrange } from './views/home.js';
import { food, meal } from './views/food.js';
import { workout } from './views/workout.js';
import { history, month } from './views/history.js';
import { advice, goals } from './views/goals.js';
import { settings } from './views/settings.js';
import { sources } from './views/sources.js';
import { startHealth, syncHealth } from './health-sync.js';
import { garminView } from './views/garmin.js';
import { startGarmin, syncGarmin } from './garmin-sync.js';
import { geminiView } from './views/gemini.js';
import { startGemini } from './food-link.js';

startSplash();
// Solo la pestaña elegida muestra su nombre (lo decide el CSS); las demás lo tienen en aria-label.
for (const [tab, name, text] of [['today', 'today', 'Hoy'], ['history', 'history', 'Historial'], ['goals', 'target', 'Objetivos']]) {
  const button = $(`#nav [data-tab="${tab}"]`);
  const label = document.createElement('span');
  label.textContent = text;
  button.setAttribute('aria-label', text);
  button.append(icon(name, 26), label);
}
$('#nav [data-tab="food"]').append(icon('kcal', 28));
/** Sin registrar comidas, el botón de comida no está y la cápsula ocupa todo el ancho. */
const drawTabs = () => { $('#nav [data-tab="food"]').hidden = !store.tracksFood; };
drawTabs();
store.subscribe(drawTabs);

const inside = session.mode !== 'login';
if (inside) startViews({ today, arrange, day, food, meal, workout, history, month, goals, advice, settings, sources, garmin: garminView, gemini: geminiView });
else showLogin();

// La cámara no se redibuja: se apagaría. Las demás pantallas, siempre que cambien los datos.
const redraw = () => { if (inside && currentView().view !== 'food') render(); };
store.subscribe(redraw);

// El día avanza: al volver a la app y cada 5 minutos, si no hay nada a medio cargar.
const idle = () => inside && document.visibilityState === 'visible' && !sheetOpen() && ['today', 'day', 'month'].includes(currentView().view);
setInterval(() => { if (idle()) render(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (idle()) render(); });

// Sin conexión no pasa nada: se comprueba la próxima vez.
checkSession().catch((error) => console.error('Sesión', error));
// Lo guardado se ve enseguida; lo nuevo se lee al abrir y cada vez que se vuelve a la app.
startHealth().catch((error) => console.error('Health Connect', error));
startGarmin().catch((error) => console.error('Garmin', error));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { syncHealth(); syncGarmin(); } });
startGemini().catch((error) => console.error('Gemini', error));
startUpdates().catch((error) => console.error('Actualizaciones', error));
