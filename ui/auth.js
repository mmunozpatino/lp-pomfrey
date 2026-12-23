// Entrar y salir con Google. En el celular abre el selector de cuentas de Android y Firebase confirma quién es. Al cambiar
// de cuenta (o de modo) se recarga la página: así ninguna pantalla se queda con datos de la otra.
import { firebaseConfig } from './firebase-config.js';
import { SESSION_KEY, TEST_KEY, personOf, sessionMode } from './session.js';

export const session = sessionMode(Boolean(firebaseConfig), window.localStorage);
const native = () => Boolean(window.Capacitor?.isNativePlatform?.());

let ready = null;
/** Firebase se carga recién cuando hace falta: la app abre sin esperarlo. */
const load = () => (ready ??= (async () => {
  const lib = await import('./vendor/lib.js');
  const auth = lib.initializeAuth(lib.initializeApp(firebaseConfig), { persistence: [lib.indexedDBLocalPersistence, lib.browserLocalPersistence] });
  return { lib, auth };
})().catch((error) => {
  ready = null;
  throw error;
}));

function restart() {
  // La apertura no se repite al recargar, y se empieza por Hoy.
  window.sessionStorage.setItem('lp-pomfrey:sin-apertura', 'si');
  window.history.replaceState(null, '');
  window.location.reload();
}
const remember = (user) => window.localStorage.setItem(SESSION_KEY, JSON.stringify(personOf(user)));

export async function signIn() {
  if (!native()) throw new Error('se entra desde la app instalada en el celular.');
  const { lib, auth } = await load();
  const idToken = (await lib.FirebaseAuthentication.signInWithGoogle())?.credential?.idToken;
  if (!idToken) throw new Error('Google no devolvió la cuenta.');
  const { user } = await lib.signInWithCredential(auth, lib.GoogleAuthProvider.credential(idToken));
  remember(user);
  window.localStorage.removeItem(TEST_KEY);
  restart();
}

export async function signOut() {
  if (native()) {
    const { lib, auth } = await load();
    await lib.FirebaseAuthentication.signOut().catch(() => {});
    await lib.signOut(auth);
  }
  window.localStorage.removeItem(SESSION_KEY);
  restart();
}

/** Pasa a los datos de prueba, o vuelve a la cuenta (o a la pantalla de entrar, si no hay). */
export function setTestMode(on) {
  if (on) window.localStorage.setItem(TEST_KEY, 'si');
  else window.localStorage.removeItem(TEST_KEY);
  restart();
}

/** Con la app ya abierta: si la sesión se cerró (por ejemplo, quitando el acceso desde Google), vuelve a pedirla. */
export async function checkSession() {
  if (session.mode !== 'account' || !native()) return;
  const { lib, auth } = await load();
  await auth.authStateReady();
  if (auth.currentUser?.uid === session.user.uid) {
    remember(auth.currentUser);
    return;
  }
  if (auth.currentUser) await lib.signOut(auth);
  window.localStorage.removeItem(SESSION_KEY);
  restart();
}
