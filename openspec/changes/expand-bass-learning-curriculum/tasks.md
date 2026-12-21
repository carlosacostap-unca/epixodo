## 1. Modelo y compatibilidad

- [x] 1.1 Crear catálogo de niveles, unidades y lecciones con identificadores estables. Comparar las doce lecciones iniciales, versiones y patrones con una copia de referencia.
- [x] 1.2 Incorporar duraciones explícitas, prolongaciones y ejercicios de evaluación manual. Probar suma de 16 subdivisiones por compás, rechazos de patrones inválidos y equivalencia de las secuencias anteriores.
- [x] 1.3 Adaptar demostración, guía y validación de informes a la misma secuencia. Verificar que la semicorchea a 60 BPM dure 250 ms y una prolongación no cuente como ataque.
- [x] 1.4 Preparar una ficha editorial con objetivo, términos, posiciones, ejemplo, cuatro actividades y criterio de logro. Automatizar la detección de campos incompletos y posiciones fuera del diapasón.

## 2. Contenido por nivel

- [x] 2.1 Preparar las diez lecciones de fundamentos y comprobar alternancia, cruces y apagado en sus demostraciones.
- [x] 2.2 Crear diez lecciones de ritmo y verificar patrones de negras, corcheas, semicorcheas, síncopas y silencios con metrónomo.
- [x] 2.3 Crear diez lecciones de diapasón y contrastar los nombres y octavas de cada posición con las cuatro cuerdas.
- [x] 2.4 Crear diez lecciones de teoría y revisar intervalos, escalas, centros tonales y acordes en las respuestas de referencia.
- [x] 2.5 Crear diez lecciones de acompañamiento y comprobar que tónicas, quintas, octavas y arpegios corresponden a sus acordes.
- [x] 2.6 Crear dos estudios por cada uno de los cinco estilos y comprobar los diez ejemplos con sus indicaciones de acento y ritmo.
- [x] 2.7 Preparar diez lecciones de técnicas expresivas y verificar las demostraciones sonoras y criterios manuales de ligados, deslizamientos y slap.
- [x] 2.8 Preparar diez lecciones de improvisación y comprobar que las respuestas abiertas no exigen reproducir una frase única.
- [x] 2.9 Crear ocho lecciones de interpretación con dos piezas originales. Ensayar secciones, transiciones y final de la última obra de principio a fin.

## 3. Integración del recorrido

- [x] 3.1 Sustituir cortes y totales fijos en curso, Hoy y progreso por el catálogo. Probar primera visita, 12 de 100, logro repetido y final con 100 de 100 en móvil y escritorio.
- [x] 3.2 Conservar lecturas y guardados por versión en la API y los borradores. Verificar recuperación de prácticas iniciales y rechazo de una versión desconocida.
- [x] 3.3 Ejecutar comprobaciones de las cien lecciones, IDs únicos, requisitos sin ciclos, demostraciones, ejemplo sin entrada y rutina de 1.800 segundos. Documentar el orden de publicación y reversión.
- [x] 3.4 Actualizar la guía de Bajo y contrastar los escenarios de la especificación con las pruebas. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate expand-bass-learning-curriculum --strict`. Registrar resultados y pruebas físicas pendientes.

## Verificación de los escenarios

| Escenario | Verificación realizada |
| --- | --- |
| Primer acceso y graduación | En Chromium a 375 y 1440 px se comprobó el inicio a 60 BPM, el índice de diez niveles, el paso de 12 de 12 a 12 de 100 y el repaso de la primera lección. No se solicitó entrada de audio. |
| Historial anterior | Se compararon las doce fichas con `scripts/fixtures/bass-initial.json`. Un borrador de la versión 1 recuperó «Tu primer pulso», el informe y 08:00 restantes de técnica tras 420 segundos. La API y el cliente rechazaron la versión 2 inexistente. |
| Elegir una lección | En las cien fichas se comprobaron requisitos, campos, cuatro actividades, posiciones, secuencias audibles y visuales, guardado simulado y rutina de 1.800 segundos. Las respuestas de referencia cubren el diapasón, los intervalos y los acordes. |
| Estilos, técnicas y respuesta libre | Se comprobaron los acentos de los diez estudios, el cambio de altura sin reataque y el timbre de pulgar. Con entrada simulada el modo manual omite la evaluación y el repaso automático. |
| Resolver una pieza | Se ensayó el enlace entre los compases 14 y 15 de «Río de vuelta». Web Audio reprodujo completas «Camino de sal» (12 compases, 44 ataques) y «Río de vuelta» (18 compases, 66 ataques) a 76 BPM. Se compararon los tiempos con la partitura. |
| Subdivisión | En «Cuatro por clic» se midieron 16 ataques separados por 250 ms a 60 BPM. Se verificó que las prolongaciones conservan la duración sin añadir ataques al informe. |
| Fin del curso | Con sesiones simuladas se repitió el último logro y se confirmaron 100 logros distintos, la sugerencia de práctica libre y el acceso a otros niveles en ambas pantallas. |

Pasaron `npm run test:bass`, `npm run test:access`, `npm run test:normalized-persistence`, `npm run build` y la validación estricta de OpenSpec. El análisis de `npm run lint` terminó sin errores, con avisos en archivos temporales de Playwright.

Queda para una prueba física posterior comprobar la escucha con el cable Rocksmith y auriculares, los cortes y la comodidad de las semicorcheas a distintas velocidades. Las pruebas de navegador usaron datos locales simulados. No se modificó PocketBase.
