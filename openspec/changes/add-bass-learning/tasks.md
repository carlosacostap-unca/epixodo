## 1. Recorrido y reglas de práctica

- [x] 1.1 Revisar las guías locales de Next.js sobre rutas, componentes de cliente y servidor y carga diferida. Definir los tipos del curso y la sesión en el módulo Bajo.
- [x] 1.2 Escribir las seis lecciones de primer sonido y pulso con los cuatro bloques, conteos, tempo y criterios de logro. Verificar el primer patrón a 60 BPM.
- [x] 1.3 Escribir las seis lecciones de diapasón y primera línea. Incluir una línea original de cuatro compases y validar las posiciones y la duración de cada patrón.
- [x] 1.4 Probar que las doce lecciones tengan identificadores estables y únicos, material completo, posiciones válidas y bloques de 300, 600, 300 y 600 segundos.
- [x] 1.5 Implementar y probar el cálculo de posición por lección y día, segundos acumulados, logros distintos y recomendación. Cubrir repeticiones, sesiones parciales, cambios de lección, medianoche y fin del curso.

## 2. Persistencia privada

- [x] 2.1 Crear el script de esquema de `bass_practice_sessions` con relación de titular, campos, reglas cerradas e índices del diseño. Comprobar su idempotencia y detección de incompatibilidades en desarrollo.
- [x] 2.2 Implementar el repositorio con filtros de titular, historial paginado y agregación sobre todas las páginas. Separar el resumen que recibe Hoy.
- [x] 2.3 Crear las rutas privadas de lectura y guardado en `/api/bass` con autenticación, permiso de Espacio personal, validación del contenido y reintento por clave estable.
- [x] 2.4 Probar acceso sin sesión, área bloqueada, aislamiento entre dos cuentas, datos inválidos, historial extenso, respuesta perdida y conflicto por clave repetida.

## 3. Navegación y lecciones

- [x] 3.1 Registrar Bajo en el catálogo, agregar ícono y resolver `/bajo` con pantalla propia fuera de las vistas de tareas. Comprobar Inicio, selector, autorización e historial.
- [x] 3.2 Construir la portada con meta diaria, recomendación y recorrido por unidad. Permitir elegir cualquier lección y volver al recorrido.
- [x] 3.3 Presentar objetivo, explicación, instrucciones, patrón con conteo y criterio de autoevaluación en cada lección. Revisar legibilidad en móvil y escritorio.

## 4. Herramientas musicales

- [x] 4.1 Implementar las cuatro cuerdas y los trastes 0 a 12 con nombres en español, letras y octavas. Probar cuerdas al aire, unísonos y octavas.
- [x] 4.2 Construir el diapasón con selección táctil y por teclado, foco visible y lectura textual de la posición.
- [x] 4.3 Implementar notas de referencia y metrónomo local de 40 a 200 BPM con acento cada cuatro pulsos y señal visual. Cargar el audio solo al utilizarlo.
- [x] 4.4 Verificar cambios de tempo, parada, ocultación y desmontaje sin sonidos superpuestos. Comprobar la práctica sin audio ni acceso al micrófono.

## 5. Práctica e historial

- [x] 5.1 Conectar el temporizador a los bloques con inicio, pausa, reanudación y cierre anticipado. Probar las transiciones y la pausa al ocultar la pestaña con un reloj controlado.
- [x] 5.2 Recuperar en pausa el borrador de la cuenta al recargar. Limpiarlo al descartar, confirmar o salir de la cuenta y comprobar el aislamiento al cambiar de usuario.
- [x] 5.3 Implementar el cierre con fecha, duración, tempo, autoevaluación y notas opcionales. Conservar la clave y los datos al reintentar un guardado fallido.
- [x] 5.4 Mostrar el historial por fecha y los totales confirmados. Verificar que una sesión guardada de 12 minutos pueda continuarse durante 18 minutos desde otro dispositivo.
- [x] 5.5 Incorporar el resumen de Bajo en Hoy después del primer guardado con enlace para continuar, estado de meta y actualización al cambiar de día. Aislar los errores de consulta.

## 6. Verificación y publicación

- [x] 6.1 Probar de extremo a extremo en móvil y escritorio la primera visita, una práctica dividida, el repaso, el logro y el regreso desde Hoy. Verificar el uso con teclado.
- [x] 6.2 Ejecutar las pruebas del módulo, las de permisos y persistencia existentes, lint y compilación. Confirmar que el curso y el motor de audio no se cargan en Hoy.
- [x] 6.3 Documentar en README la preparación del esquema, el orden de despliegue, la comprobación con dos cuentas y la reversión que conserva el historial.
- [x] 6.4 Validar el cambio con OpenSpec en modo estricto y contrastar el resultado de las pruebas con los escenarios de las tres especificaciones.
