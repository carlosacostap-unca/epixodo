# Importar partituras de Guitar Pro en Bajo

## Why

Una tablatura de Guitar Pro puede indicar cada cuerda, traste y duración aunque falten los nombres de los acordes. Quien ya tiene una partitura debería poder elegir la pista de bajo y revisar su contenido sin transcribirla a mano.

## What Changes

- Abrir una sección Guitar Pro en Bajo. Leer archivos locales propios o autorizados GP3, GP4, GP5, GPX y GP de las versiones 7 y 8. Dar prioridad al caso GP4 de cuatro cuerdas.
- Mostrar los datos disponibles de la pieza, pistas, instrumentos, afinación, compases, tempo y advertencias. Sugerir una pista compatible y permitir corregir la elección.
- Conservar las posiciones, alturas, duraciones, voces, silencios, ligaduras, repeticiones y cambios de tempo. Separar los acordes explícitos de las notas de una línea de bajo.
- Ofrecer uso temporal, guardado voluntario por cuenta en el navegador, reapertura y eliminación. Proteger el trabajo existente ante errores o cancelación.

## Capabilities

### New Capabilities

- `bass-guitar-pro-import` establece una biblioteca local de partituras y un modelo musical común para las demás funciones Guitar Pro.

### Modified Capabilities

Ninguna.

## Impact

Añade una entrada a `app/modules/bass/studio.tsx`, un adaptador de lectura local y almacenamiento privado en IndexedDB. Alimenta al [reproductor](../add-bass-guitar-pro-player/proposal.md) y a la [tablatura](../add-bass-guitar-pro-tablature/proposal.md). Mantiene intactos los formatos de canciones y guías, el curso y PocketBase.
