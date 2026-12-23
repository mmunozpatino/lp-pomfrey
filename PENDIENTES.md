# Pendientes

## Conexiones (lo próximo, después de probar la app)
- [x] Health Connect: leer pasos, sueño, ejercicios y peso.
- [ ] Mirar en el celular, en Ajustes > Health Connect, qué llega de verdad: de la balanza, si además del peso llegan la grasa, la
      masa magra y el hueso.
- [ ] API de Google Health, solo si Health Connect no alcanza: usa la cuenta de Google con permisos aparte. En modo de prueba de
      Google el permiso vence a los 7 días.
- [ ] Garmin directo, con la API Personal (revisada el 2026-12-23; docs: https://developer.garmin.com/gc-developer-program/personal/).
      Es para los datos propios y uso no comercial: cada persona crea su clave en Garmin Connect web (vence a los 30, 90, 180 días o un
      año) y con ella se pide un token de 24 h. Solo consulta, sin servidor. La clave es un secreto: nunca en el repo.
      Suma a Health Connect: HRV, estrés, Body Battery, puntaje de sueño, SpO2, VO2 máx., pulsaciones en reposo, nutrición y el
      archivo de cada ejercicio (en general FIT: recorrido y vueltas). El sueño trae los minutos por etapa, no la línea de tiempo: para
      eso sigue Health Connect. Límite de consultas sin publicar.
- [ ] Reconocer la comida de una foto de verdad (hoy propone un plato de ejemplo).
- [ ] Leer códigos de barras de verdad y buscar el producto.
- [x] Qué manda cuando el mismo dato llega de dos lados (está en CLAUDE.md, sección Health Connect).
- [ ] Kilómetro a kilómetro de un ejercicio: hoy solo sale si la app manda las vueltas.

## Estaría bueno
- [ ] Frases de Pomfrey en la apertura, que cambian con la hora y con cómo viene el día (a la usuaria le gustó mucho):
      "Buen día. ¿Cómo dormiste? Yo vi 7 h 10. Casi." / "¿Ya almorzaste? Mostrame" / "Te faltan 1.800 pasos".
