# Ensayar con las pistas de Guitar Pro

## Why

Para practicar una canción conviene escuchar primero cómo entra el bajo y después tocarlo acompañado por el resto de los instrumentos. La persona necesita controlar la velocidad y repetir un pasaje sin depender de un video.

## What Changes

- Reproducir la partitura mediante síntesis local con controles de inicio, pausa, reanudación, fin, posición y velocidad.
- Ajustar el volumen, silenciar y escuchar pistas por separado. Incluir «Tocar sin el bajo» para retirar solo la pista elegida y restaurar la mezcla anterior.
- Ensayar por compases o secciones con cuenta previa y bucle. Publicar una posición musical común para tablatura y evaluación.
- Conservar la escucha del instrumento y evitar que suenen a la vez el curso, la banda, un video y la partitura.

## Capabilities

### New Capabilities

- `bass-guitar-pro-player` permite controlar el transporte y la mezcla de los instrumentos de una partitura importada.

### Modified Capabilities

Ninguna.

## Impact

Depende de la [importación](../add-bass-guitar-pro-import/proposal.md). Integra el audio de Bajo y recursos de síntesis autorizados en el cliente. La biblioteca sigue siendo legible si falla el sonido. Sin nuevas escrituras de progreso ni servicios de audio.
