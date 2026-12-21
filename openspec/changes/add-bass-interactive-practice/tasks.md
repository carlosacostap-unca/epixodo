## 1. Intentos sincronizados

- [x] 1.1 Verificar los contratos de tiempo de bass-playback y de señal limpia y altura de bass-audio-input y bass-tuning. Preparar trazas con desfases conocidos.
- [x] 1.2 Implementar calibración de ocho ataques, ajuste manual, detección de dispersión y reinicio ante cambio de dispositivo.
- [x] 1.3 Detectar ataques repetidos separando inicio y estimación de altura. Asociarlos una sola vez a eventos de la tablatura.
- [x] 1.4 Calcular aciertos de nota, desviaciones temporales, omisiones, ataques extra, silencios, continuidad, cobertura y media general. Probar los límites de tolerancia y ausencia de datos.

## 2. Experiencia de práctica

- [x] 2.1 Integrar el flujo escuchar, contar, tocar y repetir con selección de compases, movimiento reducido, operación por teclado y modo sin entrada.
- [x] 2.2 Mostrar correcciones por posición, informe final y sugerencia de repetición. Permitir adjuntar un intento completo sin cambiar la autoevaluación.
- [x] 2.3 Probar pausas, cambios de tempo, cortes de señal y fin de bloque sin duplicar tiempo, puntuar intentos parciales ni descartar el último informe válido.

## 3. Historial y publicación

- [x] 3.1 Crear y verificar dos veces en desarrollo la migración aditiva del campo opcional practice_report. Preservar registros, índices y reglas previas.
  - PocketBase local 0.40.6 con el esquema anterior y dos titulares ficticios. Dos ejecuciones preservaron registros, campos, índices y reglas. Se comprobó la lectura de sesiones antiguas y el reintento de una nueva con informe.
- [x] 3.2 Validar la versión y los conteos del informe en la API. Normalizar reintentos con o sin informe, impedir conflictos y probar aislamiento con dos titulares.
- [x] 3.3 Incorporar el informe elegido al borrador y al historial paginado. Verificar que Hoy y las sesiones manuales conservan su contrato.
- [ ] 3.4 Probar las doce lecciones con entradas simuladas y contrastar una práctica por USB y otra por micrófono. Documentar cobertura, latencia, despliegue gradual y reversión.
  - Las doce lecciones pasaron a 30, 60, 91,5 y 200 BPM con trazas simuladas. En Chromium se probó Mi al aire a 60 BPM con pulsaciones sintéticas, cuenta previa, ajuste de ocho clics y reintento tras perder la respuesta. Se comprobó también la guía móvil con movimiento reducido. El README documenta los criterios y el orden de publicación y reversión.
  - Pendiente contrastar los resultados de la práctica evaluada con USB y micrófono físicos.
- [x] 3.5 Ejecutar las pruebas de Bajo, lint, compilación y `openspec validate add-bass-interactive-practice --strict`. Contrastar los resultados con los escenarios de la especificación.
