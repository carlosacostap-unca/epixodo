# Afinar las cuatro cuerdas y reconocer notas

## Why

Antes de practicar conviene comprobar la afinación. Una persona que empieza necesita una indicación sencilla de si la nota está alta o baja y una forma de explorar qué nota está tocando.

## What Changes

- Incorporar un afinador opcional para Mi1, La1, Re2 y Sol2 con selección automática o manual de cuerda.
- Reproducir referencias y mostrar nota, frecuencia, desviación en cents y una indicación textual de ajuste.
- Reconocer una nota por vez en el rango del diapasón del curso. Distinguir silencio y señal incierta de una nota equivocada.
- Exponer las detecciones estables al evaluador de ejercicios sin almacenar audio.

## Capabilities

### New Capabilities

- `bass-tuning` permite afinar y reconocer alturas individuales del bajo en tiempo real.

### Modified Capabilities

Ninguna.

## Impact

Requiere [entrada de audio](../add-bass-audio-input/proposal.md). Añade análisis local y una herramienta de `/bajo` que se puede abrir antes de iniciar el reloj. Alimenta la [práctica interactiva](../add-bass-interactive-practice/proposal.md). Sin cambios de permisos o datos persistidos.
