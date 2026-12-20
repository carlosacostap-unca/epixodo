## Purpose

Escuchar cómo se toca cada ejercicio.

## ADDED Requirements

### Requirement: Reproducción de la tablatura

El módulo SHALL reproducir las doce lecciones desde la tablatura con altura, silencios y duración correctos. La columna activa debe seguir el mismo reloj que el audio.

#### Scenario: Primer compás

- **WHEN** se escucha la primera lección a 60 BPM sin cuenta previa
- **THEN** suenan Mi1 en los segundos cero y dos, se apagan en uno y tres y el compás termina a los cuatro segundos

#### Scenario: Dos notas por pulso

- **WHEN** se reproduce una fila de ocho corcheas
- **THEN** se iluminan en orden las ocho posiciones, incluidos los silencios, a razón de dos columnas por clic

#### Scenario: Escucha independiente

- **WHEN** se escucha una lección sin iniciar la rutina
- **THEN** no se solicita micrófono, se conserva el tiempo registrado y no se crea una sesión

### Requirement: Control del ensayo

El reproductor SHALL permitir pausa, reanudación, reinicio, parada, cuenta previa de cuatro pulsos, repetición por compases y velocidades de 50, 75 y 100 % sin cambiar la afinación.

#### Scenario: Repetir despacio

- **WHEN** se eligen los compases dos y tres de la última lección al 50 % y se activa cuenta previa
- **THEN** se cuentan cuatro pulsos una sola vez y se repiten únicamente los dos compases al doble de su duración original con las mismas notas

#### Scenario: Retomar y reiniciar

- **WHEN** se pausa en la tercera columna y se reanuda
- **THEN** la reproducción parte de esa columna y al reiniciar vuelve al principio del fragmento

#### Scenario: Cambiar el tempo

- **WHEN** se ajusta el tempo mientras el metrónomo ya está activo
- **THEN** el cursor y el acompañamiento siguen el nuevo tempo sin clics superpuestos y se distingue el tempo base del efectivo

#### Scenario: Abandonar el ejercicio

- **WHEN** se pulsa parar, se cambia la lección, se pausa la rutina o se oculta la página
- **THEN** cesa el audio del ejercicio y una carga tardía no lo reinicia

### Requirement: Sonido y acompañamiento

El módulo SHALL ofrecer cinco sonidos de bajo, limpio, cálido, funk, púa y slap, y controlar por separado bajo, clic y batería desde móvil o teclado.

#### Scenario: Ensayar una técnica

- **WHEN** se elige púa y se escucha una posición del diapasón y luego el ejercicio
- **THEN** ambos usan el sonido elegido y conservan la altura de cada nota

#### Scenario: Escuchar solo el ritmo

- **WHEN** se silencia el bajo y se modifica el volumen de batería
- **THEN** la batería cambia de nivel y el clic mantiene su volumen y sincronización

#### Scenario: Recurso no disponible

- **WHEN** falla la carga del sonido elegido
- **THEN** se informa el uso de síntesis de respaldo y, si tampoco hay salida de audio, siguen disponibles la tablatura y el pulso visual
