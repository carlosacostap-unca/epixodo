## Context

Epixodo already sends a daily task summary through Web Push. Item editors save to the workspace and persist through owner-scoped PocketBase records.

## Goals

Let people choose when to act on an item and reach it directly from the alert. Preserve the daily overview as a separate notification.

## Decisions

- Store the optional reminder on the item. Date-based reminders combine a local time and a day offset. Timed events use advance notice from the start. Keep the chosen time zone when moving the date or time.
- Store the computed UTC send time with the normalized record so the scheduler can find due items without loading full workspaces. The workspace codec also preserves reminders in local and legacy data.
- Send through the existing Web Push job. Record a delivery per device, item, and scheduled instant to survive restarts and concurrent runs. Allow up to one hour of catch-up and stop sending timed event alerts once the event begins.
- Reuse the existing item dialogs. Place a compact «Recordarme» control beside the date fields. Use the shared workspace canvas, panel, border, and accent colors. Keep Geist for labels and use Geist Mono for the scheduled time.
- Use the existing planning task link and deep links that open the calendar item, payment, or expectation in its own module.

## Risks and Trade-offs

The existing five-minute polling interval gives the selected time a delivery window. If the server resumes after an outage, it can catch up within an hour and before a timed event begins.

## Migration Plan

Apply the additive PocketBase migration before deploying the app version. The migration leaves existing task, event, payment, and delivery records intact. A previous app version can continue using the same collections during rollback.
