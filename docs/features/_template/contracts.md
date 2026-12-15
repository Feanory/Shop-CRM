# Contracts: <feature name>

## DB schema (Prisma)
- Model / field / enum — why (AC-n). What the migration does to existing rows.

## API
### `POST /api/<path>` (AC-1, AC-2)
Request:
```json
{ "quantity": 1 }
```
Response `201`:
```json
{ "id": 1, "total": "450.00" }
```
Errors: `400` — <when, text>; `404` — ...; `409` — ...

## Shared types (`packages/shared`)
- ...

## Handoff
