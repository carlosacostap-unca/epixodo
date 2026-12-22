## 1. Lectura privada

- [x] 1.1 Integrar el acceso Guitar Pro en Bajo y la selección de archivo autorizado. Comprobar que cancelar, reemplazar y cerrar sesión conservan la privacidad y que no se solicita micrófono, reproductor ni acceso de red al archivo.
- [x] 1.2 Aislar alphaTab en un trabajador cargado a demanda, fijar versión y registrar licencias. Probar un ejemplo propio de cada versión GP3, GP4, GP5, GP6 en GPX, GP7 y GP8 en GP y documentar diferencias.
- [x] 1.3 Aplicar límites de entrada, expansión, duración y volumen musical antes de aceptar un documento. Probar extensión engañosa, datos truncados, texto no confiable, expansión excesiva, ciclo de repeticiones y cancelación sin bloquear la interfaz.

## 2. Documento musical

- [x] 2.1 Normalizar pistas, pentagramas, afinación, capo, alturas y posiciones. Probar selección manual entre dos bajos, instrumento mal rotulado, percusión, afinación alternativa, cinco cuerdas y pieza sin bajo.
- [x] 2.2 Construir recorrido e índice temporal de apariciones. Comprobar anacrusa, cambios de tempo y compás, grupos irregulares, repeticiones, finales alternativos y una navegación no resoluble sin aplicar un tempo inventado.
- [x] 2.3 Conservar voces, silencios, ligaduras, articulaciones y acordes escritos. Comprobar ataques consecutivos iguales, notas simultáneas y pista sin cifrado sin inferir acordes mayores o menores.

## 3. Biblioteca y verificación

- [x] 3.1 Guardar, reabrir y eliminar copias por titular en IndexedDB. Verificar modo temporal, cuotas, copias homónimas, bloqueo entre pestañas, cambio de cuenta y eliminación transaccional de los datos asociados.
- [x] 3.2 Probar con un GP4 sintético en CI y, si está disponible, contrastar en privado el archivo aportado de With or Without You. Esperar cuatro pistas, 80 compases en 4/4, 120 BPM, 608 notas en A. Clayton y entrada del bajo en el compás 5, a los 8 segundos. No incorporar ese archivo ni su contenido al repositorio.
- [x] 3.3 Documentar en README formatos, límites, almacenamiento, borrado y casos sin pista compatible. Ejecutar `npm run test:bass`, `npm run lint`, `npm run build` y `openspec validate add-bass-guitar-pro-import --strict`. Registrar resultados y distinguir simulaciones de pruebas reales.

## Verificación

- **Referencia privada.** Lectura del GP4 aportado en Node y Chrome. Coincidieron los datos de 3.2 y las ocho corcheas de entrada. La pista sugerida conserva Mi–La–Re–Sol y no tiene cifrado escrito. No se incorporaron el archivo ni transcripciones al repositorio.
- **Ejemplos propios.** GP3, GP4 y GP5 binarios generados en memoria. Para GP6 se probó GPIF en BCFS y BCFZ. Para GP7 y GP8 se usó GPIF en ZIP. Las tres versiones modernas comparten un ejercicio generado con el exportador de alphaTab y cabeceras de versión adaptadas. No se probaron archivos nativos de esas ediciones. El lector binario de alphaTab 1.9.0 limita GP3–5 a 1.000 compases escritos.
- **Pruebas automáticas.** Pasaron `npm run test:bass` y la ejecución independiente de `scripts/test-bass-guitar-pro.mjs`. Incluyen datos malformados, selección, repeticiones y tiempos, cancelación simulada y transacciones con fake-indexeddb. Se simularon cuota agotada, escrituras concurrentes y borrado de vínculos. El flujo de GitHub Actions queda configurado para ejemplos sintéticos. Su ejecución remota queda pendiente del envío de los cambios.
- **Navegador.** Chrome mediante Playwright contra la compilación local con cuenta y API simuladas. Se verificaron los seis formatos, teclado, 1.440 y 375 píxeles de ancho, dos bajos, error con pieza previa, cancelación y reemplazo con entrega demorada, uso temporal, copias homónimas, reapertura, cambio de cuenta, borrado y cierre de sesión. Sin solicitudes externas ni envío del archivo. El ancho móvil se emuló en escritorio.
- **Proyecto.** Pasaron `npm run build` y `openspec validate add-bass-guitar-pro-import --strict`. `npm run lint` finalizó sin errores y con nueve advertencias preexistentes en `output/playwright`.
