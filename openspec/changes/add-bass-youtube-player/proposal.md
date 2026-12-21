# Practicar con un video de YouTube en Bajo

## Why

Cambiar de pestaña para ver una interpretación interrumpe el ensayo. Una referencia visible dentro de Bajo permite pausar y retomar el video mientras se toca con auriculares.

## What Changes

- Abrir desde `/bajo` un enlace compatible en el reproductor oficial, con carga voluntaria, controles visibles y velocidad según disponibilidad.
- Ofrecer a las demás vistas la posición y el estado de reproducción durante la sesión. Resolver errores, cambios de video y salida sin dejar audio activo.
- Mantener la entrada del instrumento y su amplificador independientes. Explicar el contacto con YouTube antes de cargarlo.

## Capabilities

### New Capabilities

- `bass-youtube-player` permite ensayar con una referencia de video visible y controlable.

### Modified Capabilities

Ninguna.

## Impact

Primer cambio de la serie. Afecta a `app/modules/bass`, al ciclo de audio y a la carga externa de la [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference). Sin búsqueda, OAuth, descarga, grabación del video ni cambios en PocketBase.
