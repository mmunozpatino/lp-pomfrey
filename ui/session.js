// Quién está usando la app, sin pantalla ni Firebase. Se recuerda en el dispositivo para abrir al instante y sin conexión;
// auth.js comprueba después que la sesión siga abierta. Cada cuenta tiene sus datos aparte, y los de prueba, los suyos.

export const SESSION_KEY = 'lp-pomfrey:sesion';
export const TEST_KEY = 'lp-pomfrey:modo-prueba';
/** Los datos de prueba (los mismos de antes de que hubiera login). */
export const DEMO_DATA_KEY = 'lp-pomfrey:datos-v1';
export const accountDataKey = (uid) => `lp-pomfrey:cuenta:${uid}`;

/** Lo que se recuerda de un usuario de Firebase. */
export const personOf = (user) => ({ uid: user.uid, name: user.displayName || user.email || 'Sin nombre', email: user.email ?? '' });

export function readSession(storage) {
  try {
    const saved = JSON.parse(storage.getItem(SESSION_KEY));
    return typeof saved?.uid === 'string' && saved.uid ? { uid: saved.uid, name: String(saved.name || 'Sin nombre'), email: String(saved.email ?? '') } : null;
  } catch {
    return null;
  }
}

/**
 * Con qué arranca la app: { mode: 'account' | 'demo' | 'login', user, key, canLogin }. El modo de prueba elegido manda
 * aunque haya una sesión abierta: así se puede ir y volver. Sin Firebase configurado, siempre prueba.
 */
export function sessionMode(configured, storage) {
  const user = configured ? readSession(storage) : null;
  if (!configured || storage.getItem(TEST_KEY) === 'si') return { mode: 'demo', user, key: DEMO_DATA_KEY, canLogin: configured };
  if (user) return { mode: 'account', user, key: accountDataKey(user.uid), canLogin: true };
  return { mode: 'login', user: null, key: null, canLogin: true };
}

export const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0] ?? '').join('').toUpperCase() || '?';

/** El error de Google en palabras. Devuelve '' si la persona cerró el selector de cuentas. */
export function signInError(error) {
  const text = `${error?.code ?? ''} ${error?.message ?? error}`;
  if (/cancel|closed|dismiss/i.test(text)) return '';
  if (/no credential|NoCredential/i.test(text)) return 'No encontré una cuenta de Google en este celular. Agregala en los Ajustes de Android y probá de nuevo.';
  if (/network|offline|timeout|unreachable/i.test(text)) return 'No hay conexión. Revisala y probá de nuevo.';
  if (/user-disabled/i.test(text)) return 'Esta cuenta está deshabilitada.';
  return `No se pudo entrar con Google: ${error?.message ?? error}`;
}
