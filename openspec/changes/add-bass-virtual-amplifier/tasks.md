## 1. Procesamiento de la escucha

- [x] 1.1 Reutilizar la única fuente de add-bass-audio-input. Definir estados de silencio, escucha directa y amplificada y una rama limpia para análisis.
- [x] 1.2 Implementar ganancia, modos limpio y saturado, ecualizador de tres bandas, compresor, volumen y limitador con transiciones suaves.
- [x] 1.3 Medir recorte en entrada y sobrecarga en salida. Diferenciar los avisos y comprobar los límites con señales de prueba.

## 2. Controles y privacidad

- [x] 2.1 Agregar controles táctiles y de teclado con valores, comparación directa, restablecimiento y silencio inmediato.
- [x] 2.2 Iniciar con volumen bajo y escucha apagada. Exigir confirmación de auriculares al monitorizar micrófono.
- [x] 2.3 Cancelar transiciones y liberar nodos al interrumpir o cambiar la conexión. Probar el retorno explícito a escucha directa cuando fallan los efectos.

## 3. Comprobaciones

- [x] 3.1 Comparar la señal de análisis antes y después de activar cada efecto. Verificar que ejemplo, batería y clic no atraviesan el amplificador.
  - En Chromium con OfflineAudioContext a 44,1, 48 y 96 kHz, las muestras de análisis fueron idénticas a la entrada. Con la misma percusión de prueba, el ejemplo, la batería y el clic variaron menos de 0,000001 de amplitud al conectar los efectos.
- [ ] 3.2 Medir retardo directo y procesado con cable y auriculares. Verificar en móvil y escritorio que no hay doble salida, reactivación automática ni ajustes heredados entre cuentas.
  - Con un impulso sintético, Directo, Limpio y Saturado sin compresión agregaron 0 muestras de retardo. Limpio con compresión al 50 % agregó entre 5,99 y 6 ms. Estas cifras excluyen la captura y la salida físicas.
  - Al alternar los modos trece veces, con varios cambios separados por unos 3 ms, una entrada constante de amplitud 0,25 no superó ese nivel en la salida. Silenciar durante la última transición dejó el resto de la señal en cero.
  - En Chromium con entradas simuladas se comprobaron escritorio y vistas táctiles de 375 y 320 px, confirmación de auriculares, cambio de fuente, pausa, ocultamiento, cambio entre dos cuentas y recuperación explícita ante fallos de ecualización y del limitador.
  - Pendiente contrastar el retardo con el cable Rocksmith y auriculares físicos.
- [x] 3.3 Ejecutar las pruebas de Bajo, lint, compilación y `openspec validate add-bass-virtual-amplifier --strict`. Contrastar los resultados con los escenarios de la especificación.
  - Pasaron las pruebas de Bajo, TypeScript, compilación y validación estricta. ESLint terminó sin errores y con ocho advertencias anteriores en scripts locales de Playwright.
