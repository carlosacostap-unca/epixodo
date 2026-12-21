## 1. Catálogo y formato

- [x] 1.1 Preparar tres piezas con dificultad, fuente, estilo, tempo y secciones. Verificar que cada obra incluya material autorizado y que el orden se pueda reproducir completo.
- [x] 1.2 Publicar una plantilla JSON v1 y validador estricto. Probar límites de tamaño y expansión, traste 13, IDs repetidos, referencias ausentes, campos inesperados y texto inseguro.
- [x] 1.3 Adaptar secciones a pasos musicales por aparición y compás. Comprobar la selección del segundo estribillo y el bucle del final de una estrofa al principio del estribillo.

## 2. Biblioteca personal

- [x] 2.1 Agregar búsqueda, filtros, detalle y previsualización. Comprobar búsqueda sin tildes, resultados vacíos y cancelación de una importación sin escrituras.
- [x] 2.2 Implementar almacenamiento local por cuenta, confirmación y detección de duplicados. Probar falta de cuota y verificar que las importaciones válidas permanezcan enteras.
- [x] 2.3 Implementar exportación y borrado con confirmación. Probar ida y vuelta de título, orden, notas y silencios y eliminación del avance asociado.

## 3. Interpretación

- [x] 3.1 Integrar cuenta, ejemplo, guía, fragmentos y bucle. Medir duraciones a 100 %, 75 % y 50 % y verificar parada al ocultar la página.
- [x] 3.2 Guardar autoevaluaciones por versión, sección y obra. Verificar que un estribillo logrado no complete la obra ni altere sesiones, logros o minutos del curso.
- [x] 3.3 Probar dos cuentas en un navegador, teclado y toque. Inspeccionar que no se suban archivos y documentar límites, copias locales y recuperación mediante importación.
- [x] 3.4 Actualizar la guía de Bajo y contrastar los escenarios de la especificación con las pruebas. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-song-library --strict`. Registrar resultados y pruebas físicas pendientes.

## Verificación de los escenarios

En la vista fija con movimiento reducido se recorrieron páginas de una pieza de 256 compases y se tocó con guía el último compás al 75 %. El borrador de la práctica se mantuvo idéntico durante la reproducción y la autoevaluación, con el cronómetro pausado al volver.

- **Buscar por nivel y estructura repetida.** En Chromium, «ultimo» + rock + inicial devuelve «Último tren». Cambiar a media deja la lista vacía y quitar filtros la restaura. Con teclado, «Estribillo 2» empieza en el compás 13.
- **Importación correcta, error o duplicado.** [Las pruebas del repertorio](../../../scripts/test-bass-songs.mjs) cubren la plantilla, el catálogo, los límites, las referencias, el texto y las celdas inválidas. En Chromium se probó escuchar y cancelar sin escrituras, confirmar, exportar y volver a abrir la misma partitura. El duplicado requiere guardar como copia y empieza sin marcas.
- **Unir secciones.** Los compases 4 y 5 de «Último tren» duran 7,06, 9,41 y 14,12 segundos por vuelta al 100 %, 75 % y 50 %. El transporte programó y mostró tres vueltas en orden con cuatro pulsos previos en total. En Web Audio se midieron 4,8 segundos entre inicios de una transición de dos compases a 200 BPM al 50 %. Ocultar la página detuvo el reproductor.
- **Avance personal y cambio de usuario.** Se comprobó la separación por versión y entre sección y obra. Dos cuentas simuladas en el mismo navegador conservaron sus propias marcas al recargar. El cierre de sesión retiró la vista previa. Las solicitudes inspeccionadas no enviaron la partitura ni guardaron sesiones en la API de Bajo.
- **Borrar o agotar espacio.** Se simuló un error de cuota tras encolar el alta en IndexedDB. Se revirtió la escritura, se conservaron los datos previos y funcionó la exportación. Cancelar el borrado conservó la copia y confirmar retiró la fila con sus evaluaciones. Con IndexedDB bloqueado funcionaron el catálogo y la vista previa.
- **Controles.** Pasaron `npm run test:bass`, `npm run build` y `openspec validate add-bass-song-library --strict`. `npm run lint` terminó sin errores y con nueve advertencias previas en `output/playwright`. Se probó Chromium en escritorio y con emulación táctil a 375 px.
- **Prueba física pendiente.** Tocar con el bajo de cuatro cuerdas, el cable Rocksmith y auriculares para valorar la sincronía percibida y el nivel de la mezcla durante el cambio de sección. No se usó hardware real en las pruebas automatizadas.

La [guía de Bajo](../../../README.md#biblioteca-de-canciones) describe el formato, la recuperación por importación y el alcance local de los datos.
