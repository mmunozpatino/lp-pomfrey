// De dónde salió un dato, en palabras.
import { appName } from './health-sync.js';

const names = { mano: 'Cargado a mano', prueba: 'Dato de prueba', garmin: 'Garmin Connect' };
/** "Zepp Life", "Garmin Connect", "Cargado a mano"… */
export const sourceName = (entry) => `${entry.source === 'hc' ? appName(entry.app) : names[entry.source] ?? names.prueba}${entry.edited ? ', corregido a mano' : ''}`;
/** Lo mismo, con el camino por el que llegó. */
export const sourceText = (entry) => `${sourceName(entry)}${entry.source === 'hc' ? ', por Health Connect' : ''}`;
/** Lo leyó la app (no es inventado ni cargado a mano). */
export const isRead = (entry) => entry.source === 'hc' || entry.source === 'garmin';
