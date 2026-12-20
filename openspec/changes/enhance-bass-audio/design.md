# Escuchar cómo se toca cada ejercicio

## Context

La [propuesta](proposal.md) amplía las referencias de `audio.ts` y la tablatura de `instruments.tsx`. El curso ya representa cada compás de 4/4 con cuatro u ocho posiciones o silencios. La rutina mide segundos activos en `use-session.ts`. Mezclar ambos relojes acreditaría tiempo de práctica al explorar una lección.

## Goals / Non-Goals

- Enseñar por imitación con la misma afinación, articulación y secuencia que se muestran en pantalla.
- Mantener el clic independiente y la práctica sin audio. Quedan fuera la captura, el análisis y la importación de canciones.

## Decisions

1. **Una partitura por lección.** Transformar `Lesson.bars` en eventos con compás, columna, inicio en pulsos, duración y posición opcional. Cada columna ocupa cuatro pulsos divididos por la cantidad de columnas. Una posición genera un ataque y se apaga al terminar su intervalo. Un silencio corta la nota anterior. Usar `pitch` como referencia común. Evitar una pista larga pregrabada por ejercicio, que impediría cambiar tempo y aislar compases fácilmente.
2. **Un solo reloj musical.** Programar eventos futuros con el reloj de Web Audio. La vista deriva el cursor de ese reloj. Exponer a práctica interactiva la secuencia y los tiempos planificados en segundos del contexto. Al pausar se conserva la columna para retomarla desde su inicio. Reiniciar vuelve a la primera columna del tramo. Los cambios de tempo entran en la próxima columna y cancelan eventos futuros incompatibles. Un clic activo se integra sin duplicarse.
3. **Velocidad y repetición.** Ofrecer 50, 75 y 100 % del tempo base de 40 a 200 BPM. El tempo efectivo puede ser menor que 40 durante la escucha. Conservar el valor base en la sesión para respetar el contrato actual. Repetir entre dos compases inclusivos, con cuenta previa opcional de cuatro pulsos solo al empezar. La muestra suena a la altura original. Cada vuelta parte del tiempo planificado para impedir deriva.
4. **Sonidos y mezcla.** Cargar bajo demanda muestras originales o con licencia de redistribución documentada, priorizando ataques distintos para dedos, púa y slap. Usar ecualización y dinámica para variantes cálida y funk. Resolver cada muestra por cuerda y altura disponible, con envolvente corta de apagado. Generar batería sencilla en 4/4 y separar niveles y silenciamiento de bajo, clic y batería. Conservar la síntesis actual como respaldo explícito. Ningún recurso sonoro se precarga en Hoy.
5. **Ciclo de vida.** Reutilizar un contexto de audio por pantalla y separar la salida del ejercicio de las demás fuentes. Detener un ejercicio libera sus nodos. Cerrar el contexto solo al terminar el último uso. Si la entrada se implementa primero, reutilizar su gestión del contexto. La pausa de la rutina, salida, ocultación o cambio de lección detienen la reproducción y cancelan cargas tardías.

## Risks / Trade-offs

- Las muestras pueden pesar demasiado o sonar distintas entre notas. Medir el primer arranque en móvil y escuchar cambios de cuerda, octava y técnica. Publicar solo recursos con procedencia verificable.
- Un temporizador de interfaz puede atrasarse. Probar secuencias con reloj controlado y comparar el comienzo de veinte vueltas con la duración calculada. En la primera lección a 60 BPM deben sonar dos Mi por vuelta de cuatro segundos.
- Si falla la descarga o el navegador impide emitir audio, informar la alternativa disponible y conservar el pulso visual y las instrucciones.

## Migration Plan

Introducir el reproductor detrás de la carga diferida de Bajo, verificar las doce lecciones y retirar sus controles y recursos para revertir. Se conserva el reproductor de referencia actual como respaldo.
