# Taskify v2 API Documentation

## Overview
v2 replaces the single `Task` collection with a master/instance model:
- **`TaskTemplate`**: Task definition / recurrence or schedule rule (`single`, `recurring`, `scheduled`).
- **`TaskInstance`**: Individual occurrence linked by `template_id` with a unique index on `(template_id, occurrence_date)`.
- **`TaskChangeLog`**: Append-only outbox keyed by monotonic `_id` (`{ user_id, _id }`).

All `/api/tasks/*` endpoints require `Authorization: Bearer <JWT>` (`verifyToken` middleware).  
`/api/cron/*` endpoints require `Authorization: Bearer <CRON_SECRET>`.

---

## Feature Flag
- `USE_TEMPLATES_V2=true`: `POST /api/tasks` delegates to `POST /api/tasks/v2` and returns `{ template, instances }`.
- `USE_TEMPLATES_V2` unset / `false`: `POST /api/tasks` runs the legacy v1 creation path.

---

## Endpoints

### 1. Create Task (v2)
**`POST /api/tasks/v2`**

Creates a `TaskTemplate` and (for `single` and `recurring`) its initial `TaskInstance` atomically, records `TaskChangeLog` entries, and sends silent `TASK_SYNC` push notifications.

#### Request Body
```json
{
  "title": "Daily Standup",
  "description": "Team sync",
  "dueDate": "2026-12-12T09:00:00.000Z",
  "subtasks": [
    { "title": "Prepare notes", "dueDate": "2026-12-12T09:00:00.000Z" }
  ],
  "timeSlots": [{ "hours": 0, "minutes": 30 }],
  "alarm_type": "push",
  "alarm_reminder_time": "2026-12-12T08:45:00.000Z",
  "recurrence": {
    "frequency": "daily",
    "daysOfWeek": [1, 3, 5],
    "dayOfMonth": 15,
    "lastWeekend": false,
    "timeOfDay": "09:00",
    "startDate": "2026-12-12T09:00:00.000Z",
    "endDate": "2027-01-12T09:00:00.000Z"
  }
}
```
- `recurrence.frequency`: `'none'` | `'daily'` | `'weekly'` | `'monthly'` | `'six-months'` | `'annually'` | `'schedule'` | `'scheduled'`.
- `type` resolution:
  - `'schedule'` / `'scheduled'` → `type: 'scheduled'` (creates 1 `TaskTemplate`, 0 `TaskInstance`s).
  - Any other non-`'none'` frequency → `type: 'recurring'` (creates 1 `TaskTemplate` + 1 initial `TaskInstance` at `calculateInitialDueDate(recurrence)`).
  - `'none'` or omitted → `type: 'single'` (creates 1 `TaskTemplate` + 1 `TaskInstance` at `dueDate` or tomorrow).

#### Response `201 Created`
```json
{
  "template": { "_id": "...", "type": "recurring", "next_occurrence_at": "..." },
  "instances": [{ "_id": "...", "template_id": "...", "status": "pending" }]
}
```

#### Errors
- `400 Bad Request`: Missing/invalid dates, `dueDate` in the past, or `endDate < startDate`.

---

### 2. Sync Changes & Live Window
**`GET /api/tasks/sync`**

Returns incremental changes since `cursor` plus unchanged-but-relevant entities in the live window.

#### Query Parameters
| Param | Type | Default | Description |
|---|---|---|---|
| `cursor` | string (ObjectId) | — | Last `TaskChangeLog._id` seen by the client. Omit on first sync. |
| `now` | ISO 8601 string | server `new Date()` | Reference timestamp for the live window. |
| `lookaheadDays` | number | `30` | Days ahead of `now` for the live window. |
| `lookbackDays` | number | `7` | Days behind `now` for the live window. |
| `limit` | number | `200` | Max change-log rows per page (clamped 1–500). |
| `after` | string (ObjectId) | — | Keyset tiebreaker when `cursor` is omitted. |
| `relevanceAfter` | string (ObjectId) | — | Keyset cursor for paging unchanged-but-relevant live-window rows. |

#### Response `200 OK`
```json
{
  "templates": [ ... ],
  "instances": [ ... ],
  "tombstones": [
    { "entityType": "instance", "id": "..." }
  ],
  "nextCursor": "6758...",
  "relevanceAfter": null,
  "hasMore": false
}
```

#### Full Resync Required
If `cursor` is older than the oldest surviving `TaskChangeLog` row or older than `TOMBSTONE_RETENTION_DAYS` (default `180`), the server returns:
```json
{ "fullResyncRequired": true }
```
The client must clear its local `cursor` and local v2 cache and perform a fresh sync without `cursor`.

#### Errors
- `400 Bad Request`: Invalid `now` or invalid `cursor` ObjectId.

---

### 3. Complete Instance
**`PATCH /api/tasks/instances/:id/complete`**

Marks a `TaskInstance` as `completed` in a transaction:
- Sets `status = 'completed'`, `completed_at = now`, `updated_at = now`.
- If the parent `TaskTemplate` is `type: 'recurring'`, updates `last_completed_occurrence_at`, recomputes `next_occurrence_at = calculateNextDueDate(occurrence_date, template.recurrence)`, and (if non-null and `<= recurrence.endDate`) idempotently upserts the next `TaskInstance` on `(template_id, occurrence_date)`.
- If `type: 'scheduled'`, transitions status only (does not auto-create next-day instances).
- Appends `TaskChangeLog` entries and sends `TASK_SYNC` push notifications for the new instance.

#### Response `200 OK`
```json
{
  "instance": { "_id": "...", "status": "completed", "completed_at": "..." },
  "nextInstance": { "_id": "...", "status": "pending", "occurrence_date": "..." }
}
```
(`nextInstance` is `null` for `single`, `scheduled`, or completed recurring series.)

#### Errors
- `404 Not Found`: Instance not found, soft-deleted, or not owned by user.

---

### 4. Edit Instance
**`PATCH /api/tasks/instances/:id`**

Updates mutable fields on a non-deleted `TaskInstance` (`_id`, `userId`, `template_id` are ignored) and appends a `TaskChangeLog` `upsert` row.

#### Response `200 OK`
Returns the updated `TaskInstance` document.

#### Errors
- `404 Not Found`: Instance not found, soft-deleted, or not owned by user.

---

### 5. Soft-Delete Instance
**`DELETE /api/tasks/instances/:id`**

Sets `deleted_at = now` and `updated_at = now` on the `TaskInstance` and appends a `TaskChangeLog` `delete` row.

#### Response `200 OK`
```json
{
  "message": "Instance soft-deleted",
  "instance": { "_id": "...", "deleted_at": "..." }
}
```

#### Errors
- `404 Not Found`: Instance not found, already deleted, or not owned by user.

---

### 6. Soft-Delete Template (Cascade)
**`DELETE /api/tasks/templates/:id`**

In a transaction, sets `deleted_at = now` on the `TaskTemplate` and cascades `deleted_at = now` to all its `pending` `TaskInstance`s, appending `TaskChangeLog` `delete` rows for each.

#### Response `200 OK`
```json
{
  "message": "Template and pending instances soft-deleted",
  "template": { "_id": "...", "deleted_at": "..." }
}
```

#### Errors
- `404 Not Found`: Template not found, already deleted, or not owned by user.

---

### 7. Monthly Cleanup Cron
**`POST /api/cron/cleanup-tasks`**

Requires `Authorization: Bearer <CRON_SECRET>`.
- **Job A**: Soft-deletes `TaskInstance`s where `status = 'completed'`, `completed_at < now - 30d`, and `deleted_at IS NULL`, emitting `TaskChangeLog` `delete` rows. Never touches `TaskTemplate`s.
- **Job B**: Hard-deletes `TaskInstance` and `TaskTemplate` tombstones where `deleted_at < now - TOMBSTONE_RETENTION_DAYS` (default `180`) without emitting change-log rows.

#### Response `200 OK`
```json
{
  "message": "Cleanup complete.",
  "soft_deleted_instances": 12,
  "hard_deleted_instances": 4,
  "hard_deleted_templates": 1
}
```
