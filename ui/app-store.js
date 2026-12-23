// La única instancia de los datos, para todas las pantallas: los de la cuenta que entró o los de prueba.
import { createStore } from './store.js';
import { session } from './auth.js';
import { DEMO_DATA_KEY } from './session.js';
export const store = createStore(window.localStorage, undefined, { key: session.key ?? DEMO_DATA_KEY, demo: session.mode !== 'account' });
