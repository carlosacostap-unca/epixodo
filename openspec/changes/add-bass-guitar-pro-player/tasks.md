## 1. Motor local

- [x] 1.1 Conectar el sintetizador al bus de Bajo y preparar timbres de bajo, guitarra y batería. Comprobar que abrir la pieza no inicia audio y que fallos de recursos y timbres sustituidos se explican sin perder la lectura.
- [x] 1.2 Implementar transporte y publicación de posición por generación con reloj de audio simulado. Probar inicio, pausa, reanudación, fin, saltos en sostenidos y ausencia de notas pendientes tras detener.
- [x] 1.3 Programar por aparición y mapa de tempo. Verificar una introducción de cuatro compases a 120 BPM con entrada a 8 s y a 16 s en 0,5×, un cambio de tempo y alturas invariantes.

## 2. Mezcla y ensayo

- [x] 2.1 Implementar volumen, silencio y aislamiento por pista. Verificar con señales diferenciables que los controles conservan la mezcla previa, evitan saturación y no cambian el amplificador.
- [x] 2.2 Incorporar «Tocar sin el bajo». Probar dos bajos, selección distinta, aislamiento anterior y restauración exacta de la mezcla.
- [x] 2.3 Agregar selección por compases o sección, cuenta previa y bucle. Probar límites inválidos, dos vueltas, salida voluntaria y un solo ataque en el inicio de cada vuelta.

## 3. Integración y cierre

- [x] 3.1 Coordinar con curso, afinador, grabación, banda y video. Verificar que una toma activa se protege, la referencia anterior se detiene y la rutina sigue en pausa al salir.
- [x] 3.2 Probar en navegador con teclado y a 375 px la mezcla y el transporte. Simular ocultamiento, cierre de sesión, permiso de audio suspendido y reanudación explícita.
- [x] 3.3 Documentar en README controles, recursos sonoros y diferencias frente al audio original. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-guitar-pro-player --strict`. Registrar resultados y distinguir simulaciones de pruebas reales.

## Verificación

- **Pruebas locales.** Pasaron `npm run test:bass`, `npm run build` y `openspec validate add-bass-guitar-pro-player --strict`. `npm run lint` terminó con cero errores y nueve advertencias previas de archivos en `output/playwright`. Se incluyó la prueba del reproductor en el flujo de Guitar Pro de GitHub Actions. El flujo remoto no se ejecutó en esta sesión.
- **Reloj y señales simulados.** `scripts/test-bass-guitar-pro-player.mjs` verificó 0,5×, 1× y 1,5×, entradas tras cuatro compases, un cambio de 120 a 90 BPM, ligaduras, búsqueda, cancelación de generaciones, dos vueltas, cuenta de tres pulsos y salida del bucle. En el avance regular de 25 ms no hubo retraso de programación. El reloj simulado no mide la latencia de los auriculares. También se comprobaron el limitador, la rama independiente de entrada, dos bajos y la restauración de controles.
- **Chrome y Web Audio.** Playwright contra la compilación local con sesión y API de prueba. Se leyó el GP4 privado sin incorporarlo al repositorio. No se abrió el contexto de audio al importar. Un analizador de Web Audio confirmó señal en el conjunto, el bajo aislado y la banda sin bajo, y silencio con el canal aislado a cero. Se comprobaron teclado, tramo inválido, cambio de velocidad, cuenta previa, pausa y salto, retorno al curso pausado, afinador, banda y salida a YouTube.
- **Simulaciones en navegador.** Entrada generada con oscilador para proteger la toma activa y comprobar que detener la partitura mantiene la entrada. A 375 px se reabrió una copia sintética con dos bajos. Se probaron mezclador, ausencia de muestras, suspensión de audio, bloqueo inicial, reanudación explícita, ocultamiento y cierre de sesión. No se usaron un teléfono físico, el Rocksmith ni auriculares reales.
