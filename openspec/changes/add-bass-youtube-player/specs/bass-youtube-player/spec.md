## Purpose

Ensayar en Bajo con un video de YouTube elegido por la persona y una entrada instrumental independiente.

## ADDED Requirements

### Requirement: Apertura voluntaria de un video

Bajo SHALL informar del contacto con YouTube y cargar el reproductor oficial únicamente tras una acción explícita sobre un enlace HTTPS de video válido.

#### Scenario: Enlace compartido

- **WHEN** se pega un enlace de youtube.com/watch o youtu.be con parámetros de seguimiento
- **THEN** se puede revisar la referencia sin solicitudes a YouTube y al confirmar se prepara solo ese video, sin reproducción automática

#### Scenario: Referencia inválida

- **WHEN** se pega HTML, una lista sin video o un dominio que imita a YouTube
- **THEN** se explica qué enlace utilizar y se conserva el video anterior sin abrir la dirección recibida

### Requirement: Reproducción visible

El reproductor SHALL permanecer visible con sus controles, enlaces, atribución y anuncios intactos. Epixodo SHALL comunicar a las vistas de Bajo el estado, la posición y la velocidad efectivos de la referencia activa.

#### Scenario: Controles propios del video

- **WHEN** la persona reproduce, pausa, adelanta y reanuda mediante el reproductor
- **THEN** la posición disponible para la guía refleja el nuevo instante y distingue reproducción, pausa, espera y fin

#### Scenario: Velocidad limitada

- **WHEN** el video admite solo velocidad normal o rechaza un cambio
- **THEN** se mantiene la velocidad efectiva y se evita ofrecer como activa una opción rechazada

#### Scenario: Espacio insuficiente

- **WHEN** la ventana impide mostrar el reproductor con sus controles accesibles y el tamaño mínimo
- **THEN** se pausa el video y se indica cómo recuperar la vista sin superponer controles

### Requirement: Recuperación ante fallos

Bajo SHALL permitir reintentar, sustituir el enlace o regresar a la práctica local cuando falle la carga o la reproducción.

#### Scenario: Inserción prohibida

- **WHEN** el autor restringe la inserción o el video es privado
- **THEN** se informa de la indisponibilidad y se ofrece otra referencia sin intentar extraer el audio

#### Scenario: Respuesta tardía

- **WHEN** se sustituye un video durante un fallo de red y llega una respuesta del anterior
- **THEN** el nuevo estado se conserva y nunca suenan dos videos

### Requirement: Separación de fuentes y salida

Bajo SHALL mantener el video fuera de la cadena de entrada, efectos y grabación, pausar otras referencias musicales y evitar reproducción oculta.

#### Scenario: Bajo con auriculares

- **WHEN** se reproduce el video con la escucha de la entrada USB activada
- **THEN** se conserva el ajuste del amplificador para el instrumento y ningún componente del video se captura, descarga o procesa

#### Scenario: Interrupción

- **WHEN** se oculta la pestaña o se deja de mostrar el reproductor
- **THEN** el video se detiene y volver a la vista requiere una nueva acción para reproducir

#### Scenario: Salir de la cuenta

- **WHEN** se abandona Bajo o cambia la cuenta
- **THEN** se libera el reproductor y se descartan referencias y eventos pendientes de la sesión
