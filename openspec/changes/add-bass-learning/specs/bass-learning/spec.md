## Purpose

Guiar desde el primer sonido hasta una línea de cuatro compases con un bajo eléctrico de cuatro cuerdas.

## ADDED Requirements

### Requirement: Recorrido para principiantes

El módulo SHALL ofrecer en español doce lecciones ordenadas en cuatro unidades de tres lecciones sobre primer sonido, pulso, diapasón y primera línea. Todas deben poder practicarse sin conocimientos previos de lectura musical ni selección de género.

#### Scenario: Primera visita

- **WHEN** una persona sin historial abre Bajo
- **THEN** ve la primera lección recomendada, la meta de 30 minutos y el recorrido con cero de doce lecciones logradas
- **AND** puede empezar sin configurar un perfil, conectar el bajo al dispositivo ni habilitar un micrófono

#### Scenario: Comprender un ejercicio

- **WHEN** la persona abre cualquiera de las doce lecciones
- **THEN** encuentra un objetivo, una explicación de los términos nuevos, instrucciones para cada bloque, tempo inicial y un criterio concreto de autoevaluación
- **AND** cada patrón identifica cómo contar los pulsos, qué cuerda y traste tocar y cuándo dejar silencio

#### Scenario: Primer patrón

- **WHEN** se abre la aplicación musical de la lección inicial
- **THEN** se indica tocar Mi al aire en los pulsos uno y tres y apagar en dos y cuatro a 60 BPM
- **AND** se propone repetir cuatro compases seguidos manteniendo los silencios

#### Scenario: Aplicar lo aprendido

- **WHEN** se abre la última lección
- **THEN** se presenta una línea original de cuatro compases en 4/4 que combina cambios de cuerda, notas pisadas y silencios con instrucciones para repetirla

### Requirement: Diapasón de cuatro cuerdas

El diapasón SHALL mostrar de la cuarta cuerda a la primera Mi1 (E1), La1 (A1), Re2 (D2) y Sol2 (G2), con posiciones desde la cuerda al aire hasta el traste 12, nombres en español y letras internacionales.

#### Scenario: Explorar posiciones

- **WHEN** la persona elige sucesivamente la cuarta cuerda al aire, en el quinto traste y en el duodécimo
- **THEN** identifica Mi1, La1 y Mi2 respectivamente, con indicación de cuerda y traste
- **AND** puede escuchar cada nota de referencia bajo demanda si hay audio disponible

#### Scenario: Practicar con teclado o pantalla táctil

- **WHEN** se selecciona una posición con teclado o por toque en móvil
- **THEN** el foco y la selección se distinguen visualmente y la posición y su nota se comunican también por texto

### Requirement: Metrónomo y referencias locales

El módulo SHALL proporcionar un metrónomo de cuatro pulsos con acento en el primero, pulso visible, inicio, parada y tempo entero de 40 a 200 BPM. El audio se genera localmente por acción de la persona sin grabar ni solicitar micrófono.

#### Scenario: Ajustar el tempo

- **WHEN** se inicia el metrónomo a 60 BPM y luego se seleccionan 80 BPM
- **THEN** el pulso cambia de un segundo a tres cuartos de segundo y mantiene un acento cada cuatro pulsos sin superponer clics
- **AND** los valores fuera del intervalo se rechazan sin perder el tempo válido

#### Scenario: Salir o interrumpir

- **WHEN** la persona detiene el audio, pausa la práctica, cambia de módulo u oculta la pestaña
- **THEN** cesan los sonidos pendientes y se requiere una nueva acción para volver a escucharlos

#### Scenario: Audio indisponible

- **WHEN** el navegador impide reproducir sonido
- **THEN** la pantalla comunica la limitación y conserva el pulso visual, las posiciones del diapasón y la práctica cronometrada
