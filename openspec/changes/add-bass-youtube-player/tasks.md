## 1. Enlaces y carga externa

- [x] 1.1 Normalizar enlaces de video y probar formatos largos, cortos, Shorts, listas, hosts engañosos, parámetros repetidos y HTML.
- [x] 1.2 Incorporar el aviso de privacidad y carga voluntaria en Bajo. Verificar en la red que pegar o cancelar un enlace no contacte a YouTube.
- [x] 1.3 Crear un cargador único de la API oficial con origen y Referer apropiados. Simular montaje doble, bloqueo y reintento sin duplicar instancias.

## 2. Sesión de reproducción

- [x] 2.1 Exponer estado, tiempo, velocidad y búsqueda con un adaptador sustituible. Simular pausa, espera, fin y velocidades rechazadas desde el reproductor.
- [x] 2.2 Integrar el panel visible con controles nativos y espacio mínimo. Comprobar navegación por teclado, 375 px, reducción de ventana y pérdida de visibilidad.
- [x] 2.3 Gestionar errores 100, 101, 150, 153 y desconexión. Comprobar que reemplazar el enlace invalida las respuestas pendientes.
- [x] 2.4 Coordinar rutina, grabación, banda y monitor. Probar que cerrar la vista, ocultar la página y cambiar de usuario detienen el video sin incluirlo en la señal del instrumento.

## 3. Integración y documentación

- [x] 3.1 Probar un video insertable en escritorio y móvil. Revisar identificación, enlaces, anuncios y controles frente a la documentación oficial y registrar las restricciones observadas.
- [x] 3.2 Documentar en README el inicio voluntario, la salida con auriculares y cómo volver a la práctica local. Verificar los pasos sin habilitar micrófono.
- [x] 3.3 Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-youtube-player --strict`. Registrar resultados y escenarios pendientes.

## Verificación de los escenarios

- **Enlaces y privacidad.** En Chrome, con una cuenta de prueba local, pegar, cancelar y rechazar un dominio falso no generaron solicitudes a YouTube. Se cargó el video elegido tras confirmar por teclado. El navegador envió el origen de Epixodo como Referer. El flujo sin instrumento no solicitó el micrófono.
- **Video real.** Se reprodujo el [ejemplo de Google for Developers](https://www.youtube.com/watch?v=M7lc1UVf-VE) con la [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) en escritorio y móvil emulado a 375 px. Se comprobó el inicio manual, el contador, la velocidad efectiva de 0,75× y la pausa al reducir la altura a 190 px. El marco móvil midió aproximadamente 322 × 200 px. Se conservaron controles, enlaces y atribución visibles, sin capas sobre el reproductor ni intervención en anuncios. Se revisaron los [requisitos de integración](https://developers.google.com/youtube/terms/required-minimum-functionality) y las [políticas de YouTube](https://developers.google.com/youtube/terms/developer-policies). No se verificó una pausa publicitaria concreta.
- **Interrupciones.** Se bloqueó la descarga del script en una prueba y se reintentó con éxito. Al probar un clic inmediato se descubrió que preparar el video después del evento de disponibilidad podía dar error 2. La versión final pasa el identificador al crear el reproductor. Se comprobó que una dirección inválida conserva el video, que pierde la reproducción al salir de la vista y que regresar no la reanuda. El cierre de sesión simulado retiró el marco y el enlace.
- **Audio.** Se comprobó la parada de la banda, la pausa de la rutina, la protección de una grabación activa y la continuidad de la escucha con una fuente USB simulada. La toma solo se realiza desde la entrada del instrumento. Ocultar el documento desconecta la entrada según el comportamiento general de Bajo.
- **Validación automática.** Pasaron `npm run test:bass`, `npm run build` y `openspec validate add-bass-youtube-player --strict`. Las pruebas del adaptador incluyen carga compartida, errores 100, 101, 150 y 153, desconexión, controles nativos, búsqueda en pausa, velocidad rechazada y eventos de sesiones descartadas. El lint terminó sin errores, con advertencias en archivos temporales de `output/playwright`.
- **Pruebas físicas pendientes.** No se usaron un teléfono físico ni el cable Rocksmith real con auriculares. La [guía de Bajo](../../../README.md#practicar-con-youtube) describe cómo probarlos.
