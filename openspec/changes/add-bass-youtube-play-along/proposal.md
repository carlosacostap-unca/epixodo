# Seguir los acordes y la tablatura mientras suena el video

## Why

Quien recién empieza necesita anticipar la próxima posición en el bajo y poder repetir una transición sin perder el lugar al pausar o cambiar la velocidad.

## What Changes

- Mostrar acorde actual, siguiente, fundamental, cuerda y traste debajo o al lado del video, con tablatura móvil o fija.
- Seguir pausas, saltos y velocidades reales. Ajustar el desfase visual y repetir un tramo A–B.
- Permitir practicar con auriculares y el amplificador existente, incluso sin evaluación ni entrada conectada.

## Capabilities

### New Capabilities

- `bass-youtube-play-along` coordina la guía de Bajo con la posición del video elegido.

### Modified Capabilities

Ninguna.

## Impact

Requiere el [reproductor](../add-bass-youtube-player/proposal.md) y el [editor](../add-bass-song-chord-editor/proposal.md). Adapta la presentación de `tablature.tsx` para tiempos explícitos sin iniciar el transporte de ejercicios. La primera guía usa fundamentales. No requiere detección automática, informes ni servicios nuevos.
