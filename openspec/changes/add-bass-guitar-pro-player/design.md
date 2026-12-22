## Context

`useInstruments` ya coordina la referencia del afinador, la banda, el transporte de ejercicios y la entrada. La importación aporta un recorrido compartido para todas las pistas. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-guitar-pro-player/spec.md).

## Goals / Non-Goals

- **Objetivo.** Sincronizar el acompañamiento y el cursor con un único reloj local y conservar la escucha del instrumento.
- **Fuera de alcance.** Imitar fielmente amplificadores del archivo, extraer grabaciones incrustadas o mezclar una pista sobre YouTube.

## Decisions

1. **Síntesis.** Usar el documento normalizado y programar eventos con Web Audio en el bus de `context.ts`. Reutilizar timbres disponibles en Bajo y añadir instrumentos sintetizados o muestras autorizadas servidas localmente para guitarra, percusión y demás familias. Indicar sustituciones. Se prefiere este transporte al reproductor completo del lector para reproducir también las copias guardadas y las variantes sin crear un segundo reloj o depender del binario original.

2. **Posición compartida.** Anclar el tiempo musical al reloj de audio y planificar una ventana corta de eventos por pista. Publicar pieza, revisión, pista, variante, aparición, posición original en ms, estado, velocidad efectiva, vuelta y generación. Calcular el avance desde el ancla por el factor elegido entre 0,5× y 1,5×. Programar la duración sin cambiar frecuencias. Al buscar, pausar o cambiar velocidad detener voces pendientes, conservar el instante y renovar la generación. Reconstruir sostenidos sin generar ataques de evaluación ficticios.

3. **Mezcla.** Separar ganancia maestra, clic y canales por pista con rampas cortas y limitador. La escucha individual aísla una pista. «Tocar sin el bajo» conserva una instantánea, suspende el aislamiento y silencia solo el bajo confirmado. Restaurar al salir de ese modo. El bajo del usuario pertenece a otra rama y nunca se silencia desde la mezcla.

4. **Tramos y ciclo de vida.** Elegir apariciones, resolver límites semiabiertos y programar un compás opcional de cuenta previa según la métrica de entrada. No repetir la cuenta en cada vuelta. Cerrar voces al final de cada vuelta y emitir una sola transición. Al activar otra referencia usar la coordinación de `stopMusic`, pausar la rutina y resolver grabaciones. Al ocultar, salir, cambiar de titular o fallar la salida cancelar programación y liberar solo los recursos correspondientes según la política existente de Bajo.

## Risks / Trade-offs

- Retardo o saltos en equipos lentos → probar el planificador con reloj simulado e instrumentar la desviación de ataques.
- Picos al sumar instrumentos → niveles iniciales moderados y prueba con todas las pistas activas.

## Migration Plan

Habilitar desde una partitura importada. Desactivar el transporte y liberar sus canales para revertir, sin alterar datos locales.
