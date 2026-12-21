## Context

`songs/score.ts` valida estrictamente Song v1 y organiza compases a tempo fijo. Una guía necesita tiempos absolutos para representar pausas, introducciones y cambios irregulares. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-song-chord-editor/spec.md).

## Goals / Non-Goals

- **Objetivo.** Unificar edición manual, importación y futuros borradores mediante el mismo contrato de validación.
- **Fuera de alcance.** Modificar Song v1, publicar un catálogo de terceros o almacenar medios.

## Decisions

1. **Documento de guía.** Usar un JSON propio `bass-chord-guide` versión 1 con título, procedencia declarada, identificador opcional del enlace aportado por la persona, secciones con identificador y nombre, y segmentos. Cada sección representa una aparición y tiene límites propios. Usar intervalos enteros en milisegundos [inicio, fin), no negativos, de duración positiva y sin solapamiento en la misma capa. Cada segmento pertenece a una sección y cabe en ella. Permitir una sección inicial para toda la pieza. Un hueco carece de objetivo. Un silencio es explícito.

2. **Lenguaje musical.** Representar acordes por clase de fundamental y calidad. Admitir inicialmente mayores y menores con A–G, sostenidos y bemoles, normalizando equivalencias según los nombres de `band.ts`. Mostrar también el nombre en español. El símbolo aislado de una nota puede ser ambiguo, por lo que el editor muestra la calidad antes de confirmar. Limitar a 256 KiB, 256 secciones y 4096 segmentos. Validar también texto, campos desconocidos e identificadores únicos.

3. **Edición reversible.** Trabajar en memoria con tiempos editables por teclado y acción de marcar durante la escucha. Cada marca inicia un segmento y cierra el anterior contiguo. El final se fija explícitamente. Guardar solo decisiones musicales confirmadas por la persona, sin importar metadatos ni historial de reproducción. Un cambio de referencia requiere revisar la alineación. Mostrar errores por fila, advertir al abandonar el borrador y ofrecer exportarlo si falla el almacenamiento.

4. **Persistencia.** Usar una base IndexedDB separada `epixodo-bass-guides` con clave compuesta por titular e identificador local, revisión incremental y comprobación transaccional de la revisión previa. Crear almacenes de guías e intentos desde el inicio para permitir borrado atómico por titular y guía. Una importación crea identidad nueva tras validar y confirmar. Exportar solo el documento musical. Invalidar operaciones pendientes al cambiar de cuenta. Explicar pérdida al limpiar el navegador.

## Risks / Trade-offs

- Cuota agotada o escrituras en otra pestaña → conservar el borrador, impedir sobrescritura y ofrecer abrir como copia.
- Ediciones distintas del mismo tema → vincular por referencia elegida y revisión, nunca por título.

## Migration Plan

Crear la base al primer guardado local. Probar convivencia con `epixodo-bass-songs`. Para volver atrás, ocultar el editor conservando guías y exportaciones.
