## Purpose

Escuchar el bajo con un amplificador virtual.

## ADDED Requirements

### Requirement: Amplificación opcional del instrumento

El módulo SHALL permitir elegir escucha directa o amplificada sobre una única entrada activa y alternar sonido limpio o saturado, con escucha inicialmente silenciada.

#### Scenario: Primera conexión

- **WHEN** se conecta el cable y se abre el amplificador
- **THEN** se ve qué entrada está activa y no se escucha el instrumento hasta habilitar la salida

#### Scenario: Comparar sonidos

- **WHEN** con auriculares se alterna entre señal directa, limpia y saturada
- **THEN** se escucha una sola versión del instrumento a la vez y el volumen del clic, la batería y el ejemplo permanece independiente

#### Scenario: Escuchar por micrófono

- **WHEN** se elige un micrófono para la escucha procesada
- **THEN** se advierte sobre realimentación y se requiere confirmar el uso de auriculares antes de emitir sonido

### Requirement: Ajustes de sonido accesibles

La persona SHALL poder modificar ganancia, graves, medios, agudos, compresión y volumen de salida de forma independiente, con valores visibles, controles táctiles y teclado.

#### Scenario: Cambiar el timbre

- **WHEN** se ajustan ganancia y ecualización y luego se baja el volumen final
- **THEN** se conserva el timbre seleccionado y el nivel de salida desciende sin afectar la captura ni las referencias

#### Scenario: Ajuste inicial

- **WHEN** se restablecen los controles
- **THEN** se recuperan el modo limpio, la ecualización plana, la ganancia unitaria y la compresión desactivada con salida silenciada

#### Scenario: Análisis independiente

- **WHEN** con el afinador o evaluador disponible se procesa la misma entrada antes y después de activar saturación
- **THEN** el análisis recibe la misma señal limpia y el cambio de timbre no altera su referencia temporal

### Requirement: Control de nivel y desconexión

El amplificador SHALL distinguir sobrecarga de entrada y salida, limitar picos de salida y mantener un control de silencio inmediato mientras esté activo.

#### Scenario: Señal excesiva

- **WHEN** la entrada llega recortada o la ganancia provoca sobrecarga interna
- **THEN** se informa dónde ajustar y se limita la salida procesada sin prometer corregir una entrada ya distorsionada

#### Scenario: Silenciar y reconectar

- **WHEN** se silencia manualmente, se pausa, se cambia de dispositivo, se oculta la página o se desconecta el cable
- **THEN** el sonido se corta, las transiciones pendientes no lo reactivan y reconectar requiere volver a habilitar la escucha

#### Scenario: Procesamiento no compatible

- **WHEN** el navegador no logra iniciar la cadena de efectos
- **THEN** la salida queda silenciada y se ofrece activar la escucha directa sin perder la práctica manual
