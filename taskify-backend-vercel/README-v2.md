# Taskify v2 Sync & Master/Instance Contract

## Overview
v2 splits tasks into:
- **`TaskTemplate`**: The task definition / recurrence or schedule rule (`single`, `recurring`, `scheduled`).
- **`TaskInstance`**: Individual occurrences with a unique index on `(template_id, occurrence_date)`.
- **`TaskChangeLog`**: Append-only outbox keyed by monotonic `_id` (`{ user_id, _id }`).

## Sync Endpoint: `GET /api/tasks/sync`

### Query Parameters
| Param | Type | Default | Description |
|---|---|---|---|
| `cursor` | string (ObjectId) | — | Last `TaskChangeLog._id` seen by the client. Omit on first sync. |
| `now` | ISO 8601 string | server `new Date()` | Reference timestamp for the live window. |
| `lookaheadDays` | number | `30` | Days ahead of `now` for the live window. |
| `lookbackDays` | number | `7` | Days behind `now` for the live window. |
| `limit` | number | `200` | Max change-log rows per page (1–500). |
| `relevanceAfter` | string (ObjectId) | — | Keyset cursor for paging unchanged-but-relevant live-window rows. |

### Response Shape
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

### Cursor Semantics
- `nextCursor` is the last `TaskChangeLog._id` processed. Pass it as `cursor` on the next sync.
- Soft-deleted entities are returned in `templates` / `instances` with `deleted_at` set.
- Hard-deleted entities (whose change-log row still exists) are returned in `tombstones` as `{ entityType, id }`.
- Unchanged-but-relevant entities in `[now - lookbackDays, now + lookaheadDays]` are appended (deduplicated) so new installs see the live window without a full history pull.

### Full Resync Required Condition
If the client's `cursor` is older than the oldest surviving `TaskChangeLog` row or older than `TOMBSTONE_RETENTION_DAYS` (default `180` days), the server returns:
```json
{ "fullResyncRequired": true }
```
When this happens, the client must discard its local `cursor` and local v2 cache and perform a fresh sync without `cursor`.
