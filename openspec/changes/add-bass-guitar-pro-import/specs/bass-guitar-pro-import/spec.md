## Purpose

Importar y revisar partituras Guitar Pro en el navegador conservando la línea de bajo y las pistas que la acompañan.

## ADDED Requirements

### Requirement: Lectura local y validación

Bajo SHALL aceptar archivos GP3, GP4, GP5, GPX y GP de las versiones 7 y 8 elegidos por la persona, validar el contenido y permitir cancelar sin transmitir el archivo ni iniciar audio.

#### Scenario: Archivo reconocido

- **WHEN** se selecciona una partitura válida de cualquiera de las seis versiones
- **THEN** se muestran versión, título y artista disponibles, tempo inicial, compás, cantidad de compases escritos y pistas antes de guardar

#### Scenario: Entrada no admitida

- **WHEN** el contenido está truncado, contradice la extensión, supera un límite o la lectura se cancela
- **THEN** se explica el motivo, se descartan los resultados parciales y la partitura anterior permanece disponible

### Requirement: Selección de instrumento

Bajo SHALL listar las pistas con nombre, instrumento, cuerdas y afinación cuando estén disponibles y requerir confirmación de la pista de práctica.

#### Scenario: Bajo de cuatro cuerdas

- **WHEN** una pieza de cuatro pistas incluye una de bajo con afinación Mi–La–Re–Sol
- **THEN** se sugiere esa pista, se puede inspeccionar otra y el cambio solo se aplica al confirmar

#### Scenario: Sin coincidencia inequívoca

- **WHEN** hay varios bajos, cinco cuerdas, afinación alternativa, percusión o ninguna pista compatible
- **THEN** se permite revisar la pieza, se explica cada impedimento y se evita convertir posiciones o seleccionar por nombre sin confirmación

### Requirement: Fidelidad de la partitura

Bajo SHALL distinguir compases escritos y apariciones reproducibles conservando posiciones, alturas, voces, ataques, ligaduras, pausas y datos de tempo. SHALL mostrar cifrado solo cuando esté escrito.

#### Scenario: Línea sin cifrado

- **WHEN** un GP4 en 4/4 a 120 BPM tiene cuatro compases iniciales de silencio y ocho corcheas iguales en el quinto
- **THEN** se conserva la entrada a los 8 segundos a velocidad original, ocho ataques independientes y el estado «Sin acordes escritos»

#### Scenario: Repeticiones y técnicas

- **WHEN** un pasaje contiene dos finales, un cambio de tempo, una ligadura, una simultaneidad y un efecto no admitido
- **THEN** se distinguen las apariciones y sus finales, el sostén queda unido al ataque y se identifica el efecto sin perder las otras notas

### Requirement: Biblioteca por titular

Bajo SHALL mantener la lectura en memoria hasta que se confirme el guardado local y permitir reabrir o eliminar una copia y sus datos asociados solo desde la cuenta propietaria.

#### Scenario: Mismo nombre y falta de espacio

- **WHEN** se importa otra edición del mismo nombre y falla el guardado
- **THEN** se conserva la edición anterior y se puede seguir revisando la nueva en memoria

#### Scenario: Aislamiento y borrado

- **WHEN** se cambia de cuenta durante una lectura o se confirma eliminar una copia guardada
- **THEN** la otra cuenta no recibe los datos y el borrado elimina solo esa copia y sus vínculos, intentos y variantes
