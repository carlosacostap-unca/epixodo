## 1. Consentimiento y captura

- [x] 1.1 Detectar soporte de captura, formato y reproducción. Probar que conectar, calibrar, afinar, amplificar y evaluar no creen un grabador y que un navegador incompatible conserve el uso manual.
- [x] 1.2 Agregar selección de fuente y ruta, aviso de ambiente, confirmación, indicador y parada persistente. Probar cancelación sin audio y parada con teclado, toque y vista ampliada.
- [x] 1.3 Derivar la señal limpia o la salida procesada a una única toma. Medir con tonos distintos que la grabación excluya la mezcla digital y que grabar en limpio no active escucha.
- [x] 1.4 Implementar límites de cinco minutos y 32 MiB. Simular ambos topes, interrupción durante el cierre y último fragmento tardío sin duplicar ni reactivar la toma.
- [x] 1.5 Probar pausa, desconexión, cambio de fuente, paso a Directo, ocultamiento y cierre de cuenta. Verificar liberación de nodos, descarte de temporales al salir y ausencia de reinicio automático.

## 2. Revisión y control local

- [x] 2.1 Mostrar duración, forma de onda y posición con navegación accesible. Probar búsqueda por teclado y toque y salida de exportación ante error de decodificación.
- [x] 2.2 Alternar entre ejemplo y dos tomas con un único reproductor. Verificar posición compartida para el mismo tramo y aviso cuando difieran tempo, inicio o versión.
- [x] 2.3 Implementar conservación explícita, exportación y eliminación por titular. Verificar formato y reproducción del archivo exportado, falta de cuota y borrado de metadatos y derivados.
- [x] 2.4 Inspeccionar solicitudes, almacenamiento y cambio entre cuentas. Verificar que no haya envíos de audio, vistas previas, nombres de dispositivo ni acceso a tomas ajenas desde la interfaz.

## 3. Prueba física y privacidad

- [ ] 3.1 Probar con Rocksmith y micrófono en escritorio y con un navegador móvil. Documentar formatos observados, interrupciones, límites locales, riesgos de equipos compartidos y cómo retirar la función conservando exportación y borrado.
- [x] 3.2 Actualizar la guía de Bajo y contrastar los escenarios de la especificación con las pruebas. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-practice-recording --strict`. Registrar resultados y pruebas físicas pendientes.

## Verificación de escenarios

- **Uso habitual y compatibilidad.** En Chromium con dos entradas simuladas, conectar, calibrar, abrir el afinador, activar el amplificador, comenzar una evaluación y cancelar la preparación dejaron en cero el número de grabadores. Al retirar MediaRecorder siguió funcionando la guía manual.
- **Origen y ambiente.** Se verificó el aviso de voces y parlantes antes de confirmar. Con un tono de 110 Hz en la entrada y otro de 997 Hz en la salida general, la amplitud de 110 Hz en la exportación fue aproximadamente 0,239 en limpio y 0,036 con amplificador al 15 %. La de 997 Hz quedó por debajo de 0,0003 en ambas. La toma limpia mantuvo la escucha apagada. Chromium produjo WebM con Opus. Se decodificaron los archivos descargados.
- **Interrupciones.** Se detuvo con teclado dentro de la tablatura a pantalla completa y con toque en una pantalla emulada de 375 px. Se probaron pausa de ejemplo y de rutina, cambio y pérdida de entrada, Directo, silencio del amplificador, página oculta y cierre de cuenta. No hubo inicio automático al reconectar.
- **Duración y cierre.** [Las pruebas automatizadas](../../../scripts/test-bass-recording.mjs) simulan los 300 segundos, los 32 MiB exactos y excedidos, el último bloque, la recepción tardía de eventos de otra toma y la salida durante el cierre. Comprueban también la liberación de las derivaciones.
- **Dos intentos y referencias distintas.** Se usaron dos tomas del mismo compás y el ejemplo. Se comprobó el cambio de pista en reproducción, la navegación por flechas y toque y la posición con diferentes tiempos previos. Se probaron cambios de ejercicio, versión, rango y tempo y la falta de inicio musical. La escucha libre avisa que no hay sincronización.
- **Espacio, cierre de cuenta y eliminación.** Se simuló un error de cuota y se verificó que la toma siguió disponible para exportar. Se comprobó el guardado explícito, el cambio de cuenta en un mismo navegador, el descarte de temporales al salir, la exportación con decodificación fallida y el borrado confirmado de la fila completa. La onda solo existe en memoria. La inspección de solicitudes y de IndexedDB no mostró cargas de audio ni nombres de dispositivo persistidos.
- **Prueba física aplazada por el usuario.** Queda pendiente la tarea 3.1 con cable Rocksmith, micrófono y un navegador móvil real. Comparar los niveles y la sincronía con auriculares, probar la desconexión y reproducir el archivo exportado. Registrar el navegador y el formato observado en cada equipo. La [guía de Bajo](../../../README.md#grabar-y-comparar-tomas) cubre los límites locales, los equipos compartidos y cómo suspender nuevas grabaciones manteniendo exportación y borrado.
- **Validación del proyecto.** Pasaron `npm run test:bass`, `npm run build` y `openspec validate add-bass-practice-recording --strict`. `npm run lint` terminó sin errores y con nueve advertencias preexistentes en `output/playwright`.
