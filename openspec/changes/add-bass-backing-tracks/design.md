# Tocar con una banda virtual

## Context

sounds.ts mezcla ejemplo, clic y percusión. sequence.ts entrega pulsos y subdivisiones. Un archivo estéreo por tempo impediría aislar instrumentos y transponer sin cambiar la duración. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-backing-tracks/spec.md).

## Goals / Non-Goals

- **Objetivo.** Reutilizar el reloj y la salida del reproductor con voces musicales independientes y recursos locales.
- **Fuera de alcance.** Importar música comercial, grabar mezcla, detectar acordes del instrumento o cambiar automáticamente el ejercicio que se evalúa.

## Decisions

1. **Arreglos originales.** Definir compases de 4/4 con eventos de acorde, grado, duración, acento y patrón por instrumento. Incluir rock en Mi, blues de doce compases, pop, funk y reggae con ataques y silencios propios. Resolver grados a partir de una de las doce tónicas y llevar las voces a registros tocables. Mostrar acorde actual y anticipar el siguiente.

2. **Compatibilidad.** En modo libre permitir tonalidad y tramo. En una lección exigir correspondencia explícita entre versión, acordes, compases y tonalidad. Dejar intactas las notas evaluadas. Iniciar sin bajo de referencia al tocar y permitir recuperarlo para escuchar. El modo libre no genera informes ni logros.

3. **Programación.** Programar todos los eventos internos del pulso con la misma hora de inicio, duración efectiva y cancelación del transporte. Sustituir la percusión básica mientras suene la banda. Compartir las ganancias del clic y bajo guía. Agregar guitarra y teclado con síntesis local o muestras autorizadas y reserva de volumen para la suma. Conectar la mezcla a la salida de reproducción, fuera de la entrada, amplificador y eventuales tomas.

4. **Control.** Un cambio de tempo invalida eventos futuros en el mismo límite musical. Los cambios de arreglo o tonalidad requieren detener y recomenzar con cuenta. En intentos evaluados mantener la regla de descartar vueltas interrumpidas.

## Risks / Trade-offs

- Muchas voces simultáneas pueden saturar o retrasar el sonido. Limitar polifonía, normalizar mezclas y medir picos y deriva durante veinte vueltas.
- El micrófono puede oír altavoces. Recomendar auriculares y acceso a silenciar la banda.

## Migration Plan

Entregar como opción apagada al ingresar. Retirar el selector y liberar nodos para volver al acompañamiento básico, sin cambios de datos.
