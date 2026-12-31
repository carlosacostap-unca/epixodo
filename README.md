This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Inglés

Abrí **Inicio → Inglés** (`/ingles`) con acceso a Espacio personal. En
**Lecciones** podés explorar los niveles A1 a C2. A1 es el curso activo y
A2 a C2 muestran sus objetivos como vista previa. El programa de inglés
americano A1 reúne 30 lecciones en diez bloques de tres. Vas a practicar
presentaciones, datos personales, familia, casa, rutinas, comida, ciudad,
compras, tiempo libre y viajes. Podés elegir el orden o seguir la primera actividad pendiente.
**Escena** permite explorar vocabulario con audio, escuchar el diálogo línea
por línea y ver su traducción.
**Gramática** explica la regla, cómo armar la frase y qué errores evitar.
**Frases y slang** muestra expresiones cotidianas y cuándo conviene usarlas.
Los dos ejercicios de cada lección se pueden repetir y se guardan en
`progress.studied` en PocketBase. Al final podés probar una variante con la IA.

Cada bloque se completa al resolver los dos ejercicios de teoría y las cuatro
respuestas de cada lección, más las tres actividades de **Cierre**. La lectura
tiene corrección automática. En escritura y expresión oral marcás tu propia
evaluación. Solo se guarda la marca de finalización, sin texto ni audio del cierre.
Es un indicador de avance del curso y no otorga una certificación.

En **Lecciones → Libro de gramática** podés elegir entre 17 temas o continuar
con el primero pendiente. Podés escuchar los ejemplos a dos velocidades,
elegir una opción, ordenar una oración y escribir una respuesta. El libro
pausa el reloj diario y guarda sus 51 ejercicios aparte del avance de los
bloques. Las respuestas escritas se comparan con variantes previstas. Solo
se sincronizan las marcas de acierto. El servidor conserva la lectura de los
registros anteriores y comprime el progreso grande en el campo JSON existente.

En **Lecciones → Examen integral A1** podés rendir sin completar antes el
programa. El reloj de la práctica diaria queda en pausa. Hay dos versiones
que se alternan al repetir. Cada una incluye cuatro preguntas de escucha,
cuatro de lectura y cuatro de gramática y vocabulario, un mensaje escrito y
una intervención oral de hasta 30 segundos. La escucha usa la voz del navegador.

Cada área vale 20 puntos. Las opciones correctas y los criterios cumplidos
valen 5 puntos cada uno. La meta interna es 70/100 con 10/20 como mínimo
en cada área. La devolución es orientativa y A2 sigue en vista previa.
Al enviar se usa el modelo de audio de OpenAI para evaluar el mensaje y
la grabación. Si el audio no resulta evaluable, se pide otra toma. El intento
en curso solo vive en la pantalla. Usá datos ficticios y evitá recargar.
El último resultado se guarda en `progress.exam` con fecha, versión, opciones
elegidas, criterios y consejos. No se guardan la grabación ni el mensaje en
PocketBase. Al generar un plan diario nuevo se incluyen los puntajes y los temas
por reforzar sin reemplazar un plan ya guardado para ese día.

En **Escucha**, cada diálogo combina preguntas de opción múltiple y frases para completar.
En **Solo audio**, pulsá **Escuchar** o **Más lento**. La reproducción usa
la síntesis de voz en inglés del navegador. También podés leer la frase
y ver su traducción. Al terminar, **Repasar errores** conserva los aciertos.

Pulsá **Empezar manos libres** o **Empezar práctica de hoy** para generar el plan de 15 minutos. El
servidor elige ejercicios a partir de las correcciones pendientes, los
resultados del curso y las evaluaciones orales. OpenAI prepara las consignas,
una expresión nueva, una escena y la evaluación. El pedido usa saldo de la API.
Si la generación falla, se ofrece un plan adaptado con material del curso.
La colección privada `english_daily_plans` conserva un plan por cuenta y fecha local.

La guía dedica 2 minutos a escuchar, 3 a practicar pronunciación, 7 a
conversar, 2 a repasar y 1 a evaluar lo aprendido.

En **Manos libres**, autorizá el micrófono y respondé en voz alta. GPT-Live
guía las cinco actividades por voz en una llamada que consume saldo de OpenAI.
Si tarda en abrir un tramo, el navegador puede leer la consigna con su propia voz.
Podés pedir «repetí», «más despacio» o «no entendí». Los cambios son automáticos
y los últimos 25 segundos se reservan para la devolución. Al completar el
tiempo diario, pausar u ocultar la pestaña, se apaga el micrófono. **Retomar
por voz** abre una nueva llamada en el tramo que corresponde al tiempo guardado.
Esperá la confirmación del resumen antes de salir. En PocketBase se guardan las
correcciones y los resultados orales que tengan una respuesta y una devolución
posterior del docente en el mismo tramo. El planificador los usa para la próxima clase.
Epixodo no guarda el audio ni los subtítulos completos.

En la guía en pantalla (**Empezar práctica de hoy**), al cambiar de paso el
reloj espera tu primera respuesta, grabación o llamada, o que pulses
**Continuar**. El micrófono se abre por acción tuya. Al terminar el tramo
de conversación se cierra la llamada y se prepara el resumen. También podés
conversar por turnos. Las respuestas de escucha, la frase seleccionada, los
resultados de voz y el resultado del cierre se guardan en `progress.guided`.
La siguiente sesión puede retomar el desafío si no lo resolviste.

**Práctica libre** y la guía comparten el reloj diario. El tiempo se pausa
al salir de la pantalla o cambiar de pestaña. Pulsá **Retomar práctica de
hoy** para continuar el tramo correspondiente. En **Hoy** aparece un acceso
después del primer guardado.

En **Conversación con IA → Por turnos**, pulsá **Hablar** y autorizá el micrófono en
HTTPS o localhost. Al detener o llegar a 30 segundos se envía la grabación
a OpenAI. **Cancelar** descarta la toma antes de enviarla. El servidor usa
la transcripción y hasta seis intercambios recientes para responder.
La voz de la respuesta depende del navegador. Podés corregir la transcripción
o participar por escrito. La sugerencia de vocabulario se basa en el texto de la frase.

En **Conversación con IA → En vivo**, elegí **Iniciar llamada** para practicar
sin pulsar un botón en cada turno. GPT-Live recibe y devuelve audio por WebRTC.
La clave se usa solo en el servidor al negociar la conexión. Los subtítulos son
aproximados y el contador estima tus intervenciones a partir de sus pausas.
Epixodo no guarda el audio ni los subtítulos completos. La llamada consume saldo de la API
y termina al pulsar **Finalizar llamada**, pausar la práctica, ocultar la
pestaña, salir de la actividad o llegar a nueve minutos de llamada.
Si tu red bloquea WebRTC, usá **Por turnos**.

En **Corrección en vivo**, **Equilibrada** viene seleccionada y ofrece consejos
breves de pronunciación, entonación o gramática mientras continúa la charla.
**Suave** interviene cuando cuesta entender el mensaje. **Intensiva** propone
repetir un fragmento cuando hay un error claro. Podés cambiar el modo durante
la llamada. La selección cambia cuando el servicio confirma la actualización.
Las correcciones orales son orientativas.

Al terminar una llamada con intervenciones del estudiante, una consulta adicional
a OpenAI analiza los subtítulos. En **Repaso → Historial de llamadas** se guardan
la fecha, la lección, los logros, un ejercicio sugerido y las correcciones
identificadas con su fragmento original aproximado, modelo y explicación.
El análisis busca observaciones explícitas del docente. Puede omitir alguna
corrección si los subtítulos están incompletos. No deduce sonidos del texto.
Esperá la confirmación del resumen antes de salir. Si falla, podés reintentar
mientras sigas en Inglés. El borrador de la llamada solo se mantiene en memoria.

Cada corrección se puede escuchar, grabar de nuevo y usar en una nueva situación.
El repaso sigue los mismos intervalos que las frases del curso. El tutor retoma
hasta dos dificultades de las ocho llamadas más recientes. **Progreso en tus
llamadas** muestra pronunciación, entonación, gramática, vocabulario y fluidez.
Por área se cuenta a lo sumo una observación por llamada. Una corrección pendiente
cuenta como apoyo hasta que la recordás sin ayuda. Los avances incluyen también
elogios concretos. El nivel automático se ajusta cuando hay evidencia repetida,
sin penalizar el silencio ni contar como acierto la ausencia de correcciones.

Al instalar o actualizar, ejecutá `npm run schema:english` con las credenciales
de servidor de PocketBase. La colección privada `english_live_calls` contiene
una ficha por cuenta y llamada, con fechas de repaso y resúmenes.
La colección privada `english_practice_days` contiene
una fila por cuenta y fecha local con segundos, cantidad de turnos de voz,
lección y resultados. El navegador conserva los cambios del progreso diario
pendientes hasta su confirmación.
Si todavía no hay registros en PocketBase, se importa el progreso local previo.

En **Pronunciación**, escuchá la frase, grabá tu versión y compará los
intentos. En **Conversación con IA** podés desactivar la evaluación oral.
Cuando está activa, el servidor envía la grabación a OpenAI para analizar
el sonido por separado de la transcripción. La devolución es orientativa.
Si la IA detecta ruido, silencio o una consigna diferente, el intento queda
sin calificar. Si falla el análisis, la conversación puede continuar.
Para comparar dos tomas de la misma frase, seleccioná la casilla antes
de volver a grabar. La última toma evaluada se mantiene en memoria hasta
que cambies de frase o salgas. Si activás la comparación, se envían ambas
grabaciones y se califica únicamente la nueva.

**Repaso** reúne frases de todas las lecciones. Los errores se pueden
repasar de inmediato. Los aciertos entran al día siguiente. Si necesitaste
ayuda, la frase vuelve mañana. Si la recordaste sin ayuda, los intervalos
son de 3, 7, 14 y hasta 30 días. **Probar en otra situación** abre una
escena distinta para practicar la misma intención. En **Hoy** podés ver
cuántas frases tenés pendientes. Las fechas y etapas se guardan en
`progress.reviews` dentro del registro diario existente.

En **Apoyo dentro de A1**, la opción **Automático** ajusta las pistas, la
velocidad de la voz y las preguntas del tutor sin cambiar el nivel del curso.
En **¿Por qué este ritmo?** podés ver el motivo. Podés elegir el apoyo
manualmente durante la visita. El campo existente `progress`
guarda hasta 16 resultados recientes entre respuestas y prácticas orales,
solo con identificador, lección, turno y categoría. La recomendación usa los
aciertos del curso y hasta seis resultados recientes de cada tipo.

Configurá `OPENAI_API_KEY` en el servidor. Podés elegir el modelo de respuestas
con `OPENAI_ENGLISH_MODEL`, el de voz en vivo con `OPENAI_ENGLISH_LIVE_MODEL`
(por defecto `gpt-live-1.2`), el de transcripción con
`OPENAI_ENGLISH_TRANSCRIPTION_MODEL` (por defecto `gpt-transcribe`) y el de
pronunciación con `OPENAI_ENGLISH_PRONUNCIATION_MODEL` (por defecto
`gpt-6.3-astra`). Este último debe admitir entradas de audio y respuestas
estructuradas en la API Responses. Cada evaluación consume una llamada adicional.
El contenido está en `app/modules/english/course.ts`. Ejecutá
`npm run test:english` para verificar el módulo sin llamar a servicios externos.

## Authentication and PocketBase

### Usuarios y agentes MCP

En un despliegue existente, aplicá el esquema con las credenciales de servidor de
PocketBase antes de publicar la aplicación. El correo opcional debe pertenecer a
una cuenta existente y le concede administración:

```sh
npm run schema:access -- persona@ejemplo.com
```

Las cuentas existentes conservan el acceso a sus módulos. Cada agente empieza
sin herramientas ni clave. En **Inicio → Usuarios y agentes**, quien administra
puede crear cuentas y asignar las áreas Espacio personal, Compañía y Cierre del
día. Espacio personal reúne los módulos que se sincronizan juntos. Al quitar un
área se quitan también las herramientas del agente que dependen de ella.

En **Acciones autorizadas para el agente MCP**, elegí por tipo de registro si el
agente puede consultar, crear, editar o eliminar. Hay 120 casillas con todas las
áreas habilitadas. Buscá por módulo o acción. Con una búsqueda activa, **Marcar
visibles** afecta solo las filas visibles del grupo. Los tres botones junto al
buscador siempre se aplican al catálogo completo disponible.
**Todas** respeta las áreas habilitadas. **Habilitar todas las áreas y acciones**
selecciona las tres áreas y todas las acciones. Revisá y pulsá **Guardar permisos**.

Para actualizar una instalación que ya tiene el módulo de usuarios, ejecutá
`npm run schema:access -- --tools-only` antes de publicar esta versión.
El comando amplía el catálogo de `agent_tools` y agrega el campo protegido
`agent_selection`. Las delegaciones anteriores conservan su alcance.

Cada titular puede limitar los permisos desde **Inicio → Mi agente MCP →
Acciones de mi agente**. En **Usuarios y agentes**, elegí la pestaña **Cuentas**
para administrar permisos o **Mi agente MCP** para modificar tu selección.
Quien administra puede agregar acciones para su propio agente en cualquiera de
sus áreas habilitadas desde **Mi agente MCP**, incluso en la vista de usuario.
Esto solo afecta su propio agente. Las demás cuentas eligen dentro de los
permisos asignados por administración.
**Solo lectura** marca las consultas autorizadas. **Ninguna** pausa el agente sin revocar su clave. Los cambios se
aplican al pulsar **Guardar acciones**. Hasta el primer guardado se usan todos
los permisos autorizados. Después, solo se habilitan las acciones que coinciden
con la selección del titular y los permisos vigentes de la cuenta.

Con acceso completo, el agente puede operar sobre planificación, bandeja, agenda,
esperas, finanzas, nutrición, recordatorios, cierres y conversaciones del titular.
En `manage_workspace`, elegí una sección y usá `describe` para consultar sus
campos, `list` y `get` para leer, o `create`, `update` y `delete` para escribir.
Al crear un registro se permiten los datos iniciales. Para editarlo, consultá
`editableFields` con `describe` y enviá solo los cambios. Los campos con casilla
propia requieren ese permiso incluso cuando se habilita **Editar**. En las listas
de compras, `itemActions` indica si se pueden agregar, modificar, marcar o quitar
productos. Las consultas conjuntas de finanzas, agenda y nutrición solo se
ofrecen si se pueden leer todas sus secciones.

| Módulo | Acciones específicas |
| --- | --- |
| Tareas y bandeja | Cambiar estado, prioridad, fechas, asignaciones, jerarquía, recordatorios y revisión. Procesar texto o audio por separado. Convertir una captura con `convert_capture` requiere permiso de creación en el destino y retira la captura de la bandeja. |
| Planificación | Cambiar horizonte y jerarquía de asuntos, ordenar fases, ajustar fechas y configurar avisos de eventos. |
| Agenda y esperas | Completar, reabrir o reutilizar objetivos (`copy_goals`), registrar ubicación real, resolver y reabrir esperas, programar recordatorios. |
| Finanzas | Consultar totales (`finance_summary`), corregir saldos iniciales, cambiar estados y avisos de pagos y asociar un egreso a un pago realizado (`payment_expense`). |
| Nutrición | Consultar totales diarios (`nutrition_summary`), editar ingredientes, copiar comidas (`copy_meal`), registrar consumos del plan (`consume_meal`), generar listas (`generate_shopping`) y gestionar productos. |
| Avisos | Consultar el estado, activar o desactivar las notificaciones del dispositivo. |
| Cierre del día | Listar fechas, leer, crear, editar o eliminar cierres. |
| Compañía | Listar conversaciones, leer mensajes, iniciar, continuar, renombrar o eliminar conversaciones. |

Las operaciones específicas permiten ejecutar esa acción aunque las casillas
generales de edición estén desmarcadas. El agente no puede administrar usuarios,
cambiar sus permisos, emitir claves ni controlar sesiones.

Las actualizaciones aceptan campos parciales y una versión opcional
(`expectedUpdatedAt`). Al completar una tarea, `completedAt` puede incluir
zona horaria y omitir los milisegundos. La lectura devuelve el instante en UTC
con milisegundos.

En las escrituras del espacio, el primer bloque de `content` contiene el
resultado habitual. Si la sincronización posterior falla y el guardado se
confirma, el MCP agrega un segundo bloque JSON con `saved: true`, `verified`
y `warning`. Si `verified` es falso, PocketBase aceptó las escrituras pero no
se pudo releer el resultado. Consultá el registro antes de repetir la operación.

Para recibir notificaciones, el dispositivo debe conceder
permiso al navegador y generar su suscripción Web Push.

Cada titular abre **Inicio → Mi agente MCP** (o **Usuarios y agentes** si
administra), genera su clave y copia la URL que muestra la aplicación. En el
cliente MCP configurá el transporte **Streamable HTTP**, la URL
`https://<tu-dominio>/api/mcp` y el encabezado
`Authorization: Bearer <tu-clave>`. La clave se muestra una vez. Reemplazarla o
revocarla invalida la anterior. El servidor consulta los permisos actuales en
cada petición y ejecuta las herramientas sobre los datos del titular.

El servidor usa el SDK oficial v2 (`@modelcontextprotocol/server`). El mismo
endpoint acepta MCP `2026-07-28` mediante `server/discover` y conserva
`initialize` con respuestas JSON sin sesión para las revisiones `2025-11-25`,
`2025-06-18`, `2025-03-26`, `2024-11-05` y `2024-10-07`. Los clientes existentes
pueden seguir usando la misma URL y clave. En el cliente TypeScript v2, configurá
`versionNegotiation: { mode: "auto" }` para negociar la revisión nueva.

Podés verificar el acceso, los permisos y la revocación con `npm run test:access`.
La prueba usa datos locales y ejecuta las mismas operaciones con los clientes
oficiales v1 y v2. Para probar solo MCP `2026-07-28`, usá `npm run test:access:mcp`.

#### Tareas interactivas con MCP Apps

En un cliente compatible con MCP Apps, pedile al agente «Mostrame mis tareas»
con la herramienta `list_tasks`. Para personalizarla podés decirle, por ejemplo,
«Mostrame esta semana en calendario» o «De ahora en más, mostrame las activas
por fecha, agrupadas por materia, en formato compacto».

- **Vista → Aplicar** cambia la consulta actual. **Recordar** guarda la vista en
  tu cuenta de Epixodo. **Restablecer** elimina la preferencia.
- En **Inicio → Mi agente MCP → Acciones de mi agente**, habilitá la consulta
  de tareas (`list_tasks`). Para recordar la vista, completar y reabrir, habilitá
  también el cambio de estado (`task_status`). Para agrupar por materia, activá
  la consulta de Asuntos en Planificación (`subjects_read`). Si una tarea tiene
  varias materias aparece en cada grupo y se cuenta una sola vez.
- En el calendario, tocá un día para ver sus tareas y usá **Sin fecha** para
  las que no tienen programación ni vencimiento. En Kanban, deslizá el tablero
  horizontalmente para ver las cuatro columnas de estado.

`list_tasks` acepta parámetros opcionales. Las opciones explícitas se aplican
solo a esa consulta y se combinan con las preferencias anteriores.

| Parámetro | Valores |
| --- | --- |
| `view` | `list`, `compact`, `kanban`, `calendar` |
| `status` | `all`, `pending` (todas las activas), `unstarted`, `in_progress`, `waiting`, `completed` |
| `period` | `all`, `today`, `tomorrow`, `this_week`, `next_week`, `this_month`, `overdue`, `undated` |
| `priority` | `all`, `high`, `normal`, `low` |
| `sortBy` | `default`, `date`, `priority`, `title` |
| `groupBy` | `none`, `subject`, `priority`, `status`, `date` |

La fecha es «Hacer el» o, en su defecto, el vencimiento. Para atrasadas
se prioriza el vencimiento. Las semanas van de lunes a domingo según
`APP_TIMEZONE` (por defecto, `America/Argentina/Buenos_Aires`). Los períodos
relativos se recalculan en cada consulta. La respuesta de texto conserva el
arreglo JSON de tareas filtradas y ordenadas. Solo la agrupación por materia
agrega el campo `subjects` con los nombres autorizados.

La herramienta `task_view_preferences` acepta `action` con `get`, `save` o
`reset`. Con `save`, indicá las opciones que querés cambiar. Después llamá
`list_tasks` sin argumentos para mostrar el resultado. Al guardar por primera
vez, el servidor crea la colección privada `mcp_task_views` en PocketBase con
una configuración por titular. Usa las credenciales de administración ya
configuradas. La preferencia se conserva al cambiar la clave MCP.

El recurso `ui://epixodo/tasks-v3.html` se entrega por MCP sin claves ni
datos personales incrustados. Las URI anteriores siguen disponibles. Abrí
una vista nueva para cargar los cambios. Si el cliente conserva el esquema
anterior, actualizá las herramientas de la conexión MCP.

El tilde y el contador cambian al instante. Podés seguir marcando tareas
mientras se muestra «Guardando…». Esperá a que termine antes de cerrar la
vista. Los cambios se envían en orden y se agrupan los toques repetidos
sobre una misma tarea. Reabrir devuelve la tarea a Pendiente.

La vista llama a `manage_workspace` con la versión leída de la tarea. El
servidor comprueba los permisos en cada petición y confirma el estado y la
versión guardados en `_meta["epixodo/taskUpdate"]` para clientes con acceso a
`list_tasks`. El resultado de texto se mantiene. Ante un rechazo se revierte
el cambio visual. Si hay errores, advertencias o falta la confirmación,
la vista consulta `list_tasks` para reconciliar los datos sin repetir a ciegas
la escritura. El botón de actualizar permite ver cambios de otros dispositivos.

`npm run dev`, `npm run build` y `npm run test:access:mcp` empaquetan la vista
de `mcp-apps/tasks/` en `build/mcp-tasks.html`. Si editás la vista con el servidor
ya iniciado, ejecutá `npm run build:tasks-app` y abrí una nueva vista en el cliente.

Epixodo requires an authenticated PocketBase user before showing or synchronizing
the workspace. Create the first account from the PocketBase administration UI.
After granting it administration with `schema:access`, you can create subsequent
accounts in Epixodo. Configure the connection with:

```bash
POCKETBASE_URL=https://your-pocketbase.example
POCKETBASE_USERS_COLLECTION=users
```

`POCKETBASE_USERS_COLLECTION` is optional and defaults to `users`. Domain data is
stored in normalized PocketBase collections and every server query is scoped to
the authenticated user ID. Apply the deliverables extension and validate the
remote schema with:

```bash
npm run schema:deliverables
npm run schema:subject-events
npm run schema:finance-due-payments
npm run schema:finance-opening-balance
npm run schema:finance-expenses
npm run schema:ideal-day
npm run schema:daily-review
npm run schema:access
npm run schema:normalized:validate
```

En Finanzas, registrá cada tarjeta o línea de crédito que quieras seguir por
separado como una cuenta de tipo «Tarjeta o crédito». En «Detalle del pago y
recargo» podés indicar la plataforma, el canal de pago, el medio y el destinatario.
Por ejemplo, para un viaje de Uber pagado por Mercado Pago con una Visa, elegí
la cuenta de la Visa para que el saldo de la billetera quede intacto.

Antes de desplegar en otro entorno, ejecutá `npm run schema:finance-expenses`.
Agrega el campo JSON opcional `finance_entries.expense_details`. El campo
`amount_minor` guarda el total debitado en centavos, incluido el recargo
`feeMinor`. Si se indicó un porcentaje, `feeBasisPoints` conserva la tasa
en centésimas de punto porcentual para recalcularla al editar el importe base.

### Saldo inicial y recuperación de una sincronización parcial

PocketBase interpreta el cero como vacío en campos numéricos obligatorios.
`npm run schema:finance-opening-balance` solo comprueba el esquema. Si el
saldo inicial sigue marcado como obligatorio, verificá el destino y, una vez
autorizado el cambio, ejecutá `npm run schema:finance-opening-balance -- --apply`.
Volvé a ejecutar la comprobación sin `--apply`. La migración conserva el campo
entero en centavos, sus valores y los índices. Los importes de los movimientos
siguen siendo positivos. Desplegar la aplicación por sí solo no cambia el esquema.

Para probarlo de forma aislada, usá `npm run test:finance-sync -- <ruta-al-ejecutable-pocketbase>`.
La prueba inicia PocketBase en localhost con datos temporales y reproduce
el rechazo del cero, un corte después de dos altas, cambios concurrentes y
reintentos con los mismos identificadores. Se probó con PocketBase 0.40.6.

1. Antes de recargar o reintentar, preservá la pestaña original y una copia privada
   de `epixodo.workspace.v2.<usuario>` en Application → Local storage del origen
   correcto. El valor incluye todo el espacio personal. No lo pegues en chats ni
   lo importes sobre un espacio activo. Abrir la aplicación puede iniciar un envío.
2. Compará `confirmed` y `pending` con una lectura actual del mismo propietario.
   Cruzá `financeAccounts`, `financeEntries` y `tasks` por `id` local y
   `(owner, client_id)` en PocketBase. El campo `account` del movimiento apunta
   al ID de PocketBase de la cuenta. Verificá que su `client_id` coincida con
   `accountId`. Conservá compras de igual fecha, cuenta e importe con IDs distintos.
   Revisá diferencias de contenido y bajas antes de seguir. Una tarea puede haberse
   guardado aunque haya fallado el alta de una cuenta.
3. Si `pending` es nulo y el servidor no tiene los movimientos, detené el proceso.
   Buscá una copia anterior del perfil de origen y examinala sin conexión, por
   separado. Si solo existe una copia, conciliá los faltantes por ID antes de
   autorizar su recuperación. Evitá restaurar el espacio completo.
4. Con el esquema corregido y la recuperación autorizada, si la pestaña original
   todavía contiene los pendientes cotejados, usá «Reintentar sincronización».
   El cliente vuelve a leer el servidor y combina los cambios con la versión
   confirmada. Si detecta un cambio de versión, cotejá otra vez antes de reintentar.
5. Desde otra sesión del mismo usuario sin cambios pendientes, abrí Finanzas sin
   filtros ni búsqueda. Verificá fecha, IDs únicos, cantidad, moneda, total en
   centavos y saldos por cuenta. Si Mercado Pago fue el canal, el débito corresponde
   a la tarjeta elegida. Si se usó saldo, corresponde a la billetera. Verificá
   también que la tarea figure una sola vez.

«Mi día ideal» permite elegir una fecha y añadir objetivos con notas opcionales.
Cada día conserva sus propios objetivos; se pueden editar, marcar como completados
y eliminar. Desde «Reutilizar objetivos de días anteriores» podés elegir una fecha
anterior y copiar algunos o todos sus objetivos, con sus notas y como pendientes.
Los objetivos que ya están en el día de destino no se duplican.
Se guardan localmente y se sincronizan en la colección `ideal_day_goals`
de PocketBase, con acceso limitado al usuario propietario. Ejecutá
`npm run schema:ideal-day` antes de desplegar esta versión en otro entorno.

Los calendarios permiten registrar eventos con descripción, fecha y horarios de
inicio y finalización, además de hitos y vencimientos. El final debe ser posterior
al inicio dentro del mismo día. Los eventos se crean desde «+ Evento» en el
calendario general o en el calendario de un asunto y aparecen también en Hoy.
`schema:subject-events` agrega el tipo `event` y los campos de horario opcionales
en PocketBase, conservando los hitos y vencimientos existentes.

Normalized reads and writes are enabled by default after the verified migration.
The legacy `workspaces/default` document remains available for rollback. To return
temporarily to it for the migrated owner, configure:

```bash
POCKETBASE_NORMALIZED_READS=false
POCKETBASE_NORMALIZED_WRITES=false
POCKETBASE_LEGACY_FALLBACK=true
```

Set `POCKETBASE_LEGACY_FALLBACK=false` after the stabilization period. Do not
delete the legacy record until a separate archival change has been approved.

## Personal al cuidado de Elita

Desde **Inicio → Personal al cuidado de Elita** (`/elita`), cada titular del
área Espacio personal administra sus propias fichas. Los registros y los
archivos se guardan separados del resto del espacio y de las herramientas MCP.

1. Agregá una persona y elegí **Mensual con recibo** o **Por hora**. La
   tarifa habitual es opcional y sirve para completar jornadas nuevas.
2. Elegí un mes. En **Comprobantes** podés adjuntar los recibos de sueldo y
   los pagos de cargas sociales que generaste afuera. Registrá cada
   transferencia por su importe, fecha real y mes al que corresponde. Podés
   adjuntar el archivo más tarde desde **Editar**. Se admiten archivos PDF,
   JPG, PNG y WebP de hasta 10 MB cada uno.
3. En **Horas**, indicá fecha, horas, minutos y tarifa en pesos argentinos. Se
   redondea cada jornada a centavos y se conserva su tarifa original. Para
   personal por hora, el saldo mensual compara las jornadas con las
   transferencias del período. Los importes de los recibos y cargas sociales
   se muestran por separado para evitar contabilizar pagos dos veces.
4. En **Licencias** se cuentan días corridos, incluidos ambos extremos,
   separados por mes y año. Se impiden superposiciones. Los totales describen
   lo registrado, sin calcular derechos ni saldos legales.
5. En **Cuotas** ingresá el total de la compra y el primer mes. Los centavos
   sobrantes se reparten entre las primeras cuotas. Registrá la fecha de
   cada devolución o corregila. No se modifica el sueldo ni Finanzas.

### Comprobantes en IDrive e2

En Dokploy, agregá estas variables de ejecución en **Environment** del
servicio Next.js de Epixodo y volvé a desplegarlo. Usá el endpoint regional
HTTPS de IDrive, sin el nombre del bucket ni rutas adicionales. Guardá las
credenciales como secretos del servidor, sin prefijo `NEXT_PUBLIC_`.

```dotenv
ELITA_S3_ENDPOINT=https://<endpoint-regional>
ELITA_S3_REGION=<region-de-firma>
ELITA_S3_BUCKET=epixodo-elita
ELITA_S3_ACCESS_KEY_ID=<clave-de-acceso>
ELITA_S3_SECRET_ACCESS_KEY=<clave-secreta>
```

Mantené el bucket privado. La clave necesita permisos de lectura, escritura
y eliminación de objetos bajo `personal/` en ese bucket. El servidor firma
las solicitudes y controla el acceso a las descargas. Los nombres de los
objetos incluyen identificadores internos del titular y de la persona, el
período y la categoría al subirlos, y un identificador aleatorio. El nombre
del archivo y la referencia privada se guardan en PocketBase.

En **Comprobantes** podés comprobar el destino de los adjuntos nuevos.
Sin las cinco variables el módulo mantiene el almacenamiento original en
PocketBase. Una configuración parcial bloquea las subidas. Los comprobantes
ya vinculados a IDrive requieren su configuración para descargarlos.
Probá subir y volver a descargar un PDF ficticio para confirmar el acceso.

Si hay archivos anteriores, **Copiar a IDrive e2** procesa todas tus fichas
una a una. Se verifica cada copia byte a byte antes de cambiar la referencia
de descarga. Los originales siguen en PocketBase hasta que se reemplace o
elimine el documento. Si el proceso se interrumpe, actualizá la pantalla
y repetí la operación para los pendientes. Incluí el bucket en tu plan de
respaldo. Si habilitás versionado, revisá también la retención de versiones
anteriores y los marcadores de eliminación.

### Acceso personal de consulta

En cada ficha, usá **Dar acceso**, ingresá el DNI y elegí **Generar enlace**.
Copiá el enlace y compartilo en privado con su titular. Quien lo recibe abre
`/mi-legajo` desde ese enlace y escribe únicamente el DNI. Puede consultar
los datos y notas de su ficha, recorrer los meses y descargar sus archivos.
No se crean cuentas de Epixodo ni se envían mensajes automáticamente.

El enlace contiene un secreto en el fragmento de la URL. Evitá compartirlo
en grupos o junto con el DNI. Si se pierde, **Gestionar acceso** permite
renovarlo o revocarlo. Ambas acciones invalidan el enlace y las sesiones
anteriores. Archivar una ficha revoca el acceso y conserva el historial.
El cierre de sesión quita la cookie del dispositivo. La sesión vence a las
ocho horas. La aplicación verifica el DNI mediante scrypt con sal individual
y limita los intentos a cinco por enlace cada 15 minutos en cada proceso.

La primera escritura crea la colección privada `elita_records` con las
credenciales administrativas de PocketBase configuradas en el servidor.
Todas sus reglas de acceso público quedan cerradas. El campo de archivos
requiere token de PocketBase. Epixodo autoriza y transmite cada descarga
sin entregar ese token al navegador. Incluí los archivos de PocketBase en
las copias de seguridad y serví la aplicación por HTTPS.

Ejecutá `npm run test:elita` para comprobar cálculos, validación y aislamiento
de legajos con datos de prueba.

## Epi Pocket en la pantalla externa

Abrí **Inicio → Epi Pocket** o `/pocket`. En Android también podés mantener
pulsado el ícono de la aplicación instalada y elegir **Epi Pocket** si el
lanzador muestra los atajos. En el Razr, permití el uso de la aplicación
o del navegador en la pantalla externa desde los ajustes de Motorola.

Desde Inicio, la aplicación instalada cambia a Pocket en pantallas táctiles
pequeñas casi cuadradas y vuelve a Inicio al desplegar el teléfono. Es una
estimación por tamaño de ventana. Si entraste manualmente, tocá **Epixodo**
para salir. La zona inferior derecha se reserva para las lentes y el flash.

- Tocá a Epi o deslizá para recorrer las tarjetas. Tocá el título para ver
  los detalles y **Hecha** o **Reabrir** para cambiar el estado de una tarea.
- **Lista → Hoy** reúne tareas de hoy, atrasadas, con aviso hoy o terminadas
  hoy, compromisos del calendario y prácticas iniciadas de Bajo e Inglés.
  **Todas** incluye también el resto de las tareas. El contador mide tareas.
- **Lista → Configurar avisos** abre los recordatorios existentes. Las
  prácticas aparecen al abrir la vista y no generan notificaciones nuevas.
- Mantené pulsado a Epi para dictar o tocá el micrófono para escribir, dictar
  o escuchar la tarjeta. El navegador puede usar su servicio remoto de voz.
  Revisá el texto y elegí **+ Tarea hoy** o **Compañía**. Esta última opción
  requiere permiso, guarda la charla en Compañía y lee la respuesta en voz
  alta cuando hay síntesis disponible. Solo se envía el texto que confirmás.
- Si hay cambios pendientes, esperá la sincronización. Si falla, consultá
  **Lista** y tocá la flecha circular para reintentar.

`npm run test:pocket` prueba el orden, las fechas y las tarjetas de práctica.

## Instalación en Android y recordatorios de tareas

En Chrome para Android, abrí Epixodo por HTTPS y elegí **⋮ → Instalar y crear acceso directo → Instalar**. Iniciá sesión y abrí **Módulos → Recordatorios** para activar o desactivar los avisos de ese dispositivo.

Se envía un aviso diario a partir de las 09:00 de la zona horaria registrada al activar los recordatorios. El aviso incluye las tareas sin completar cuya fecha «Hacer el» o «Vence el» coincide con el día. Si las dos fechas coinciden, la tarea cuenta una sola vez. Al tocar el aviso se abre **Hoy**.

También podés activar **Recordarme** al crear o editar tareas, fechas del calendario, vencimientos de Finanzas y seguimientos en Esperas. Cada elemento tiene un aviso opcional que usa la zona horaria del dispositivo al configurarlo. Si movés la fecha o el inicio, el aviso se reprograma. Al tocar la notificación se abre el elemento correspondiente.

En el despliegue con Nixpacks, Epixodo ejecuta el envío al arrancar y cada cinco minutos. Antes del primer despliegue, ejecutá `npm run schema:task-push -- mailto:admin@example.com` con Node.js 22.9 o posterior y las credenciales de administración de PocketBase del entorno. El comando crea las colecciones privadas y guarda un par de claves Web Push en `task_push_settings`. Volver a ejecutarlo conserva las claves para que sigan funcionando las suscripciones existentes. El campo `last_success_at` registra la última ejecución exitosa.

Para actualizar un despliegue existente, ejecutá `npm run schema:task-push` antes de publicar esta versión. El comando agrega los campos de programación a `tasks`, `subject_events` y `finance_due_payments`, y crea la colección privada `item_push_deliveries`.

Para un despliegue con un planificador externo:

1. Ejecutá `npm run schema:task-push` para crear las colecciones privadas.
2. Generá un par de claves con `npx --no-install web-push generate-vapid-keys` y un secreto aleatorio con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Configurá estas variables en el servidor de Epixodo y conservá el mismo par VAPID entre despliegues. Esta configuración desactiva el envío programado dentro de Epixodo.

   ```dotenv
   VAPID_SUBJECT=mailto:admin@example.com
   VAPID_PUBLIC_KEY=<clave pública>
   VAPID_PRIVATE_KEY=<clave privada>
   REMINDER_CRON_SECRET=<secreto aleatorio>
   ```

3. Programá un `POST` cada cinco minutos desde el planificador del servidor. Guardá `EPIXODO_URL` y `REMINDER_CRON_SECRET` en el entorno del planificador.

   ```sh
   curl --fail-with-body --silent --show-error --request POST \
     --header "Authorization: Bearer ${REMINDER_CRON_SECRET}" \
     "${EPIXODO_URL%/}/api/task-reminders/dispatch"
   ```

   La respuesta contiene los totales `sent`, `skipped`, `expired` y `failed`. Las ejecuciones siguientes reintentan los envíos fallidos del mismo día y omiten los ya registrados.

## Captura y Bandeja

Captura recibe texto o notas de voz y deja cada entrada en Bandeja para revisar
su destino. Las tareas confirmadas que todavía requieren asignación se pueden
consultar desde «Sin asunto» en Planificación. Configurá la clave únicamente en
`.env.local` o en las variables del entorno de despliegue:

```bash
OPENAI_API_KEY=sk-...
OPENAI_CAPTURE_MODEL=gpt-5.6-luna
OPENAI_TRANSCRIPTION_MODEL=gpt-4o-mini-transcribe
```

Los dos nombres de modelo son opcionales: esos son sus valores predeterminados.
No uses el prefijo `NEXT_PUBLIC_` para la clave, porque la expondría al navegador.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Bajo

En **Inicio → Bajo** (`/bajo`), las cuentas con Espacio personal pueden practicar
con un bajo eléctrico de cuatro cuerdas en afinación Mi–La–Re–Sol. Las cien
lecciones incluyen tablatura, diapasón sonoro, metrónomo y una rutina de
30 minutos. Cada persona evalúa su avance. Para usar el curso, escuchar los
ejercicios o practicar con el metrónomo no hace falta conectar nada ni dar
permiso de micrófono.

**Comenzar práctica** inicia el reloj. El clic se enciende por separado.
Al ocultar la pestaña se interrumpen el reloj y el sonido. El borrador se
recupera en pausa al recargar la misma pestaña y se elimina al guardar,
descartar o cerrar sesión. Para continuar en otro dispositivo, elegí
**Terminar → Guardar práctica**. Las sesiones cuentan para la fecha local
en que comenzaron. Hoy muestra el resumen a partir del primer guardado.

### Recorrido de diez niveles

Abrí **Tu recorrido** (en móvil, **Ver recorrido**) para desplegar un nivel.
Cada lección propone una preparación de 5 minutos, técnica de 10, ritmo de 5
y aplicación de 10. Antes de empezar podés leer **Cómo practicar** y el
criterio para elegir **Lo logré**. Podés saltar de nivel o repasar en
cualquier orden. Repetir una lección suma tiempo y conserva un único logro.

- **Iniciación** conserva las doce lecciones originales. Empezá con **Tu
  primer pulso** a 60 BPM. Al completar las doce, el recorrido muestra
  12 de 100 y recomienda **Dos dedos, un volumen**.
- **Fundamentos técnicos**, **Ritmo** y **Diapasón** trabajan ambas manos,
  subdivisiones y posiciones hasta el traste 12. **Teoría** y
  **Acompañamiento** conectan escalas, acordes y líneas de bajo.
- **Estilos** dedica dos estudios a cada género de la lista de rock, blues,
  pop, funk y reggae. En **Técnicas expresivas** e **Improvisación**, **Tocar** ofrece
  solo guía. Compará los gestos con el ejemplo o inventá una respuesta.
  En los demás niveles el informe mide notas, ritmo y silencios. Evaluá
  vos la digitación, la duración sostenida y la intensidad de los acentos.
  Si una subdivisión dura menos de 150 ms, bajá el tempo para evaluar.
- **Interpretación** reúne ocho lecciones. En **Camino de sal** y **Río de
  vuelta**, elegí una sección en **Ensayar**, practicá el paso entre secciones
  con los selectores de compás y volvé a **Pieza completa**. Cuando llegues
  a 100 de 100, podés seguir en **Práctica libre**.

### Escuchar y repetir

Pulsá **Escuchar ejercicio** para seguir cada columna de la tablatura sin
iniciar el reloj de práctica. Elegí 50, 75 o 100 % del tempo base. En los
ejercicios de varios compases podés elegir el primero y el último. Activá
**Repetir** para ensayar ese fragmento y **Cuenta previa** para tener cuatro
pulsos de preparación al inicio. **Retomar ejemplo** vuelve a la columna
pausada. Si estabas sosteniendo una nota, vuelve a su ataque. Reiniciar
vuelve al principio del tramo.

El selector de sonido se aplica al ejemplo y al diapasón. Los cinco timbres
usan [muestras de FluidR3 GM y procesamiento local](public/bass/README.md).
Si falla una descarga se usa síntesis de respaldo. En **Mezcla de bajo,
clic y batería** podés ajustar cada nivel o pulsar su nombre para silenciarlo.
El control del clic independiente permite practicar sin el ejemplo.

### Importar una partitura de Guitar Pro

En **Bajo → Guitar Pro → Elegir archivo**, abrí una partitura propia o
autorizada. La lectura ocurre en un trabajador del navegador. El archivo
no se sube a Epixodo, PocketBase ni servicios externos. No se pide acceso
al micrófono ni se reproduce audio. Podés cancelar la lectura o elegir
otro archivo. Ante un error se mantiene la pieza que estabas revisando.

| Archivo | Lectura y límites |
| --- | --- |
| GP3, GP4 y GP5 | Cabecera binaria de la versión correspondiente. El lector admite hasta 1.000 compases escritos. |
| GPX de Guitar Pro 6 | Contenedor BCFS o BCFZ con partitura GPIF. Hasta 5.000 compases escritos. |
| GP de Guitar Pro 7 y 8 | ZIP con partitura GPIF de la versión indicada. Hasta 5.000 compases escritos. Se omiten los adjuntos. |

El límite es de 10 MiB de entrada, 64 MiB expandidos, 15 segundos de
lectura, 64 pistas, 20.000 apariciones de compás y 250.000 eventos entre
todas las pistas. La extensión debe coincidir con el contenido.

Revisá el título, artista, tempo inicial, métrica y pistas. La vista previa
muestra la entrada y hasta ocho ataques del primer compás con notas.
La cuerda 1 es Sol y la 4 es Mi. Si hay un solo bajo compatible se sugiere
por instrumento y afinación. Con varios, elegí uno. Pulsá **Confirmar pista
de bajo** para fijar tu elección. Inspeccionar otra pista conserva la
confirmación. Si faltan cuerdas, hay cinco, cambia la afinación o hace falta
transponer, podés revisar y escuchar la pieza. Se conservan los
trastes originales, incluso por encima del 12. **Sin acordes escritos**
indica que esa pista carece de cifrado explícito.

La lectura distingue compases escritos de apariciones, voces, ataques,
ligaduras y silencios. Las técnicas se muestran como referencia. Si hay
saltos de navegación o curvas de tempo sin resolver, se avisa y se omite
el tiempo de entrada. La pieza sigue disponible para inspección sin audio.

La pieza es temporal hasta pulsar **Guardar en este navegador**. Al salir
de la sección, cerrar sesión o reemplazar la pieza se descarta la vista
temporal. IndexedDB conserva la partitura normalizada y la pista confirmada
por cuenta en ese perfil del navegador. Se omiten archivo original, letras,
comentarios y audio. Importar de nuevo crea una copia distinta aunque
coincida el nombre. **Abrir** recupera la copia y **Guardar selección**
actualiza su pista. Si otra pestaña la cambió, pulsá **Actualizar biblioteca**
y volvé a abrirla. **Eliminar** pide confirmación y borra en una transacción
la copia elegida junto con sus alineaciones, intentos y variantes. Borrar
los datos del sitio elimina la biblioteca local. Conservá tus originales.

Lectores locales [alphaTab 1.9.0 y fflate 0.8.2](public/bass/guitar-pro-licenses.txt).
`npm run test:bass` incluye partituras sintéticas GP3 a GP8. En una prueba
privada opcional se puede indicar la ruta del GP4 de referencia mediante
`BASS_GP_TEST_FILE`. Los ejemplos del repositorio y la CI son independientes
del archivo privado.

### Ensayar con las pistas de Guitar Pro

Abrí una partitura temporal o una copia de **Mi biblioteca local**. Pulsá
**Reproducir** para escuchar el conjunto. **Pausar** y **Retomar** conservan
la posición. **Detener** vuelve al inicio del tramo. La barra resume los
ataques de todas las pistas y marca en verde las entradas del bajo confirmado.
Pulsá sobre ella para buscar una posición o usá las flechas izquierda y derecha
para mover el cursor un segundo. Los botones a los lados de **Reproducir**
saltan por compás en el orden en que se toca la obra.

- **Velocidad** va de 0,5× a 1,5× sin cambiar la afinación. El reloj indica
  tiempo de la partitura original. Una introducción de ocho segundos dura
  dieciséis segundos a 0,5×.
- En **Elegir tramo**, indicá la primera y la última aparición, ambas
  incluidas. Para repetir un único compás, usá el mismo número en ambos
  campos. Si la partitura trae secciones, también podés elegir una por nombre.
  Al modificar los límites se detiene el ensayo.
- Activá **Cuenta previa** antes de reproducir para escuchar un compás con
  la métrica y el tempo de entrada. **Metrónomo** agrega el clic durante la
  pieza. **Repetir** vuelve al comienzo del tramo sin repetir la cuenta.
  **Salir del bucle** continúa desde la posición actual hasta el fin de la obra.
- En **Mezcla de pistas** podés regular el volumen general, el del clic y
  el de cada instrumento. Usá **Silenciar** para quitar una pista o **Solo**
  para escucharla aislada. Pulsá **Solo** otra vez para volver al conjunto.
- Confirmá la pista de bajo y pulsá **Tocar sin el bajo**. Se suspende el
  aislamiento y se retira únicamente ese bajo. Las demás pistas conservan
  sus niveles y silencios. **Restaurar mezcla** recupera todos los ajustes
  anteriores. El volumen de tu entrada USB o micrófono y los efectos de tu
  amplificador se controlan aparte.

El sonido se genera en el navegador a partir de las notas escritas. Se usan
las [muestras locales de bajo](public/bass/README.md) con síntesis de respaldo
si faltan o si el sostén supera su duración. La guitarra y la batería usan
síntesis. Las demás familias se aproximan con un teclado identificado en la
mezcla. Las técnicas, la batería y los timbres pueden diferir de la grabación
original. Se omiten los adjuntos de audio y no hace falta cargar YouTube.

Terminá cualquier grabación activa antes de entrar. La rutina queda en pausa
y la escucha de tu instrumento puede seguir activa. Al pasar a otra referencia
musical se detiene la anterior. Al ocultar la pestaña se pausa la reproducción
y se desconecta la entrada según la política de Bajo. Volvé a conectarla si
hace falta y pulsá **Retomar**. La reproducción no genera informes ni añade
tiempo a la práctica diaria.

### Practicar con YouTube

En **Bajo → YouTube**, pegá un enlace HTTPS de un video de YouTube
(`youtube.com/watch`, `youtu.be` o `youtube.com/shorts`). Revisá el
identificador y pulsá **Cargar video**. Se ignoran la lista, la posición
inicial y los parámetros de seguimiento. Pegar o cancelar el enlace no
carga el reproductor. Al confirmar, el navegador contacta con YouTube y
comparte, entre otros datos, tu IP y el origen de Epixodo. Consultá los
[términos de YouTube](https://www.youtube.com/t/terms) y la
[política de privacidad de Google](https://policies.google.com/privacy).

Pulsá reproducir en el video. Podés pausar, adelantar y ajustar el volumen
con los controles de YouTube. **Velocidad** aparece si hay varias opciones
y muestra la que acepta el video. Si la inserción está restringida, probá
otro enlace con **Cambiar video**. Si falla la red, usá **Reintentar carga**.

Podés tocar sin permiso de micrófono. Para escucharte por auriculares,
conectá el Rocksmith en **Conectar bajo**, elegí la entrada, calibrá y
activá **Escuchar mi bajo**. El amplificador actúa solo sobre tu instrumento.
Terminá cualquier toma antes de entrar. La rutina queda en pausa y no se
graba durante esta práctica libre. Epixodo no descarga ni analiza el audio
del video.

**Tocar con una guía.** En **Bajo → Acordes**, guardá o importá una guía
que tenga el enlace de esa versión del video. Pulsá **Tocar con YouTube**
y confirmá con **Cargar video**. También podés pegar el enlace directamente
en **YouTube**. Si hay una sola guía válida para ese identificador queda
seleccionada. Si hay varias, usá **Elegir guía**. Con **Cambiar guía**
volvés a los resultados y **Solo video** oculta el acompañamiento.

- Seguí **Ahora** y anticipá **Después**. Para cada acorde se indica la
  fundamental más grave en los trastes 0 a 4. Por ejemplo, para Em tocá
  Mi en la cuarta cuerda al aire y para C, Do en la tercera, traste 3.
  El símbolo × pide apagar las cuerdas. Los puntos suspensivos indican
  un tramo sin guía. Elegí **Vista fija** o **En movimiento**. Si tu
  dispositivo pide reducir el movimiento, la vista queda fija.
- Elegí una **Sección** o escribí **Inicio A** y **Final B** en segundos
  o en formato `00:08.500`. Usá **Ir a A** para saltar una vez o
  **Repetir A–B** para volver al inicio cada vez que llegues a B.
  Mantené el video visible y reanudalo en YouTube si está en pausa.
  Si el salto cae antes de A, esperá la indicación. Si llega tarde,
  se avisa que la vuelta quedó incompleta. **Salir del bucle** permite
  seguir desde el punto actual. Un salto manual fuera del tramo o cinco
  segundos sin confirmación cancelan la repetición.
- Si ves tarde las notas, subí **Desfase visual**. Por ejemplo, +150 ms
  adelanta la vista 150 milisegundos. Podés ajustar hasta un segundo en
  cada sentido y volver a cero con **Restablecer desfase**. Solo cambia
  la vista de esa sesión. Se conservan el audio, los límites A–B, los
  tiempos guardados y la calibración del bajo.

Si ocultás la pestaña o el video sale de la pantalla, la reproducción
se pausa. Al ocultar la pestaña también se desconecta la entrada de Bajo.
Volvé a conectar el instrumento si hace falta y reanudá el video manualmente.
Con **Volver a la práctica** se cierra el reproductor y se descarta el enlace.
Si tenías una rutina abierta, pulsá **Reanudar** para continuarla.

### Buscar una guía por video o por canción

1. Pegá el enlace en **Bajo → YouTube**. Antes de cargar el video, Epixodo
   busca el identificador en las guías de tu cuenta en este navegador y en el
   catálogo incluido. No envía el enlace a terceros ni pide el micrófono.
   La coincidencia indica que alguien asoció esa guía al video. Comprobá los
   tiempos en **Vista previa**. La franja muestra acordes en verde, silencios
   en naranja y huecos en gris.
2. En **Buscar por canción** podés completar o corregir el título y el artista.
   Los filtros locales ignoran acentos, mayúsculas y espacios repetidos.
   Las guías personales v1 solo identifican título, procedencia y video.
   Dejá el artista vacío para incluir resultados sin ese dato. El título
   y el canal de YouTube se muestran por separado, si están habilitados.
3. Para practicar sin claves externas, pulsá **Ver ejemplo · Luces del andén**.
   El ejemplo original no tiene video asignado. Usá **Adaptar una copia**
   para probar el editor con el enlace elegido. Ajustá los tiempos y confirmá
   la alineación antes de guardar. La copia es independiente. **Descartar y
   volver** recupera el enlace sin cambiar la guía original.
4. Cuando exista una fuente externa, **Consultar catálogo** muestra resultados
   del proveedor indicado. Revisá los campos antes de enviarlos. **Consultar
   guía** solicita el arreglo por identificador y revisión. Si se admite la
   copia, abrila en Acordes y pulsá **Guardar guía** para conservarla. Si la
   guía cambió en otra pestaña, usá **Actualizar guías**.
5. Si falta una guía, podés cargar el video por separado, **Importar guía**
   desde un archivo JSON o **Crear guía de acordes**. El enlace por sí solo
   no genera una transcripción. La cobertura depende de los catálogos disponibles.

#### Fuentes opcionales para el servidor

La búsqueda local funciona sin claves ni migraciones. Configurá en el servidor
solo las fuentes para las que tengas autorización y reiniciá Epixodo.

| Variable | Uso |
| --- | --- |
| `BASS_YOUTUBE_API_KEY` | Habilita la casilla para pedir título y canal al cargar el video. Usa [videos.list](https://developers.google.com/youtube/v3/docs/videos/list) con su identificador. Los datos son temporales y quedan fuera de la búsqueda musical. |
| `BASS_CATALOG_URL` | Destino HTTPS fijo de un catálogo JSON autorizado, sin credenciales en la URL, parámetros, fragmentos ni redirecciones. |
| `BASS_CATALOG_TOKEN` | Credencial Bearer del proveedor, solo en servidor. |
| `BASS_CATALOG_PERMISSIONS` | Lista separada por comas. Por ejemplo, `consult,practice` para consulta y práctica. Sin `consult` o sin alguna de las tres variables del catálogo, la fuente queda deshabilitada. |

El navegador usa `POST /api/bass/song-discovery` con la sesión de Epixodo,
origen del sitio y `X-Workspace-Owner` del titular con acceso al espacio.
La operación `settings` solo devuelve el host disponible y si hay metadatos.
Las consultas externas tienen un límite de 30 por minuto y titular por proceso,
8 segundos de espera y respuestas privadas sin caché. La aplicación no registra
el contenido de las búsquedas. El proveedor musical recibe únicamente solicitudes
POST JSON con uno de estos cuerpos.

```json
{"op":"search","title":"Luces del andén","artist":"Epixodo","page":1,"limit":20}
```

```json
{"op":"read","id":"luces-01","revision":1}
```

En búsqueda se exige título o artista, de hasta 120 caracteres cada uno.
Las páginas empiezan en 1 y llegan hasta 1000. El proveedor devuelve
`{"items":[...],"more":false}` con hasta 20 fichas como la siguiente.

```json
{
  "id": "luces-01",
  "revision": 1,
  "title": "Luces del andén",
  "artist": "Epixodo",
  "edition": "Ejemplo original",
  "videoId": null,
  "credit": "Ejemplo original de Epixodo",
  "attributionRequired": false,
  "permissions": ["consult", "practice"]
}
```

La lectura devuelve la misma ficha con un campo adicional `guide` de formato
[`bass-chord-guide` v1](public/bass/guia-acordes.json) con título y referencia
coincidentes. Se admiten 256 KiB por guía y 300 KiB por respuesta. El identificador
es opaco, de 1 a 96 letras ASCII, dígitos, guiones o guiones bajos. La revisión
es un entero positivo. Se pueden omitir `artist` y `edition`. Usá `null`
en `videoId` si no hay una asociación documentada.

Los permisos efectivos son la intersección entre la configuración y la obra.
`consult` habilita la ficha y `practice` permite leer el arreglo para tocarlo.
La versión v1 es libremente editable y exportable y no conserva restricciones
de uso. Por eso solo se ofrece copia si se admiten además `copy`, `edit`,
`export` y `ai`, sin atribución obligatoria. El permiso `ai` por sí solo no
activa un asistente ni envía datos. Para deshabilitar la fuente, quitá su
configuración y reiniciá el servidor.

### Guías de acordes

Entrá en **Bajo → Acordes** o en **Canciones → Guías de acordes**.
Probá **Editar ejemplo** y elegí el primer estribillo de *Luces del andén*.
Las dos apariciones del estribillo tienen tiempos y acordes independientes.
Podés editar sin conectar el bajo, abrir YouTube ni iniciar la rutina.

1. En **Nueva guía** indicá título y procedencia. Usá material propio
   o autorizado. La primera sección empieza en cero.
2. Escribí `4` en **Tiempo de marca**, elegí **Em** (Mi menor) y pulsá
   **Marcar acorde**. Repetí en `8` con **C** (Do mayor). En `12` pulsá
   **Fijar final**. Los primeros cuatro segundos quedan sin marcar.
   **Marcar silencio** indica explícitamente cuándo apagar las cuerdas.
3. Cambiá **Inicio 2** a `8,5` o `00:08.500`. Si los intervalos se tocan,
   el final anterior se ajusta con el inicio. Para abrir un hueco acortá
   el final anterior. Podés dividir una marca, modificarla o borrarla.
4. Usá **Agregar sección** después de fijar el final de la anterior.
   Revisá la **Vista previa completa** y pulsá **Guardar guía**.

También podés pulsar **Crear guía de acordes** en la pestaña **YouTube**
o pegar un enlace en el editor. **Cargar video** abre el reproductor
oficial con el intercambio de datos descrito arriba. Reproducí el video y
marcá los cambios con **Usar tiempo del video** activo. Podés pausar para
corregir un instante. Para cambiar el video de una guía guardada, revisá
la alineación y confirmala antes de guardar. **Cancelar cambio de video**
restaura el enlace anterior. El editor no deduce acordes del audio.

**Guardado y recuperación.** Las guías se guardan en IndexedDB por cuenta
y navegador, separadas de las tablaturas y sus valoraciones. El borrador
vive en memoria. Si falla el guardado, mantené la vista abierta y usá
**Exportar** con los datos válidos. Si otra pestaña modificó la guía,
**Guardar como copia** conserva ambas versiones. Descartar, salir sin
guardar o cerrar sesión pierde la edición pendiente. Borrar los datos
del navegador elimina las guías locales. **Eliminar** con confirmación
también quita los intentos vinculados a esa guía.

**Formato de intercambio.** [Ejemplo JSON v1](public/bass/guia-acordes.json).
**Importar guía** muestra una vista previa. Solo **Importar como copia**
crea un registro nuevo. El archivo no incluye titular, revisiones, intentos
ni audio. El límite es de 256 KiB, 256 secciones y 4096 marcas en total.

- `format` vale `bass-chord-guide` y `version` vale `1`. Incluí `title` y
  `source` de hasta 120 caracteres. `videoId` puede omitirse, valer `null`
  o contener el identificador de 11 caracteres del video.
- Cada entrada de `sections` tiene `id` único (1 a 64 letras ASCII, dígitos,
  guiones o guiones bajos), `name` de hasta 120 caracteres, `start`, `end`
  y `segments`. Cada marca incluye `start`, `end` y `chord` (A–G, alteración
  opcional # o b, también ♯ o ♭, sufijo m para menor o `null` para silencio).
- Los tiempos son milisegundos enteros absolutos. El inicio se incluye y
  el fin se excluye. Ordená secciones y marcas sin solaparlas. Cada marca
  debe caber en su sección. Una sección puede estar vacía si hay al menos
  una marca en la guía.

### Entrenamiento auditivo

Abrí **Bajo → Oído**, elegí **Notas** y el nivel **Inicio**. Pulsá
**Comenzar ronda**. Podés escuchar **Referencia · La1** antes de cada
reto para comparar con la tercera cuerda al aire. Con **Escuchar reto**
se reproduce la pregunta. Las opciones aparecen al terminar el audio.
Cada ronda tiene cinco preguntas y se puede completar sin micrófono.

- **Notas** empieza con las cuatro cuerdas al aire. En **Usar diapasón**
  elegí la altura y la octava. La1 se acepta tanto en La al aire como en
  el quinto traste de Mi. Con niveles más altos llegás al traste 12.
- **Intervalos** pide reconocer la distancia entre dos sonidos. Si usás
  el diapasón o el bajo, devolvé la segunda nota. De Mi1 a Si1 hay una
  quinta justa de siete semitonos.
- **Ritmos** combina ataques y silencios en cuatro pulsos a 75 BPM. Cada
  pulso tiene dos corcheas. Elegí el patrón o pulsá **Marcar el ritmo**.
  Esperá cuatro clics y, en tu turno, tocá la superficie o presioná la
  barra espaciadora en cada ataque. En la revisión, compará las dos filas.
- **Fundamentales** pide la nota que da nombre a la tríada, en cualquier
  octava. En las inversiones puede diferir de la nota más grave.
  Respondé con una sola nota.
- **Frases** propone melodías de dos a cinco notas. Seleccioná la secuencia
  completa, armala en el diapasón o repetila con el instrumento.

Para **Responder con el bajo**, conectá y calibrá la entrada antes de
comenzar la ronda. Usá auriculares para evitar que el micrófono capte
el ejemplo. Apagá las cuerdas al terminar de escuchar y esperá la señal
para tocar. Separá cada ataque. Para responder ritmos con el instrumento,
primero usá **Calibrar ritmo** en **Práctica** con esa misma entrada.
Si se pierde la señal o la lectura es inestable, podés reintentar o elegir
una opción sin sumar un error. Si el navegador bloquea el audio, revisá el
volumen y la salida, y volvé a escuchar.

Podés volver a escuchar sin cambiar de pregunta. Si pedís una pista o
acertás en el segundo intento, se cuenta un acierto con ayuda. Revelar
antes de responder cuenta como omisión. Tras un intento incorrecto,
revelar o volver a fallar cuenta como un único error. El resumen permite
repetir preguntas sin modificar el resultado original.

Al entrar se pausa la rutina y se detiene cualquier grabación activa.
Las tomas temporales siguen en **Mis tomas** mientras estés en Bajo.
El entrenamiento auditivo no graba, no genera informes y no suma minutos
ni logros. Ocultar la pestaña interrumpe el sonido. Las rondas quedan en
memoria y se descartan al cerrarlas, cambiar de sección o salir de la cuenta.

### Biblioteca de canciones

En **Bajo → Canciones**, buscá «ultimo» y elegí **Rock** e **Inicial**.
En **Último tren**, seleccioná **Estribillo 2** para empezar en el compás 13.
Para ensayar la primera transición, elegí **Estrofa 1 → Estribillo 1** en
**Unir secciones** y poné **50 %**. Se activa **Repetir** para los compases
4 y 5. Con **Cuenta previa** oís cuatro pulsos solo al empezar.

- **Escuchar ejemplo** reproduce el bajo de referencia. **Tocar con guía**
  deja libre esa línea para vos, con tablatura, clic y batería ajustables.
  Podés tocar sin conectar el bajo. Probá también 75 % y 100 %.
- Elegí una aparición, ajustá **Desde** y **Hasta** o volvé a **Obra completa**.
  En la vista fija podés recorrer partituras largas de a ocho compases.
- En **¿Cómo te salió?** evaluá la sección y la obra por separado. Las
  repeticiones de una sección comparten la marca. Cada edición o copia
  empieza sin evaluar. El ensayo queda fuera de las sesiones, los minutos
  y los logros del curso. Si entrás en **Canciones** durante una práctica,
  el cronómetro se pausa. Elegí **Volver a la práctica** y **Reanudar** para seguir.

El catálogo incluye [tres composiciones originales](public/bass/README.md).
Para sumar material propio o autorizado, descargá la [plantilla JSON v1](public/bass/plantilla.json),
editá una copia en UTF-8 y elegí **Importar JSON**. Podés escucharla antes
de confirmar o cancelar. Para repetir una pieza idéntica, elegí **Guardar
como copia**. El identificador junto a «Importada» distingue las copias.

El archivo admite hasta 256 KiB y 256 compases contando repeticiones.
Conservá los campos de la plantilla, sin agregar enlaces, código ni otros campos.

- Usá `version` 1, `title`, `style` y `key` en texto plano de hasta 120 caracteres,
  `difficulty` igual a `inicial`, `media` o `avanzada` y `bpm` entero de 40 a 200.
- En `sections`, cada sección lleva un `id` único de 1 a 64 caracteres
  (letras ASCII, números, guion o guion bajo), `name` en texto plano y
  al menos un compás en `bars`. En `order` escribí los IDs en orden de
  interpretación. Por ejemplo, `["a","b","a"]` repite la primera sección.
- Cada compás de 4/4 contiene 4, 8 o 16 celdas de igual duración.
  La primera cifra indica la cuerda (1 Sol, 2 Re, 3 La, 4 Mi) y las demás
  el traste de 0 a 12. Así, `"40"` es Mi al aire, `"312"` es el traste
  12 de La y `"-"` es un silencio.

Las importaciones y evaluaciones se guardan en IndexedDB por cuenta y
navegador. No se suben a PocketBase ni se sincronizan. Borrar los datos
del sitio puede hacer que se pierdan. **Exportar JSON** guarda la partitura
sin cuenta ni evaluaciones. Para recuperarla o pasarla a otro dispositivo,
importá el archivo y confirmá. **Eliminar pieza** requiere confirmación
y borra también su avance. Si falta espacio, exportá antes de liberar
espacio y volver a intentar. Si el almacenamiento está bloqueado, seguís
teniendo el catálogo, la vista previa y la exportación.

### Banda virtual

Para empezar, abrí **Bajo → Banda libre**. Elegí **Rock** en Mi, dejá el
tempo en 60 BPM y elegí los compases 1 a 2 en **Desde** y **Hasta**.
Pulsá **Tocar con banda**. Después de cuatro clics, tocá Mi al aire en
el primer compás y Do en el segundo (tercer traste de la cuerda La).
Con **Repetir**, la vuelta dura ocho segundos y la cuenta suena una sola vez.

- **Ahora** muestra el acorde actual y **Sigue** anticipa la próxima entrada.
  El mapa agrupa dieciséis posiciones de ataque en cuatro pulsos. La batería
  ocupa tres filas y comparte un control de volumen.
- Elegí rock, blues de doce compases, pop, funk o reggae y cualquiera de
  las doce tónicas. Cambiar la base o la tonalidad detiene el sonido y
  vuelve a seleccionar la cuenta previa. El tempo admite enteros de 40
  a 200 BPM. Confirmá los campos con Enter o al salir del campo.
- Pulsá el nombre de un instrumento para silenciarlo o recuperar su último
  nivel. El bajo guía empieza apagado en el ensayo libre. **Silenciar banda**
  conserva el clic y la escucha de tu instrumento. Podés ensayar sin
  conectar el bajo. Si el navegador bloquea el audio, seguí los acordes
  y el pulso visual.
- En **Práctica**, el selector **Banda** aparece en las lecciones compatibles,
  entre ellas **Tu primer pulso**. Se inicia en **Sin banda**. Al elegir
  una base, la batería del arreglo reemplaza la percusión básica.
  **Escuchar ejercicio** usa la línea original y **Tocar** silencia el
  bajo de referencia. Cada intento evaluado tiene su propia cuenta previa.
  Cambiar la base o el tempo interrumpe la evaluación en curso.
- **Explorar en banda libre** pausa la rutina si estaba en marcha. El ensayo
  libre no guarda tiempo, informes ni logros. Podés volver a la misma lección.
  Ocultar la pestaña o salir del módulo detiene el audio.

Para comprobar la separación de señales, usá auriculares con cable. Conectá
el Rocksmith, calibrá y compará la escucha directa con el amplificador
mientras suena una vuelta. Al silenciar tu bajo, la banda debe continuar.
Para probar con micrófono, seleccioná esa entrada, volvé a calibrar y
comprobá que el medidor quede en reposo al apagar las cuerdas. Si capta el
acompañamiento, bajá su nivel o silenciá la banda.

La banda usa [arreglos y síntesis locales](public/bass/README.md) y el
mismo reloj de la tablatura. La guitarra y el teclado usan hasta tres
voces simultáneas cada uno y el bajo libre usa una. La batería combina
bombo, caja y hi-hat. El límite suave de la mezcla deja margen para el
clic, que tiene su propia salida. La escucha del instrumento sigue su
propio recorrido. No se agregan campos, permisos ni migraciones.

### Conexión opcional del instrumento

1. Conectá el cable Real Tone al bajo y al USB, o usá una interfaz de audio
   o un micrófono frente al amplificador. Abrí la aplicación por HTTPS o
   en la computadora local. No hace falta ejecutar Rocksmith.
2. Pulsá **Conectar bajo**. El permiso de micrófono del navegador también
   cubre los dispositivos USB. Elegí la entrada, por ejemplo
   **Rocksmith USB Guitar Adapter**, y verificá que su medidor responda.
3. Pulsá **Calibrar entrada**. Hacé silencio dos segundos. Después tocá Mi
   al aire varias veces durante cinco segundos. Si la señal es débil,
   revisá el volumen y la conexión. Si se recorta, bajá la ganancia.
   Si hay ruido, apagá otras fuentes de sonido y repetí la prueba.
4. Para oír tu instrumento, usá auriculares con cable y pulsá **Escuchar mi bajo**.
   Confirmá con **Tengo auriculares · Activar**. La escucha empieza al 15 %.
   Subí de a poco **Volumen de mi bajo**. Si la calibración detectó una señal
   limpia pero tenue, compensa el nivel solo para la escucha. **Salida** indica
   el nivel enviado por la aplicación a los auriculares. Si sigue sonando bajo,
   aumentá **Refuerzo de escucha** poco a poco, hasta +12 dB. Se reinicia
   al silenciar y no afecta el medidor de entrada. La mezcla del ejemplo
   se controla por separado. Si hay retardo o acople, pulsá
   **Silenciar** para mantener solo el medidor. **Desconectar** libera la entrada.
   Pausar la rutina, ocultar la página, salir de Bajo o cerrar sesión también
   corta la captura. Para retomarla hay que volver a conectarse.

Si la entrada no figura, comprobá el dispositivo de grabación en el sistema,
los permisos del sitio y si otra aplicación está usando la interfaz.
El análisis de nivel y la escucha son locales. Conectar, calibrar, afinar,
amplificar o evaluar no inicia una grabación. La calibración comprueba
el nivel de señal y el ruido. Para grabar hace falta una confirmación aparte.

### Grabar y comparar tomas

1. En **Bajo**, conectá la entrada y comprobá su nombre. En **Grabaciones**
   pulsá **Grabar toma**. El micrófono puede captar voces, parlantes y otros
   sonidos del ambiente. Usá auriculares y evitá grabar a otras personas.
2. Elegí **Entrada limpia** para tomar el instrumento sin efectos ni activar
   la escucha. Para elegir **Amplificada**, activá primero el amplificador
   en **Limpio** o **Saturado** con volumen. La toma incluye sus efectos,
   el nivel y el limitador. El clic, la banda y el ejemplo quedan fuera de
   la mezcla digital en ambos modos.
3. Pulsá **Confirmar grabación**. Para comparar con una lección, elegí
   antes el fragmento y la velocidad y, una vez grabando, pulsá **Tocar**
   o **Escuchar ejercicio**. Se usa el primer pulso musical después de la
   cuenta. Podés grabar también en **Banda libre** o **Canciones** y escuchar
   esas tomas sin sincronización con el ejemplo.
4. Tocá el pasaje y usá **Detener grabación** en el indicador con el tiempo
   y la señal elegida. También aparece en la tablatura ampliada y en pantalla
   completa. Detener solo la grabación deja la entrada conectada.
5. Repetí el pasaje con el mismo tempo. En **Mis tomas**, asigná **A** y
   **B** en la lista. Pulsá **Reproducir** y alterná **Toma A**, **Ejemplo
   de A** y **Toma B**. Usá **Ir al primer pulso** o tocá la forma de onda.
   Con teclado, enfocá la onda y usá las flechas para ajustar de a 50 ms.

Para conservar la posición se necesita el mismo ejercicio, versión, tramo
y tempo, con inicio musical conocido. Si la grabación empezó a mitad del
ejercicio o no se llegó al primer pulso, escuchá por separado. El retardo
del equipo puede requerir un ajuste manual de posición.

Cada toma termina al llegar a **5 minutos o 32 MiB**, lo que ocurra antes.
Pausar la práctica o la reproducción, perder o cambiar de entrada u ocultar
la página interrumpe la captura. Una toma amplificada termina también al
silenciar, bajar a cero, apagar el amplificador o pasar a Directo. No se
reanuda sola. Si hay audio recuperable se ofrece para revisión.

**Las tomas son temporales hasta que pulsás Guardar toma.** Salir de Bajo,
recargar o cerrar sesión descarta las temporales. Las guardadas quedan en
IndexedDB para esa cuenta, navegador y sitio. Limpiar los datos del sitio
puede borrarlas. En equipos compartidos, otras personas con acceso al perfil
del navegador podrían leer los datos locales. Exportá tus archivos y eliminá
las tomas cuando termines. El borrado confirmado retira el audio y sus datos
de la aplicación. Las copias exportadas se eliminan por separado.

**Exportar** descarga el formato original. En las pruebas de Chromium con
entradas simuladas se obtuvo WebM con Opus. También se detectan Ogg con Opus
y MP4 de audio según el soporte del navegador. Si no hay formato compatible
podés seguir practicando. Si falla la lectura o no hay espacio para guardar,
exportá el archivo antes de salir.

Las tomas, sus formas de onda y las referencias de grabación no se envían
a la API, PocketBase ni servicios externos. No se guardan nombres de equipos.
Para retirar la captura sin perder la exportación y el borrado, compilá
con `NEXT_PUBLIC_BASS_RECORDING=off` y mantené la sección **Mis tomas**
y la base local `epixodo-bass-takes` en el mismo origen.

### Amplificador virtual

Con el instrumento conectado, abrí **Amplificador virtual**. Empieza en
**Limpio**, con los ajustes planos y la escucha apagada. Usá auriculares
con cable, especialmente si captás el bajo por micrófono para evitar acoples.
Pulsá **Activar amplificador** y confirmá los auriculares. El volumen inicial
es del 15 %. La calibración previa ayuda si el cable entrega poca señal.

- **Directo** permite comparar el sonido original y conserva el control de
  refuerzo. **Limpio** permite ecualizar y comprimir. **Saturado** añade
  distorsión suave al subir la ganancia.
- **Ganancia** (−12 a +18 dB) regula cuánto entra a los efectos. **Graves**,
  **Medios** y **Agudos** (−12 a +12 dB) ajustan el cuerpo, la presencia y el
  brillo. **Compresión** (0 a 100 %) empareja los ataques fuertes y débiles.
  **Volumen** (0 a 100 %) regula la salida de los tres modos. Con el teclado,
  usá Tab para elegir el control y las flechas para ajustarlo.
- Si se recorta la **entrada**, bajá el nivel del instrumento o de la interfaz.
  Si actúa el limitador de **salida**, bajá la ganancia, el refuerzo o el
  volumen de escucha. El limitador no repara una entrada ya recortada.
- **Silenciar** corta el sonido y mantiene el medidor. **Apagar amplificador**
  tampoco activa la escucha directa. **Restablecer y silenciar** vuelve a
  Limpio con ganancia y bandas en 0 dB y compresión apagada. Desconectar
  descarta todos los ajustes. Si fallan los efectos, elegí explícitamente
  **Activar escucha directa** o seguí practicando sin escucha.

Los efectos se aplican en el navegador, por separado del afinador, la
evaluación, el ejemplo, el clic y la batería. Si sentís retardo, compará
Directo y Limpio con la misma cuerda y salida, primero sin compresión.
**Datos de audio** muestra la frecuencia y los tiempos que informa el
navegador. El retardo total también depende del equipo. El ajuste de ritmo
solo modifica la evaluación. Los ajustes no se guardan. Solo una grabación
amplificada confirmada conserva el sonido procesado.

### Afinador

Abrí **Afinador** junto a **Conectar bajo**, antes de iniciar la rutina o
durante la preparación. Abrirlo no inicia el reloj ni solicita permisos.
Para medir, conectá la entrada, calibrala y tocá una cuerda por vez, apagando
las demás. El volumen y el refuerzo de escucha no cambian la lectura.

- **Automático** busca la cuerda al aire más cercana entre Mi1, La1, Re2 y
  Sol2. Si está a más de un semitono, elegí la cuerda manualmente.
- **Manual** mantiene el objetivo que elijas en **Cuerdas al aire**. «Subí»
  indica que la nota está grave y «Bajá» que está aguda. Ajustá de a poco.
  La escala mide cents (100 por semitono). «Afinada» requiere mantenerse
  a 5 cents o menos del objetivo durante al menos 300 ms.
- **Cromático** reconoce una nota por vez de Mi1 a Sol3. Probá el quinto
  traste de Mi y después La al aire. Ambos producen La1. La lectura identifica
  la nota sin deducir qué cuerda tocaste.

El botón ▶ de cada cuerda reproduce la referencia para afinar de oído, incluso
sin entrada o si el navegador no admite el análisis. La medición se pausa
durante la referencia y la reproducción del curso. Apagá las cuerdas y volvé
a pulsar cuando termine el sonido. Si la lectura es inestable, reducí el
ruido de fondo y repetí la calibración. Cerrá **Afinador** para dejar de
analizar notas o pulsá **Desconectar** para liberar también la entrada.
El afinador funciona localmente. La evaluación es opcional y se activa en
la práctica interactiva.

### Práctica interactiva

Elegí una lección, el tramo y la velocidad. Escuchá el ejemplo y pulsá
**Tocar**. Hay cuatro pulsos previos en cada intento. El bajo del ejemplo
queda silenciado, la tablatura marca el pulso y la guía anticipa la próxima
nota. **Repetir** vuelve a contar antes de cada intento. En el ejemplo,
la cuenta previa es opcional y solo se oye al iniciar el bucle.
Sin entrada calibrada podés seguir la guía sin recibir puntuaciones.

1. Para recibir correcciones, usá auriculares, conectá el bajo y calibrá la
   entrada. Si el micrófono capta la batería, bajala en la mezcla.
2. Pulsá **Calibrar ritmo**. Esperá cuatro clics y tocá ocho veces Mi al
   aire, una vez por pulso, apagando la cuerda entre ataques. El ajuste
   aproximado incluye tu reacción y la latencia del equipo. Requiere al
   menos seis ataques consistentes y una desviación absoluta mediana de
   hasta 60 ms. Podés corregirlo con el deslizador o repetir la prueba.
   Al cambiar de entrada hay que recalibrar. El ajuste modifica la medición
   del ritmo, sin cambiar el retardo que escuchás.
3. Pulsá **Tocar** y revisá las posiciones al terminar. ✓ indica acierto,
   ! indica algo para corregir y ? indica señal dudosa. Una nota es correcta
   dentro de ±50 cents. Para el ritmo se admite hasta un cuarto de columna
   o 100 ms, lo que sea menor. El silencio permite 50 ms para apagar la cuerda.
   Podés repetir el primer compás con errores o tocar más lento si las
   corcheas no dan tiempo suficiente para reconocer la altura.
4. La cobertura es la proporción de posiciones evaluables. Las omisiones
   con señal fiable y los ataques extra afectan el resultado. La continuidad
   compara la mejor racha con las posiciones evaluadas. El general promedia
   las métricas aplicables y requiere ritmo calibrado y un 80 % de cobertura.
   **Sin datos** indica que faltó evidencia. Una pausa, un cambio de tramo,
   tempo o bloque y una desconexión interrumpen la vuelta incompleta.
5. Solo **Comenzar práctica** o **Reanudar** ponen en marcha el reloj.
   Con una sesión abierta, elegí **Adjuntar informe** en la vuelta que quieras
   guardar y después **Terminar → Guardar práctica**. Podés quitarlo o
   reemplazarlo. Tu autoevaluación sigue siendo manual. El historial privado
   conserva solo el tramo, tempo, estado de calibración y conteos del informe.
   El informe no incluye audio, pulsaciones individuales ni datos de dispositivos.

### Tablatura en movimiento

En **Patrón de práctica**, elegí **En movimiento** para ver las notas acercarse
desde la derecha. Tocá cuando el número cruce la línea vertical. Las cuerdas,
de arriba abajo, son Sol, Re, La y Mi. El 0 indica una cuerda al aire, los
otros números indican el traste y × pide apagar las cuerdas. La «y» marca
la segunda corchea del pulso. A 60 BPM, cada pulso dura un segundo.
Para semicorcheas contá «uno e y a», cuatro partes de 250 ms a ese tempo.
En vista fija los compases de 16 columnas se leen en dos filas. La raya
**—** pide sostener sin pulsar otra vez y **>** indica un acento.
En una misma cuerda, **3s5** desliza del tres al cinco, **0h2** liga desde
el aire al dos y **2p0** liga desde el dos al aire. **T** indica un golpe
de pulgar. Las técnicas se escuchan en **Escuchar ejercicio**.

- Podés alternar con **Vista fija** durante el ejemplo o el intento sin
  reiniciarlo. Esta vista marca la columna actual y pasa de compás en
  compás. Se activa automáticamente si preferís movimiento reducido.
- **Ampliar** permite ensayar con espacio adicional y entrar en **Pantalla
  completa** si el navegador lo permite. Usá **Cerrar vista** o Escape para
  volver. La pausa y **Silenciar** (si estás escuchando tu bajo) también
  están disponibles en la vista ampliada.
- En una vuelta evaluada, las marcas aparecen al cerrar cada posición y
  resolver el sonido. La racha cuenta aciertos consecutivos. Una posición
  incierta interrumpe la racha sin sumar un error. Al terminar, el informe
  definitivo considera también los últimos sonidos recibidos.

Para **Repaso automático**, calibrá entrada y ritmo, elegí 100 % de velocidad
y activá la casilla antes de pulsar **Tocar**. Esta opción y **Repetir** se
alternan. Con al menos 80 % de cobertura y un error fiable se aísla el primer
compás difícil. Cada vuelta empieza con cuatro pulsos de entrada. El tempo
baja 5 BPM por vuelta fallida hasta un mínimo de 40. Dos vueltas perfectas
seguidas recuperan 5 BPM, sin superar el objetivo. El repaso termina al
recuperarlo, al faltar señal fiable o tras cinco vueltas.

**Detener repaso** interrumpe la serie. Al finalizar, **Retomar tramo
original** recupera los compases y el tempo iniciales. El informe del tramo
original se conserva durante el repaso y se puede adjuntar a la sesión.
El ensayo utiliza el mismo reloj de práctica. Para practicar al 50 % o 75 %
podés usar **Repetir** a velocidad constante.

### Preparación y despliegue

La ampliación del curso usa el esquema de Bajo existente y no requiere
migración adicional. Publicá primero el lector de versiones y la API con el
catálogo completo. Después habilitá los niveles en orden en el cliente.
Antes de reemplazar una versión publicada, guardala en `historical` de
`app/modules/bass/course.ts` y aumentá la versión de su reemplazo. Para
revertir un nivel, pasá sus lecciones a ese registro y retiralo de `levels`.
Conservá el lector para historial, borradores y guardados pendientes.
No elimines sesiones. Para instalaciones nuevas, seguí estos pasos.

1. Configurá la URL y las credenciales de servidor de PocketBase como para
   los demás scripts de esquema. Confirmá la instancia de destino. Ejecutá
   `npm run schema:bass` antes de publicar la aplicación. Crea la colección
   privada `bass_practice_sessions` si falta. Si existe, verifica los campos,
   reglas e índices antes de añadir únicamente `practice_report` (JSON opcional,
   máximo 4096 bytes). Repetí la ejecución para comprobar la idempotencia.
   Publicá primero el esquema, después la API compatible con sesiones con y
   sin informe y por último los controles. Si falta el campo, se puede quitar
   el informe antes de guardar.
2. Ejecutá `npm run test:bass`, `npm run test:access`,
   `npm run test:normalized-persistence`, `npm run lint` y `npm run build`.
   Las pruebas de Bajo usan datos simulados y no requieren credenciales.
3. Publicá la aplicación. En una cuenta de prueba guardá una práctica con
   un comentario y comprobá la duración en Hoy y el comentario en Historial.
   Con una segunda cuenta sin historial verificá que el resumen no aparezca,
   que el recorrido esté en cero y que no se vea el comentario. Al deshabilitar
   Espacio personal para esa cuenta, comprobá que Bajo desaparezca y su API
   responda 403. Restaurá los permisos de prueba al terminar.
4. Para revertir la evaluación, retirale al cliente la opción de adjuntar
   informes nuevos. Conservá el lector, la API compatible con reintentos, la
   columna opcional y los registros anteriores. El espacio sincronizado y los
   permisos MCP no requieren migración.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
