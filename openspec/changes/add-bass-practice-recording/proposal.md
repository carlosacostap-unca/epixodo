# Grabar y comparar interpretaciones de forma voluntaria

## Why

Las métricas de notas y ritmo no muestran cómo suena un ataque o cuánto se sostiene una nota. Escuchar dos tomas del mismo pasaje ayuda a reconocer cambios en el sonido propio.

## What Changes

- Ofrecer grabación voluntaria de la entrada limpia o del bajo procesado con indicador permanente, duración y parada inmediata.
- Escuchar la toma, ver su forma de onda, alternar con el ejemplo y comparar dos interpretaciones del mismo fragmento.
- Permitir conservar localmente, exportar o descartar cada toma con controles de privacidad y una salida clara ante interrupciones.

## Capabilities

### New Capabilities

- `bass-practice-recording` permite capturar y revisar exclusivamente el instrumento por decisión expresa.

### Modified Capabilities

Ninguna.

## Impact

Añade una acción separada a [entrada de audio](../add-bass-audio-input/proposal.md) y [amplificador](../add-bass-virtual-amplifier/proposal.md). Conserva la captura habitual sin grabación. Los archivos no pasan por /api/bass, PocketBase ni servicios externos.
