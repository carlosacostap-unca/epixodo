# Practicar con tablatura sincronizada y recibir correcciones

## Context

La [propuesta](proposal.md) cruza los eventos de [reproducción](../enhance-bass-audio/proposal.md) con las detecciones del [afinador](../add-bass-tuner/proposal.md). La sesión de `use-session.ts` conserva el reloj activo, la fecha y el borrador. La API usa un cuerpo estricto y `store.ts` distingue un reintento de un conflicto por clave.

## Goals / Non-Goals

- Dar una corrección útil en pocos compases y poder revisar la evolución en el historial privado.
- Mantener los 30 minutos, las cuatro etapas, la elección manual del logro y la recomendación existentes. No calificar acordes, mano, cuerda exacta ni técnica corporal.

## Decisions

1. **Flujo.** Elegir un tramo, escuchar un ejemplo y pulsar «Tocar». Dar cuatro pulsos previos. Durante el intento silenciar el bajo de referencia por defecto, mostrar el próximo ataque y desplazar la tablatura al compás activo. Ofrecer vista fija con resaltado, respetar movimiento reducido y mantener controles de pausa accesibles. El modo guiado sin entrada muestra lo mismo sin calificar. La rutina sigue siendo la única fuente de tiempo activo. El ejemplo por sí solo no inicia una sesión.
2. **Sincronización.** Usar el mismo reloj de audio para eventos y señal. Pedir ocho pulsaciones con el clic. Estimar la mediana de los desfases de al menos seis ataques consistentes y mostrarla como ajuste aproximado, porque también incluye la reacción de la persona. Permitir corregir o repetir. Si la dispersión absoluta mediana supera 60 ms, faltan ataques o cambia el dispositivo, suspender las métricas de tiempo hasta recalibrar. Restar el ajuste al inicio del ataque, sin penalizar el tiempo que tarda en estabilizarse la nota.
3. **Comparación por intento.** Fijar fragmento, tempo y versión de lección al empezar. Detectar ataques en la envolvente de la señal limpia, incluso al repetir la misma nota. Asociar cada uno a la posición temporal más cercana dentro de media columna, sin reutilizarlo. Resolver empates por orden y marcar ataques sobrantes. Obtener la altura estable del segmento tras el ataque. Usar una tolerancia inicial de ±50 cents para la nota y de ±100 ms o un cuarto de columna, el menor, para el pulso. Una altura correcta a destiempo recibe ambas observaciones. Para silencios, ignorar los primeros 50 ms de apagado y comprobar actividad sostenida o nuevos ataques.
4. **Métricas reproducibles.** Las omisiones con entrada verificada cuentan como fallos. Los intervalos sin señal fiable se excluyen y se informa cuántos faltan. Para notas y ritmo dividir aciertos por ataques esperados evaluables más ataques extra fuera de silencios. Para silencios dividir silencios respetados por silencios evaluables. La continuidad es la mayor secuencia de columnas correctas consecutivas dividida por las columnas evaluables. Los intervalos inciertos interrumpen la secuencia. Mostrar porcentaje general como media simple de métricas aplicables, redondeada al entero más cercano, solo con ritmo calibrado y al menos 80 % de columnas evaluables. Un denominador vacío indica «Sin datos». Con señal totalmente ausente detener el intento y pedir comprobar la entrada. Proponer repetir el primer compás con errores.
5. **Persistencia acotada.** Conservar en la sesión el último intento completo que la persona elija adjuntar. Agregar `practice_report` JSON opcional, máximo 4 KiB, a `bass_practice_sessions`. Versión 1 con tramo, tempo efectivo, conteos, racha máxima y estado de calibración. Derivar porcentajes de los conteos validados. Rechazar campos adicionales, incoherencias con la lección, binarios y texto libre. Integrar con tipo de práctica, borrador, validación estricta de PUT, proyección de historial y comparación estructural normalizada de reintentos. Ausencia y nulo representan sesión sin informe. No incluir datos de entrada, curvas de audio ni informe en Hoy.
6. **Interrupciones.** Una pausa, desconexión, cambio de tempo o fragmento invalida la vuelta en curso. Mantener el tiempo practicado y el último informe completo. Volver con una cuenta previa nueva. Descartar el borrador limpia su informe. Un ejercicio aprobado por el evaluador no modifica por sí solo el resultado personal.

## Risks / Trade-offs

- El micrófono puede captar el acompañamiento. Sugerir auriculares, reducir acompañamiento y ofrecer solo guía si la señal es inestable.
- Las notas graves cortas y las corcheas rápidas dejan poco tiempo de análisis. Medir cobertura y sugerir tempo menor en vez de asignar un fallo sin evidencia.

## Migration Plan

Ampliar el script de esquema con una actualización aditiva e idempotente, verificando campos, reglas e índices antes y después. Probar con registros anteriores y dos titulares. Desplegar primero el esquema, después la API compatible y al final los controles. Para revertir, desactivar el envío desde el cliente y conservar el lector compatible y la columna opcional para historial y reintentos.
