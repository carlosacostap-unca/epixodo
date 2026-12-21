## Purpose

Anticipar las posiciones de las cuatro cuerdas mientras se sigue la música y corregir un compás sin perder la referencia del pulso.

## ADDED Requirements

### Requirement: Lectura continua

La persona SHALL poder alternar entre la tablatura fija y una vista en movimiento sincronizada con la cuenta previa, el ejemplo y el intento, con las cuatro cuerdas identificadas y una línea de ejecución fija.

#### Scenario: Primer pulso

- **WHEN** se ensaya Mi al aire, silencio, La al aire y silencio a 60 BPM con cuenta previa
- **THEN** tras cuatro pulsos el 0 de Mi cruza la línea, luego el silencio y un segundo después el 0 de La, visibles con anticipación

#### Scenario: Subdivisiones y bucles

- **WHEN** se repite un compás de ocho corcheas a 60 BPM
- **THEN** las posiciones cruzan la línea cada medio segundo y el primer evento de cada vuelta ocurre cuatro segundos después del anterior comienzo sin duplicar el último ataque

#### Scenario: Cambio de vista

- **WHEN** se alterna de vista durante una vuelta o cambia la velocidad de reproducción
- **THEN** se conserva la posición musical, se ajusta el espaciado temporal al tempo efectivo y no se agrega un segundo reloj

### Requirement: Corrección visible y repaso opcional

El módulo SHALL diferenciar mediante símbolos, texto y color los aciertos, errores y resultados indeterminados, mostrar la racha de aciertos fiables y permitir repetir automáticamente un compás difícil a velocidad adaptada.

#### Scenario: Una nota tardía

- **WHEN** una nota es correcta en altura pero tardía con ritmo calibrado
- **THEN** la devolución distingue el atraso de una nota equivocada y coincide con el informe al finalizar

#### Scenario: Repetir sin cambiar el intento

- **WHEN** una vuelta completa a 80 BPM tiene un error fiable en el compás 2 y se habilitó el repaso automático
- **THEN** se ofrece detener el repaso y se inicia solo ese compás con nueva cuenta a 75 BPM, conservando el informe anterior disponible

#### Scenario: Recuperar la velocidad

- **WHEN** se completan dos vueltas perfectas consecutivas de ese compás a 75 BPM
- **THEN** se vuelve al tempo objetivo de 80 BPM sin superarlo y se ofrece retomar el fragmento original

#### Scenario: Señal incierta

- **WHEN** falta entrada o queda una posición sin lectura
- **THEN** la guía sin entrada no puntúa y una lectura incierta no se marca como error ni dispara ajustes de tempo

### Requirement: Vista de ensayo accesible

La vista SHALL permitir ampliar, entrar y salir de pantalla completa, pausar y silenciar con teclado o toque. Respetará la preferencia de movimiento reducido.

#### Scenario: Pantalla pequeña

- **WHEN** el navegador rechaza pantalla completa o la persona pulsa Escape
- **THEN** permanece una vista utilizable dentro de Bajo con pausa, silencio y foco recuperable

#### Scenario: Movimiento reducido e interrupciones

- **WHEN** está activo el movimiento reducido y se oculta la pestaña a mitad de un intento
- **THEN** se usa una guía fija con cursor y texto, se detiene la reproducción y no se puntúa ni reinicia automáticamente la vuelta incompleta
