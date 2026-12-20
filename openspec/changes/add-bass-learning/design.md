# Diseño del módulo Bajo

## Context

La [propuesta](proposal.md) incorpora una rutina personal dentro del monolito. El catálogo de `app/lib/module-navigation.ts` alimenta Inicio y el selector. La página `app/(workspace)/[area]/page.tsx` verifica la sesión y el área antes de elegir una pantalla. Hoy se compone en `app/components/today-overview.tsx`. Cierre del día ya ofrece un antecedente de persistencia privada independiente de `WorkspaceData`.

## Goals / Non-Goals

**Objetivos**

- Permitir que una persona sin formación musical pueda empezar a tocar en la primera sesión y decidir si domina cada ejercicio.
- Conservar minutos y avances entre dispositivos después de guardar. Mantener utilizables Hoy y el resto de Epixodo si falla el módulo.
- Poder practicar con un bajo real sin otorgar permisos al navegador para escucharlo.

**Fuera de alcance**

- Afinación automática, análisis del sonido, calificación por IA, importación de canciones, instrumentos adicionales y edición del curso por el usuario.
- Crear eventos, avisos, registros de cierre o permisos MCP. Las integraciones futuras requieren decisiones separadas sobre horarios y acceso a datos.

## Decisions

### 1. Una pantalla propia dentro de Espacio personal

Registrar el destino `bajo` con vista `bass`, ícono, nombre y descripción. Excluir la vista de `LegacyWorkspaceView` y resolverla en la página de área con una pantalla de `app/modules/bass`. Usar el control de acceso `workspace` en navegación, página y API. Una cuarta área administrativa agregaría configuración para todas las cuentas sin que este recorrido requiera delegación independiente.

Hoy consume solo un resumen privado de fecha, segundos, existencia de historial y recomendación. Lo carga por separado para evitar que una falla afecte las otras secciones. Si se incorpora el selector propuesto en `add-hierarchical-scopes`, identificar el curso y su resumen como globales para la cuenta. Cambiar de ámbito debe conservar la misma trayectoria musical.

### 2. Curso escrito y versionado con el módulo

Mantener el contenido en español como datos tipados con identificadores estables de lección, versión, orden, objetivo, explicación, ejercicio por bloque, cuerda, traste, pulsos, tempo sugerido y criterio observable de logro. Así se puede revisar la secuencia y probar cada ejercicio sin un editor ni generación externa. Conservar las referencias históricas si se cambia el título o el orden.

| Unidad | Lecciones en orden | Habilidad al terminar |
| --- | --- | --- |
| Primer sonido | 1. Postura, cuerdas y primer pulso · 2. Alternar índice y medio · 3. Apagar las cuerdas | Producir notas separadas y detenerlas a voluntad |
| Pulso | 4. Contar cuatro pulsos · 5. Tocar y dejar silencios · 6. Dividir el pulso en dos | Sostener un patrón de dos compases |
| Diapasón | 7. Pisar un traste · 8. Ubicar notas en Mi y La · 9. Cruzar a Re y Sol | Cambiar de cuerda y traste sin perder el pulso |
| Primera línea | 10. Combinar tónica y quinta · 11. Repetir un motivo con variación · 12. Unir cuatro compases | Tocar una línea original completa y repetirla |

**Ejemplo de la primera práctica**. Identificar las cuerdas desde la más gruesa y escuchar Mi, La, Re y Sol durante 5 minutos. Dedicar 10 minutos a pulsar Mi al aire con el índice y detener su vibración antes del siguiente ataque. Durante 5 minutos, contar «uno, dos, tres, cuatro» con el clic a 60 BPM. Dedicar los últimos 10 minutos a tocar Mi en el uno y el tres, apagando en el dos y el cuatro. El criterio de logro es repetir cuatro compases seguidos con los silencios claros. Presentar el conteo junto a cada ataque y silencio.

### 3. Sesiones cortas que se pueden sumar

La práctica recorre preparación (300 s), técnica (600 s), ritmo (300 s) y aplicación (600 s). Usar un reloj monotónico para medir intervalos activos. Al pausar, ocultar la pestaña o llegar al final, detener el audio y consolidar el tiempo transcurrido. Al retomar se requiere una acción explícita. Los bloques avanzan por sus límites de tiempo con indicación visual del siguiente ejercicio.

El usuario puede terminar antes y guardar. Para continuar la misma lección en la fecha local, acumular los segundos guardados de esa lección y reanudar en el bloque correspondiente dentro del ciclo de 1.800 s. Tras un ciclo completo se puede iniciar otro. Una lección distinta empieza en su propio bloque. La meta diaria suma todas las lecciones. Una sesión se atribuye a la fecha local de inicio, incluso al cruzar medianoche. Mostrar esa fecha al guardar.

Separar «Lo logré», «Necesito repasar» y «Sin evaluar». Al guardar un logro se completa la lección una sola vez. Recomendar primero un repaso si la última sesión lo pide, luego la primera lección pendiente y, al completar el curso, ofrecer práctica libre de las doce lecciones. Repetir conserva los logros anteriores. La selección manual siempre puede cambiar la sugerencia.

### 4. Audio local opcional

Cargar la lógica de audio al usar una herramienta. Un contexto de Web Audio iniciado por interacción reproduce el clic con acento cada cuatro pulsos y las notas de referencia. Programar el clic sobre el reloj de audio, evitando depender del repintado de pantalla. Calcular las notas a partir de Mi1, La1, Re2 y Sol2, sumando un semitono por traste hasta el 12. Mostrar los nombres en español y su letra internacional. Cada posición debe tener una alternativa accesible por teclado y texto.

Liberar los nodos y cancelar los eventos programados al detener, ocultar o salir. La guía visual y el temporizador funcionan incluso si el navegador impide la reproducción. Este diseño evita descargar muestras o enviar audio a terceros.

### 5. Historial privado como fuente del progreso

Guardar una fila por sesión finalizada en `bass_practice_sessions` con los siguientes campos.

| Campo | Regla |
| --- | --- |
| `owner` | Relación obligatoria a la cuenta autenticada, con borrado en cascada |
| `session_key` | UUID estable desde el inicio de la sesión, único por titular |
| `practice_date` | Fecha local de inicio válida en formato AAAA-MM-DD |
| `lesson_id`, `lesson_version` | Identificador y versión conocidos del curso |
| `active_seconds` | Entero de 1 a 1.800, sin superar el tiempo restante del ciclo iniciado |
| `tempo_bpm` | Último tempo elegido, entero de 40 a 200 |
| `assessment`, `notes` | Resultado declarado y comentario opcional de hasta 1.000 caracteres |
| `created` | Fecha de creación del servidor para ordenar el historial |

Usar índice único por titular y clave e índice por titular y fecha. Las reglas directas de PocketBase quedan cerradas como en `daily_reviews`. La API de Next.js obtiene el titular de la sesión, valida los campos, filtra todas las consultas por titular y responde con caché privada desactivada. Definir lectura de resumen e historial paginado y guardado por clave bajo `/api/bass`. Un reintento idéntico devuelve el registro existente, incluso si se perdió la respuesta inicial. Una clave repetida con otros datos devuelve conflicto. Comprobar la identidad del reintento antes de recalcular el bloque restante.

Calcular desde el historial completo los logros distintos, la recomendación, los segundos de hoy y los acumulados. Paginar internamente las lecturas necesarias. Así se evita sincronizar contadores paralelos o ampliar el guardado global. La API de Hoy omite notas privadas e historial detallado.

## Risks / Trade-offs

- **Se cierra la pantalla antes de guardar** → Mantener un borrador por cuenta en la pestaña, con tiempo consolidado al pausar, al cambiar de bloque y periódicamente durante la práctica. Recuperarlo en pausa tras recargar. Limpiarlo al guardar, descartar o cerrar sesión. Otra computadora solo recupera sesiones confirmadas.
- **Se pierde la respuesta de guardado** → Conservar el borrador con su clave y los datos enviados para reintentar sin duplicar. Actualizar Hoy después de la confirmación.
- **La práctica declarada no mide precisión** → Explicar que el progreso lo informa quien toca y presentar criterios concretos para autoevaluarse.
- **El audio se interrumpe en móvil** → Pausar al perder visibilidad, permitir reanudar con un toque y ofrecer pulso visual y controles táctiles.

## Migration Plan

1. Preparar un script idempotente de esquema y validación. Probarlo dos veces sobre una instancia de desarrollo y verificar que detecte campos, índices o reglas incompatibles.
2. Crear la colección privada antes de publicar la aplicación. Las cuentas existentes comienzan sin historial y conservan sus permisos y datos.
3. Comprobar navegación, primera práctica y aislamiento con dos cuentas. Ante una regresión, volver a la versión anterior de la aplicación y conservar la colección y sus registros.

## Open Questions

El estilo musical queda abierto para una futura ampliación de repertorio. Las primeras doce lecciones usan ejercicios originales de técnica y ritmo que no exigen una preferencia de género.
