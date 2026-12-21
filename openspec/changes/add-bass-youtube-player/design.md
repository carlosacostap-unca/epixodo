## Context

El estudio de Bajo se monta en el cliente por titular. El reproductor interno controla una secuencia local, mientras que un video externo puede cambiar de posición o dejar de estar disponible desde sus propios controles. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-youtube-player/spec.md).

## Goals / Non-Goals

- **Objetivo.** Aislar la dependencia externa y proporcionar un estado observable y descartable por sesión.
- **Fuera de alcance.** Búsqueda, listas, transmisiones en vivo, autenticación de Google y acceso al flujo audiovisual.

## Decisions

1. **Entrada acotada.** Aceptar direcciones HTTPS de youtube.com/watch (también www y m), youtu.be y youtube.com/shorts con un único identificador válido. Comparar el host completo, rechazar credenciales, puertos no estándar e identificadores ambiguos. Construir el reproductor desde el identificador para evitar insertar HTML o seguir redirecciones. Ignorar listas, marcas temporales y rastreo del enlace.

2. **Carga a demanda.** Dentro de `studio.tsx`, ofrecer una vista de práctica libre. Antes de conectar, explicar el intercambio con YouTube y enlazar términos y privacidad. Cargar una sola vez la [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference), con origen real de Epixodo, identificador del cliente mediante Referer conforme a la plataforma y reproducción en línea. Pasar `videoId` al constructor con reproducción automática desactivada para que el primer clic ya tenga una referencia válida. Usar el reproductor oficial en lugar de un reproductor de audio propio.

3. **Estado de la sesión.** Un adaptador publica identificador de sesión, referencia elegida, estado, posición en segundos, velocidad efectiva y disponibilidad de búsqueda. Leer posición mientras reproduce y confirmar tras pausa, salto o cambio de velocidad. Aceptar solo tasas ofrecidas y comprobar la aplicada. Un identificador de generación invalida eventos antiguos. Mantener estas lecturas en memoria, sin telemetría ni persistencia de datos de la API.

4. **Convivencia.** Pausar la rutina y la referencia local antes de iniciar el video. Resolver primero una grabación activa con sus controles habituales. Mantener independiente el monitor del bajo, sin redirigir el iframe al grafo de audio. Garantizar al menos 200 × 200 px y espacio suficiente para los controles. Pausar al ocultar el documento o perder la vista del video. Destruir la instancia, cancelar suscripciones y borrar la referencia al salir.

## Risks / Trade-offs

- Restricción de inserción, red o identificación del cliente → distinguir errores 100, 101/150 y 153, script bloqueado y tiempo de espera. Ofrecer reintento explícito o práctica local.
- Cambios de plataforma → verificar las [políticas de YouTube](https://developers.google.com/youtube/terms/developer-policies) y los [requisitos mínimos](https://developers.google.com/youtube/terms/required-minimum-functionality) antes del lanzamiento. Mantener libres controles, anuncios y enlaces.

## Migration Plan

Publicar la vista opcional en Bajo tras probar un video con inserción permitida. Para revertir, cerrar instancias y desactivar la entrada y el cargador. Sin cambios de esquema.
