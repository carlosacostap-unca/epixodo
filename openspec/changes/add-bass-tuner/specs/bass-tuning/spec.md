## Purpose

Afinar las cuatro cuerdas y reconocer notas.

## ADDED Requirements

### Requirement: Afinación estándar de cuatro cuerdas

El afinador SHALL funcionar antes de la rutina y durante su preparación con referencias de Mi1, La1, Re2 y Sol2, selección automática y manual y lectura visual y textual.

#### Scenario: Afinación estable

- **WHEN** se toca una cuerda al aire dentro de ±5 cents de su referencia durante al menos 300 ms de señal estable
- **THEN** se muestran nota, letra, octava, frecuencia y desviación con el mensaje «Afinada» sin iniciar tiempo de práctica por abrir la herramienta

#### Scenario: Ajuste dirigido

- **WHEN** se fija La1 manualmente y se toca una nota estable por debajo y luego por encima del margen
- **THEN** la referencia permanece en La1 y la indicación cambia de «Subí» a «Bajá» mostrando el signo de la desviación

#### Scenario: Cuerda ambigua

- **WHEN** en modo automático ninguna referencia está a un semitono o menos de la señal estable
- **THEN** se pide elegir una cuerda en lugar de sugerir un ajuste incierto

#### Scenario: Comparar de oído

- **WHEN** se solicita la referencia de Re2
- **THEN** se reproduce la nota y se suspende la lectura hasta que decaiga la referencia y haya un nuevo ataque

### Requirement: Reconocimiento monofónico

El módulo SHALL identificar notas individuales de Mi1 a Sol3 sobre la señal limpia y compartir con la práctica su altura, instante y confianza sin afirmar qué posición se usó.

#### Scenario: Posiciones equivalentes

- **WHEN** se toca el quinto traste de Mi y luego La al aire
- **THEN** ambas lecturas muestran La1 sin indicar una cuerda incorrecta

#### Scenario: Fundamental grave

- **WHEN** se procesa Mi1 con armónicos y luego una nota estable en el límite superior Sol3
- **THEN** las lecturas válidas distinguen las octavas y una estimación incierta no se anuncia como afinada

#### Scenario: Pérdida de señal

- **WHEN** la cuerda deja de vibrar, se superponen notas no distinguibles o se desconecta la fuente
- **THEN** se retira la corrección anterior y se diferencia silencio, señal inestable o desconexión sin evaluar un error

#### Scenario: Análisis no disponible

- **WHEN** no se permite la entrada o el navegador no puede analizarla
- **THEN** se explica la limitación y se conservan las referencias manuales siempre que haya salida de audio
