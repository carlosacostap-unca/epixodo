## 1. Objetivos y tiempo

- [x] 1.1 Integrar reproductor y editor. Comprobar que una guía ajena al video queda inactiva hasta revisar la asociación.
- [x] 1.2 Resolver acorde, posición y anticipo por tiempo. Probar límites exactos, Em en cuarta al aire, C en tercera traste 3, silencio y huecos.
- [x] 1.3 Construir seguimiento con reloj simulado. Medir error visual máximo de 100 ms en reproducción estable a 0,5× y 1× y probar saltos, espera y desfase restablecible.

## 2. Práctica guiada

- [x] 2.1 Compartir presentación de tablatura fija y animada. Revisar a 375 px, con lector de pantalla, teclado y movimiento reducido sin cubrir el video.
- [x] 2.2 Agregar selección por sección y bucle A–B. Simular llegada temprana, llegada tardía, salto fallido, salida voluntaria y dos vueltas sin objetivos duplicados.
- [x] 2.3 Probar con entrada simulada y sin permisos que la guía se mantiene disponible, el amplificador conserva el ajuste y la rutina permanece en pausa al salir.

## 3. Prueba de uso

- [x] 3.1 Comparar sincronía en un video permitido y una guía propia. Registrar deriva, comportamiento al retomar y prueba con Rocksmith y auriculares cuando estén disponibles.
- [x] 3.2 Documentar en README cómo elegir una guía, repetir un tramo y ajustar el desfase. Comprobar que los pasos no cambian la calibración instrumental.
- [x] 3.3 Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-youtube-play-along --strict`. Registrar resultados y escenarios pendientes.

## Verificación

- `npm run test:bass` pasó. En 60 segundos de reloj simulado, con muestras cada 100 ms y dibujos cada 17 ms, el error visual máximo fue de 8 ms a 0,5× y 16 ms a 1×. También se probaron dos vueltas, preparación anterior a A, vuelta incompleta, falla a los cinco segundos y salto manual fuera del tramo.
- Chrome y Playwright, con el [video de ejemplo de YouTube](https://www.youtube.com/watch?v=M7lc1UVf-VE) y los tiempos de una copia local de *Luces del andén*. La guía sirvió para medir cambios visuales frente al reloj del reproductor. En la última corrida, los cambios de 4, 8, 12 y 14 s se observaron a 4,019, 8,019, 12,009 y 14,012 s. Sin deriva acumulativa observable en ese tramo. Al pausar a los 5,56 s se mantuvo Em. Al reanudar cambió a C en la marca de 8 s. En el bucle 4–14 s hubo espera al volver y Em reapareció a los 4,23 s. El retardo del salto depende del reproductor.
- Con entrada USB simulada se mantuvieron la escucha en modo Limpio y la ganancia tras ajustar y restablecer el desfase y cerrar el ensayo. La rutina quedó en pausa. Se verificó también la guía con el permiso de micrófono denegado y su desactivación ante un cambio de identificador.
- Chrome emulado a 375 × 820 px, movimiento reducido, navegación por teclado y vista fija sin solapamiento. El lector virtual Guidepup recorrió en orden la sección, Em y la cuarta al aire, después C y la tercera en el traste 3. La tablatura gráfica no duplicó el anuncio.
- `npm run build` y `openspec validate add-bass-youtube-play-along --strict` pasaron. `npm run lint` terminó sin errores, con nueve advertencias previas en archivos auxiliares de `output/playwright`.
- Pendiente de prueba física con Rocksmith y auriculares cuando estén disponibles. La medición anterior evalúa el reloj del reproductor y la vista, sin medir el retardo acústico de la salida de audio.
