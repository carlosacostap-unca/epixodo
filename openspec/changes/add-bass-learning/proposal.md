# Aprender a tocar el bajo en Epixodo

## Why

Quien empieza de cero con un bajo eléctrico de cuatro cuerdas necesita saber qué tocar hoy, cómo practicarlo durante 30 minutos y cuándo conviene repetir. Epixodo ya organiza el día y puede acercar esa rutina al momento de practicar, con un historial personal que permita retomar después de una pausa.

## What Changes

- Incorporar **Bajo** en Inicio y en el selector de módulos, con ruta propia `/bajo` dentro de Espacio personal.
- Ofrecer un recorrido inicial de doce lecciones en español para cuatro cuerdas en afinación estándar Mi–La–Re–Sol. Empezar con cuerdas al aire y llegar a tocar una línea original de cuatro compases sin exigir lectura musical ni elegir un género.
- Guiar una práctica diaria de 30 minutos en cuatro bloques con temporizador, metrónomo y diapasón interactivo con notas de referencia. Permitir pausar y repartir la práctica en varias sesiones.
- Registrar tiempo real, tempo, autoevaluación y notas privadas. Recomendar la siguiente lección o un repaso según lo que la persona pudo tocar.
- Mostrar en **Hoy** el avance diario y un acceso para continuar desde la primera práctica guardada, sin crear tareas ni programar avisos.

## Capabilities

### New Capabilities

- `bass-learning` cubre el recorrido didáctico, los ejercicios y las herramientas musicales.
- `bass-practice` cubre la práctica cronometrada, el historial privado, la recomendación y la meta diaria.

### Modified Capabilities

- `module-navigation` incorpora el destino Bajo y su acceso contextual desde Hoy.

## Impact

Cambian el catálogo de módulos, el enrutamiento autenticado, los íconos y la vista Hoy. Se agregan `app/modules/bass`, rutas propias de servidor y una colección privada en PocketBase. Se reutilizan las cuentas y los permisos de Espacio personal. El audio se genera localmente y solo al solicitarlo.

El primer alcance entrega una rutina completa sin micrófono ni servicios externos. Quedan para propuestas posteriores el afinador con micrófono, la evaluación automática, el repertorio personal, los niveles avanzados, la planificación con avisos y la integración con Compañía y MCP.
