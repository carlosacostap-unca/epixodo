## Context

La tablatura móvil actual lee el reloj del reproductor de ejercicios. La guía usa tiempos explícitos y el reproductor de video puede detenerse, saltar o cambiar de velocidad sin intervención de Epixodo. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-youtube-play-along/spec.md).

## Goals / Non-Goals

- **Objetivo.** Usar una única referencia temporal para la vista y separar objetivos musicales, presentación y escucha.
- **Fuera de alcance.** Reproducir otra pista sobre el video, acceder a sus muestras o garantizar búsquedas de precisión de estudio.

## Decisions

1. **Lectura de la guía.** Confirmar coincidencia entre el identificador aportado y la referencia activa. Buscar el segmento por sus límites [inicio, fin) y anticipar el siguiente. Transformar cada acorde en una fundamental y cada silencio en una orden de apagar. Elegir la posición más grave entre trastes 0–4 de Mi, La, Re y Sol. Compartir el modelo de objetivos con los futuros arreglos sin inventar un tempo fijo.

2. **Sincronización.** Tomar muestras de la posición durante reproducción cada 100 ms y al recibir cambios. Interpolar para dibujar con reloj monotónico y velocidad efectiva durante un máximo de 200 ms. Corregir en cada lectura, congelar en espera y restablecer al detectar salto o pérdida de continuidad. En simulación estable exigir un error visual de hasta 100 ms. Usar el tiempo observado para ubicar la vista, sin construir estadísticas del video. Un adelanto visual positivo se suma solo al cursor, ajustable entre −1000 y +1000 ms.

3. **Bucle y sección.** Validar A < B dentro del tramo disponible. Al alcanzar B emitir una sola búsqueda a A y esperar confirmación. La [API de reproducción](https://developers.google.com/youtube/iframe_api_reference#seekTo) puede aterrizar antes del punto. Descartar la preparación anterior a A y marcar incompleta una vuelta que perdió su inicio. Cancelar si no se confirma en cinco segundos, ante salida o salto manual fuera del tramo. Respetar los controles y anuncios en todo momento.

4. **Vista independiente.** Extraer de `tablature.tsx` la presentación compartible de cuatro cuerdas y nombres accesibles. Dibujar en un panel separado identificado como guía de Epixodo, sin cubrir ni reemplazar el iframe. Con movimiento reducido usar posiciones fijas y actualizar lectores de pantalla solo al cambiar de objetivo. Mantener control por teclado y desplazamiento accesible. Cancelar animación y suscripciones al desmontar.

## Risks / Trade-offs

- Pérdida de sincronía por interrupciones → suspender el seguimiento si el tiempo deja de ser fiable y permitir realinear manualmente.
- Pantalla pequeña → apilar video y guía compacta y detener el ensayo si el reproductor deja de ser visible.

## Migration Plan

Activar tras el reproductor y el editor. Revertir a la vista del video y al editor independiente. Sin escrituras de rutina ni migraciones.
