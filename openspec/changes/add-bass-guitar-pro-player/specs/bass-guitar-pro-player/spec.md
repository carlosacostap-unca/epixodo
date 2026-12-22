## Purpose

Ensayar con una partitura Guitar Pro sintetizada localmente, controlando mezcla, velocidad y repeticiones.

## ADDED Requirements

### Requirement: Reproducción local

Bajo SHALL reproducir los instrumentos de la pieza sin YouTube tras una acción explícita y permitir pausar, retomar, detener y saltar por aparición.

#### Scenario: Partitura lista

- **WHEN** se abre una pieza con cuatro pistas y se inicia la escucha
- **THEN** hasta pulsar reproducir hay silencio y durante la escucha las pistas siguen el orden musical con una posición común

#### Scenario: Pausa o fallo de sonido

- **WHEN** se pausa la pieza o falla la preparación del sintetizador
- **THEN** cesan las notas, la vista sigue disponible y el audio solo se reactiva a pedido

### Requirement: Mezcla por pista

Bajo SHALL ofrecer volumen, silencio y escucha individual por pista y una opción reversible para tocar sin el bajo seleccionado.

#### Scenario: Dos pistas de bajo

- **WHEN** se retira el bajo elegido y después se restaura la mezcla
- **THEN** la segunda pista conserva su estado y cada pista recupera sus ajustes previos

#### Scenario: Escucha individual

- **WHEN** se selecciona una pista para escucharla sola y se vuelve al conjunto
- **THEN** solo se oye la pista seleccionada durante el aislamiento y el instrumento conectado mantiene su volumen y efectos

### Requirement: Velocidad y fragmentos

Bajo SHALL respetar el mapa de tempo, mantener las alturas al variar la velocidad y admitir cuenta previa y repetición de un tramo válido.

#### Scenario: Ensayo lento

- **WHEN** se toca a 0,5× un pasaje que cambia de 120 a 90 BPM
- **THEN** cada duración se duplica frente a la velocidad original, se respeta el cambio y la frecuencia de las notas permanece igual

#### Scenario: Vuelta sin duplicados

- **WHEN** se elige un fragmento por compases y se repite dos veces con cuenta previa
- **THEN** la cuenta precede al primer inicio, cada vuelta dispara el primer ataque una sola vez y salir del bucle permite continuar

#### Scenario: Límites incorrectos

- **WHEN** el final elegido no es posterior al inicio o cae fuera del recorrido
- **THEN** se explica el problema y no se inicia la repetición

### Requirement: Convivencia con el estudio

Bajo SHALL mantener una sola referencia musical activa, respetar una toma en curso y dejar la rutina pausada.

#### Scenario: Cambio de vista

- **WHEN** se intenta abrir la pieza grabando o se sale de ella hacia YouTube
- **THEN** primero se pide resolver la toma y al cambiar de referencia cesan la mezcla, la cuenta y los eventos pendientes sin reanudar el curso
