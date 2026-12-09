# Design Note

A short overview of how the Meeting Room Booking system is built and why.

## Architecture

```
Browser ──> Next.js frontend (BFF) ──> Go API (Gin) ──> PostgreSQL
              httpOnly cookie            JWT bearer  └─> Redis
```

- **Go API** (`backend/`) is a single service with a simple layered layout:
  `router` → `middleware` → `controller` → `model` (GORM), plus small `helpers`.
  There is no separate service/repository layer: each controller is short and talks to the database
  inside a transaction, which keeps the code easy to follow for a project of this size.
- **Background jobs** (`backend/job`) run inside the same process on a one-minute ticker:
  - _Reminder_: notifies the owner 15 minutes before a booking starts (sent once, tracked by `reminder_sent_at`).
  - _Auto-release_: a booking that was not checked in within 15 minutes after it started
    (or by its end, if shorter) is marked `released`, which frees the room for others.

  Jobs lock rows with `FOR UPDATE SKIP LOCKED`, so several API replicas can run them safely without double work.

- **Redis** is used only for short-lived state: rate-limit counters and revoked (logged-out) tokens.
- **Next.js frontend** (`frontend/`) acts as a backend-for-frontend. The browser never sees the JWT: Next stores it
  in an httpOnly cookie and forwards it to the API as a bearer token.
- **Deployment**: `docker compose up` starts PostgreSQL, Redis, the API (which migrates and seeds on start)
  and the frontend.

## Database design

| Table           | Purpose                                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`         | Accounts with a `role` of `user` or `admin`; passwords stored as bcrypt hashes.                                                                      |
| `rooms`         | Name (unique), location, capacity, `is_active`. Rooms are deactivated, never deleted, so history stays intact.                                       |
| `bookings`      | Room, owner, title, `start_at`/`end_at`, `status` (`confirmed`, `checked_in`, `cancelled`, `released`), optional `series_id` for recurring bookings. |
| `notifications` | One row per event for a user, linked to a booking; `read_at` marks it as read.                                                                       |

The schema is created by a single goose migration (`backend/database/migrations`), embedded into the binary
and applied on start-up.

**No double booking** is enforced by the database, not only by application code:

```sql
CONSTRAINT no_double_booking EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
) WHERE (status IN ('confirmed', 'checked_in'))
```

Only active bookings take part, so a cancelled or released slot can be booked again. The `[)` range lets
back-to-back meetings share a boundary (10:00–11:00 and 11:00–12:00).

## Key decisions and trade-offs

- **Exclusion constraint over application locks.** Two concurrent requests for the same slot can both pass an
  application-level check; the constraint guarantees only one is stored. The API maps the PostgreSQL error
  (`23P01`) to a `409 Conflict`. A concurrency test covers this. Trade-off: it ties the system to PostgreSQL
  (`btree_gist` extension).
- **Recurring bookings are all-or-nothing.** A series (daily or weekly, 2–30 occurrences) is created in one
  transaction; if any date clashes, nothing is created and the user is told. This avoids half-created series
  the user then has to clean up. Each occurrence is a normal booking that shares a `series_id`, so it can be
  edited or cancelled on its own, or the whole series can be cancelled at once.
- **Status instead of deletes.** Cancelling, releasing and ending a booking change its status, so booking
  history and notifications always point at a real row.
- **Check-in drives auto-release.** "A booked room that is not used" is defined as "not checked in within
  15 minutes of the start". Check-in opens 15 minutes before the start. A checked-in user can end the meeting
  early ("cancel" on an ongoing booking), which frees the rest of the slot.
- **Stateless JWT with revocation on logout.** Tokens are valid for 24 hours. Logging out stores a hash of the
  token in Redis until it would expire, and the auth middleware rejects it. Trade-off: one Redis lookup per
  request; if Redis is down, revocation checks and rate limits fail open so users are not locked out.
- **Jobs in-process instead of a queue.** A one-minute ticker is precise enough for reminders and releases and
  avoids running another service. Trade-off: timing granularity is one minute.
- **Consistent responses.** Every endpoint returns `{ "success", "message", "data" }` or
  `{ "success", "message", "errors" }`, with field-level validation messages, so clients can show errors
  without special cases.
- **Rate limits that see the real user.** Login is limited per IP (30/min) and per account (5/min, keyed by
  email only), and registration per IP. In Docker the frontend has a fixed address that the API trusts
  (`TRUSTED_PROXIES`), so the API reads each user's real IP from `X-Forwarded-For` instead of seeing one
  address for everyone. Trade-off: that header comes from the browser, so per-IP limits can be bypassed by
  forging it; the per-account limit cannot, at the cost that anyone can lock an account out for up to a minute
  by failing its login on purpose.
- **Security basics.** Login takes the same time whether or not the email exists, request bodies are capped
  at 1 MB, API responses are never cached, and users can only see and change their own bookings (admins can
  manage everything).
- **Role inside the token.** The role is read from the JWT, so a role change takes effect when the user logs
  in again (at most 24 hours later). Logging the user out revokes the old token immediately.

## CI/CD

Jenkins runs `infra/Jenkinsfile` for every pull request to `main` (a multibranch job that scans GitHub
every two minutes, since a local Jenkins cannot receive webhooks):

1. **Checks**, in parallel: `gofmt`, `go vet` and `go test` against throwaway PostgreSQL and Redis
   containers; `npm ci` and ESLint for the frontend.
2. **Build** the API and frontend images (the frontend build also type-checks).
3. **Smoke test** the built images with Compose: health check, a seed login and the login page.
4. **Push** the images to Docker Hub, tagged with the commit hash, `pr-<number>` and `latest`.
5. **Deploy** a local staging stack from Docker Hub (`infra/docker-compose.deploy.yml`).

Jenkins itself runs in Docker and drives the host's Docker through the socket, so source code is copied into
build containers with `docker cp` rather than mounted. The result is reported on the pull request as a
status check. Trade-offs: mounting the Docker socket gives Jenkins full control of the host's Docker, which
is fine on a developer machine but not on a shared server; and pull requests from forks are not built, so
outside code never runs on that machine.
