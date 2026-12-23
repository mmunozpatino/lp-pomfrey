# LP Pomfrey

La salud de todos los días en un solo lugar: pasos, sueño, ejercicios, comida (calorías con una foto), peso y si se
cumplieron los objetivos. El nombre viene de Madame Pomfrey, la enfermera de Hogwarts.

App Android hecha con Capacitor 8: la pantalla es HTML/JS sin compilar en `ui/`, la parte nativa es `android/`
(`ar.lp.pomfrey`). Base copiada de LP Gamp (`C:\Develop\lp-gamp`). Sin web publicada y sin
servidor: con la cuenta de Google solo se sabe quién entró.

**Estado: todavía no hay nada conectado, y los datos de pasos, sueño y demás son de prueba** (decisión de la usuaria: primero ver la funcionalidad y la experiencia,
después las conexiones). Lo pendiente, incluidas las conexiones, está en `PENDIENTES.md`.

## Diseño (aprobado por la usuaria)
Home "En foco": arriba el último ejercicio (siempre el último, aunque sea de otro día), el sueño grande con sus etapas
y cuatro tarjetas. Solo oscuro: fondo `#08090d`, tarjetas `#13131b`, violeta `#8447f0`. Verde = cumplido, mostaza =
todavía falta, rojo = no se llegó. Letra Onest (`ui/fonts/`, licencia OFL). Sin rótulos en mayúsculas ni ` · `.
Ícono: "el trazo del pulso" (corazón de una línea con chispa). Apertura: la misma línea se dibuja y termina en la chispa.

## Código
- `ui/health.js`: la lógica sin pantalla (objetivos, estado del día, recomendaciones, línea de tiempo, textos). Tests.
- `ui/foods.js`: tabla de comidas, platos de ejemplo y lectura de lo escrito ("2 huevos, media palta"). Tests.
- `ui/demo.js`: los datos inventados, siempre los mismos para cada día, y los momentos de prueba (`SCENES`).
- `ui/store.js`: junta los datos de prueba con lo cargado, cambiado o borrado a mano (localStorage,
  `lp-pomfrey:datos-v1`). Las pantallas solo le hablan a él: al conectar datos reales se reemplaza `demo.js`. Tests.
- `ui/dom.js`: crear elementos, navegar (cada pantalla y cada hoja es un paso del historial, así anda "Atrás"),
  hojas, avisos con "Deshacer". `ui/charts.js`: gráficos. `ui/views/`: las pantallas. `ui/splash.js`: la apertura.
- `ui/update-ui.js` y `ui/updates.js`: buscar y bajar versiones.
- CSP estricta: nada de `style="…"` en el HTML; `el()` pone los estilos desde JS.

- `ui/session.js` (tests) y `ui/auth.js`: la cuenta. `ui/vendor/lib.js`: Firebase y su plugin en un archivo (`npm run vendor`;
  se commitea, solo se regenera al actualizar esas dependencias).

## Cuenta de Google (2026-12-23)
- Tres formas de arrancar (`sessionMode`): **cuenta** (sus datos en `lp-pomfrey:cuenta:<uid>`, sin datos inventados), **prueba**
  (`lp-pomfrey:datos-v1`, los inventados) y **entrar**. Desde Ajustes se pasa de la cuenta a la prueba y se vuelve sin cerrar sesión.
- Los datos de salud **quedan en el dispositivo**, separados por cuenta: no se suben ni se sincronizan. Cerrar sesión no los borra.
- La sesión se recuerda en el dispositivo: abre al instante y sin conexión, y después `checkSession` la comprueba con Firebase.
  Entrar, salir y cambiar de modo recargan la página.
- Solo se entra desde la app instalada (selector de cuentas de Android). En el navegador, para ver una cuenta: guardar en
  localStorage `lp-pomfrey:sesion` = `{"uid":"x1","name":"Ana Prueba","email":"ana@ejemplo.test"}`.
- Proyecto de Firebase `lp-pomfrey` (gratis, sin Analytics), con Authentication > Google y las huellas SHA-1 de la clave de firma y
  la de depuración. `ui/firebase-config.js` y `android/app/google-services.json` no son secretos y van en el repo.
- **Health Connect no usa esta cuenta:** lee del celular con un permiso de Android. La cuenta es para la API de Google Health
  (si hace falta), que pide además su propio permiso, y para lo que necesite un servidor.

## Reglas
- Los objetivos se guardan con fecha: cambiarlos vale desde hoy y no cambia los días anteriores.
- Las calorías se dan por cumplidas recién al cerrar el día. Los pasos, el sueño y el ejercicio, apenas se llega.
- Historial > Todo es una sola línea de tiempo con comidas, ejercicios, sueño y peso (pedido de la usuaria).
- Reconocer fotos y leer códigos está simulado y la pantalla lo dice. Las fotos quedan en el dispositivo, achicadas.
- Las recomendaciones citan su fuente y son guías generales; la app no diagnostica.

## Desarrollo
- `npm test`: lógica. `npm run dev`: http://localhost:5181 (`?sin-apertura` saltea la apertura).
- `npm run apk`: APK en `dist\LP Pomfrey.apk`. **Gradle solo corre desde una pestaña del panel Terminal.**

## Cómo se trabaja y versiones
Igual que LP Gamp: cada cambio en su rama desde `develop`, con un PR a `develop` ("Squash and merge"; el título y la
descripción son la novedad que se lee en la app). Para sacar versión, PR de `develop` a `main` con "Create a merge
commit". Un agente no mergea sin que la usuaria lo diga. Cada push a `main` corre `.github/workflows/version.yml`: tests,
APK firmado y release `v0.1.<corrida>` con `LP-Pomfrey.apk` y `version.json`; después escribe `CHANGELOG.md` en `develop`.
- **Novedades = mensajes de commit**, públicos: en español, entendibles, sin datos personales.
- **El repo es público:** nunca subir datos de salud reales, fotos, mails ni claves.
- **Firma:** `~/.lp-pomfrey-firma` (`lp-release.jks`, `clave.txt`), fuera del repo; en GitHub, secretos
  `ANDROID_KEYSTORE_BASE64` y `ANDROID_KEYSTORE_PASSWORD`. Si se pierde, hay que desinstalar en cada dispositivo.
