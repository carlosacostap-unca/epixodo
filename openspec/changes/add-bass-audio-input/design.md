# Conectar el bajo por USB o micrófono

## Context

La [propuesta](proposal.md) incorpora una entrada opcional en Bajo. El reproductor actual puede cerrar el contexto al detener un clic. La conexión necesita sobrevivir a esa acción y cerrarse explícitamente al salir. El curso, el diapasón y el metrónomo deben seguir disponibles sin permiso.

## Goals / Non-Goals

- Aceptar una fuente de audio por vez, comprobar la señal y escucharla en auriculares cuando la persona lo decida.
- No instalar controladores, acceder al USB directamente, grabar archivos, inferir el modelo por obligación ni enviar sonido a un servidor.

## Decisions

1. **Selección explícita.** Usar las entradas de audio que el navegador exponga mediante `navigator.mediaDevices` en contexto seguro. Explicar que el permiso de micrófono cubre también las interfaces. Al pulsar «Conectar bajo», pedir solo audio. Si se necesita una captura inicial para mostrar nombres, detenerla antes de elegir la fuente definitiva. Solicitar el identificador elegido y comprobar la pista devuelta. Mostrar el nombre real o un alias numerado. «Rocksmith USB Guitar Adapter» es una pista para la persona, nunca un requisito de compatibilidad.
2. **Un único responsable de captura.** Encapsular en el módulo los estados desconectado, solicitando, seleccionando, calibrando, listo y error. Cancelar solicitudes obsoletas mediante un identificador de operación y detener cualquier pista que llegue tarde. Al cambiar de fuente, terminar la anterior antes de abrir la siguiente. No sustituir silenciosamente el cable por el micrófono. Observar fin de pista y cambios de dispositivos. Una lista actualizada no debe interrumpir la fuente activa si sigue presente.
3. **Señal musical.** Solicitar preferentemente audio mono sin supresión de ruido, cancelación de eco ni ganancia automática y consultar la configuración efectiva. Admitir las capacidades disponibles. Compartir el contexto de la pantalla con la reproducción. Distribuir una rama limpia para análisis y otra para escucha opcional. Publicar nivel, umbral, estado y tiempos del contexto sin exponer muestras al estado global de Epixodo.
4. **Calibración guiada.** Medir dos segundos en silencio, luego varias pulsaciones de la cuerda Mi. Comparar nivel eficaz y picos con el ruido de fondo. Como punto de partida, exigir 12 dB de margen sobre el ruido y avisar de recorte si los picos alcanzan repetidamente el 98 % de escala. Ajustar estos valores con pruebas físicas. Dar una recomendación específica para nivel bajo, ambiente ruidoso o saturación y permitir repetir el proceso. Conservar el resultado solo mientras dure esa conexión.
5. **Privacidad y escucha.** Indicador persistente de captura y control para desconectar. Escucha apagada inicialmente, salida baja al habilitar y aviso de auriculares para evitar acoples. Silenciar escucha deja disponible la señal de análisis. Pausar la práctica, ocultar la página, salir de la herramienta, cerrar sesión o perder permiso detiene las pistas y las ramas. Exigir una nueva acción para reconectar. No registrar audio, nombres, identificadores ni niveles en PocketBase, telemetría o borradores.

## Risks / Trade-offs

- El dispositivo puede no aparecer, estar ocupado o entregar un nivel muy débil. Distinguir permiso denegado, origen inseguro, falta de entrada y fallo de apertura. Ofrecer reintento y práctica manual.
- La escucha puede llegar tarde. Recomendar auriculares con cable y permitir desactivarla conservando la detección. Validar con cable físico, interfaz USB y micrófono frente a un amplificador. Registrar resultados por navegador sin identificar equipos personales.

## Migration Plan

Publicar el control opcional en `/bajo` y actualizar la explicación sobre el permiso en README. La reversión retira el control y su captura local sin modificar las sesiones guardadas.
