# Encontrar una guía de bajo al pegar un enlace de YouTube

## Why

Hoy, aunque la persona ya preparó una guía, tiene que recordarla y buscarla por separado. Un mismo tema puede tener un videoclip, una edición corta y varias interpretaciones en vivo con entradas diferentes.

## What Changes

- Al pegar un enlace válido en Bajo, buscar automáticamente guías de la cuenta y del catálogo autorizado por identificador de video. Preparar la única coincidencia directa y ofrecer una elección cuando haya varias.
- Identificar canción, artista y versión cuando haya una referencia musical documentada. Permitir completar o corregir la búsqueda por título y artista. Mostrar por separado la información disponible del video.
- Consultar opcionalmente una fuente musical autorizada, mostrar procedencia y condiciones de uso, y distinguir una guía de otra versión de una coincidencia directa.
- Ofrecer vista previa, apertura en Acordes y guardado como copia cuando corresponda. Si no hay guía, conservar el enlace y ofrecer importación, edición o asistencia disponible.

## Capabilities

### New Capabilities

- `bass-song-discovery` localiza guías para la versión elegida y explica qué material se puede utilizar o debe revisarse.

### Modified Capabilities

Ninguna.

## Impact

Extiende el [reproductor](../add-bass-youtube-player/proposal.md) y la [biblioteca de guías](../add-bass-song-chord-editor/proposal.md) dentro de `/bajo`. Añade un índice de material propio o autorizado y consultas opcionales desde el servidor. La búsqueda local funciona sin credenciales externas ni migraciones de PocketBase.

La [práctica sincronizada](../add-bass-youtube-play-along/proposal.md) consumirá la selección cuando esté disponible. El [asistente de canciones](../add-bass-ai-song-assistant/proposal.md) podrá trabajar con material permitido que aún necesite un arreglo. La cobertura depende del repertorio disponible.
