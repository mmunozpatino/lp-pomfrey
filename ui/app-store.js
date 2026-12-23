// La única instancia de los datos, para todas las pantallas.
import { createStore } from './store.js';
export const store = createStore(window.localStorage);
