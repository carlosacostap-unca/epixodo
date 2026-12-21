# Escuchar el bajo con un amplificador virtual

## Why

Al conectar el bajo por USB, la señal directa puede resultar poco expresiva. Escucharse con un sonido ajustable ayuda a practicar con auriculares sin depender de un amplificador físico.

## What Changes

- Agregar una escucha procesada opcional con sonidos limpio y saturado, ganancia y volumen de salida independientes.
- Incluir graves, medios, agudos y compresión con controles sencillos, comparación con la señal limpia y restablecimiento.
- Permitir silenciar de inmediato, avisar de saturación y orientar sobre retardo y realimentación.
- Mantener intacta la señal de entrada para afinar y evaluar mientras se cambia el sonido de escucha.

## Capabilities

### New Capabilities

- `bass-virtual-amplifier` modela el sonido que escucha quien toca con controles y protección frente a realimentación.

### Modified Capabilities

Ninguna.

## Impact

Requiere [entrada de audio](../add-bass-audio-input/proposal.md). Puede implementarse en paralelo al afinador y la práctica interactiva. Solo afecta la salida local de `/bajo`, sin nuevas colecciones, permisos ni servicios externos.
