## Purpose

Registrar el tiempo de práctica y los logros musicales como medidas independientes y privadas.

## ADDED Requirements

### Requirement: Rutina diaria de treinta minutos

El módulo SHALL guiar en orden preparación de 5 minutos, técnica de 10, ritmo de 5 y aplicación de 10, mostrando el ejercicio, el tiempo restante del bloque y el avance diario. Solo se computan los segundos activos.

#### Scenario: Recorrer la rutina

- **WHEN** se inicia una lección sin práctica previa ese día y se acumulan 5, 15, 20 y 30 minutos activos
- **THEN** se pasa respectivamente a técnica, ritmo, aplicación y cierre con opción de guardar
- **AND** el reloj y el audio se detienen al terminar el ciclo

#### Scenario: Interrumpir y recargar

- **WHEN** se practican 7 minutos, se pausa u oculta la pestaña durante 3 minutos y se recarga en la misma pestaña
- **THEN** la misma cuenta puede recuperar el borrador en pausa con 8 minutos de técnica pendientes
- **AND** descartar el borrador lo elimina sin crear una sesión

#### Scenario: Dividir el tiempo del día

- **WHEN** se guardan 12 minutos y se vuelve a practicar esa lección el mismo día desde otro dispositivo
- **THEN** se ofrecen los 3 minutos restantes de técnica, 5 de ritmo y 10 de aplicación
- **AND** al guardarlos se alcanza la meta diaria de 30 minutos sin duplicar los primeros 12

#### Scenario: Cambiar de lección y de fecha

- **WHEN** se guardan 12 minutos de una lección y 18 de otra en la misma fecha local
- **THEN** se alcanza la meta y cada lección conserva su posición propia dentro de la rutina del día
- **AND** al día siguiente el contador diario y los bloques comienzan desde cero y se conserva el historial

#### Scenario: Cruzar medianoche o superar la meta

- **WHEN** se guardan 5 minutos adicionales de una sesión iniciada antes de medianoche con la meta ya cumplida
- **THEN** se suman a la fecha local de inicio indicada al guardar y el historial conserva el tiempo real aunque exceda los 30 minutos

### Requirement: Autoevaluación y recomendación

El módulo SHALL permitir guardar una práctica parcial o completa con tiempo activo positivo, último tempo elegido, comentario opcional y resultado «Lo logré», «Necesito repasar» o «Sin evaluar». La recomendación debe poder cambiarse manualmente.

#### Scenario: Completar el tiempo sin completar la lección

- **WHEN** la persona alcanza los 30 minutos y marca «Necesito repasar»
- **THEN** ve la meta diaria cumplida y la misma lección recomendada sin sumar un logro
- **AND** puede elegir otra lección o repetir la que se recomienda

#### Scenario: Registrar un logro y volver a practicar

- **WHEN** se guarda «Lo logré» en la primera lección y se repite el logro en otra sesión
- **THEN** figura una de doce lecciones logradas y se recomienda la segunda
- **AND** un repaso posterior o una práctica sin evaluar conservan el logro

#### Scenario: Terminar el recorrido

- **WHEN** se registra el último de doce logros distintos
- **THEN** se muestra el recorrido completado y se ofrece volver a practicar cualquiera de las doce lecciones

### Requirement: Historial privado y guardado recuperable

La aplicación SHALL conservar sesiones por titular en PocketBase, mostrar por fecha lección, duración, tempo, resultado y notas y calcular el acumulado sobre todo el historial confirmado. Cada guardado solo debe contabilizarse una vez.

#### Scenario: Reintentar tras una interrupción

- **WHEN** se pierde la respuesta de un guardado y la persona vuelve a intentarlo
- **THEN** el borrador permanece disponible hasta confirmar el guardado y el historial muestra una sola sesión
- **AND** reutilizar la misma clave con datos distintos produce un conflicto sin reemplazar el registro

#### Scenario: Consultar varias páginas

- **WHEN** la persona vuelve a iniciar sesión y tiene más prácticas de las que caben en la primera página
- **THEN** puede consultar las prácticas anteriores y los totales incluyen los registros de todas las páginas

#### Scenario: Impedir acceso entre cuentas

- **WHEN** una cuenta intenta consultar o guardar sesiones de otro titular
- **THEN** el servidor impide acceder a datos ajenos y conserva los registros originales
- **AND** al cerrar sesión se limpia el borrador y la siguiente cuenta no ve el resumen ni las notas previas

#### Scenario: Rechazar datos inválidos

- **WHEN** se intenta guardar una sesión sin tiempo activo, con una fecha imposible, lección desconocida, duración que excede el ciclo restante, tempo inválido o comentario de más de 1.000 caracteres
- **THEN** se rechaza el guardado sin modificar los totales y se indica qué corregir
