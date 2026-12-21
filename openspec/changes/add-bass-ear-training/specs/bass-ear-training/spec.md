## Purpose

Desarrollar el oído asociando sonidos, pulsos y posiciones del bajo mediante rondas cortas con corrección inmediata.

## ADDED Requirements

### Requirement: Retos auditivos progresivos

La persona SHALL elegir entre reconocimiento de notas, intervalos, ritmos, fundamentales y reproducción de frases. Cada pregunta ofrecerá escuchar, repetir y pedir una pista antes de revelar la solución.

#### Scenario: Reconocer un intervalo

- **WHEN** se oye Mi1 seguido de Si1
- **THEN** no aparece la respuesta antes de responder o revelarla y luego se explica la quinta justa de siete semitonos con posiciones que se pueden escuchar

#### Scenario: Fundamental

- **WHEN** se presenta una tríada mayor de La con Do sostenido como nota más grave
- **THEN** la solución es La y se explica la diferencia entre fundamental y nota más grave

#### Scenario: Ritmo

- **WHEN** se presenta un patrón con corcheas y silencios
- **THEN** se permite elegir el patrón entre varias opciones o repetir sus ataques al pulso y se muestra la diferencia después de responder

### Requirement: Respuesta con o sin instrumento

El módulo SHALL admitir opciones, diapasón, pulsos y bajo conectado según el reto, sin requerir micrófono para completar una ronda.

#### Scenario: Misma altura en otra cuerda

- **WHEN** se espera La1 y la persona responde con el quinto traste de Mi en vez de La al aire
- **THEN** se acepta la misma altura y se explican las dos posiciones

#### Scenario: Llamada y respuesta

- **WHEN** se escucha una frase de tres notas y se contesta con el bajo
- **THEN** el ejemplo termina antes de abrir la ventana de respuesta y se comparan orden y alturas sin contar el propio ejemplo

#### Scenario: Pérdida de señal

- **WHEN** la entrada resulta inestable, no está calibrada para ritmo o se desconecta
- **THEN** se omiten las mediciones no fiables y se ofrece repetir o responder manualmente sin sumar un fallo técnico

### Requirement: Devolución y cierre

Cada ronda SHALL explicar la solución, permitir comparar sonidos y distinguir aciertos sin ayuda, respuestas asistidas, errores y preguntas omitidas sin modificar logros del curso.

#### Scenario: Uso de pistas

- **WHEN** se pide una pista y se acierta en el segundo intento
- **THEN** el resumen cuenta una sola pregunta asistida y permite repetirla

#### Scenario: Interrupción

- **WHEN** se oculta la pestaña o falta una salida de audio utilizable
- **THEN** se detienen los ejemplos, no se penaliza el reto y se indica cómo reintentarlo sin solicitar permisos adicionales
