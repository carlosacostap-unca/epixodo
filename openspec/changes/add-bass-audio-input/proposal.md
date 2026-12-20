# Conectar el bajo por USB o micrófono

## Why

Quien tiene un cable Rocksmith necesita comprobar si Epixodo recibe señal y poder escucharse. La misma función debe servir para una interfaz USB o un micrófono frente al amplificador.

## What Changes

- Agregar «Conectar bajo» con permiso explícito, selector de entradas de audio disponibles y verificación de la fuente activa.
- Mostrar nivel, silencio y saturación. Guiar una calibración de ruido y volumen antes de practicar.
- Permitir escuchar la señal limpia de forma opcional y detenerla inmediatamente.
- Procesar el sonido en el dispositivo y mantener disponibles todas las lecciones sin conceder el permiso.

## Capabilities

### New Capabilities

- `bass-audio-input` gestiona la entrada, calibración, escucha directa y desconexión segura.

### Modified Capabilities

Ninguna.

## Impact

Parte de [Bajo](../add-bass-learning/proposal.md). Nueva interfaz de captura en `/bajo`, sin guardar grabaciones ni identificadores en PocketBase. Es la entrada común para el [afinador](../add-bass-tuner/proposal.md) y el [amplificador](../add-bass-virtual-amplifier/proposal.md). No exige tener Rocksmith instalado.
