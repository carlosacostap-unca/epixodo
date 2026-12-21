# Escuchar el bajo con un amplificador virtual

## Context

La [propuesta](proposal.md) extiende la escucha limpia de [entrada de audio](../add-bass-audio-input/proposal.md). Los sonidos elegidos para escuchar ejercicios pertenecen al reproductor. El amplificador cambia únicamente la señal del bajo que toca la persona.

## Goals / Non-Goals

- Permitir practicar con auriculares y escuchar cómo afectan la ganancia, el tono y la compresión a la interpretación.
- No requiere afinador ni evaluación. Se excluyen grabación, efectos externos, emulación de marcas, carga de complementos y sincronización de presets.

## Decisions

1. **Una entrada, una escucha.** Reutilizar la fuente activa, su contexto y el control de salida. Mantener la rama de análisis antes de cualquier transformación. Elegir entre escucha directa y procesada con transición breve y sin duplicar la señal. La reproducción de ejemplo, el clic y la batería se mezclan después de los efectos. Apagar el amplificador devuelve la escucha al silencio. Comparar con la señal directa es una acción aparte.
2. **Cadena local.** Procesar entrada → ganancia → saturación opcional → ecualizador de tres bandas → compresor → volumen de salida → limitador. Usar nodos nativos de Web Audio para evitar una dependencia de procesamiento remoto. El modo limpio omite la saturación. El modo saturado emplea una curva suave y compensación de nivel. Aplicar rampas cortas a cambios de parámetros para evitar chasquidos.
3. **Controles para principiantes.** Iniciar silenciado. Valores de partida con ganancia unitaria, bandas planas, compresión apagada y volumen bajo al activar. Ofrecer graves, medios y agudos de −12 a +12 dB, ganancia de −12 a +18 dB, compresión y salida de 0 a 100 %. Mostrar valores y función de cada control. Restablecer vuelve al modo limpio y silencia la salida. Mantener ajustes solo en la sesión de conexión actual.
4. **Protección y respuesta.** Medir niveles de entrada y salida por separado. Ante recorte de entrada sugerir bajar la fuente. Ante sobrecarga de la cadena limitar picos, advertir y permitir reducir ganancia. Sugerir auriculares con cable antes de habilitar y pedir confirmación de uso de auriculares para monitorizar un micrófono. Ofrecer silencio inmediato desde cualquier vista del módulo. Al perder la conexión o esconder la pestaña cortar la salida, liberar los nodos y cancelar cualquier transición pendiente.
5. **Compatibilidad.** Si falla un nodo, mantener el silencio y ofrecer volver explícitamente a la escucha directa. Una entrada con retardo perceptible puede seguir sirviendo para análisis sin monitorización. El ajuste temporal del evaluador no reduce el retardo acústico.

## Risks / Trade-offs

- La realimentación acústica depende del dispositivo. Evitar activación automática, mostrar la fuente seleccionada y probar cambios de dispositivo y reconexiones con la salida silenciada.
- La latencia varía según el equipo. Comparar el retardo de escucha directa y procesada con el mismo cable y salida. Registrar tamaños de búfer cuando estén disponibles y evitar prometer una cifra universal.
- Verificar con señal sintética que se mantiene la rama limpia y que no se añade ganancia al alternar modos.

## Migration Plan

Publicar como opción de la conexión existente. Para revertir retirar el procesador, liberar sus nodos y conservar la escucha directa apagada por defecto. No hay migración de registros.
