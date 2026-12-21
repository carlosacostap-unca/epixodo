## Purpose

Acompañar un video con acordes y posiciones para bajo de cuatro cuerdas, incluso sin conectar un instrumento.

## ADDED Requirements

### Requirement: Guía legible y asociada

Bajo SHALL presentar fuera del reproductor una guía identificada como propia de Epixodo, asociada al video confirmado, con sección, acorde actual y próximo, nota, cuerda y traste, sin exigir micrófono.

#### Scenario: Cambio sencillo

- **WHEN** se sigue Em entre los segundos 4 y 8 y C entre 8 y 12
- **THEN** antes del cambio se ve Mi menor, Mi en cuarta cuerda al aire y C como siguiente, y a los 8 segundos se indica Do en tercera cuerda, traste 3

#### Scenario: Silencio y tramo desconocido

- **WHEN** un silencio escrito precede a un hueco sin marcar
- **THEN** se pide apagar las cuerdas durante el silencio y se indica que falta guía en el hueco, sin prolongar la nota previa

#### Scenario: Guía equivocada

- **WHEN** la referencia falta o corresponde a otro video
- **THEN** se ofrece elegir o revisar una guía antes de activar la sincronización y se permite ver el video por separado

### Requirement: Seguimiento temporal

La tablatura SHALL seguir la posición de reproducción, respetar los cambios de estado y permitir ajustar y restablecer el desfase visual sin editar la guía.

#### Scenario: Pausa, espera y salto

- **WHEN** el video se detiene por carga o pausa y luego salta al segundo 45
- **THEN** la guía deja de avanzar, se ubica en el nuevo segmento al recuperar posición fiable y omite los eventos saltados

#### Scenario: Velocidad reducida

- **WHEN** se reproduce a la mitad de velocidad y se vuelve a velocidad normal
- **THEN** el cambio del segundo 8 sigue ligado al segundo 8 del video sin acumular atraso

#### Scenario: Ajuste visual

- **WHEN** se adelanta la vista 150 ms y luego se restablece
- **THEN** el indicador se anticipa y vuelve al tiempo de referencia sin modificar la calibración del bajo ni los tiempos guardados

### Requirement: Ensayo de un fragmento

La persona SHALL poder seleccionar una sección o límites A y B, repetirla, salir del bucle y retomar la canción sin iniciar otro acompañamiento.

#### Scenario: Segunda vuelta

- **WHEN** se alcanza B y el reproductor regresa un poco antes de A
- **THEN** se espera hasta A para iniciar los objetivos de la nueva vuelta sin duplicarlos y se puede desactivar la repetición

#### Scenario: Límites inválidos

- **WHEN** B es menor o igual que A o la búsqueda falla repetidamente
- **THEN** se informa del problema y se evita encadenar saltos indefinidos

### Requirement: Accesibilidad y salida

Bajo SHALL ofrecer tablatura animada y alternativa fija, manejo por teclado e indicaciones textuales, sin interferir con la escucha del bajo ni sumar minutos al curso.

#### Scenario: Movimiento reducido

- **WHEN** se practica a 375 px de ancho con movimiento reducido y auriculares
- **THEN** se ven el reproductor y la guía fija sin solaparse, se puede operar el tramo con teclado y la entrada conserva su ajuste

#### Scenario: Cerrar el ensayo

- **WHEN** se sale durante una repetición
- **THEN** cesan los saltos, el video y las actualizaciones de la guía sin iniciar ejercicios ni reanudar la rutina
