# LP Pomfrey

La salud de todos los días en un solo lugar: pasos, sueño, ejercicios, comida (calorías con una foto), peso y si se
cumplieron los objetivos. El nombre viene de Madame Pomfrey, la enfermera de Hogwarts.

App Android hecha con Capacitor 8: la pantalla es HTML/JS sin compilar en `ui/`, la parte nativa es `android/`
(`ar.lp.pomfrey`). Base copiada de LP Gamp (`C:\Develop\lp-gamp`). Sin web publicada, sin cuentas y sin servidor.

**Estado: todos los datos son de prueba** (decisión de la usuaria: primero ver la funcionalidad y la experiencia,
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
