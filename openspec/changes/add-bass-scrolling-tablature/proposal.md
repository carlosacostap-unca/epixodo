# Leer la tablatura en movimiento

## Why

Al seguir un ejercicio rápido, ver solo la columna activa y la próxima indicación deja poco tiempo para preparar la mano. Una vista continua permite anticipar el salto de cuerda o un silencio sin perder el pulso.

## What Changes

- Ofrecer en /bajo una vista opcional con cuatro cuerdas, línea de ejecución fija, trastes y silencios que se aproximan al pulso.
- Mostrar aciertos, correcciones y racha en vueltas evaluadas. Conservar la guía sin entrada, la tablatura fija y el movimiento reducido.
- Añadir vista ampliada, pantalla completa y un ensayo opcional que repita el compás difícil y adapte la velocidad entre vueltas.

## Capabilities

### New Capabilities

- `bass-scrolling-tablature` permite anticipar, tocar y corregir una secuencia sobre el mismo reloj musical.

### Modified Capabilities

Ninguna.

## Impact

Extiende la presentación de [práctica interactiva](../add-bass-interactive-practice/proposal.md) en instruments.tsx, sequence.ts, audio.ts y coach.ts. Conserva el contrato del informe, el historial y el motor de detección. Sin migración.
