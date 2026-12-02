## ADDED Requirements

### Requirement: Optional reminder on supported items
Epixodo SHALL allow one optional reminder on a task, calendar item, payment due date, or expectation. New and existing items SHALL default to having no individual reminder.

#### Scenario: Choose a time for a task
- **WHEN** a person configures a reminder for a task with a «Hacer el» or «Vence el» date
- **THEN** Epixodo SHALL offer a local time for the planned day or a time and day offset from the due date

#### Scenario: Set advance notice on a calendar item
- **WHEN** a person enables a reminder for a timed event
- **THEN** Epixodo SHALL offer 15 minutes, one hour, or one calendar day before the start

#### Scenario: Remind about a date-only item
- **WHEN** a person enables a reminder on a milestone, calendar deadline, upcoming payment, or expectation
- **THEN** Epixodo SHALL offer a local time and an offset from the item's date, including follow-up on or after an expectation's date

### Requirement: Scheduled delivery follows the item
Epixodo SHALL compute the send time in the saved time zone and update it when the item's date or start time changes. It SHALL suppress pending reminders on resolved or deleted items.

#### Scenario: Reschedule or complete an item
- **WHEN** a person changes the time or date of an item with a reminder, or completes a task, pays a payment, resolves an expectation, or deletes the item
- **THEN** Epixodo SHALL use the new time or suppress the pending reminder as appropriate

#### Scenario: Concurrent reminder checks
- **WHEN** two checks encounter the same due reminder for the same subscribed device
- **THEN** Epixodo SHALL use a durable delivery claim for that item and scheduled instant

### Requirement: Notification opens the original item
Epixodo SHALL deliver individual reminders to authorized subscriptions independently of the morning summary and open the matching item when a person taps a notification.

#### Scenario: Tap an individual reminder
- **WHEN** a person taps a reminder for an existing item
- **THEN** Epixodo SHALL open that item in its module after authentication
