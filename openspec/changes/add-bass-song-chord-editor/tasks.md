## 1. Contrato de la guía

- [x] 1.1 Definir el documento v1 y entregar un ejemplo original con introducción, Em, C, silencio y dos secciones del mismo nombre.
- [x] 1.2 Implementar validación y normalización musical. Probar alteraciones, límites de tamaño, intervalos contiguos, huecos, solapamientos, campos desconocidos y referencias inválidas.

## 2. Edición y referencia

- [x] 2.1 Crear borrador con título y procedencia, edición de secciones, marcas y final por teclado. Probar mover, dividir, borrar y descartar sin video.
- [x] 2.2 Integrar el reproductor de `add-bass-youtube-player` para marcar al escuchar. Simular cambios en 4 y 8 segundos y comprobar la vista previa al corregir a 8,5 segundos.
- [x] 2.3 Exigir revisión al reemplazar el video. Confirmar que cancelar conserva la referencia y los tiempos guardados.

## 3. Biblioteca del titular

- [x] 3.1 Crear almacenamiento por cuenta con revisión y borrado en transacción. Simular cambio de usuario, dos pestañas, cuota insuficiente y eliminación con intentos asociados.
- [x] 3.2 Ofrecer exportación y previsualización de importación como copia. Probar ida y vuelta sin datos personales ni alteración del repertorio Song v1.
- [x] 3.3 Documentar el formato y la recuperación del borrador en README. Verificar el ejemplo en móvil y por teclado con YouTube desconectado.
- [x] 3.4 Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-song-chord-editor --strict`. Registrar resultados y escenarios pendientes.

## Verificación de los escenarios

- **Contrato musical.** Las pruebas de `scripts/test-bass-guides.mjs` verifican el [ejemplo original](../../../public/bass/guia-acordes.json), normalización de alteraciones, tiempos en milisegundos, huecos y silencios, límites de tamaño y cantidad, referencias inválidas, campos inesperados y conflictos de revisión.
- **Teclado y vista móvil.** Se editó sin video en Chrome con una cuenta de prueba. Se movió un límite compartido, se dividió y borró una marca y se descartó el borrador. Se probó la advertencia al salir y se rechazaron marcas superpuestas. A 375 px con pantalla táctil emulada se editó, guardó y reabrió el segundo estribillo. La edición manual no generó solicitudes a YouTube.
- **Video opcional.** Con el reloj simulado se marcó Em a los 4 segundos, C a los 8 y el fin a los 12. Al mover C a 8,5 segundos cambió también el límite anterior. Se verificó la confirmación del cambio de video, la cancelación con tiempos intactos y la lectura de la posición con un video real de YouTube en Chrome.
- **Datos locales.** Se verificaron exportación e importación como copia sin titular ni historial, rechazo de una escritura desactualizada entre pestañas, recuperación como copia y falta de espacio simulada sin perder el borrador. Tras cancelar y confirmar un borrado se comprobó que solo se quitaron los intentos vinculados. Se probaron el cierre de sesión, dos titulares en el mismo navegador y el acceso desde Canciones.
- **Validación.** Pasaron `npm run test:bass`, `npm run build` y `openspec validate add-bass-song-chord-editor --strict`. El comando `npm run lint` terminó con cero errores y nueve advertencias en archivos temporales previos de `output/playwright`. No se probó un teléfono físico. La [guía de Bajo](../../../README.md#guías-de-acordes) detalla el flujo manual, el formato y las opciones de recuperación.
