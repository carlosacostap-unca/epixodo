## Purpose

Crear, corregir y conservar una guía de acordes propia para acompañar una versión concreta de una canción.

## ADDED Requirements

### Requirement: Edición por tiempos

El editor SHALL permitir crear guías con título, procedencia, referencia opcional, secciones identificables y segmentos de acorde o silencio con inicio y fin. SHALL admitir edición manual sin conexión al video.

#### Scenario: Marcar durante la escucha

- **WHEN** se marca Em en 00:04 y C en 00:08 y se fija un final en 00:12
- **THEN** la vista previa ubica los dos acordes en orden y deja la introducción sin objetivos

#### Scenario: Corregir con teclado

- **WHEN** se mueve el límite a 00:08.500, se agrega un silencio y se borra una marca equivocada
- **THEN** la vista previa refleja los cambios antes de guardar y permite descartarlos sin alterar el original

#### Scenario: Secciones repetidas

- **WHEN** se nombran dos secciones como Estribillo en distintos tiempos
- **THEN** cada aparición se puede seleccionar por separado y conserva sus marcas al reabrir

### Requirement: Validación y referencia

El editor SHALL rechazar tiempos inválidos, conflictos, acordes no admitidos y referencias inseguras. SHALL distinguir un hueco sin información de un silencio intencional.

#### Scenario: Segmentos incompatibles

- **WHEN** se intenta guardar una duración nula, una superposición, un tiempo negativo o un símbolo desconocido
- **THEN** se indica el tramo y el motivo sin perder el borrador ni modificar la revisión guardada

#### Scenario: Otra interpretación

- **WHEN** se cambia la referencia de una guía ya sincronizada
- **THEN** se pide revisar la alineación y confirmar la nueva versión antes de usarla, conservando la anterior si se cancela

### Requirement: Biblioteca privada de guías

Bajo SHALL guardar revisiones locales por cuenta, ofrecer exportación e importación versionadas con vista previa y permitir borrar con confirmación. SHALL preservar las canciones y valoraciones existentes.

#### Scenario: Traslado voluntario

- **WHEN** se exporta una guía y se vuelve a importar
- **THEN** se conservan los datos musicales y la referencia elegida, sin audio, identidad ni historial, y se ofrece crear una copia sin sobrescribir

#### Scenario: Archivo inválido o fallo local

- **WHEN** se importa una versión desconocida o falla el guardado por cuota o edición concurrente
- **THEN** se informa del problema sin escritura parcial y se permite recuperar el trabajo válido

#### Scenario: Aislamiento y borrado

- **WHEN** se cambia de cuenta y luego la cuenta original elimina su guía
- **THEN** la otra cuenta nunca ve la guía, el borrado retira sus datos asociados y la biblioteca de tablaturas sigue disponible
