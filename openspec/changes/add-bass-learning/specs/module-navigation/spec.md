## ADDED Requirements

### Requirement: Acceso al módulo Bajo

Epixodo SHALL ofrecer Bajo en Inicio y en el selector común para las cuentas con Espacio personal habilitado, con ícono, descripción y destino estable `/bajo`.

#### Scenario: Entrar y volver

- **WHEN** una persona autorizada abre Bajo en móvil o escritorio, recarga, pasa a otro módulo y vuelve con el historial
- **THEN** la ruta vuelve a mostrar Bajo con su progreso guardado y permite regresar a Inicio

#### Scenario: Acceso restringido

- **WHEN** se abre `/bajo` sin sesión o desde una cuenta sin Espacio personal
- **THEN** se vuelve a Inicio sin mostrar datos de práctica y el acceso permanece oculto hasta tener autorización
- **AND** la API rechaza las lecturas y escrituras sin sesión con 401 y sin permiso con 403

### Requirement: Práctica de bajo en Hoy

Hoy SHALL mostrar un resumen de Bajo solo a titulares autorizados con al menos una sesión guardada, con avance sobre 30 minutos, recomendación y enlace al módulo. El resumen debe omitir las notas personales y evitar crear tareas o recordatorios.

#### Scenario: Primer uso y práctica pendiente

- **WHEN** la persona visita Bajo por primera vez sin guardar una sesión
- **THEN** Hoy conserva sus secciones habituales sin agregar la práctica
- **AND** tras guardar 12 minutos y volver a Hoy se muestran 12 de 30 minutos y un enlace para continuar

#### Scenario: Objetivo cumplido

- **WHEN** el tiempo confirmado del día alcanza o supera 30 minutos
- **THEN** Hoy identifica la meta cumplida, conserva el acceso al módulo y al día siguiente vuelve a mostrar la meta pendiente

#### Scenario: Resumen no disponible

- **WHEN** falla la consulta del resumen de Bajo
- **THEN** las demás secciones de Hoy permanecen utilizables y no se presenta un progreso ficticio
