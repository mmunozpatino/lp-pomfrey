// Un Garmin de mentira, con datos inventados, para probar la conexión en el emulador (solo la versión de depuración):
//   node scripts/garmin-falso.mjs
//   adb shell "run-as ar.lp.pomfrey sh -c 'echo http://10.0.2.2:8790 > files/garmin-host'"
// La clave que acepta es "clave-de-prueba". GET /modo/vencida, /modo/pausa y /modo/bien cambian cómo responde.
import { createServer } from 'node:http';

const DAY = 86400000;
let mode = 'bien';
const key = (ms) => new Date(ms).toISOString().slice(0, 10);
const roll = (day, n) => (Math.floor(Date.parse(day) / DAY) * 7919 + n * 104729) % 100;
const each = (from, to, make) => {
  const list = [];
  for (let ms = Date.parse(from); ms <= Math.min(Date.parse(to), Date.now()); ms += DAY) list.push(make(key(ms), ms));
  return list.filter(Boolean);
};

const answers = [
  [/^\/usersummary-service\/v2\/dailysummaries/, (from, to) => ({ data: each(from, to, (day) => ({ calendarDate: day, source: 'garmin', movement: { steps: { goal: 8000, value: 5000 + roll(day, 1) * 60, distanceInMeters: 5000 } },
    heartRate: { restingValue: 55 + (roll(day, 2) % 8) }, stress: { avgLevel: 22 + (roll(day, 3) % 25) }, bodyBattery: { latestValue: 30 + (roll(day, 4) % 40), chargedValue: 60, drainedValue: 41 },
    hydration: { goalInMl: 2000, consumedInFractionalMl: 1250.5 }, pulseOx: { avgValue: 96 } })) })],
  [/^\/sleep-service/, (from, to) => each(from, to, (day, ms) => ({ calendarDate: day, sleepTimeSeconds: 27000, deepSleepSeconds: 5400, lightSleepSeconds: 15000, remSleepSeconds: 6600, awakeSleepSeconds: 900,
    sleepStartTimestampLocal: ms - 0.5 * 3600000, sleepEndTimestampLocal: ms + 7.25 * 3600000, awakeCount: 2, avgSleepStress: 21,
    sleepScores: { overall: { value: 70 + (roll(day, 5) % 25), qualifierKey: 'GOOD' }, remPercentage: { value: 20, qualifierKey: 'FAIR', optimalStart: 21, optimalEnd: 31 }, deepPercentage: { value: 18, qualifierKey: 'EXCELLENT', optimalStart: 16, optimalEnd: 33 } } }))],
  [/^\/hrv-service/, (from, to) => ({ hrvSummaries: each(from, to, (day) => ({ calendarDate: day, lastNightAvg: 40 + (roll(day, 6) % 15), weeklyAvg: 45, status: 'BALANCED' })) })],
  [/^\/weight-service/, (from, to) => each(from, to, (day, ms) => (roll(day, 7) < 15 ? { calendarDate: day, date: ms + 9 * 3600000, timestampGMT: ms + 12 * 3600000, weight: 70100, bodyFat: 25.2 } : null))],
  [/^\/activitylist-service/, (from, to, start) => (start ? [] : each(from, to, (day, ms) => (roll(day, 8) < 40 ? { activityId: ms / 1000, activityName: 'Pilates', startTimeLocal: `${day} 10:00:00`, duration: 3351, elapsedDuration: 3400, averageHR: 100, maxHR: 131, calories: 162,
    activityType: { typeKey: 'pilates' }, hrTimeInZone_1: 1500, hrTimeInZone_2: 1200, hrTimeInZone_3: 400 } : null)))],
];

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url, 'http://localhost');
  const send = (status, body = '') => {
    console.log(status, request.method, pathname);
    response.writeHead(status, { 'content-type': 'application/json' }).end(body);
  };
  if (pathname.startsWith('/modo/')) {
    mode = pathname.slice(6);
    return send(200, mode);
  }
  if (mode === 'pausa') return send(429);
  if (pathname.endsWith('/personal-api-key/token')) return request.method === 'POST' && mode !== 'vencida' && request.headers.authorization === 'ApiKey clave-de-prueba' ? send(200, 'cabeza.datos.firma') : send(401);
  if (mode === 'vencida' || request.headers.authorization !== 'Bearer cabeza.datos.firma') return send(401);
  const [, from, to] = /(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})$/.exec(pathname) ?? [null, searchParams.get('startDate'), searchParams.get('endDate')];
  const found = answers.find(([path]) => path.test(pathname));
  return found ? send(200, JSON.stringify(found[1](from, to, Number(searchParams.get('start'))))) : send(404);
}).listen(8790, () => console.log('Garmin de mentira en http://localhost:8790'));
