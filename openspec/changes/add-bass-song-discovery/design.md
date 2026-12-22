## Context

En `app/modules/bass`, `youtube/link.ts` extrae el identificador y `youtube/room.tsx` espera confirmación antes de abrir el reproductor. Las guías de `guides/guide.ts` tienen título, procedencia, referencia opcional y secciones en milisegundos. El formato v1 carece de campos específicos para artista, edición y licencia. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-song-discovery/spec.md).

## Goals / Non-Goals

- **Objetivo.** Resolver el caso habitual en el dispositivo y explicar con qué evidencia se propone cada versión.
- **Fuera de alcance.** Identificación acústica, extracción de audio, búsqueda general de videos, transcripción y sincronización de la tablatura. No se presupone un proveedor comercial contratado.

## Decisions

1. **Resolver localmente al pegar.** Usar el normalizador existente y distinguir enlace en edición de video activo. Leer las guías del titular con `guides(owner, signal)` e indexarlas en memoria por `videoId`. Combinar con un catálogo incluido de guías propias o autorizadas. Una consulta remota por pulsación revelaría elecciones innecesariamente. Abrir YouTube sigue requiriendo la acción ya prevista. Invalidar la selección al cambiar de referencia y releer su revisión antes de usarla.

2. **Identidad y procedencia.** Mantener una ficha de búsqueda independiente de los JSON de canciones y guías. Incluye origen, identificador de la fuente, revisión, título, artista y edición si se conocen, referencia de video aportada, atribución y operaciones admitidas. Un índice editorial con correspondencias verificadas entre referencia, obra y artista permite identificación automática incluso sin credenciales. Para las guías privadas sin ficha adicional usar título y referencia. Evitar asumir que el texto de procedencia es el artista. Los filtros ignoran mayúsculas, espacios repetidos y acentos, conservando calificadores como «en vivo» y la grafía original.

3. **Información del video.** Tras «Cargar video» se puede mostrar título y canal del reproductor. Si se configura una consulta adicional, usar [videos.list](https://developers.google.com/youtube/v3/docs/videos/list) por identificador con [título y canal](https://developers.google.com/youtube/v3/docs/videos#snippet) mediante el servidor, avisando del contacto antes de la carga. Mantener los datos atribuidos a YouTube separados de la ficha musical de Epixodo, solo durante la vista. El canal puede ser una discográfica. Evitar inferir artista, consultar otros servicios o alimentar la IA con esos datos. Respetar las [políticas del reproductor y de los datos](https://developers.google.com/youtube/terms/developer-policies).

4. **Resultados explicables.** Resolver primero coincidencias de referencia idéntica, después candidatos por información musical independiente. Una coincidencia directa describe el vínculo al video, sin garantizar exactitud musical. Preseleccionar una única guía válida con autorización de uso. Mostrar varias por origen y versión con elección explícita, preservando copias personales distintas. Eliminar duplicados solo por origen, identificador y revisión. Si falta artista en una ficha, explicitarlo y no afirmar coincidencia por artista. Mostrar secciones, huecos y procedencia en la vista previa reutilizando `guides/preview.tsx`.

5. **Consulta musical opcional.** Definir un adaptador con búsqueda y lectura por identificador opaco. Entregar un catálogo incluido con el ejemplo original y un adaptador de catálogo JSON autorizado, configurable en servidor, con pruebas sobre un servicio simulado. La consulta requiere acción expresa, muestra destino y campos y usa solo título y artista aportados por la persona o la ficha musical autorizada. La ruta propuesta `POST /api/bass/song-discovery` comprueba sesión, área, titular y origen, acepta operaciones tipadas, limita resultados a 20 por página y aplica cancelación, plazo de 8 segundos y respuestas privadas sin caché. Admitir solo destinos preconfigurados, sin redirecciones arbitrarias. Mantener claves en servidor y excluir enlaces, búsquedas y respuestas de registros de aplicación.

6. **Permisos y transferencia.** La configuración de la fuente delimita consulta, uso, copia, exportación y procesamiento con IA. Restringir por los permisos específicos de la obra y denegar lo desconocido. Una fuente de solo consulta ofrece su ficha y acceso autorizado. Como v1 permite exportación libre y pierde permisos específicos, solo material apto para copia, edición y exportación puede entrar al editor. Revalidar la fuente antes de cualquier envío a IA. Las restricciones que no puedan mantenerse al guardar requieren conservar el material en consulta. Rechazar datos ajenos al contrato con `validateGuide`, incluidos los que exceden 256 KiB. No persistir automáticamente resultados externos.

7. **Paso siguiente.** Reutilizar el editor para abrir la revisión personal o adaptar una copia. Guardar la referencia nueva solo después de revisar tiempos y confirmar. Sin guía, conservar el enlace al ofrecer importación, creación manual o asistencia opcional. Cuando exista práctica sincronizada entregar identificador, revisión y guía comprobada junto al video activo. Hasta entonces, ofrecer vista previa y edición. Mantener una sola instancia del reproductor y cancelar consultas mediante señal y generación al cambiar de titular, vista o consulta.

## Risks / Trade-offs

- Cobertura parcial y títulos homónimos → identificar fuentes consultadas, mantener visibles las versiones y distinguir servicio indisponible de búsqueda sin resultados.
- Restricciones cambiantes → comprobar condiciones antes de habilitar una fuente y poder desactivarla sin perder el acceso a las guías propias.
- Ediciones concurrentes → descartar una selección obsoleta y ofrecer actualizar la lista antes de abrirla.

## Migration Plan

Incorporar primero el índice local y verificarlo sin conexión a proveedores. Habilitar consultas de metadatos y catálogo externo de forma independiente tras configurar sus permisos y credenciales. Documentar el contrato y el funcionamiento sin claves. Para revertir, deshabilitar consultas, cancelar solicitudes y quitar el panel. No cambia la estructura de IndexedDB, Song v1, las guías v1 ni PocketBase.
