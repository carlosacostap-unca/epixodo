## 1. Conexión

- [x] 1.1 Revisar las guías locales de Next.js sobre APIs del navegador y carga diferida. Definir el ciclo de vida de la fuente, el contexto común y los consumidores.
- [x] 1.2 Implementar permiso de solo audio por acción expresa, selección por identificador y verificación de la pista devuelta. Cerrar pistas de exploración y solicitudes tardías.
- [x] 1.3 Mostrar la fuente activa y acciones para reintentar ante origen inseguro, permiso denegado, dispositivo ausente u ocupado.
- [x] 1.4 Gestionar cambios de dispositivo, fin de pista y revocación. Probar que retirar el cable nunca activa otro micrófono.

## 2. Calibración y escucha

- [x] 2.1 Medir ruido, nivel eficaz y picos. Guiar silencio y pulsaciones de Mi con indicaciones diferenciadas para ruido, señal débil y recorte.
- [x] 2.2 Separar análisis y escucha directa. Implementar volumen inicial bajo, confirmación de auriculares para micrófono, indicador activo y controles de silencio y desconexión.
- [x] 2.3 Detener y liberar todas las pistas al pausar la práctica, salir, ocultar o cerrar sesión. Mantener la entrada si solo se detiene el clic.

## 3. Pruebas y documentación

- [x] 3.1 Simular permisos, reconexiones y carreras de apertura. Inspeccionar tráfico y almacenamiento para descartar audio, identificadores y niveles persistidos.
- [ ] 3.2 Probar el Real Tone Cable en Windows con el bajo de cuatro cuerdas, una interfaz USB y un micrófono frente a un amplificador. Anotar compatibilidad, cortes y nivel por navegador.
  - Windows con Real Tone Cable y bajo de cuatro cuerdas. Se confirmó la entrada con el medidor al 30–40 % y la reproducción del ejercicio en auriculares. La compensación automática permitió escuchar el instrumento, todavía a volumen bajo. Tras agregar el refuerzo manual de hasta 12 dB, la persona que realizó la prueba confirmó que la escucha era satisfactoria. No informó cortes ni especificó el navegador.
  - Chromium con señal simulada de Mi1 a 41,2 Hz. Tras calibrar, se midieron −32 dB al 15 %, −15 dB al 100 % y −3 dB al sumar el refuerzo máximo. La entrada mantuvo su nivel. Silenciar mantiene la medición y desconectar libera las pistas. El cambio y la pérdida del dispositivo se probaron con fuentes simuladas.
  - Pendientes las pruebas físicas de una segunda interfaz USB y de un micrófono frente a un amplificador.
- [x] 3.3 Actualizar README con el permiso opcional, las pruebas de señal y los pasos para practicar sin conectar. Verificar teclado y uso móvil.
- [x] 3.4 Ejecutar las pruebas de Bajo, lint, compilación y `openspec validate add-bass-audio-input --strict`. Contrastar los resultados con los escenarios de la especificación.
