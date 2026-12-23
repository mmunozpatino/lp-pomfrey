// Arma ui/vendor/lib.js: el login de Firebase y el plugin que abre el selector de cuentas de Android, en un solo archivo
// que la pantalla importa sin compilar nada más. Se commitea: solo hay que volver a correrlo (npm run vendor) al
// actualizar alguna de esas dependencias.
import { build } from 'esbuild';

const entry = `
export { initializeApp } from 'firebase/app';
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  GoogleAuthProvider, signInWithCredential, signOut, onAuthStateChanged,
} from 'firebase/auth';
export { FirebaseAuthentication } from '@capacitor-firebase/authentication';
`;

await build({
  stdin: { contents: entry, resolveDir: process.cwd(), sourcefile: 'vendor-entry.js' },
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  legalComments: 'none',
  outfile: 'ui/vendor/lib.js',
  logLevel: 'info',
});
