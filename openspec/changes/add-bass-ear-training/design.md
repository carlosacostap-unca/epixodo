# Entrenar el oído con el bajo

## Context

El diapasón, el ejemplo y el analizador ya representan notas de Mi1 a Sol3. Los informes del curso requieren una lección concreta. Una ronda auditiva necesita preguntas efímeras y una fase de escucha separada de la respuesta. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-ear-training/spec.md).

## Goals / Non-Goals

- **Objetivo.** Practicar reconocimiento y reproducción con retroalimentación musical incluso sin conectar el instrumento.
- **Fuera de alcance.** Calificar acordes tocados simultáneamente, exigir oído absoluto, grabar o alterar estadísticas del curso.

## Decisions

1. **Generación.** Usar un generador reproducible con semilla para pruebas. Empezar con cuerdas al aire y una referencia conocida. Ampliar a trastes 0–12, intervalos ascendentes y descendentes, patrones de cuatro pulsos y frases de dos a cinco notas. Para fundamentales, generar tríadas mayores o menores con inversiones y respuesta por clase de nota. Evitar opciones enharmónicas equivalentes. Usar síntesis local sin depender de otra propuesta.

2. **Ronda.** Preparar cinco preguntas de una modalidad. Separar preparación, escucha, respuesta, revisión y resumen. Ocultar la solución visual y accesible hasta responder, pedir pista o revelar. Reescuchar reinicia la ventana, sin crear otra pregunta. Registrar por pregunta un único desenlace. Tras ayuda o reintento, un acierto cuenta como asistido. Revelar sin responder cuenta como omitida.

3. **Entrada.** Ofrecer opciones y diapasón siempre. Permitir marcar ritmo con toques o teclado, y contestar monofónicamente con la entrada ya elegida. Al terminar el ejemplo, descartar su cola y abrir una cuenta previa para patrones. Usar altura estable con octava para notas y frases, aceptar posiciones equivalentes. Comparar ritmo instrumental solo con ajuste válido. No contar dos veces un ataque sostenido. Sin confianza suficiente ofrecer otra respuesta sin sanción.

4. **Aislamiento.** Pausar el reproductor de ejercicios al entrar, soltar referencias y análisis al salir. Respetar silencio, pérdida de permiso, cambio de titular y movimiento reducido. No crear un segundo reloj de rutina. Las rondas independientes viven en memoria.

## Risks / Trade-offs

- La salida puede filtrarse al micrófono. Sugerir auriculares, separar ventanas y exigir ataque posterior al ejemplo.
- Mostrar la solución en una etiqueta revelaría la respuesta. Revisar nombres accesibles antes y después de contestar.

## Migration Plan

Ofrecer como práctica libre opcional con acceso desde Bajo. Deshabilitar la entrada a rondas y liberar su audio para revertir. Sin migraciones.
