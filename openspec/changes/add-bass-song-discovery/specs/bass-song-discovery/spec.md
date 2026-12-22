## Purpose

Encontrar una guía de bajo para el video elegido, indicando su procedencia y si hace falta volver a alinear los cambios de acorde.

## ADDED Requirements

### Requirement: Búsqueda automática por referencia

Bajo SHALL localizar en el dispositivo las guías de la cuenta activa y del catálogo incluido que correspondan al identificador del enlace válido, sin contactar a terceros por el mero hecho de pegarlo.

#### Scenario: La misma referencia en dos formatos

- **WHEN** se pega un enlace corto y luego la dirección larga del mismo video con lista, tiempo inicial y rastreo
- **THEN** ambos preparan la misma guía vinculada sin duplicarla, cargar el video ni solicitar el micrófono

#### Scenario: Entrada inválida

- **WHEN** se introduce una lista sin video, una dirección engañosa o un enlace con identificadores contradictorios
- **THEN** se explica cómo corregir el enlace y se conserva la sesión activa sin iniciar búsquedas externas

### Requirement: Identidad musical y versión

Bajo SHALL distinguir el título y el canal del video de la canción, el artista y la versión que constan en una fuente musical o que confirma la persona. SHALL permitir buscar manualmente por título y artista.

#### Scenario: Referencia documentada

- **WHEN** una ficha autorizada identifica la obra, el artista y la edición para el video elegido
- **THEN** se muestran esos datos y su fuente sin pedir volver a escribirlos

#### Scenario: El canal no identifica al intérprete

- **WHEN** solo se conoce un título de video y el canal que lo publicó
- **THEN** se muestra su origen y se permite completar la ficha musical sin atribuir el tema al canal

#### Scenario: Dos versiones

- **WHEN** se busca una canción por título y artista y hay una guía de estudio y otra en vivo con distintos identificadores
- **THEN** ambas aparecen como alternativas identificables y ninguna se aplica a un tercer video por similitud de nombre

### Requirement: Selección y uso de guías

Bajo SHALL priorizar las coincidencias por video y permitir inspeccionar título, procedencia, secciones y cobertura antes de usar una guía. SHALL requerir elegir entre varias coincidencias y revisar toda asociación nueva.

#### Scenario: Una sola coincidencia directa

- **WHEN** la persona carga voluntariamente el video y existe una única guía válida vinculada
- **THEN** queda preseleccionada y se ofrece abrirla en Acordes o iniciar la práctica sincronizada si está disponible, sin reproducción automática

#### Scenario: Varias guías del mismo video

- **WHEN** hay una guía local y un arreglo del catálogo vinculados al mismo video
- **THEN** se pueden distinguir y elegir con teclado o pantalla táctil, sin sobrescribir la guía personal

#### Scenario: Guía de otra versión

- **WHEN** se elige adaptar una guía sin referencia o con una introducción distinta
- **THEN** se abre un borrador independiente que exige revisar y confirmar la alineación antes de vincularlo, y cancelar conserva el original

### Requirement: Fuentes musicales autorizadas

Bajo SHALL permitir una búsqueda externa explícita cuando exista una fuente configurada, indicar qué consulta se enviará y ofrecer únicamente las operaciones admitidas por la procedencia y los permisos comprobados del resultado.

#### Scenario: Consulta autorizada

- **WHEN** se confirma una consulta por obra y artista y la fuente devuelve una guía reutilizable
- **THEN** se identifica al proveedor, se valida el contenido y solo se guarda una copia local tras confirmación

#### Scenario: Derechos insuficientes o ficha defectuosa

- **WHEN** el resultado solo permite consulta, carece de permisos para IA o contiene intervalos inválidos
- **THEN** se explican las acciones disponibles y se bloquea toda copia, envío al asistente o uso musical que no esté permitido o validado

### Requirement: Continuidad y aislamiento

La búsqueda SHALL separar datos por titular, invalidar resultados obsoletos y distinguir ausencia de guías, falta de configuración y fallos de consulta.

#### Scenario: Sin coincidencias

- **WHEN** se pega un video para el que no hay guía
- **THEN** se conserva la referencia y se puede reproducir por separado, importar o crear una guía y acudir al asistente si está disponible, sin prometer acordes automáticos

#### Scenario: Servicio no disponible

- **WHEN** faltan credenciales o se agota el plazo o la cuota de un proveedor
- **THEN** se indica qué fuente quedó sin consultar y permanecen utilizables los resultados locales y la edición manual

#### Scenario: Respuesta tardía

- **WHEN** se elige otro enlace, se abandona la vista o cambia la cuenta durante una consulta
- **THEN** se descartan los resultados anteriores y ninguna guía ni búsqueda privada queda visible para otra cuenta
