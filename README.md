# Clinic appointment API

Small REST API for booking clinic appointments, viewing clinician schedules, and listing upcoming appointments for admins. Built with **Express**, **TypeScript**, **SQLite** (`better-sqlite3`), and **Zod** validation.

Role-based auth simulation uses the **`X-Role`** header (`patient`, `clinician`, or `admin`).

## Requirements

- **Node.js** 24.14.0+ (see [`package.json`](package.json) `engines` and [`.node-version`](.node-version))
- Or **Docker** (see below)

## Install and run (local)

```bash
npm install
npm run dev
```

Production-style run:

```bash
npm run build
npm start
```

Defaults:

- Server: `http://127.0.0.1:3000` (override with `PORT`)
- SQLite file: `./data/clinic.db` (override with `DATABASE_PATH`)

## Tests

```bash
npm test
```

- **Integration:** [`tests/appointments.integration.test.ts`](tests/appointments.integration.test.ts) (HTTP + SQLite file)
- **Unit:** colocated as `*.test.ts` next to the module under test (e.g. [`src/services/appointments.test.ts`](src/services/appointments.test.ts), [`src/middleware/requireRole.test.ts`](src/middleware/requireRole.test.ts))

## Docker

Build

```bash
docker build -t clinic-appointment .
```

Run

```bash
docker run --rm -p 3000:3000 clinic-appointment
```

Run (persist the database file on the host)

```bash
docker run --rm -p 3000:3000 -v clinic-data:/data -e DATABASE_PATH=/data/clinic.db clinic-appointment
```

OpenAPI spec is copied into the image; Swagger UI is at `http://localhost:3000/api-docs`.

## OpenAPI / Swagger UI

With the server running, open **`/api-docs`**. The spec lives in [`openapi.yaml`](openapi.yaml).

The docs UI is **public** (no `X-Role` required)

## Example requests (`curl`)

Replace ISO times with future timestamps when running.

**Create appointment (patient):**

```bash
curl -sS -X POST http://127.0.0.1:3000/appointments \
  -H 'Content-Type: application/json' \
  -H 'X-Role: patient' \
  -d '{
    "clinicianId": "dr-smith",
    "patientId": "patient-42",
    "start": "2026-12-01T15:00:00.000Z",
    "end": "2026-12-01T15:30:00.000Z",
    "clinicianName": "Dr. Smith",
    "patientName": "Alex"
  }'
```

**Clinician schedule:**

```bash
curl -sS 'http://127.0.0.1:3000/clinicians/dr-smith/appointments' \
  -H 'X-Role: clinician'
```

Optional query: `from`, `to` (ISO datetimes), `limit`, `offset`.

**Admin — all upcoming appointments:**

```bash
curl -sS 'http://127.0.0.1:3000/appointments' \
  -H 'X-Role: admin'
```
