# Novedades de LP Pomfrey

Lo escribe el workflow al publicar cada versión (`scripts/changelog.mjs --md`): no se edita a mano.
Cada cambio sale del mensaje del commit (o del PR, al mergearlo con squash).

## 0.1.4 (2026-12-23)

- Conectar Garmin directo (#7)

  Se puede conectar Garmin directo, con la clave personal que da Garmin: en Ajustes > Garmin Connect están los pasos. La clave queda cifrada en el celular.

  - En Hoy aparece "Cómo está tu cuerpo": Body Battery, estrés, pulsaciones en reposo, variabilidad del pulso, oxígeno y agua. - El sueño muestra el puntaje de Garmin. - Los pasos coinciden con Garmin Connect, y los ejercicios traen las zonas de pulsaciones del reloj. - Si también usás Health Connect, los datos se juntan sin repetirse. - En Ajustes se entiende mejor dónde queda cada dato y que reconocer fotos de comida todavía no está listo.

  🤖 Generated with [Claude Code](https://claude.com/claude-code)

- De dónde salió cada peso (#6)

  En Historial > Peso, cada registro dice de qué app salió, o si lo cargaste o lo corregiste a mano. También se ve al tocar un peso y en la composición.

  🤖 Generated with [Claude Code](https://claude.com/claude-code)

## 0.1.3 (2026-12-23)

- Tus datos de verdad, desde Health Connect (#4)

  Conectá Health Connect desde Hoy o desde Ajustes y vas a ver tus pasos, sueño, ejercicios y peso de verdad: los que anotan el reloj, la balanza y otras apps del celular. La primera vez lee hasta un año para atrás, y después se pone al día cada vez que abrís la app.

  En Ajustes > Health Connect se ve qué llega y de qué app. Si el mismo dato llega de dos apps, se cuenta una sola vez.

  La app solo lee: no cambia ni borra nada en Health Connect, y tus datos no salen del celular.

## 0.1.2 (2026-12-23)

- Entrar con tu cuenta de Google (#2)

  Al abrir la app podés entrar con Google o seguir probando con datos inventados. En tu cuenta ves solo lo que cargás vos: los datos de prueba quedan aparte, y desde Ajustes pasás de uno a otro.

  Lo que cargás sigue guardado solo en tu celular. Al cerrar sesión no se borra: vuelve cuando entrás con la misma cuenta.

- Al bajar en una pantalla, el texto ya no se mezcla con la hora y la batería

## 0.1.1 (2026-12-23)

- Primera versión de LP Pomfrey, con datos de prueba

  Pasos, sueño, ejercicios, comida y peso en un solo lugar, y cuántos objetivos cumpliste.

  Podés cargar comidas con una foto, un código o escribiéndolas, ver el historial completo en orden, cambiar tus objetivos y ver lo recomendado para vos.

  Por ahora los datos son inventados y el reconocimiento de fotos es una simulación. En Ajustes podés probar distintos momentos del día.
