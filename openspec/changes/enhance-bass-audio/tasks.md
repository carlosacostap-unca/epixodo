## 1. Secuencia y tiempo musical

- [x] 1.1 Revisar las guías locales de Next.js para cliente y carga diferida. Derivar eventos por compás y columna desde las doce lecciones sin duplicar sus patrones.
- [x] 1.2 Extraer un reloj compartido para clic, notas, batería y cursor. Exponer los tiempos planificados al futuro evaluador.
- [x] 1.3 Implementar cuenta previa, pausa, reinicio, parada, selección de compases y repetición sin deriva.
- [x] 1.4 Probar negras, corcheas, apagados y cambios de velocidad con reloj controlado, incluidas veinte vueltas y el ejemplo de Mi a 60 BPM.

## 2. Sonido y controles

- [x] 2.1 Preparar y documentar las muestras, su procedencia y licencia de redistribución. Verificar afinación y ataques antes de incluirlas.
- [x] 2.2 Implementar los cinco timbres en el reproductor y el diapasón con carga diferida y respaldo sintetizado.
- [x] 2.3 Generar acompañamiento de batería y controles de volumen y silencio independientes para las tres fuentes.
- [x] 2.4 Integrar el reproductor en Bajo con velocidades de 50, 75 y 100 %, tempo efectivo y resaltado de cada columna.

## 3. Verificación

- [x] 3.1 Probar en móvil y escritorio teclado, navegación, ocultación, clic previo, descarga fallida, falta de audio y cancelación de cargas pendientes.
- [x] 3.2 Comprobar que Hoy no carga muestras, que escuchar no suma minutos, que no se solicita micrófono y que parar el ejemplo conserva otras fuentes activas.
- [x] 3.3 Ejecutar las pruebas de Bajo, lint, compilación y `openspec validate enhance-bass-audio --strict`. Contrastar los resultados con los escenarios de la especificación.
