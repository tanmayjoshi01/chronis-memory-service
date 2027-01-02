# Chronis - Privacy-first personal memory service

Chronis is a full-stack personal memory application for a simulated circular wearable locket. It captures text events, derives deterministic memories, recalls evidence with source citations, exports snapshots, and supports account-preserving captured-data erasure.

The wearable is a simulator; Chronis does not provide real microphone, Bluetooth, or physical-hardware integration.

## Project overview

Chronis provides:

- User registration, login, session restoration, logout, and CSRF protection.
- Device registration and bearer-secret authentication.
- A privacy switch that controls whether a device can ingest events.
- Idempotent event batches with duplicate and conflict detection.
- Deterministic explicit and repeated memories.
- UTC source-event-relative time resolution.
- Relevance-ranked recall with original source citations.
- Asynchronous JSON exports and authenticated downloads.
- Captured-data erasure that preserves the login account.
- Content-free privacy audit records with SHA-256 integrity-chain verification.

## Implemented features

### Frontend

The React 19 application includes a cinematic landing page, editorial authentication pages, Memory Observatory, device pairing, Capture Studio, timeline browsing, recall, and privacy controls.

Protected routes remain available at:

- `/dashboard`
- `/devices`
- `/capture`
- `/memories`
- `/recall`
- `/privacy`

Public routes include `/`, `/login`, and `/register`.

### Backend

The Express 5 API uses PostgreSQL 17 and Drizzle ORM. Ownership checks and transaction boundaries are enforced in controllers, services, repositories, and middleware.

## Technology stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite |
| Routing | React Router |
| Backend | Express 5, Node.js, TypeScript |
| Database | PostgreSQL 17 |
| ORM | Drizzle ORM and Drizzle Kit |
| Password hashing | Argon2 |
| Validation | Zod |
| Testing | Vitest |
| Security headers | Helmet |
| Session transport | HttpOnly cookies |

## Prerequisites

- Node.js and npm.
- PostgreSQL 17, or Docker with Docker Compose.
- A local `.env` file based on `.env.example`.

The verification environment used Node.js 26.15.1 and npm 11.21.3 on Windows.

## One-command setup

From the repository root:

```bash
npm run setup
```

The script:

1. Checks Node.js and npm.
2. Runs `npm install`.
3. Creates `.env` from `.env.example` only when `.env` does not exist.
4. Preserves an existing `.env`.
5. Detects Docker Compose and starts `compose.yaml`'s `db` service when available.
6. Runs database migrations.
7. Runs the repeatable synthetic seed.
8. Reuses or starts the backend and frontend.

The setup command was verified in an existing Windows development environment. Clean-machine verification is not claimed.

Default local URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Backend health: `http://localhost:5000/health/live`

Stop the setup processes with Ctrl+C. PostgreSQL data is not reset.

## Manual setup and troubleshooting

Install dependencies:

```bash
npm install
```

Copy `.env.example` to `.env` and replace placeholder secrets if needed.

Start PostgreSQL with Docker:

```bash
docker compose up -d db
```

Apply migrations:

```bash
npm run db:migrate -w @chronis/server
```

Run the seed:

```bash
npm run seed
```

Start the backend:

```bash
npm run dev:server
```

Start the frontend in a separate terminal:

```bash
npm run dev:web
```

If Docker Compose is unavailable, provide an existing PostgreSQL instance through `DATABASE_URL` and start only the application processes.

## Synthetic demonstration data

The seed creates independent local users:

- `seed-alpha@example.test`
- `seed-beta@example.test`

These are deliberately synthetic fixtures. The seed password is local demonstration-only data and must not be reused outside local development.

The seed creates enabled and disabled device states, explicit decisions and commitments, repeated person/place observations, and a late-arriving event. It does not delete unrelated records.

## Application usage

Register or sign in, then use the floating navigation to open the Locket, Capture, Timeline, Recall, and Privacy workspaces.

The Device page registers simulated lockets and presents one-time credentials. Credentials remain in React memory and are not written to local storage or session storage.

The Capture page requires both a selected device and temporary credential. Normal capture is disabled while the server reports the privacy switch OFF.

## System architecture

```mermaid
flowchart LR
    UI[React frontend] --> AUTH[Authentication middleware]
    UI --> DEVICEAUTH[Device bearer authentication]
    AUTH --> CTRL[Express controllers]
    DEVICEAUTH --> CTRL
    CTRL --> SVC[Application services]
    SVC --> REPO[Drizzle repositories]
    REPO --> DB[(PostgreSQL)]

    SVC --> MEMORY[Deterministic memory derivation]
    MEMORY --> REPO
    SVC --> RECALL[Deterministic recall]
    SVC --> EXPORT[Asynchronous export worker]
    SVC --> PRIVACY[Erasure and audit]
```

## Database design

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ DEVICES : owns
    DEVICES ||--o{ EVENTS : captures
    USERS ||--o{ MEMORIES : owns
    MEMORIES ||--o{ MEMORY_SOURCES : has
    EVENTS ||--o{ MEMORY_SOURCES : cited_by
    USERS ||--o{ EXPORT_JOBS : requests
    USERS ||--o{ AUDIT_ENTRIES : owns

    USERS {
        uuid id PK
        varchar email
        text password_hash
        varchar display_name
        timestamp created_at
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        varchar token_hash
        timestamp expires_at
        timestamp created_at
        timestamp revoked_at
    }
    DEVICES {
        uuid id PK
        uuid user_id FK
        varchar device_identifier
        varchar secret_hash
        boolean switch_state
        timestamp switch_updated_at
        timestamp created_at
    }
    EVENTS {
        uuid id PK
        uuid device_id FK
        varchar event_identifier
        bigint sequence_number
        timestamp captured_at
        text payload
        timestamp received_at
    }
    MEMORIES {
        uuid id PK
        uuid user_id FK
        varchar memory_type
        text content
        text normalized_content
        varchar deterministic_key
        timestamp first_observed_at
        timestamp last_observed_at
    }
    MEMORY_SOURCES {
        uuid memory_id PK,FK
        uuid event_id PK,FK
    }
    EXPORT_JOBS {
        uuid id PK
        uuid user_id FK
        varchar status
        timestamp requested_at
        timestamp completed_at
        timestamp snapshot_at
        jsonb artifact
    }
    AUDIT_ENTRIES {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar result
        timestamp occurred_at
        jsonb counts
        varchar previous_hash
        varchar integrity_hash
    }
```

## Authentication and access control

Sessions use an opaque random token stored only as an SHA-256 hash in PostgreSQL. The browser receives an HttpOnly session cookie. Registration and login use CSRF validation, and protected routes validate the session before loading user data.

The session cookie is HttpOnly and has Lax SameSite behavior. It is marked Secure in production. Logout revokes the stored session.

Registration and login routes are separately rate limited to ten requests per fifteen-minute window.

JWT authentication was considered but was not selected because opaque server-side sessions provide straightforward expiration and revocation.

## Password hashing

Passwords are hashed with Argon2id using the repository's verified configuration:

- Memory cost: 19456
- Time cost: 2
- Parallelism: 1
- Hash length: 32 bytes

Password hashes are not returned by login or user responses.

## Device authentication and privacy switch

Each device has an independent 32-byte random secret encoded in base64url. Only the SHA-256 hash is persisted.

Device-originated requests use bearer authentication. Ingestion revalidates the presented credential while the device row is locked.

The physical switch is not remotely connected to real hardware. The frontend reports and changes a simulated switch through real backend endpoints.

Timestamped reports use ISO 8601 UTC-capable timestamps. A stale report cannot replace a newer report. If reports have identical timestamps, OFF is preferred.

## Event ingestion and deduplication

The ingestion endpoint validates a batch of one to 100 events. Each event has an identifier, positive sequence number, ISO captured timestamp, and payload limit of 16 KB.

The Express body limit is 1 MB.

The event repository:

- Locks the owner first.
- Locks the device row.
- Revalidates the credential.
- Enforces the OFF switch state.
- Checks existing identifiers.
- Rejects conflicting payload, timestamp, or sequence combinations.
- Stores exact duplicates as duplicates rather than new events.

Late capture timestamps remain valid and are ordered by capture time.

## Memory formation

Memory derivation is deterministic and local. It does not use an external AI service.

An ordinary sentence is a repeated candidate unless it starts with an explicit decision or commitment pattern:

- `I decided to ...`
- `I will ...`

Repeated memories require observations on at least three distinct UTC calendar days within a 30-day qualifying window.

Memory identifiers are stable hashes of memory type and normalized content. Memory source relationships are regenerated transactionally after ingestion.

## Event-relative time resolution

Relative expressions are resolved against the source event's `capturedAt` UTC date, not the server clock or ingestion date.

Supported expressions include:

- Today
- Yesterday
- Tomorrow
- Last Monday through last Sunday
- Next Monday through next Sunday

UTC is used consistently. For example, if an event captured on Tuesday is captured on 2027-01-05, `last Tuesday` resolves to 2026-12-29, seven days earlier. Unsupported expressions remain unchanged rather than receiving invented dates.

## Recall and citations

Recall removes common stop words and ranks memories by keyword overlap, explicit-memory preference, most recent observation, and deterministic memory ID.

The response contains a grounded answer or a no-answer state, plus source citations carrying:

- Memory ID
- Event ID
- Event identifier
- Capture timestamp
- Excerpt

Recall never labels the deterministic engine as generative AI.

## Shared entities

Chronis uses strictly user-scoped memories. It does not maintain a global person or place entity graph.

If two users mention the same person or place, they receive independent memories. Recall, memory detail, events, and exports remain owner-scoped. Erasing one user does not affect another user's records.

## Export lifecycle

Exports are persistent jobs with pending, processing, completed, and failed states.

The snapshot and completion state are committed in a transaction under repeatable-read isolation. Snapshot fields are generated from only the requesting user's account, devices, events, memories, sources, and privacy audit metadata.

The export worker may recover persistent processing jobs. Downloads are unavailable after captured-data erasure removes the export job.

Export artifacts exclude password hashes, session tokens, raw credentials, and credential hashes.

## Captured-data erasure

Erasure requires the exact confirmation string `ERASE CAPTURED DATA`.

The transaction deletes the user's export jobs, memories, devices, and device-cascaded events. Device removal invalidates its credential. The user account and permitted content-free audit records remain.

Erasure is not account deletion.

## Content-free audit integrity

Audit entries include operation type, result, timestamp, permitted counts, and a SHA-256 chain hash.

The hash chain is recalculated from:

- User ID
- Action
- Result
- Counts
- Previous hash

Verification detects modified counts, action metadata, result metadata, broken links, and removed intermediate records.

The chain is tamper detection, not database immutability. A tail-only deletion may not be detectable without an external anchor, and a privileged database administrator can rewrite or remove data and hashes.

## Concurrency and transaction design

Ingestion acquires the owner lock before the device lock. The device row remains locked through credential validation and event insertion.

Verified behavior includes:

- Concurrent identical batches store one event and report one duplicate.
- Ingestion before erasure is removed by erasure.
- Erasure before waiting ingestion leaves the stale device unavailable.
- Export completion and erasure overlap cannot leave a downloadable stale artifact.
- Concurrent switch and ingestion operations preserve OFF-before-ingestion behavior.

These guarantees are established for the implemented transactions and tests, not universal concurrency correctness.

## Genuine loophole review

### Loophole 1: stale switch reports

Historical source:

- Commit `7c010ec`
- `apps/server/src/repositories/device.repository.ts`

Regression test:

- `apps/server/tests/before-fix-loopholes.test.ts`
- `stale ON report must not override newer OFF report`

Before-fix behavior:

- The stale ON report changed the state back to ON.
- The test failed: expected `false`, received `true`.

Fix:

- Added report timestamp handling.
- Added a row lock.
- Rejected stale timestamps.
- Prefer OFF for equal timestamps.

After-fix behavior:

- The identical regression test passed.

Privacy impact:

- A delayed or older ON report could otherwise re-enable capture after a newer OFF report.

### Loophole 2: credential revalidation

Historical source:

- Commit `7c010ec`
- `apps/server/src/repositories/event.repository.ts`

Regression test:

- `apps/server/tests/before-fix-loopholes.test.ts`
- `ingestion must revalidate credentials inside the transaction`

Before-fix behavior:

- A mismatched credential accepted and inserted one event.
- The test received a resolved promise instead of rejection.

Fix:

- Revalidate the presented credential hash against the locked device row inside the ingestion transaction.

After-fix behavior:

- The identical regression test passed.

Privacy impact:

- Deleted or invalidated devices must not recreate captured data.

The historical tests were reproduced in an isolated Git worktree from commit `7c010ec`. The worktree was removed after verification.

Corrected regression command:

```bash
npm run test -w @chronis/server -- tests/before-fix-loopholes.test.ts
```

## Automated testing

Run the complete server suite:

```bash
npm run test -w @chronis/server
```

Run server and web checks:

```bash
npm run typecheck:server
npm run build:server
npm run typecheck:web
npm run build:web
npm run db:check -w @chronis/server
npm audit
```

The latest verified suite contains 97 tests across 16 test files. No code coverage percentage is claimed.

Test coverage includes authentication, password hashing, sessions, ingestion, switch lifecycle, memory rules, memory persistence, recall, privacy, exports, erasure, temporal resolution, audit integrity, and cross-user isolation.

## Known limitations

- Audit tail deletion and full-chain rewriting may require an external append-only anchor.
- Memory regeneration can become expensive for large histories.
- Deterministic memory and recall rules have limited semantic understanding.
- The wearable is simulated; no real microphone or Bluetooth integration exists.
- Clean-machine setup has not been independently verified.
- Full 1280 x 800, 768 x 1024, and 390 x 844 browser screenshots were not captured.
- Export inspection was performed through synthetic local API runs; the sample files were removed after verification.

## Future improvements

Possible future work includes:

- External audit anchoring or append-only audit storage.
- Automatic database migration waits in setup.
- Cross-platform browser health checks.
- Stronger semantic memory matching.
- Real wearable hardware integration.
- Export artifact streaming or object storage.
- Long-history memory indexing.

## Repository structure

```text
apps/server/
  src/controllers/
  src/middleware/
  src/repositories/
  src/routes/
  src/scripts/
  src/services/
  src/utils/
  src/validators/
  tests/
apps/web/
  src/components/
  src/pages/
  src/services/
scripts/
compose.yaml
.env.example
```

## Demonstration guide

1. Register a synthetic account and sign in.
2. Open Devices and register a locket.
3. Save the one-time credential temporarily.
4. From Capture, attempt capture while OFF and observe the real 403 rejection.
5. Report ON.
6. Submit `I decided to study PostgreSQL.`
7. Submit `I will complete the Chronis assignment.`
8. Submit the repeated PostgreSQL phrase across three distinct UTC days using the demonstration tool.
9. Retry the exact batch and confirm duplicate counts.
10. Submit a conflicting duplicate and confirm rejection.
11. Submit a late-arriving event.
12. Open Timeline and inspect memories and source events.
13. Ask `What did I decide about PostgreSQL?`
14. Ask an unrelated question and confirm the no-answer state.
15. Request an export and wait for completion.
16. Download the JSON export.
17. Erase captured data with `ERASE CAPTURED DATA`.
18. Confirm old credentials are rejected and recall no longer returns erased content.
19. Inspect the content-free audit.
20. Sign out and verify protected-route redirection.
