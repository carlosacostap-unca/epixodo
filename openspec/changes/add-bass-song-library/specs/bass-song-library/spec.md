## Purpose

Aprender piezas para bajo por secciones y conservar tablaturas propias con un seguimiento de repertorio separado del curso.

## ADDED Requirements

### Requirement: Catálogo de canciones

La biblioteca SHALL ofrecer obras originales o autorizadas identificadas por título, procedencia, dificultad, estilo, tonalidad, tempo y secciones ordenadas, con búsqueda y filtros combinables.

#### Scenario: Buscar por nivel

- **WHEN** se filtra por rock e iniciación y se busca por parte del título
- **THEN** solo aparecen coincidencias y se pueden quitar filtros aun cuando no haya resultados

#### Scenario: Estructura repetida

- **WHEN** una pieza vuelve al estribillo después de una segunda estrofa
- **THEN** cada aparición figura en su lugar y se puede iniciar la práctica en la segunda sin tocar la primera

### Requirement: Importación validada

La persona SHALL poder descargar una plantilla e importar una tablatura propia de cuatro cuerdas en un formato versionado, con previsualización y confirmación local antes de incorporarla.

#### Scenario: Importación correcta

- **WHEN** se elige un archivo válido con dos secciones y se escucha la vista previa
- **THEN** la pieza solo se agrega al confirmar, puede exportarse y volver a abrirse con las mismas notas, pausas y secciones

#### Scenario: Error o duplicado

- **WHEN** el archivo supera el límite, contiene un traste 13, una sección inexistente o un identificador repetido
- **THEN** se indica la causa y en su caso el compás afectado, sin sobrescribir ni importar parcialmente la biblioteca

### Requirement: Ensayo y dominio

La biblioteca SHALL reproducir un ejemplo y guiar a velocidad completa, 75 % o 50 %, con cuenta previa, bucle por tramo, autoevaluación por sección y dominio de la pieza completa.

#### Scenario: Unir secciones

- **WHEN** se selecciona el último compás de la estrofa y el primero del estribillo al 50 %
- **THEN** se oyen y muestran solo ambos compases en orden, a la mitad del tempo y sin repetir la cuenta previa en cada vuelta

#### Scenario: Avance personal

- **WHEN** se marca un estribillo como logrado
- **THEN** el avance se recuerda en ese navegador para la pieza y versión elegidas, sin marcar la obra completa ni otorgar logros o minutos del curso

### Requirement: Control del material personal

La biblioteca SHALL separar los datos locales por cuenta, permitir borrar importaciones y explicar disponibilidad, límites y pérdida posible al limpiar el navegador.

#### Scenario: Cambio de usuario

- **WHEN** se cierra sesión después de importar una canción y entra otra cuenta
- **THEN** la aplicación oculta pieza, avance y vista previa anteriores y no envía el archivo a la red

#### Scenario: Borrar o agotar espacio

- **WHEN** se confirma el borrado de una pieza propia o falla una escritura por falta de espacio
- **THEN** el borrado confirmado retira la pieza y su progreso, y una escritura fallida deja intactos los registros anteriores y permite exportar
