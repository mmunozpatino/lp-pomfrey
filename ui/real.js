// Lo leído de cada lado (Health Connect y Garmin), junto, para las pantallas.
import { store } from './app-store.js';
import { joinDays } from './garmin.js';

const sides = { hc: {}, garmin: {} };
export function showReal(side, days) {
  sides[side] = days;
  store.setReal(joinDays(sides.hc, sides.garmin));
}
