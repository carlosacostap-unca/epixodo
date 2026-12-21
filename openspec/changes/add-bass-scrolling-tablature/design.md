# Leer la tablatura en movimiento

## Context

En app/modules/bass, sequence.ts produce eventos con pulso y duración. audio.ts programa el sonido y coach.ts evalúa la vuelta al terminar. El cursor actual sigue eventos discretos. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-scrolling-tablature/spec.md).

## Goals / Non-Goals

- **Objetivo.** Compartir transporte, evaluación y sesión entre las dos presentaciones, incluso al perder fotogramas.
- **Fuera de alcance.** Crear otro reproductor, puntuar posiciones sin señal o copiar la interfaz de un juego.

## Decisions

1. **Tiempo musical.** Exponer desde el transporte el instante actual, evento, vuelta, duración y siguiente inicio programado. Dibujar la distancia a la línea según el tiempo restante y la escala de pulsos. Usar el reloj de audio o el visual de respaldo. Acumular desplazamientos por fotograma produciría deriva. La cuenta previa se repite en cada intento evaluado, una sola vez por bucle continuo de ejemplo.

2. **Vista.** Renderizar únicamente la ventana visible y el próximo compás, con Sol arriba, Mi abajo, números de traste, pausas, pulsos y una leyenda. Actualizar la transformación con requestAnimationFrame. En movimiento reducido mantener columnas quietas y paginar por compás. Ofrecer una vista ampliada interna si falla la pantalla completa. Conservar controles de pausa, Silenciar y salida dentro del elemento ampliado.

3. **Devolución.** Compartir el emparejamiento de evaluation.ts con una vista provisional tras cerrar la ventana de cada ataque. Identificar por intento, vuelta, compás y columna. Reconciliar al final con evaluate. Una lectura incierta corta la racha fiable sin sumar un error. Sin calibración omitir el juicio temporal.

4. **Repaso voluntario.** Al terminar una vuelta completa calibrada con cobertura de al menos 80 %, elegir el primer compás con error fiable. Separar el objetivo original del ensayo. Bajar 5 BPM por vuelta fallida, mínimo 40 BPM efectivos. Tras dos vueltas perfectas subir 5 hasta el objetivo. Para respetar los tempos válidos de practice_report, usar entrenamiento adaptativo solo a velocidad 100 % y dejar las velocidades reducidas para repaso a tempo fijo. Conservar el último informe del tramo original hasta elegir otro. Cancelar al pausar, cambiar de fuente, lección o bloque.

## Risks / Trade-offs

- Una transición visual puede llegar tarde. Probar fotogramas omitidos, vuelta y cambio de tempo con un reloj controlado.
- Un bucle automático puede frustrar. Limitar la serie a cinco repeticiones con salida manual inmediata y sin persistir la preferencia.

## Migration Plan

Activar como opción junto a la vista fija. Para revertir, retirar el selector, cancelar animaciones y conservar la guía y los informes actuales.
