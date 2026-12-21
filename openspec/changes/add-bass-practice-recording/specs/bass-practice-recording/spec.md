## Purpose

Capturar, comparar y exportar tomas del instrumento bajo control de la persona, sin enviar grabaciones al servidor.

## ADDED Requirements

### Requirement: Grabación voluntaria y visible

Bajo SHALL comenzar a grabar únicamente por una acción específica y confirmada sobre la fuente elegida, mostrando el modo, un indicador persistente, el tiempo transcurrido y una parada accesible.

#### Scenario: Uso habitual

- **WHEN** se conecta el cable, se afina, se activa el amplificador o se inicia una evaluación
- **THEN** no se crea una grabación ni se activa un permiso adicional

#### Scenario: Elegir origen

- **WHEN** se confirma una toma limpia con la escucha apagada o una procesada con amplificador activo
- **THEN** se captura una sola versión del bajo sin mezclar digitalmente clic, ejemplo ni banda, y la acción no enciende los auriculares

#### Scenario: Micrófono

- **WHEN** se elige una entrada que podría captar el ambiente
- **THEN** antes de confirmar se advierte que puede incluir voces y altavoces cercanos y se permite cancelar

### Requirement: Interrupción segura

La captura SHALL finalizar al detenerla, pausar, ocultar la página, perder o cambiar la fuente, salir de Bajo o alcanzar el límite de cinco minutos. Una toma procesada finalizará al desactivar su ruta.

#### Scenario: Fin durante una transición

- **WHEN** se desconecta el cable o se apaga el amplificador durante una toma procesada
- **THEN** el indicador deja de mostrar captura, se identifica la interrupción y no se cambia a otro origen ni se reanuda al reconectar

#### Scenario: Fin por tiempo

- **WHEN** una toma alcanza cinco minutos
- **THEN** se detiene automáticamente, se puede revisar el audio válido y se requiere otra confirmación para comenzar una toma

#### Scenario: Grabación no disponible

- **WHEN** el navegador no ofrece un formato compatible
- **THEN** se explica la limitación y siguen disponibles la escucha y la práctica manual

### Requirement: Escucha comparada

La persona SHALL poder revisar una forma de onda con posición y duración, desplazarse por teclado o toque y alternar la toma, el ejemplo y otra toma del mismo fragmento.

#### Scenario: Comparar dos intentos

- **WHEN** se alterna entre dos tomas del mismo pasaje y tempo
- **THEN** se mantiene el punto de comparación dentro de ambas duraciones y nunca suenan las dos reproducciones simultáneamente

#### Scenario: Referencia distinta

- **WHEN** la referencia cambió de versión o tempo o no se conoce el inicio musical
- **THEN** se advierte que la comparación no está sincronizada y se permite escuchar por separado

### Requirement: Conservación local y eliminación

El módulo SHALL mantener cada toma temporal hasta su guardado local explícito, permitir exportarla, descartarla o borrarla y separar los datos de distintas cuentas sin subir audio.

#### Scenario: Sin espacio

- **WHEN** falla el guardado por falta de espacio
- **THEN** la toma sigue disponible para exportar o descartar en la sesión y no se informa un guardado exitoso

#### Scenario: Cerrar sesión

- **WHEN** se cierra la cuenta con una captura o revisión temporal activa
- **THEN** se corta la captura, se descarta el contenido temporal y otra cuenta no puede listar ni reproducir las tomas conservadas desde la aplicación

#### Scenario: Eliminar una toma

- **WHEN** se confirma el borrado de una toma guardada
- **THEN** se eliminan audio, forma de onda y metadatos locales de esa toma y se informa que los archivos ya exportados quedan fuera de la aplicación
