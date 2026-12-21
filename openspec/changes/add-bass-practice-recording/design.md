# Grabar y comparar interpretaciones de forma voluntaria

## Context

La entrada actual se analiza sin grabarla y el amplificador tiene un limitador antes de la salida. El nuevo flujo debe mantener esa garantía durante la práctica habitual y explicar cuándo una acción cambia el destino del sonido. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-practice-recording/spec.md).

## Goals / Non-Goals

- **Objetivo.** Capturar únicamente una ruta elegida y mantener revisión y archivos bajo control local del titular.
- **Fuera de alcance.** Grabación automática o en segundo plano, mezcla digital de la banda, carga al servidor, publicación o edición multipista.

## Decisions

1. **Acción separada.** Mostrar fuente, ruta, límite y aviso de ambiente antes de confirmar. No crear el grabador al conectar. Estados exclusivos de preparación, captura, finalización, revisión y error, con indicador y parada también en pantalla completa. Identificar cada toma para ignorar callbacks tardíos tras salir. Señalar riesgo de perder material temporal antes de cerrar.

2. **Ruteo.** Conectar una derivación de la fuente limpia o de la salida limitada del amplificador a un destino de flujo propio. Grabar ese flujo con MediaRecorder y un formato soportado detectado localmente. Evitar capturar la salida general y abrir otra entrada física. La toma limpia funciona sin escucha. Una toma procesada requiere amplificación activa, incluye sus ajustes y se detiene al pasar a Directo o silenciar. Conservar el análisis limpio en todo momento.

3. **Ciclo de vida.** Recoger fragmentos cortos y limitar a cinco minutos o 32 MiB, lo que ocurra primero. Detener y liberar la derivación ante interrupciones. Esperar el último fragmento válido antes de ofrecer revisión. Al salir de Bajo o cerrar sesión descartar temporales, cancelar lecturas y revocar direcciones de objetos. No detener el cable al terminar solo una toma.

4. **Revisión.** Reducir la forma de onda a pares de mínimos y máximos por ventana y ofrecer control temporal accesible. Usar la posición inicial del fragmento y el reloj compartido para comparar dos tomas o una toma y el ejemplo con igual ejercicio, tramo y BPM. Si faltan referencias o difieren, informar y reproducir por separado. La latencia del equipo puede requerir ajuste manual del inicio.

5. **Conservación.** Guardar solo al confirmar en IndexedDB por cuenta, con identificador de toma, formato, fecha, duración, ruta, referencia musical y audio. Evitar nombres de dispositivos. Exportar con extensión del formato real. Eliminar audio y derivados en una misma transacción. Ningún audio, forma de onda ni identificador se envía a redes, telemetría o informes.

## Risks / Trade-offs

- El navegador compartido no equivale a una bóveda privada. Explicar el riesgo local y recomendar exportar y eliminar en equipos compartidos.
- Sin códec compatible, espacio o decodificación suficiente, desactivar solo la operación afectada y ofrecer exportar cualquier toma válida.

## Migration Plan

Habilitar tras probar compatibilidad y actualizar los avisos de privacidad. Al revertir desactivar nuevas capturas y conservar exportación y borrado de tomas locales. No requiere migración remota.
