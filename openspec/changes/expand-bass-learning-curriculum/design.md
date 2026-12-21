# Ampliar el curso a cien lecciones

## Context

course.ts contiene cuatro unidades de tres lecciones. Studio usa cortes de tres y un total de doce. La API y los borradores resuelven una lección por identificador y versión. El historial debe seguir siendo legible. Véanse la [propuesta](proposal.md) y los [escenarios](specs/bass-learning-curriculum/spec.md).

## Goals / Non-Goals

- **Objetivo.** Mantener el nivel inicial completo y extender el mismo catálogo tipado que validan el cliente y el servidor.
- **Fuera de alcance.** Exigir una compra, equipo adicional, repertorio importado o detección automática de una técnica de mano.

## Decisions

1. **Catálogo explícito.** Conservar en el nivel 1 las cuatro unidades, los doce IDs, versiones, patrones y orden existentes. Definir niveles con listas de unidades y lecciones, títulos y prerrequisitos sugeridos. Calcular totales y siguiente pendiente desde esas listas. Mostrar cierre del nivel inicial y ofrecer el siguiente sin bloquear práctica libre. Duplicar el catálogo en base de datos complicaría la validación de versiones.

2. **Distribución de las 88 lecciones nuevas.** Cada nivel termina con una aplicación musical original que combina destrezas anteriores.

| Nivel | Nuevas | Contenido y meta de cierre |
| --- | ---: | --- |
| 2. Fundamentos | 10 | Alternancia, digitación, apagado y cruces limpios |
| 3. Ritmo | 10 | Negras, corcheas, semicorcheas y síncopas sobre cuatro pulsos |
| 4. Diapasón | 10 | Encontrar y nombrar notas y octavas hasta el traste 12 |
| 5. Teoría | 10 | Escalas, intervalos, tonalidad y construcción de acordes |
| 6. Acompañamiento | 10 | Tónica, quinta, octava y arpegios en una progresión |
| 7. Estilos | 10 | Dos estudios por estilo de rock, blues, pop, funk y reggae |
| 8. Técnicas | 10 | Deslizamientos, ligados ascendentes y descendentes, slap y control de ruido |
| 9. Improvisación | 10 | Variación, pregunta y respuesta, creación de una línea |
| 10. Interpretación | 8 | Ensayo por partes, transiciones, dos piezas originales y cierre |

3. **Ritmo y articulación.** Adaptar los patrones anteriores sin cambiar sus posiciones. Admitir duraciones explícitas en unidades de semicorchea con suma 16 por compás de 4/4. Diferenciar prolongación, silencio y ataque. Hacer que ejemplo, guía e informe deriven de la misma secuencia. Usar demostración sonora y criterio manual en improvisación, articulaciones y velocidades que excedan la fiabilidad medida del detector.

4. **Compatibilidad.** Resolver catálogo histórico por ID y versión para validar informes y mostrar sesiones. Mantener identificadores de hasta 80 caracteres. Conservar la rutina y el cálculo diario. Actualizar Hoy, autoevaluación y sugerencias sin asumir que 12 es el final global. Validar cada lección con una ficha editorial y prueba de ejecución.

## Risks / Trade-offs

- Un nivel largo puede esconder el próximo paso. Mostrar nivel actual y siguiente ejercicio, con índice plegable.
- Una ampliación futura podría reinterpretar sesiones. Congelar versiones publicadas y probar borradores e informes iniciales.

## Migration Plan

Publicar primero el lector de versiones y después habilitar niveles en orden hasta 100. Si se retira un nivel, ocultarlo para nuevos inicios y mantener el catálogo para historial y guardados pendientes.
