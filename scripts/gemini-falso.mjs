// Un Gemini de mentira, para probar las fotos en el emulador (solo la versión de depuración):
//   node scripts/gemini-falso.mjs
//   adb shell "run-as ar.lp.pomfrey sh -c 'echo http://10.0.2.2:8791 > files/gemini-host'"
// La clave que acepta es "clave-de-prueba". GET /modo/vencida, /modo/limite (el primer modelo sin pedidos), /modo/pausa
// (ninguno responde), /modo/nada (sin comida) y /modo/bien cambian cómo responde.
import { createServer } from 'node:http';

let mode = 'bien';
const food = { is_food: true, title: 'Milanesa con puré', items: [
  { name: 'Milanesa de carne', grams: 182, kcal: 265, protein: 20, carbs: 14, fat: 14.2 },
  { name: 'Puré de papas', grams: 201, kcal: 105, protein: 2, carbs: 15, fat: 4.1 },
] };
const refused = [400, { error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }];

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  let body = '';
  for await (const part of request) body += part;
  const send = ([status, json]) => {
    console.log(status, request.method, pathname, body && `${JSON.parse(body).model}, ${Math.round(body.length / 1024)} KB`);
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
  };
  if (pathname.startsWith('/modo/')) {
    mode = pathname.slice(6);
    return send([200, { mode }]);
  }
  if (mode === 'vencida' || request.headers['x-goog-api-key'] !== 'clave-de-prueba') return send(refused);
  if (pathname.startsWith('/v1beta/models/')) return send([200, { name: pathname.slice(8) }]);
  if (pathname !== '/v1beta/interactions') return send([404, {}]);
  const asked = JSON.parse(body);
  const image = asked.input.find((part) => part.type === 'image');
  if (asked.store !== false || !Buffer.from(image.data, 'base64').subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))) return send([400, {}]);
  if (mode === 'pausa' || (mode === 'limite' && asked.model === 'gemini-3.8-flash')) return send([429, {}]);
  const answer = mode === 'nada' ? { is_food: false, title: '', items: [] } : food;
  return send([200, { status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(answer) }] }] }]);
}).listen(8791, () => console.log('Gemini de mentira en http://localhost:8791'));
