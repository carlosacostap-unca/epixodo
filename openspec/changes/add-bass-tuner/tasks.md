## 1. Análisis de sonido

- [x] 1.1 Confirmar el contrato de señal limpia de add-bass-audio-input. Preparar señales de prueba con alturas conocidas, ruido, armónicos, ataques suaves y silencios.
- [x] 1.2 Comparar YIN y autocorrelación a distintas frecuencias de muestreo, medir error de octava y latencia y documentar la elección.
- [x] 1.3 Integrar el análisis local con ventanas y tiempos del contexto común. Filtrar resultados inestables y liberar recursos al perder la fuente.
- [x] 1.4 Publicar eventos transitorios de nota, frecuencia, confianza e instante para la práctica sin abrir una segunda entrada.

## 2. Afinación y exploración

- [x] 2.1 Implementar los modos manual, automático y cromático con la referencia del diapasón y cálculo de cents.
- [x] 2.2 Mostrar la cuerda, nota, octava, frecuencia, desviación e instrucción textual. Diferenciar falta de señal, inestabilidad y desconexión.
- [x] 2.3 Agregar referencias audibles y suspender la medición mientras suenan. Verificar que el afinador no inicie la rutina.

## 3. Pruebas

- [x] 3.1 Probar las cuatro cuerdas, extremos del curso, posiciones equivalentes, tolerancia de ±5 cents y estabilidad de 300 ms. Medir el error con señal sintética limpia.
- [ ] 3.2 Verificar con cable y micrófono la cuerda Mi grave, los armónicos y la respuesta ante ruido. Probar accesibilidad y alternativa sin análisis en móvil y escritorio.
  - Chromium en escritorio y móvil simulado. Se verificaron teclado, avisos textuales, referencias independientes, calibración, cambios de fuente, silencio y reproducción sin análisis. En las 21 muestras de dedos, púa y slap del curso, las lecturas estables del primer segundo coincidieron con la nota y la octava de cada archivo.
  - Pendiente la comprobación física del afinador con Real Tone Cable y micrófono. La prueba anterior del cable confirmó la escucha directa.
- [x] 3.3 Ejecutar las pruebas de Bajo, lint, compilación y `openspec validate add-bass-tuner --strict`. Contrastar los resultados con los escenarios de la especificación.
