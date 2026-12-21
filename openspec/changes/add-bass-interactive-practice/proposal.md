# Practicar con tablatura sincronizada y recibir correcciones

## Why

La práctica actual registra minutos y una autoevaluación. Alguien que recién aprende necesita distinguir si se equivocó de nota, se adelantó o dejó vibrar una cuerda durante un silencio.

## What Changes

- Agregar una modalidad opcional para escuchar, tocar con la tablatura en movimiento y repetir fragmentos de las doce lecciones.
- Calibrar el retardo y comparar ataques, alturas y silencios con el ejercicio al tempo elegido.
- Explicar aciertos, errores, continuidad y señal insuficiente. Mostrar un informe y proponer un fragmento para repetir.
- Guardar las métricas resumidas junto a la sesión confirmada, manteniendo la decisión personal de marcar un logro.

## Capabilities

### New Capabilities

- `bass-interactive-practice` guía, evalúa y resume intentos musicales sin reemplazar la autoevaluación.

### Modified Capabilities

Ninguna.

## Impact

Requiere [reproducción](../enhance-bass-audio/proposal.md) y [afinador](../add-bass-tuner/proposal.md), que usa la [entrada de audio](../add-bass-audio-input/proposal.md). Afecta `/bajo`, su historial y `/api/bass`. Extiende de forma opcional la colección privada de sesiones. Hoy conserva el resumen actual.
