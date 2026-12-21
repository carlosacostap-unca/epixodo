# Afinar las cuatro cuerdas y reconocer notas

## Context

La [propuesta](proposal.md) utiliza la rama limpia de [entrada de audio](../add-bass-audio-input/proposal.md). El diapasón ya calcula alturas mediante `pitch`. Los ejercicios son monofónicos y una misma altura puede tocarse en más de una posición.

## Goals / Non-Goals

- Afinar antes de practicar, reconocer alturas durante la exploración y ofrecer detecciones reutilizables.
- Quedan fuera acordes, afinaciones alternativas, identificación inequívoca de la digitación y evaluación del ritmo.

## Decisions

1. **Referencias comunes.** Usar La4 a 440 Hz y la misma función de afinación del diapasón. Las cuerdas al aire son Mi1, La1, Re2 y Sol2. En modo automático de afinación sugerir la cuerda abierta más próxima dentro de una distancia de un semitono. Si ninguna coincide, pedir selección manual. En modo manual mantener la referencia elegida aunque otra nota se acerque. En modo libre, elegir la nota cromática más próxima entre Mi1 y Sol3.
2. **Detección local.** Comparar YIN con una línea base de autocorrelación usando las mismas señales. Priorizar estabilidad en Mi1 sobre rapidez de la animación. Comenzar con ventanas de unos 100 ms ajustadas a la frecuencia de muestreo real, saltos de unos 20 ms y margen de búsqueda por debajo y por encima del curso. Extraer bloques con AudioWorklet y procesarlos fuera de la interfaz sin bloquear el hilo de audio. Si el dispositivo no admite ese camino, conservar las referencias y explicar la limitación.
3. **Señal válida.** Aplicar el umbral de calibración, comprobar periodicidad y contrastar posibles errores de octava. Exigir al menos tres estimaciones consecutivas compatibles antes de anunciar una nota. Separar silencio, sonido inestable y altura estable. Tras un ataque, conservar el instante original de inicio para el evaluador. Descartar datos obsoletos al cambiar de entrada.
4. **Indicación comprensible.** Calcular cents con `1200 × log2(frecuencia medida / frecuencia objetivo)`. Mostrar «Afinada» dentro de ±5 cents durante 300 ms estables, «Subí» por debajo y «Bajá» por encima. Añadir nombre en español, letra y octava. Detener la evaluación durante una referencia audible y hasta que decaiga la señal. Exigir un nuevo ataque del instrumento para reanudar.
5. **Interfaz con la práctica.** Emitir en memoria estado, frecuencia, nota, confianza e instante central de la ventana en segundos del contexto común. Separar el tiempo de detección de altura del instante del ataque. Compartir una sola captura. El afinador no inicia la rutina ni guarda un logro.

## Risks / Trade-offs

- Los armónicos pueden dominar a la fundamental. Medir errores de octava y afinación con cuerdas al aire, trastes, ruido y ataques suaves. Para señales sintéticas limpias exigir un error de hasta 3 cents tras estabilizarse. Medir por separado el rendimiento real por USB y micrófono.
- Una lectura que oscila confunde. Suavizar la aguja y anunciar por texto cambios estables sin saturar al lector de pantalla. Con señal dudosa ocultar la última corrección.

## Migration Plan

Activar solo donde exista la entrada compatible. La reversión retira el análisis y deja operativos conexión, referencias, metrónomo y práctica manual.

## Comparación del detector

Se eligió YIN con interpolación parabólica y verificación del período frente a sus múltiplos. En `scripts/test-bass-tuner.mjs` se compararon 28 alturas de Mi1 a Sol3 con onda limpia, segundo armónico dominante, ruido y ataque suave. En cada una de las tres frecuencias de muestreo (44,1, 48 y 96 kHz), la primera cima de autocorrelación normalizada produjo 19 errores de octava en 112 casos. YIN produjo cero y el error máximo con onda limpia fue inferior a 0,12 cents.

La primera estimación válida necesitó hasta 120 ms de señal con YIN y 100 ms con autocorrelación. YIN usó menos de 0,4 ms de cómputo por ventana en la corrida local de referencia. Se prioriza evitar la confusión de octava. Para mostrar una nota se esperan dos saltos adicionales de 20 ms. Estas mediciones sintéticas excluyen la latencia del dispositivo y la interfaz.
