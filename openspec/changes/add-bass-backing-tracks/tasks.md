## 1. Arreglos y selección

- [x] 1.1 Definir el formato de armonía y eventos por voz. Probar que cada compás ocupe cuatro pulsos y que se rechacen referencias y rangos inválidos.
- [x] 1.2 Componer las cinco bases y documentar autoría de sonidos. Comprobar una vuelta de cada estilo y doce compases de blues.
- [x] 1.3 Implementar transposición y registros instrumentales. Contrastar las doce tónicas y verificar que pasar de Mi a La conserve ritmo y duración.
- [x] 1.4 Vincular bases a ejercicios compatibles. Probar acordes y versión correctos y que un cambio incompatible solo se ofrezca en ensayo libre.

## 2. Audio y controles

- [x] 2.1 Programar guitarra, teclado, bajo de referencia y batería en el transporte existente. Verificar veinte vueltas sin deriva, ataques dobles ni segunda percusión.
- [x] 2.2 Ampliar el mezclador y mostrar acorde actual y siguiente. Probar muteo y restauración de niveles por teclado y toque sin reiniciar el compás.
- [x] 2.3 Silenciar la guía de bajo al evaluar y mantener las rutas separadas. Verificar con señales sintéticas que la banda no atraviese amplificador, análisis ni salida exclusiva del instrumento.
- [x] 2.4 Cancelar eventos al cambiar tempo, arreglo o estado de reproducción. Probar pausa, ocultamiento y audio bloqueado con pulso visual.

## 3. Ensayo

- [x] 3.1 Medir picos con todas las voces y probar carga móvil y escritorio. Documentar límites de polifonía y ensayo con auriculares, cable y micrófono.
- [x] 3.2 Actualizar la guía de Bajo y contrastar los escenarios de la especificación con las pruebas. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-backing-tracks --strict`. Registrar resultados y pruebas físicas pendientes.

## Verificación de los escenarios

| Escenario | Comprobación |
| --- | --- |
| Ensayo libre | Se compararon las voces, los registros y el ritmo de cinco estilos en las doce tónicas. En rock, Mi menor, Do, Sol y Re pasan a La menor, Fa, Do y Sol. El blues tiene doce compases. |
| Ejercicio compatible | Hay 41 enlaces en 36 lecciones. Se comprobaron versión, notas, duración y conservación de la secuencia original. En Chromium se volvió del ensayo libre a la rutina en pausa sin guardar sesiones ni solicitar audio de entrada. |
| Valores inválidos | Se rechazaron patrones incompletos, grados y referencias inexistentes. Al ingresar 201 BPM o invertir el tramo aparecieron los límites y se conservaron los valores válidos. |
| Bajo protagonista | Se verificó el silencio del bajo guía durante el intento y la conservación del arreglo en el repaso. El informe recibe las posiciones del ejercicio original. |
| Escuchar una parte | Se silenciaron y restauraron teclado, batería y guitarra por teclado y toque. El control global de la banda conserva las ganancias individuales y el clic. |
| Salida del instrumento | Con una señal sintética se siguieron las conexiones de audio. La salida de la banda permanece independiente de la fuente de análisis, la escucha directa y los efectos al cambiar de modo y silenciar el instrumento. |
| Veinte vueltas | El reloj simulado programó cuatro clics previos y veinte vueltas de dos compases a 60 BPM. Hubo 164 clics en total, entradas cada ocho segundos y una sola batería. Se verificó la cancelación y reprogramación del siguiente pulso al cambiar el tempo. |
| Interrupciones | Se probaron pausa, cambio de base, tonalidad, pestaña oculta y regreso sin reinicio automático. |
| Sin audio | Con Web Audio bloqueado aparecieron el aviso y la guía visual. Se pudo iniciar la rutina cronometrada. |

### Carga y mezcla

En Chromium, con Web Audio sin conexión a la salida física a 48 kHz, se renderizaron las 60 combinaciones libres y las 41 de lecciones con los cinco canales al 100 %. El mayor pico observado fue 0,726 sobre 1 y el máximo de fuentes simultáneas fue 11, contando el clic. Estos valores corresponden a los casos medidos, sin agregar la monitorización del bajo. Cada acorde de guitarra y teclado usa como máximo tres voces por instrumento y la línea de bajo libre es monofónica.

Se comprobó la interfaz de escritorio a 1440 px y la emulación móvil a 375 y 320 px. A 200 BPM, los 38 clics programados en la prueba de carga de funk a 320 y 1440 px conservaron intervalos de 300 ms. Esta medición describe el reloj de reproducción y no mide la latencia de auriculares o del instrumento.

Pasaron `npm run test:bass`, `npm run build` y la validación estricta de OpenSpec. `npm run lint` terminó con cero errores y nueve avisos en archivos temporales de Playwright. La guía de Bajo del README incluye el procedimiento para la prueba física pendiente con auriculares, cable Rocksmith y micrófono. También queda pendiente comprobar el rendimiento en un teléfono físico.
