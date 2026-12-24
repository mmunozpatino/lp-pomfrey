# LP Pomfrey

La salud de todos los días en un solo lugar: pasos, sueño, ejercicios, comida (calorías con una foto), peso y si se
cumplieron los objetivos. El nombre viene de Madame Pomfrey, la enfermera de Hogwarts.

App Android hecha con Capacitor 8: la pantalla es HTML/JS sin compilar en `ui/`, la parte nativa es `android/`
(`ar.lp.pomfrey`). Base copiada de LP Gamp (`C:\Develop\lp-gamp`). Sin web publicada y sin
servidor: con la cuenta de Google solo se sabe quién entró.

**Estado:** pasos, sueño, ejercicios y peso se leen de Health Connect y, con su propia clave, de Garmin (2026-12-23). Las comidas se cargan con una
foto (Gemini, con la clave de cada persona) o con el código de barras (Open Food Facts) (2026-12-24).
El modo de prueba tiene un año de datos inventados. Lo pendiente está en `PENDIENTES.md`.

## Diseño (aprobado por la usuaria)
Home "En foco": de fábrica, arriba el último ejercicio (siempre el último, aunque sea de otro día), el sueño grande con sus etapas
y cuatro tarjetas; cada persona la cambia (ver "Hoy editable"). Solo oscuro: fondo `#08090d`, tarjetas `#13131b`, violeta `#8447f0`. Verde = cumplido, mostaza =
todavía falta, rojo = no se llegó. Letra Onest (`ui/fonts/`, licencia OFL). Sin rótulos en mayúsculas ni ` · `.
Ícono: "el trazo del pulso" (corazón de una línea con chispa). Apertura: la misma línea se dibuja y termina en la chispa.

## Código
- `ui/health.js`: la lógica sin pantalla (objetivos, estado del día, recomendaciones, línea de tiempo, textos). Tests.
- `ui/foods.js`: tabla de comidas, platos de ejemplo y lectura de lo escrito ("2 huevos, media palta"). Tests. Los valores son de USDA FoodData Central (2026-12-24;
  `USDA` guarda el número de cada comida) o de una receta con ingredientes de USDA (`RECIPES`); la pantalla dice cuál. La usuaria no quiere una clave para
  consultarlos en vivo. La tabla argentina de la UNLu (ARGENFOODS) no se copió: reserva sus derechos y casi no tiene comidas preparadas.
- `ui/demo.js`: los datos inventados, siempre los mismos para cada día, y los momentos de prueba (`SCENES`).
- `ui/store.js`: junta los datos de prueba con lo cargado, cambiado o borrado a mano (localStorage,
  `lp-pomfrey:datos-v1`), o lo leído de Health Connect. Las pantallas solo le hablan a él. Tests.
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

## Health Connect (2026-12-23)
- `LpHealthPlugin.kt` (Kotlin: la librería solo se usa desde ahí) lee y nunca escribe. Devuelve los registros casi crudos, con la app
  que los escribió. `ui/health-connect.js` (pura, con tests) los pasa a días y elige cuando un dato llega de dos apps:
  - **Pasos:** la suma de Health Connect, según su orden de prioridad. Si viene vacía, los registros sueltos de la app que anotó más.
  - **Sueño:** va al día de despertarse. La noche más completa de una sola app (tener etapas vale por 3 horas); las siestas no suman.
  - **Ejercicios:** si se pisan, el que tiene más detalle. Distancia, calorías y pulsaciones, solo de la app que anotó el ejercicio.
  - **Peso:** se junta con grasa, masa magra y hueso de hasta 10 minutos antes o después.
- `ui/health-sync.js`: permisos, lectura por tramos de 30 días (la primera vez, un año; después, lo reciente al abrir y al volver a la app)
  y lo leído guardado en `lp-pomfrey:health-connect:<uid>`. Solo con una cuenta. `store.setReal` lo pasa a las pantallas, y lo que la
  persona cambia o borra va encima, como con los datos de prueba.
- Ajustes > Health Connect (`ui/views/sources.js`): conectar, qué llega y de qué app, y dejar de usarlo.
- Sin el permiso de datos anteriores, solo da lo de los 30 días previos a conectar. Pide Android 8 (minSdk 26).
- **Probar en el emulador:** con la versión de depuración, dar los permisos `android.permission.health.WRITE_*` de
  `android/app/src/debug/AndroidManifest.xml` con `adb shell pm grant` y correr `adb shell am broadcast -n ar.lp.pomfrey/.SeedReceiver`
  (25 días inventados). La versión publicada no tiene nada de eso.

## Garmin directo (2026-12-23)
- API Personal de Garmin (docs: https://developer.garmin.com/gc-developer-program/personal/). Cada persona crea su clave en Garmin Connect
  web y la pega en Ajustes > Garmin Connect (`ui/views/garmin.js`): pedido de la usuaria, para que lo pueda hacer cualquiera. Uso personal, no comercial.
- `LpGarminPlugin.kt` guarda la clave cifrada (Keystore), aparte por cuenta, pide el token de 24 h y solo consulta una lista fija de datos.
  La clave no vuelve a la pantalla ni va a localStorage. `loggingBehavior: none` en Capacitor, para que tampoco quede en el registro.
- `ui/garmin.js` (pura, con tests): respuestas a días, y `joinDays`, que las junta con Health Connect: pasos y números de cada ejercicio, de
  Garmin; etapas del sueño con su hora, recorrido y pulsaciones, de Health Connect. `ui/garmin-sync.js`: lectura y `lp-pomfrey:garmin:<uid>`.
- **Cuidado:** el peso llega en gramos aunque la documentación diga kilos; las horas "Local" del sueño son milisegundos que se leen como UTC.
- Solo Garmin: puntaje del sueño, Body Battery, estrés, pulsaciones en reposo, variabilidad, oxígeno y agua (en Hoy, y en el detalle de un día).
- **Probar sin clave:** `node scripts/garmin-falso.mjs` (datos inventados) con la versión de depuración en el emulador; adentro dice cómo.

## Fotos y códigos de comida (2026-12-24)
- `LpFoodPlugin.kt` hace lo que la pantalla no puede (la CSP no la deja salir a internet). `ui/food-link.js` le habla; `ui/views/food.js` es la pantalla.
- **Códigos:** la pantalla manda la franja del medio de la cámara unas veces por segundo y ML Kit la lee en el celular. `ui/products.js` (pura, con tests)
  revisa el dígito de control y entiende la ficha de Open Food Facts. Solo se manda el código. La búsqueda por nombre de ahí pide cuenta: no se usa.
- **Fotos:** Gemini, elegido por la usuaria por ser gratis. `ui/food-ai.js` (pura, con tests) arma el pedido y entiende la respuesta; si un modelo se quedó sin
  pedidos o no responde, prueba con el otro. Va solo la foto (1024 px), con `store: false`. En el plan gratis Google puede usarla y puede verla una persona:
  Ajustes > Fotos de comida (`ui/views/gemini.js`) lo dice antes de conectar, y tiene que seguir diciéndolo.
- La clave de cada persona queda cifrada (`KeyVault.kt`, el mismo cifrado que la de Garmin), aparte por cuenta; no vuelve a la pantalla.
- El APK publicado trae solo las librerías de celulares (`abiFilters`): en un emulador x86 hay que usar la versión de depuración.
- **Probar sin clave:** `node scripts/gemini-falso.mjs` con la versión de depuración en el emulador; adentro dice cómo.

## Hoy editable (2026-12-23, diseño aprobado por la usuaria: página "Hoy editable" del canvas)
- Una sola lista en orden; cada dato es Grande (todo el ancho, con gráfico), Cuadrado (número y objetivo) o Chico (solo el número), o está
  oculto. Los chicos seguidos comparten tarjeta; un cuadrado que queda solo se estira.
- `ui/home.js` (pura, con tests): qué se puede poner, el orden de fábrica y los renglones. Se guarda en `store.state.home`; `null` = el de
  fábrica (así, al ponerle objetivo a la fuerza, aparece sola). Un dato nuevo de una versión futura cae en "Para agregar".
- `ui/views/home-items.js`: cada dato en cada tamaño, para Hoy y para la edición. Lo que solo da el reloj no se muestra en Hoy si no llegó nada
  en 7 días. `ui/views/home.js`: Hoy y la edición (botón al final o mantener apretada una tarjeta; tocar, arrastrar desde los puntitos).
- **Estilo** de cada dato Grande o Cuadrado, aparte del tamaño (pedido de la usuaria, 2026-12-24): Barras (el de fábrica, no se guarda; en otros datos es
  Curva, Etapas o Detalle), Número (grande, con su aclaración) o Círculo (lo de hoy sobre el objetivo; solo si el dato tiene uno). `stylesFor` dice cuáles hay.
- **Barra de abajo** (elegida por la usuaria, 2026-12-24, página "Barra de navegación" del canvas): cápsula flotante con Hoy, Historial y Objetivos; solo la
  elegida muestra su nombre, sobre el mismo violeta que el botón de comida. El botón de comida va aparte, con cubiertos, y no está si no se registran comidas.
  Al tocarlo abre un menú (foto, código de barras o escribir; sin peso, pedido de la usuaria).
- **Número = diseño "Tu rango"** (elegido por la usuaria, 2026-12-24, página "Cards de solo número" del canvas): bajo el número, una barra. Con objetivo, cuánto
  va y la rayita del objetivo; sin él (y el sueño), dónde cae hoy en lo habitual de la persona: `usualRange`, 8 de cada 10 de los 30 días anteriores (el peso,
  90). Con menos de 7 días (5 pesos) no hay barra y queda la aclaración. No dice si está bien o mal: solo si es lo de siempre.
- El puntaje del sueño de Garmin va grande arriba a la derecha de la tarjeta, con los cortes de Garmin: 90 excelente (verde), 80 bueno (lima),
  60 regular (mostaza), menos es malo (rojo). `sleepScoreLevel`. En Hoy va solo el número con su color (pedido de la usuaria); la palabra, solo en el detalle.
- "Atrás" sale sin guardar, con un aviso que permite guardar. "N de 4 objetivos" cuenta todos, aunque estén ocultos. Sin registrar comidas, las calorías no están
  en Hoy ni en "Para agregar", pero conservan su lugar (`restoreFood`).

## Reglas
- Los objetivos se guardan con fecha: cambiarlos vale desde hoy y no cambia los días anteriores.
- Las calorías se dan por cumplidas recién al cerrar el día. Los pasos, el sueño y el ejercicio, apenas se llega.
- **Historial > Sueño** (diseño "Con el rango ideal", elegido por la usuaria, 2026-12-24, página "Detalle del sueño" del canvas): la noche arriba, después los
  factores del puntaje (`ui/views/sleep-factors.js`; barra verde = rango ideal, punto = esa noche) y abajo el promedio. Salen de Garmin (`factorsOf`); lo que
  no manda, no se muestra. Que llegue la calificación de la duración (`totalDuration`) y del estrés no está confirmado con una cuenta real.
- Historial > Todo es una sola línea de tiempo con comidas, ejercicios, sueño y peso (pedido de la usuaria).
- **Registrar comidas se puede apagar** (Ajustes, `store.tracksFood`): no se ve nada de comida ni de calorías comidas y los objetivos son 3
  (`store.goalCount`, nunca un 4 fijo). Las calorías gastadas en un ejercicio se siguen viendo. Apagarlo no borra nada: `store.day` deja de dar
  las comidas y al activarlo vuelven. Una pantalla o un texto nuevo sobre comida tiene que mirar `tracksFood` (las pantallas, con `when`).
- En el navegador, reconocer fotos y leer códigos es un ejemplo y la pantalla lo dice. Las fotos guardadas quedan en el dispositivo, achicadas.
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
