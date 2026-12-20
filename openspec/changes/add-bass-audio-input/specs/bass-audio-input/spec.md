## Purpose

Conectar el bajo por USB o micrófono.

## ADDED Requirements

### Requirement: Conexión voluntaria y selección de fuente

Epixodo SHALL solicitar solo audio por una acción expresa en Bajo y permitir elegir una entrada USB o micrófono que el navegador exponga.

#### Scenario: Practicar sin conectar

- **WHEN** se abre Bajo y se usa el metrónomo o el reproductor
- **THEN** no aparece una solicitud de acceso a dispositivos

#### Scenario: Elegir el cable

- **WHEN** el navegador ofrece el adaptador Rocksmith, una interfaz y el micrófono y la persona elige el adaptador
- **THEN** se identifica la fuente activa, el medidor responde al bajo y no se mantiene abierta ninguna entrada de exploración

#### Scenario: Permiso o fuente no disponibles

- **WHEN** se deniega el permiso, falta un contexto seguro o el dispositivo está ocupado o ausente
- **THEN** se muestra la causa disponible y una acción de recuperación sin bloquear la práctica manual ni activar otra entrada

### Requirement: Calibración y escucha limpia

El módulo SHALL mostrar nivel y guiar una prueba de ruido y pulsaciones, con escucha directa opcional apagada al conectar.

#### Scenario: Nivel insuficiente o excesivo

- **WHEN** el usuario guarda silencio y toca Mi varias veces con una señal débil, ruidosa o recortada
- **THEN** se diferencia el problema y se explica qué ajustar antes de repetir la medición

#### Scenario: Entrada preparada

- **WHEN** la prueba distingue los ataques sobre el ruido sin saturación
- **THEN** la fuente queda lista para análisis y no suena por los altavoces hasta activar la escucha

#### Scenario: Escuchar y silenciar

- **WHEN** se confirma el uso de auriculares para micrófono, se activa la escucha y luego se silencia
- **THEN** se oye una sola señal directa y el medidor sigue respondiendo después de silenciarla

### Requirement: Privacidad y finalización

La captura SHALL indicar visiblemente cuándo está activa y procesarse localmente sin grabación, transmisión ni persistencia del sonido o los identificadores de entrada.

#### Scenario: Desconexión física

- **WHEN** se retira el cable durante la práctica
- **THEN** se detienen captura y escucha, se informa de la pérdida y el micrófono no toma su lugar

#### Scenario: Cambio de dispositivo

- **WHEN** se cambia de USB a micrófono mientras hay un permiso pendiente
- **THEN** se liberan las pistas anteriores y tardías y la nueva fuente requiere calibración con escucha apagada

#### Scenario: Salir de la captura

- **WHEN** se desconecta, se pausa la práctica, se oculta la pestaña, se abandona Bajo, se cierra sesión o se revoca el permiso
- **THEN** se detienen las pistas y el análisis, queda silenciada la salida del instrumento y volver exige una acción nueva

#### Scenario: Comprobar la privacidad

- **WHEN** se revisan las solicitudes de red y almacenamiento tras practicar
- **THEN** no contienen audio, niveles, nombres ni identificadores de los dispositivos
