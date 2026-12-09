# Meeting Room Booking

A meeting room booking system: users find a free room, book it (once or recurring), check in, and get
notified about their bookings. Admins manage the rooms. A booked room that is not used is released
automatically so others can book it.

- **Backend:** Go (Gin) REST API with PostgreSQL and Redis — `backend/`
- **Frontend:** Next.js web app — `frontend/`
- **Design note:** [DESIGN.md](DESIGN.md)

## Progress

| Requirement                                         | Status                                                                           |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| Manage rooms (admin)                                | Done                                                                             |
| Search available rooms (time range, capacity)       | Done                                                                             |
| Create, update, cancel bookings; no double booking  | Done (enforced by a database constraint)                                         |
| Recurring bookings (daily / weekly)                 | Done                                                                             |
| Notifications for booking events and reminders      | Done                                                                             |
| Auto-release of unused bookings                     | Done (check-in required)                                                         |
| Booking history                                     | Done                                                                             |
| Error handling, validation, consistent responses    | Done                                                                             |
| PostgreSQL, migrations, seed data                   | Done                                                                             |
| API protected; users manage only their own bookings | Done                                                                             |
| Login / logout (token revoked on logout)            | Done                                                                             |
| Single command start with Docker                    | Done (API, frontend, PostgreSQL, Redis)                                          |
| Frontend (bonus)                                    | Done                                                                             |
| Tests                                               | Unit and integration tests for the key rules                                     |
| Postman collection                                  | Not yet in the repository                                                        |
| CI/CD                                               | Done (Jenkins, Docker Hub, local staging) (`infra/Jenkinsfile` is a placeholder) |

## Run with Docker

Requirements: Docker with Compose.

```bash
docker compose up --build
```

| Service    | URL                                          |
| ---------- | -------------------------------------------- |
| Frontend   | http://localhost:3000                        |
| API        | http://localhost:8080/api/v1                 |
| PostgreSQL | localhost:5433 (user/password/db: `booking`) |
| Redis      | localhost:6380                               |

The API runs its migrations and seeds data on start-up. Set `JWT_SECRET` in your environment for anything
other than local use.

Open the app at `http://localhost:3000`. The session cookie is marked `Secure` in the Docker build, which
browsers accept on `localhost` but not on a plain-HTTP address such as `http://192.168.x.x:3000`; use
`localhost` or put the app behind HTTPS.

### Seed accounts

All seed accounts use the password `password123`.

| Email           | Role  |
| --------------- | ----- |
| admin@mail.com  | admin |
| farhan@mail.com | user  |
| rahman@mail.com | user  |

Twelve rooms (named after planets, 5–100 seats) are created as well.

## Run locally

Requirements: Go 1.27+, Node.js 20+, and Docker (for PostgreSQL and Redis).

1. Start the databases:

   ```bash
   docker compose up -d postgres redis
   ```

2. Start the API:

   ```bash
   cd backend
   cp .env.example .env
   go run .
   ```

3. Start the frontend in another terminal:

   ```bash
   cd frontend
   cp .env.example .env.local
   npm install
   npm run dev
   ```

   Open http://localhost:3000.

### Configuration

Backend (`backend/.env.example`):

| Variable          | Description                                                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`            | API port (default `8080`).                                                                                                                                                          |
| `DATABASE_URL`    | PostgreSQL connection string.                                                                                                                                                       |
| `REDIS_ADDR`      | Redis address.                                                                                                                                                                      |
| `SEED_DATA`       | `true` to insert seed users and rooms when the database is empty.                                                                                                                   |
| `JWT_SECRET`      | Secret used to sign tokens.                                                                                                                                                         |
| `TRUSTED_PROXIES` | Comma-separated proxy addresses whose `X-Forwarded-For` header is trusted. Docker Compose sets it to the frontend container (`172.28.0.10`) so rate limits see each user's real IP. |

Frontend (`frontend/.env.example`):

| Variable      | Description                                        |
| ------------- | -------------------------------------------------- |
| `BACKEND_URL` | Address of the Go API, used by the Next.js server. |

## Run the tests

```bash
cd backend
go test ./...
```

Tests that need PostgreSQL or Redis are skipped unless these variables are set. With the Docker
databases running:

```bash
TEST_DATABASE_URL="postgres://booking:booking@localhost:5433/booking?sslmode=disable" \
TEST_REDIS_ADDR="localhost:6380" \
go test ./...
```

The tests create their own users and rooms with unique names, so they can run against the development
database.

| Test                                   | What it checks                                             |
| -------------------------------------- | ---------------------------------------------------------- |
| `TestCreateBooking_ConcurrentRequests` | Many parallel requests for one slot: exactly one succeeds. |
| `TestCancelChanges`                    | Cancel rules for upcoming and ongoing bookings.            |
| `TestBuildSeries`                      | Dates generated for daily and weekly series.               |
| `TestReleaseUnused`                    | Unused bookings are released; checked-in ones are kept.    |
| `TestSendReminders_OnlyOnce`           | A reminder is sent once per booking.                       |
| `TestAdminRoute`                       | Missing, forged, user and admin tokens on an admin route.  |
| `TestRevokedTokenIsRejected`           | A token is rejected after logout.                          |

## CI/CD

Every pull request to `main` runs the Jenkins pipeline in `infra/Jenkinsfile`: tests and lint, Docker image
build, smoke test, push to Docker Hub, and a deploy to a local staging stack. See [DESIGN.md](DESIGN.md#cicd).

Run the latest images that passed CI, without building anything:

```bash
DOCKERHUB_NAMESPACE=<dockerhub-username> docker compose -p bookr-staging -f infra/docker-compose.deploy.yml up -d
```

Frontend: http://localhost:3100 · API: http://localhost:8180

Run Jenkins locally:

```bash
docker compose -f infra/jenkins/docker-compose.yml up -d --build
```

Open http://localhost:8090 and add three credentials: `dockerhub` (Docker Hub username and access token),
`github` (GitHub username and a fine-grained token with read access to contents and pull requests and
read/write access to commit statuses) and `bookr-staging-jwt` (secret text). Then create a Multibranch
Pipeline from this repository with only "Discover pull requests from origin" enabled and the script path
`infra/Jenkinsfile`.

## API endpoints

Base URL: `/api/v1`. Every protected endpoint needs `Authorization: Bearer <token>`.

Responses always have the same shape:

```json
{ "success": true, "message": "…", "data": { } }
{ "success": false, "message": "…", "errors": { "field": "reason" } }
```

### Auth

| Method | Path             | Access | Description                                        |
| ------ | ---------------- | ------ | -------------------------------------------------- |
| POST   | `/auth/register` | public | Create a user account (rate limited).              |
| POST   | `/auth/login`    | public | Get a token (rate limited per IP and per account). |
| GET    | `/auth/me`       | user   | Current user.                                      |
| POST   | `/auth/logout`   | user   | Revoke the current token.                          |

### Rooms

| Method | Path                                           | Access | Description                                                      |
| ------ | ---------------------------------------------- | ------ | ---------------------------------------------------------------- |
| GET    | `/rooms`                                       | user   | Active rooms.                                                    |
| GET    | `/rooms/available?start_at=&end_at=&capacity=` | user   | Rooms free for a time range, optionally with a minimum capacity. |
| GET    | `/rooms/:id`                                   | user   | Room detail.                                                     |
| POST   | `/rooms`                                       | admin  | Create a room.                                                   |
| PUT    | `/rooms/:id`                                   | admin  | Update a room.                                                   |
| DELETE | `/rooms/:id`                                   | admin  | Deactivate a room (refused if it has upcoming bookings).         |
| GET    | `/rooms/inactive`                              | admin  | Inactive rooms.                                                  |
| POST   | `/rooms/:id/activate`                          | admin  | Activate a room again.                                           |

### Bookings

| Method | Path                                    | Access        | Description                                                         |
| ------ | --------------------------------------- | ------------- | ------------------------------------------------------------------- |
| POST   | `/bookings`                             | user          | Book a room (max 8 hours).                                          |
| GET    | `/bookings?page=&limit=`                | user          | Upcoming and ongoing bookings (own; all for admins).                |
| GET    | `/bookings/history?page=&limit=`        | user          | Past, cancelled and released bookings.                              |
| GET    | `/bookings/:id`                         | owner / admin | Booking detail.                                                     |
| PUT    | `/bookings/:id`                         | owner / admin | Change room, title or time of an upcoming booking.                  |
| POST   | `/bookings/:id/cancel`                  | owner / admin | Cancel an upcoming booking, or end an ongoing one early.            |
| POST   | `/bookings/:id/check-in`                | owner / admin | Check in, from 15 minutes before to 15 minutes after the start.     |
| POST   | `/recurring-bookings`                   | user          | Create a daily or weekly series (2–30 occurrences, all or nothing). |
| POST   | `/recurring-bookings/:series_id/cancel` | owner / admin | Cancel the upcoming bookings of a series.                           |

### Notifications

| Method | Path                                  | Access | Description                    |
| ------ | ------------------------------------- | ------ | ------------------------------ |
| GET    | `/notifications?unread=&page=&limit=` | user   | Own notifications.             |
| POST   | `/notifications/:id/read`             | user   | Mark one notification as read. |

### Health

| Method | Path      | Description                  |
| ------ | --------- | ---------------------------- |
| GET    | `/health` | Checks PostgreSQL and Redis. |

## Own ideas

1. **Check-in with automatic release.** The brief asks to release rooms that are not used, but a system can
   only know a room is used if someone says so. Users check in from 15 minutes before the start; without a
   check-in, the booking is released 15 minutes after the start and the room becomes bookable again. A
   checked-in user can also end a meeting early to free the rest of the slot. Together with reminders
   15 minutes before the start, this keeps the room calendar close to how rooms are really used.
2. **Hardened authentication.** Login is rate limited per IP and per account, takes the same time whether or
   not the email exists (so accounts cannot be discovered), and logging out revokes the token in Redis so a
   stolen token stops working. Request bodies are capped at 1 MB. These are cheap to add and protect the API
   that the brief asks to keep from public access.

## Libraries

Backend:

| Library                                                                                 | Use                                |
| --------------------------------------------------------------------------------------- | ---------------------------------- |
| [gin-gonic/gin](https://github.com/gin-gonic/gin)                                       | HTTP router and middleware         |
| [go-playground/validator](https://github.com/go-playground/validator)                   | Request validation                 |
| [gorm.io/gorm](https://gorm.io) + postgres driver ([pgx](https://github.com/jackc/pgx)) | Database access                    |
| [pressly/goose](https://github.com/pressly/goose)                                       | Migrations                         |
| [redis/go-redis](https://github.com/redis/go-redis)                                     | Rate limiting and token revocation |
| [golang-jwt/jwt](https://github.com/golang-jwt/jwt)                                     | JSON Web Tokens                    |
| [golang.org/x/crypto](https://pkg.go.dev/golang.org/x/crypto/bcrypt)                    | Password hashing (bcrypt)          |
| [google/uuid](https://github.com/google/uuid)                                           | Recurring series IDs               |
| [joho/godotenv](https://github.com/joho/godotenv)                                       | Loading `.env`                     |

Frontend: [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com).

## Use of AI tools

Claude (Anthropic) was used throughout the project:

- **Claude chat** as a guide and reviewer: planning the stack and database design, step-by-step
  instructions with explanations for each feature, security reviews of every merged branch, the Postman
  collection, and the Figma mockups.
- **Claude Code** as a coding assistant: building the frontend, drafting Docs.

All generated code was reviewed, run, tested, and adjusted by hand. Each feature was developed on its own
branch and merged through a pull request.

## Assumptions

- Times are sent and stored as RFC 3339 timestamps with a time zone.
- A booking lasts at most 8 hours and cannot be made in the past.
- Only upcoming bookings can be edited; an ongoing booking can only be ended.
- Rooms are deactivated rather than deleted, and only when they have no upcoming bookings.
- Admins can see and manage every booking; regular users only their own.
