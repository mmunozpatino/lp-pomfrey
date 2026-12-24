# Novedades de LP Pomfrey

Lo escribe el workflow al publicar cada versión (`scripts/changelog.mjs --md`): no se edita a mano.
Cada cambio sale del mensaje del commit (o del PR, al mergearlo con squash).

## 0.1.11 (2026-12-24)

- Qué influyó en tu puntaje del sueño

  En Historial, cada factor con su rango ideal.

- El puntaje del sueño, solo con su color

  En Hoy se ve solo el número, sin la palabra.

- Menú para cargar comidas

  Elegí foto, código de barras o escribir.

## 0.1.10 (2026-12-24)

- La pestaña elegida, en violeta

  La pestaña elegida de la barra usa el mismo violeta que el botón de comida.

- Nueva barra de navegación

  Ahora flota y tiene un botón aparte para cargar comidas.

## 0.1.8 (2026-12-24)

- Calorías de las comidas con fuente oficial

  Ahora salen de USDA, la base de alimentos de Estados Unidos.

## 0.1.7 (2026-12-24)

- Los números de Hoy ahora muestran tu rango

  En Hoy, las tarjetas con el estilo Número tienen un diseño nuevo, con una barra abajo:

  - En los datos con objetivo, como los pasos o las calorías, muestra cuánto llevás y dónde está la meta.
  - En el sueño, el peso y los datos del reloj, muestra si hoy estás en lo habitual para vos, por encima o por debajo. Se calcula con tus días anteriores y aparece cuando hay suficientes.

- Cargar una comida con una foto o con su código de barras

  Al sacarle una foto al plato, Gemini, la inteligencia artificial de Google, estima qué hay y cuánto, y después corregís lo que haga falta. Se conecta en Ajustes, en Fotos de comida, con una clave gratis de Google que creás una sola vez. Ahí también dice qué se manda y qué puede hacer Google con la foto.

  El lector de códigos de barras ahora lee productos de verdad y busca sus calorías en Open Food Facts. Si el producto no está, lo podés cargar a mano. También se pueden escribir los números del código.

## 0.1.6 (2026-12-24)

- Tres estilos para los datos de Hoy y el puntaje del sueño en color

  Al editar Hoy, cada dato grande o cuadrado se puede ver de tres formas: con las barras de la semana, como hasta ahora; solo con el número en grande y una aclaración abajo; o con un círculo que muestra cuánto llevás del objetivo del día. El círculo está en los datos que tienen un objetivo y en Body Battery.

  El puntaje del sueño de Garmin ahora se ve grande arriba a la derecha de la tarjeta, con un color según qué tan bueno es: verde si es excelente, lima si es bueno, mostaza si es regular y rojo si es malo.

## 0.1.5 (2026-12-23)

- Elegir si querés registrar comidas

  En Ajustes hay un interruptor nuevo, "Registrar comidas". Si lo apagás, desaparece todo lo de comida: la pestaña Comí, las calorías de Hoy, las comidas del Historial, el objetivo de calorías y sus recomendaciones. Los objetivos del día pasan a ser tres. No se borra nada: lo que ya cargaste vuelve al activarlo de nuevo.

  Además, el botón "Entrar con Google" de Ajustes se lee bien en el modo de prueba.

- Avisos más claros al actualizar

  Si no hay conexión al buscar o bajar una versión, el aviso sale en español. Al instalar, dice qué hacer si Play Protect ofrece analizar la app. Y las novedades se leen mejor, con sus listas renglón por renglón.

- La pantalla Hoy se arma a tu gusto

  Con "Editar esta pantalla", o manteniendo apretada una tarjeta, podés cambiar el orden, elegir el tamaño de cada dato (grande con gráfico, cuadrado con el número y el objetivo, o chico), ocultar lo que no te interese y volver a agregarlo cuando quieras. "Volver al original" deja todo como venía.

## 0.1.4 (2026-12-23)

- Conectar Garmin directo

  Se puede conectar Garmin directo, con la clave personal que da Garmin: en Ajustes > Garmin Connect están los pasos. La clave queda cifrada en el celular.

  - En Hoy aparece "Cómo está tu cuerpo": Body Battery, estrés, pulsaciones en reposo, variabilidad del pulso, oxígeno y agua.
  - El sueño muestra el puntaje de Garmin.
  - Los pasos coinciden con Garmin Connect, y los ejercicios traen las zonas de pulsaciones del reloj.
  - Si también usás Health Connect, los datos se juntan sin repetirse.
  - En Ajustes se entiende mejor dónde queda cada dato y que reconocer fotos de comida todavía no está listo.

- De dónde salió cada peso

  En Historial > Peso, cada registro dice de qué app salió, o si lo cargaste o lo corregiste a mano. También se ve al tocar un peso y en la composición.

## 0.1.3 (2026-12-23)

- Tus datos de verdad, desde Health Connect

  Conectá Health Connect desde Hoy o desde Ajustes y vas a ver tus pasos, sueño, ejercicios y peso de verdad: los que anotan el reloj, la balanza y otras apps del celular. La primera vez lee hasta un año para atrás, y después se pone al día cada vez que abrís la app.

  En Ajustes > Health Connect se ve qué llega y de qué app. Si el mismo dato llega de dos apps, se cuenta una sola vez.

  La app solo lee: no cambia ni borra nada en Health Connect, y tus datos no salen del celular.

## 0.1.2 (2026-12-23)

- Entrar con tu cuenta de Google

  Al abrir la app podés entrar con Google o seguir probando con datos inventados. En tu cuenta ves solo lo que cargás vos: los datos de prueba quedan aparte, y desde Ajustes pasás de uno a otro.

  Lo que cargás sigue guardado solo en tu celular. Al cerrar sesión no se borra: vuelve cuando entrás con la misma cuenta.

- Al bajar en una pantalla, el texto ya no se mezcla con la hora y la batería

## 0.1.1 (2026-12-23)

- Primera versión de LP Pomfrey, con datos de prueba

  Pasos, sueño, ejercicios, comida y peso en un solo lugar, y cuántos objetivos cumpliste.

  Podés cargar comidas con una foto, un código o escribiéndolas, ver el historial completo en orden, cambiar tus objetivos y ver lo recomendado para vos.

  Por ahora los datos son inventados y el reconocimiento de fotos es una simulación. En Ajustes podés probar distintos momentos del día.
