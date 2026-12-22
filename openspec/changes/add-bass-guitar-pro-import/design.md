## Context

Las guías de acordes v1 y las canciones del curso no conservan todas las voces, posiciones y repeticiones de una partitura. La pista de bajo puede existir sin cifrado. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-guitar-pro-import/spec.md).

## Goals / Non-Goals

- **Objetivo.** Definir una representación compartida que permita reproducir, leer, evaluar y adaptar una pieza sin perder la relación con el archivo.
- **Fuera de alcance.** Editar o publicar archivos Guitar Pro, reproducir audio incrustado, traducir letras o generar acordes desde una nota aislada.

## Decisions

1. **Lectura aislada.** Cargar un adaptador de [alphaTab](https://docs.alphatab.net/docs/features/import-load/guitar-pro) bajo demanda en un trabajador del navegador. Fijar la versión y verificar licencias, formatos y funcionamiento con los recursos locales del proyecto. Este adaptador evita mantener seis lectores propios. Detectar el formato por contenido además de la extensión. Leer únicamente los datos musicales y descriptivos necesarios. Tratar texto como datos, sin seguir enlaces, cargar recursos del archivo ni ejecutar instrucciones.

2. **Presupuesto de lectura.** Proponer 10 MiB de entrada, 64 MiB de contenido expandido, 64 pistas, 5.000 compases escritos, 20.000 apariciones y 250.000 eventos desplegados para el conjunto. Comprobar límites antes de materializar colecciones y controlar la expansión de contenedores y repeticiones. Rechazar contenedores que no puedan acotarse. Cancelar el trabajador a los 15 segundos, al reemplazar la fuente o salir. Devolver un diagnóstico específico y conservar la selección anterior.

3. **Documento interno v1.** Asignar identificador local y revisión. Conservar pistas y pentagramas por índice estable, instrumento, percusión, afinación por cuerda, capo, compases, métrica, tempo, voces, posiciones y efectos. Separar referencia escrita de aparición desplegada, con orden de ejecución, finales alternativos y sección. Cada evento incluye pista, aparición, voz, ataque o continuación, inicio y fin en pulsos musicales, altura sonora, cuerda, traste, articulación y referencia al original. Representar acordes explícitos, silencios y material ilegible por separado. Omitir letras y comentarios.

4. **Una línea de tiempo.** Normalizar la negra como unidad racional, incluida la anacrusa, subdivisiones y grupos irregulares. Desplegar el recorrido desde la navegación musical, asignar cada cambio de tempo a su aparición y acumular tiempo por tramos. Para un tempo constante, sumar `60000 × negras / BPM` en milisegundos, redondeando al consultar los límites. Tratar intervalos como [inicio, fin). Si una navegación o curva no puede resolverse, advertir y deshabilitar el seguimiento afectado. No sustituirla por 4/4 o tempo fijo.

5. **Elección y numeración.** Sugerir por instrumento y afinación efectiva. En la aplicación, cuerda 1 es Sol y 4 es Mi. Normalizar por afinación y contrastar la altura, pues los índices del lector pueden estar invertidos. Habilitar práctica inicial con cuatro cuerdas Mi–La–Re–Sol sin transposición pendiente. Permitir inspección y acompañamiento del resto. No recortar a doce trastes ni cambiar de cuerda en el original.

6. **Persistencia.** El modo temporal no escribe archivos. Tras confirmar, guardar solo el documento normalizado, procedencia y selección en IndexedDB por titular, pieza y revisión. Prever almacenes asociados de alineaciones, intentos y variantes con índices por pieza. Guardar otra edición como copia independiente. Validar en lectura y borrar en una transacción los datos de la copia elegida. Invalidar lecturas de otra cuenta. Mantener fuera de PocketBase los archivos y las notas.

## Risks / Trade-offs

- Partituras grandes o dañadas → prevalidar, acotar el trabajo y cancelar sin bloquear la interfaz.
- Diferencias entre ediciones o lectores → matriz de pruebas por formato con ejemplos propios y advertencias por evento.

## Migration Plan

Introducir la biblioteca local y probar primero GP4, luego el resto de los formatos antes de declararlos disponibles. Usar el archivo aportado de With or Without You solo en una comprobación privada opcional. El repositorio contendrá ejemplos sintéticos independientes. Para revertir, deshabilitar importación y conservar lectura y borrado de copias sin migraciones remotas.
