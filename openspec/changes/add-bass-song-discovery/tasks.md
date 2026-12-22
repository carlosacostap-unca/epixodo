## 1. Identificación en el dispositivo

- [x] 1.1 Reutilizar el normalizador de YouTube y consultar las guías del titular al pegar un enlace. Verificar la misma selección para enlaces largos, cortos y Shorts, sin tráfico externo, y conservar el video activo ante una dirección inválida.
- [x] 1.2 Crear el índice de fichas autorizadas con el ejemplo musical original y datos de prueba de dos versiones. Verificar identificación automática por referencia, coincidencias por título y artista con acentos y tratamiento de datos faltantes.
- [x] 1.3 Implementar agrupación por versión y procedencia. Probar una coincidencia directa, dos guías privadas distintas, duplicados de una misma fuente y una edición en vivo sin relación directa.

## 2. Fuentes y controles de acceso

- [x] 2.1 Separar los datos del video de los musicales y habilitar metadatos opcionales tras cargar el video. Probar canal distinto del artista, ausencia de credenciales y que ningún dato de YouTube se transfiera a otros proveedores.
- [x] 2.2 Crear el adaptador de catálogo autorizado y la ruta privada de búsqueda y lectura. Probar con proveedor simulado el esquema, la paginación, la restricción de destinos, el plazo, la cuota, la sesión y el titular.
- [x] 2.3 Aplicar permisos por obra y validar cada guía antes de ofrecer acciones. Probar resultados malformados, de consulta exclusiva, con atribución obligatoria y con procesamiento de IA prohibido.

## 3. Selección y continuidad

- [x] 3.1 Integrar en Bajo la vista previa, el origen y las acciones disponibles. Verificar con teclado y a 375 px la elección entre dos arreglos sin iniciar audio, duplicar el reproductor ni cubrir sus controles.
- [x] 3.2 Abrir una revisión local o una copia autorizada en Acordes. Comprobar que una versión diferente exige revisar los tiempos y que cancelar conserva el original y el enlace elegido.
- [x] 3.3 Ofrecer importación, creación y asistencia según disponibilidad. Probar sin asistente ni práctica sincronizada, y comprobar con consumidores simulados que solo se transfiere una guía válida para la referencia confirmada.
- [x] 3.4 Cancelar consultas al cambiar de sesión, enlace o pantalla. Simular respuestas en orden inverso, edición en otra pestaña y fallo de red. Verificar que los resultados locales correctos permanecen disponibles.

## 4. Documentación y validación

- [x] 4.1 Documentar en README cómo buscar, distinguir versiones y configurar fuentes opcionales, incluyendo su contrato y límites. Seguir el recorrido sin claves y con un catálogo de prueba autorizado.
- [x] 4.2 Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-song-discovery --strict`. Registrar resultados y distinguir pruebas simuladas de consultas reales.

## Resultados de verificación

- Pasaron `npm run test:bass`, `npm run build`, `openspec validate add-bass-song-discovery --strict` y `git diff --check`. `npm run lint` terminó sin errores y con nueve advertencias anteriores en archivos auxiliares de `output/playwright`.
- En Chrome con Playwright, una cuenta de prueba y una guía temporal, se comprobó que pegar un enlace no inicia tráfico a terceros. Al confirmar se cargó un solo reproductor real de YouTube para el video de ejemplo `M7lc1UVf-VE`. La guía acompañó el avance del video. Hubo errores DNS en solicitudes secundarias del reproductor, sin impedir la reproducción.
- Se probó el panel a 375 px con teclado y reproductor simulado, dos copias personales, enlaces equivalentes e inválidos, importación, revisión obligatoria, cancelación y actualización tras una edición concurrente. Se comprobó el panel sin consumidores y la transferencia a consumidores de prueba.
- Se simularon las respuestas de metadatos y catálogo, incluida una edición en vivo, error de red, respuesta tardía, permisos restringidos y cierre de sesión. Las pruebas de la ruta cubren titular, origen, sesión, paginación, contenido inválido, destino, cancelación, plazo y cuota. Sin credenciales reales de catálogo ni de YouTube Data API. No se consultó un proveedor musical comercial ni se envió material a IA.
