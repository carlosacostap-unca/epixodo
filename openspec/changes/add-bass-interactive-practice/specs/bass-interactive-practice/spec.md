## Purpose

Practicar con tablatura sincronizada y recibir correcciones.

## ADDED Requirements

### Requirement: Práctica guiada por compás

La persona SHALL poder ensayar cualquier lección o fragmento a velocidad elegida, con ejemplo, cuenta previa, tablatura sincronizada y repetición, con o sin evaluación.

#### Scenario: Imitar el ejemplo

- **WHEN** se escucha el fragmento y luego se inicia un intento
- **THEN** tras cuatro pulsos aparece el primer ataque, se muestran los siguientes y el bajo de referencia queda silenciado por defecto

#### Scenario: Aprender sin entrada

- **WHEN** se practica sin conceder el permiso o con movimiento reducido
- **THEN** se ofrece guía sin calificación cuando falta entrada y una tablatura fija con cursor visible cuando se reduce el movimiento

#### Scenario: Intento interrumpido

- **WHEN** se pausa, cambia el fragmento o el tempo o se pierde la entrada durante una vuelta evaluada
- **THEN** se omite la vuelta incompleta del informe, se preservan el tiempo y el último intento completo y se vuelve a empezar con cuenta previa

### Requirement: Correcciones de altura y ritmo

La aplicación SHALL estimar el desfase con el clic, permitir repetir o corregir el ajuste y comparar los ataques calibrados con la secuencia esperada una sola vez por ataque.

#### Scenario: Calibración insuficiente

- **WHEN** hay menos de seis ataques consistentes en ocho pulsos, dispersión excesiva o un cambio de dispositivo
- **THEN** se pide recalibrar y quedan suspendidas la puntuación temporal y la general

#### Scenario: Nota correcta fuera de tiempo

- **WHEN** se toca Mi1 con 150 ms de atraso corregido en el primer pulso a 60 BPM
- **THEN** se reconoce la nota correcta y se indica el atraso sin contarlo como error de altura

#### Scenario: Nota distinta y repetición

- **WHEN** se espera Mi1 dos veces y se toca primero La1 y luego Mi1 a tiempo
- **THEN** se indican la nota esperada y la recibida en el primer ataque y se reconoce el segundo de forma independiente

#### Scenario: Silencios y omisiones

- **WHEN** con grabación deshabilitada y entrada fiable, se deja sonar Mi en el segundo pulso de la primera lección y se omite el tercero
- **THEN** se distinguen el silencio incumplido y el ataque omitido y no se contabiliza dos veces el mismo ataque

### Requirement: Informe comprensible y opcional

El módulo SHALL explicar notas correctas, ritmo, silencios, continuidad, cobertura y resultado general tras una vuelta, proponer qué repetir y permitir adjuntar un resumen al guardar una sesión.

#### Scenario: Vuelta completa

- **WHEN** se ejecutan correctamente los dos Mi y ambos silencios de la primera lección con retardo calibrado
- **THEN** se muestra el 100 % en las métricas aplicables y se conserva la elección manual de «Lo logré», «Necesito repasar» o «Sin evaluar»

#### Scenario: Datos parciales

- **WHEN** hay menos del 80 % de columnas evaluables o un ejercicio sin silencios
- **THEN** una cobertura insuficiente impide emitir la calificación global y una métrica sin denominador figura como «Sin datos»

#### Scenario: Ejercicio a repetir

- **WHEN** la primera equivocación fiable llega en el segundo compás
- **THEN** se explica la corrección y se puede repetir ese compás sin iniciar otro reloj de práctica

#### Scenario: Guardar con reintento

- **WHEN** se adjunta un informe, se pierde la respuesta y se repite el mismo guardado
- **THEN** se conserva una única sesión privada con el mismo informe y tiempo, visible en el historial del titular sin audio ni señal detallada

#### Scenario: Compatibilidad y privacidad

- **WHEN** se abre una sesión anterior, se guarda sin informe o se consultan Hoy y otra cuenta
- **THEN** las sesiones sin informe siguen siendo válidas y el resumen de Hoy y otras cuentas no exponen el informe

#### Scenario: Informe inválido

- **WHEN** se intenta guardar un informe con conteos imposibles, tramo inexistente, datos adicionales o una clave ya confirmada con valores distintos
- **THEN** se rechaza la operación sin modificar los logros ni duplicar el tiempo
