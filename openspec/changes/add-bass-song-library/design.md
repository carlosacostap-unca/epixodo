# Construir un repertorio para bajo

## Context

El guardado de una sesión exige una lección conocida por el servidor. Una partitura personal necesita secciones repetibles sin asumir que forma parte del catálogo del curso. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-song-library/spec.md).

## Goals / Non-Goals

- **Objetivo.** Reutilizar secuencias y controles de reproducción con material editable fuera de Epixodo y datos personales locales.
- **Fuera de alcance.** Descargar canciones de terceros, interpretar cualquier tablatura de texto, sincronizar archivos o registrar minutos ficticios del curso.

## Decisions

1. **Repertorio.** Distribuir al menos tres composiciones originales de distinta dificultad, con procedencia documentada, título, estilo, tempo, tonalidad y secciones. Separar definiciones de sección del orden de interpretación. Identificar cada aparición por su índice para poder practicar una transición concreta. Usar búsqueda sin distinción de tildes y filtros combinados.

2. **Intercambio acotado.** Usar JSON UTF-8 versión 1 con un máximo de 256 KiB y 256 compases expandidos. Un archivo de ejemplo válido tendría esta forma.

```json
{
  "version": 1, "title": "Vuelta en Mi", "style": "Rock",
  "difficulty": "inicial", "key": "Mi", "bpm": 60,
  "sections": [
    {"id": "a", "name": "Estrofa", "bars": [["40","-","30","-"]]},
    {"id": "b", "name": "Estribillo", "bars": [["40","43","30","32"]]}
  ],
  "order": ["a","b","a"]
}
```

   Validar estrictamente campos, texto plano, tempo entero 40–200, dificultad inicial, media o avanzada, orden y referencias antes de reproducir. Cada compás de 4/4 tiene 4, 8 o 16 celdas iguales. La primera cifra es la cuerda 1–4 y el resto el traste 0–12. El guion representa silencio. Rechazar contenido ejecutable, referencias externas, secciones vacías, IDs duplicados y expansiones excesivas. Evitar inferir duraciones de espacios en blanco.

3. **Ensayo.** Convertir a pasos temporales del reproductor, con rango por aparición y compás, velocidad efectiva y bucle. No registrar canciones como lecciones. Conservar autoevaluación independiente por sección y obra, asociada a la versión del contenido. Una actualización no hereda logros automáticamente.

4. **Biblioteca local.** Separar el catálogo de las importaciones identificadas localmente por cuenta y pieza. Usar transacciones de IndexedDB para alta confirmada, borrado y progreso. Detectar una reimportación idéntica, pedir confirmación para una copia y evitar reemplazos silenciosos. Exportar el formato validado sin datos de cuenta. Cerrar lectores, reproducción y vistas previas al salir.

## Risks / Trade-offs

- El navegador puede limpiar el almacenamiento. Explicar el alcance local y ofrecer exportación antes de borrar.
- Un documento malformado podría congelar la vista. Comprobar tamaño antes de leer y límites antes de expandir.

## Migration Plan

Versionar el almacén local separado del curso. Ante incompatibilidad mantener catálogo y vista previa temporal. Revertir ocultando la biblioteca, manteniendo los datos y una vía de exportación.
