## Purpose

Ensayar el papel del bajo en una banda con progresiones armónicas, estilos originales y mezcla regulable por instrumento.

## ADDED Requirements

### Requirement: Selección de acompañamiento

Bajo SHALL ofrecer al menos una base original de rock, blues, pop, funk y reggae con acordes visibles, tonalidad, tempo ajustable de 40 a 200 BPM y selección de compases.

#### Scenario: Ensayo libre

- **WHEN** se elige una base y se cambia su tonalidad de Mi a La
- **THEN** los acordes y las voces melódicas se transponen juntos, se muestra el acorde actual y el próximo y se mantiene el patrón rítmico

#### Scenario: Ejercicio compatible

- **WHEN** se activa la banda en una lección
- **THEN** solo se ofrecen combinaciones acordes con las notas y duración de la lección y se permite explorar otras en práctica libre sin alterar el ejercicio ni puntuarlo

#### Scenario: Valores inválidos

- **WHEN** se elige un rango invertido o un tempo de 201 BPM
- **THEN** se explica el límite y se conserva el último ajuste válido

### Requirement: Mezcla y referencia

La persona SHALL controlar por separado batería, guitarra rítmica, teclado, bajo guía y clic, manteniendo independiente la escucha de su instrumento.

#### Scenario: Bajo protagonista

- **WHEN** se inicia un intento evaluado
- **THEN** el bajo guía queda silenciado de inicio y se pueden ajustar guitarra y teclado sin variar la señal enviada al afinador o al evaluador

#### Scenario: Escuchar una parte

- **WHEN** se silencian teclado y batería y luego se recuperan
- **THEN** los demás instrumentos continúan y las partes restauradas vuelven al nivel anterior en el punto actual del compás

#### Scenario: Salida del instrumento

- **WHEN** se alternan los modos del amplificador o se silencia el bajo conectado
- **THEN** las pistas de la banda conservan mezcla, tono y tempo y no pasan por los efectos del instrumento

### Requirement: Transporte común

La banda SHALL compartir cuenta previa, inicio, bucles y parada con la guía musical y conservar la práctica manual si falla el sonido.

#### Scenario: Veinte vueltas

- **WHEN** se repiten dos compases de 4/4 a 60 BPM con cuenta previa
- **THEN** hay cuatro pulsos de preparación una sola vez y cada vuelta empieza ocho segundos después de la anterior, sin dos baterías ni clics duplicados

#### Scenario: Interrumpir el acompañamiento

- **WHEN** se pausa, cambia de módulo u oculta la página
- **THEN** cesan todas las partes y volver no las reinicia

#### Scenario: Sin audio

- **WHEN** el dispositivo no puede reproducir la base
- **THEN** se identifica la limitación y se puede continuar con acordes, pulso visual y la práctica cronometrada
