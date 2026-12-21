## Purpose

Ofrecer cien lecciones progresivas de bajo eléctrico de cuatro cuerdas desde el primer sonido hasta la interpretación de una pieza completa.

## ADDED Requirements

### Requirement: Continuidad del curso inicial

Bajo SHALL conservar las doce lecciones iniciales como primer nivel y ofrecer 88 adicionales para completar diez niveles y cien lecciones únicas, con progreso separado por nivel y global.

#### Scenario: Primer acceso

- **WHEN** una persona sin historial abre el curso
- **THEN** encuentra «Tu primer pulso» a 60 BPM, el nivel inicial con 0 de 12 y el total de 0 de 100, sin permisos de audio ni conocimientos previos

#### Scenario: Graduación inicial

- **WHEN** ya están logradas las doce lecciones originales
- **THEN** se mantiene ese recorrido como completo, se muestran 12 de 100 logradas y se propone la primera del nivel siguiente, con acceso a todos los repasos

#### Scenario: Historial anterior

- **WHEN** se recuperan un borrador y un informe de la versión inicial
- **THEN** coinciden el título, el ejercicio, la posición de la rutina y los resultados originales, sin contar dos veces una lección repetida

### Requirement: Progresión musical

El recorrido SHALL incluir iniciación, fundamentos técnicos, ritmo, diapasón, teoría, acompañamiento, estilos, técnicas expresivas, improvisación e interpretación, con ejemplos audibles y ejercicios originales ejecutables en Mi, La, Re y Sol.

#### Scenario: Elegir una lección

- **WHEN** se abre cualquiera de las cien lecciones
- **THEN** se indican objetivo, requisitos sugeridos, términos nuevos, demostración, digitación, cuenta, tempo, silencios, actividades de los cuatro bloques y criterio observable de logro

#### Scenario: Aprender estilos y técnicas

- **WHEN** se exploran los niveles de estilos y técnicas expresivas
- **THEN** hay ejercicios diferenciados de rock, blues, pop, funk y reggae, y demostraciones de deslizamiento, ligado ascendente, ligado descendente y slap

#### Scenario: Resolver una pieza

- **WHEN** se completa el último nivel
- **THEN** se puede ensayar por secciones y tocar una pieza original completa con cambios de sección y cierre, sin instalar la biblioteca de canciones

### Requirement: Práctica compatible

El módulo SHALL mantener la rutina de 5, 10, 5 y 10 minutos y la autoevaluación manual, permitiendo elegir otro nivel y practicar sin conexión de instrumento.

#### Scenario: Subdivisión nueva

- **WHEN** se escucha un compás de dieciséis semicorcheas a 60 BPM
- **THEN** dura cuatro segundos y cada ataque ocupa un cuarto de segundo, con una guía visual equivalente

#### Scenario: Técnica fuera de detección

- **WHEN** un ejercicio pide aplicar un ligado o elegir libremente una frase
- **THEN** la consigna distingue lo que se puede verificar de lo que se autoevalúa y no penaliza la ausencia de ataques esperados en una articulación libre

#### Scenario: Fin del curso

- **WHEN** se confirma por segunda vez el logro de la última lección con las otras 99 logradas
- **THEN** se conservan cien logros distintos y se ofrece práctica libre y repaso por nivel
