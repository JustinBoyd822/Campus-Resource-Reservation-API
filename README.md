# Campus Resource Reservation API

## Project Overview

A backend-only REST API for managing reservable campus resources such as study rooms, lab spaces, and equipment. Users register and log in, browse resources, and book them for a time window. The API refuses double bookings, and administrators manage resources and users.

**In scope**
- Managing campus resources (study rooms, lab spaces, equipment)
- Creating and viewing reservations, with conflict detection for overlapping times
- User registration, login (JWT), and role-based access (`user` / `admin`)

**Out of scope**
- Payment processing
- Frontend/UI
- Notifications (email/SMS)
- Cancelling, editing, or deleting reservations and resources through the API

The goal is to coordinate limited, shared campus resources among many users in an organized, conflict-free way, not to be a full campus portal.

## Technology Stack

| Tool | Purpose |
|---|---|
| Node.js (v18 or newer) | Runtime |
| Express 5 | Web framework (async handler errors reach the error handler automatically) |
| MySQL 8 + `mysql2` | Database and driver (connection pool, parameterized queries) |
| `bcrypt` | Password hashing |
| `jsonwebtoken` | JWT signing and verification |
| `dotenv` | Loads configuration from `.env` |
| `nodemon` (dev only) | Restarts the server when files change |
| Git / GitHub, Postman or curl | Version control and manual testing |

Using a consistent toolset across the course matters because backend development rarely happens in isolation. In a real job, developers inherit existing codebases, work alongside teammates, and follow whatever stack a company has already standardized on. Sticking to one set of tools throughout this course mirrors that reality: it builds familiarity with a specific environment, makes debugging predictable since everyone hits the same kinds of issues, and reinforces good habits like using Git properly and structuring an Express app consistently.

## Setup Instructions

These instructions are written for **Windows** (PowerShell or Command Prompt). The project itself is not Windows-specific; macOS and Linux users can follow the same steps with `cp` instead of `copy` and `curl` instead of `Invoke-RestMethod`.

**Prerequisites**
- Node.js v18+ and npm (check with `node -v`)
- MySQL 8.0.16 or newer (older versions silently ignore the `CHECK` constraints in the schema). Install it with the MySQL Installer for Windows.
- Git
- `mysql` must work in your terminal. If you see `'mysql' is not recognized`, either use the **MySQL 8.0 Command Line Client** from the Start menu, or add the MySQL `bin` folder (usually `C:\Program Files\MySQL\MySQL Server 8.0\bin`) to your PATH and open a new terminal.

**Steps**

1. Clone the repository and install dependencies:
   ```
   git clone https://github.com/JustinBoyd822/Campus-Resource-Reservation-API.git
   cd Campus-Resource-Reservation-API
   npm install
   ```
2. Create your environment file from the template, then edit it in VS Code or Notepad (see [Environment Variables](#environment-variables)):
   ```
   copy .env.example .env
   ```
   Make sure the file is named exactly `.env`. Notepad sometimes saves it as `.env.txt`, which the server will not read.
3. Create the database (see [Database Initialization Steps](#database-initialization-steps)).
4. Start the server (see [How to Run the Project Locally](#how-to-run-the-project-locally)).

## Environment Variables

Configuration lives in a `.env` file in the project root. The file is ignored by Git so secrets are never pushed; `.env.example` is the committed template.

| Variable | Required | Default | Description |
|---|---|---|---|
| `JWT_SECRET` | **Yes** | none | Secret used to sign and verify tokens. The server refuses to start without it. Use a long random string. |
| `DB_PASSWORD` | If your MySQL user has a password | empty | Password for the MySQL user. |
| `DB_USER` | No | `root` | MySQL user. |
| `DB_HOST` | No | `localhost` | MySQL host. |
| `DB_PORT` | No | `3306` | MySQL port. |
| `DB_NAME` | No | `campus_reservation` | Database name (must match the schema script). |
| `PORT` | No | `3000` | Port the API listens on. |

To generate a secret (works in PowerShell and Command Prompt):
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Database Initialization Steps

The schema is built in two scripts that must run **in this order**. Run both from the project folder. MySQL asks for your password each time.

```
mysql -u root -p -e "source database/milestone2_schema.sql"
mysql -u root -p campus_reservation -e "source database/milestone5_auth.sql"
```

1. `milestone2_schema.sql` creates the database, tables, constraints, and sample data.
2. `milestone5_auth.sql` adds authentication (the `password_hash` column and the `user` / `admin` roles).

These `source` commands work in PowerShell, Command Prompt, and Git Bash. The shorter `mysql -u root -p < file.sql` form does not work in PowerShell, because PowerShell does not support the `<` redirect.

> Step 1 runs `DROP DATABASE IF EXISTS campus_reservation`, so re-running it is safe but **erases all existing data**.

**Ubuntu / Linux: if the `root` login is denied.** On a fresh Ubuntu install, MySQL's `root` account signs in through the operating system instead of a password, so `mysql -u root -p` and `DB_USER=root` can fail with `Access denied`. The fix is a dedicated MySQL user for this project. Open a MySQL shell with `sudo mysql` and run:

```sql
CREATE USER 'campus'@'localhost' IDENTIFIED BY 'choose_a_password';
GRANT ALL PRIVILEGES ON campus_reservation.* TO 'campus'@'localhost';
```

Then use that user wherever `root` appears above. Run the scripts with `mysql -u campus -p -e "source database/milestone2_schema.sql"` (and the same pattern for the second script, with `campus_reservation` after `-p`), and set `DB_USER=campus` and `DB_PASSWORD=choose_a_password` in `.env`.

Check that it worked:
```sql
USE campus_reservation;
SHOW TABLES;      -- reservations, resources, users
DESCRIBE users;   -- should include password_hash
```

**Schema overview**
- `users`: name, unique email, bcrypt `password_hash`, role (`user` or `admin`)
- `resources`: name, type, location, description, capacity, `is_active` flag
- `reservations`: user, resource, start and end time, purpose, status (`active`, `cancelled`, `completed`)

Each reservation links to one user and one resource through foreign keys. `CHECK` constraints require `end_time > start_time`, limit `status` and `role` to their allowed values, and require `capacity > 0`. The reasoning is in `docs/milestone2_design_explanation.md`.

**Sample data.** The script inserts two sample users (Jordan Smith, Casey Lee), two resources, and one reservation. The sample users have **no password**, so they cannot log in. To get a working admin, register an account and promote it (next section).

## Authentication Overview

Authentication uses **JWT bearer tokens** and **bcrypt** password hashes.

1. `POST /auth/register` hashes the password with bcrypt and stores the hash. The new user always gets the role `user`, even if the request body asks for `admin`.
2. `POST /auth/login` checks the email and password and returns a token that expires in **1 hour**. Its payload holds `user_id`, `email`, and `role`. Unknown email and wrong password produce the same `401` message, so the API never reveals which emails are registered.
3. Protected routes expect the header:
   ```
   Authorization: Bearer <token>
   ```
4. `authMiddleware.js` verifies the token and attaches the payload to `req.user`; `roleMiddleware.js` then checks the role. A missing, malformed, wrongly signed, or expired token returns `401`. A valid token with the wrong role returns `403`.
5. Reservations are always created for the user in the token. The request body never carries a `user_id`, so one user cannot book on behalf of another.

**Creating an admin.** Register normally, promote the account in MySQL, then log in again so the new token carries the admin role:
```sql
UPDATE users SET role = 'admin' WHERE email = 'your_email@example.com';
```

**Access summary**

| Access level | Routes |
|---|---|
| Public | `GET /health`, `POST /auth/register`, `POST /auth/login`, `GET /api/resources`, `GET /api/reservations` |
| Logged-in user | `POST /api/reservations` |
| Admin only | `POST /api/resources`, `GET /api/users`, `POST /api/users` |

### Middleware order

Global order in `src/app.js`: **request logger → JSON body parser → routes → 404 handler → error handler.**
The logger is first so every request is recorded, even ones that fail. The error handler is last so it catches errors from everything before it.

Per-route order for protected routes: **authenticate → role check → required fields → format and type rules → controller.**
- Unauthenticated requests are rejected before any input is examined.
- Invalid input is rejected before password hashing or any database work, so bad requests are cheap and cannot cause SQL errors.

## API Endpoint Summary

All request and response bodies are JSON. Every error has the same shape: `{ "error": "<message>" }`.

| Method | Path | Auth | Body | Success |
|---|---|---|---|---|
| GET | `/health` | none | none | `200` `{ "status": "ok", "message": "Server is running" }` |
| POST | `/auth/register` | none | `full_name`, `email`, `password` (min 8 characters) | `201` `{ "user_id": 3, "role": "user" }` |
| POST | `/auth/login` | none | `email`, `password` | `200` `{ "token": "<jwt>" }` |
| GET | `/api/resources` | none | none | `200` array of resources |
| POST | `/api/resources` | admin | `resource_name`, `resource_type`, optional `location` | `201` `{ "resource_id": 3 }` |
| GET | `/api/reservations` | none | none | `200` array of reservations |
| POST | `/api/reservations` | user or admin | `resource_id`, `start_time`, `end_time` | `201` `{ "reservation_id": 2 }` |
| GET | `/api/users` | admin | none | `200` array of users (never includes `password_hash`) |
| POST | `/api/users` | admin | `full_name`, `email`, `password`, optional `role` (`user` or `admin`) | `201` `{ "user_id": 4 }` |

**Field rules**
- `full_name` up to 100 characters; `email` must be a valid address (up to 150 characters); `password` at least 8 characters.
- `resource_name` up to 100 characters, `resource_type` up to 50, `location` up to 120.
- `resource_id` must be a positive whole number.
- `start_time` and `end_time` look like `2026-12-01 10:00:00` (or `2026-12-01T10:00:00`, with optional `Z` or an offset such as `+02:00`). They must be real calendar dates, and `end_time` must be after `start_time`. Times without an offset are read in the server's time zone; responses return ISO 8601 timestamps (UTC).

**Business rules for `POST /api/reservations`**
- The resource must exist (`404`) and be active (`409`).
- The time window may not overlap another `active` reservation for the same resource (`409`). A booking that starts exactly when another ends is allowed.
- The existence and overlap checks happen in a single SQL query.

**Status codes**

| Code | Meaning | Example |
|---|---|---|
| `400` | Invalid input | `{ "error": "start_time is required" }` |
| `401` | Missing, invalid, or expired token; wrong login | `{ "error": "Invalid token" }` |
| `403` | Logged in but not allowed | `{ "error": "Access denied" }` |
| `404` | Unknown route or resource | `{ "error": "Route not found" }` |
| `409` | Conflict | `{ "error": "Resource is already reserved for that time window" }` |
| `500` | Unexpected server or database error | `{ "error": "Internal server error" }` |

The `500` message is deliberately generic. The real error, with a timestamp and (for server errors) a stack trace, is printed to the server console only, so the client never sees SQL or internal details.

**Example reservation response** (`GET /api/reservations`)
```json
{
  "reservation_id": 27,
  "user_id": 30,
  "resource_id": 1,
  "start_time": "2030-01-15T14:00:00.000Z",
  "end_time": "2030-01-15T15:00:00.000Z",
  "status": "active",
  "created_at": "2026-12-19T23:53:49.000Z",
  "purpose": null
}
```

## How to Run the Project Locally

Complete walkthrough from a fresh clone, assuming MySQL is running. Run these in the project folder:

```
npm install
copy .env.example .env
```

Open `.env` and set `JWT_SECRET` and `DB_PASSWORD`. Then create the database (see [Database Initialization Steps](#database-initialization-steps)) and start the server:

```
npm start
```

Use `npm run dev` instead to restart automatically when files change.

On success the console prints `Database connected. Server running on port 3000`. If `JWT_SECRET` is missing or MySQL cannot be reached, the server prints what is wrong and exits instead of starting half-working.

**Try it in PowerShell.** Keep the server running in one terminal and open a second one for these. (You can send the same requests from Postman. Set `Content-Type: application/json`, put the JSON in Body, raw, and add `Authorization: Bearer <token>` for protected routes.)

```powershell
# Health check
Invoke-RestMethod http://localhost:3000/health

# Register an account
Invoke-RestMethod -Method Post -Uri http://localhost:3000/auth/register `
  -ContentType "application/json" `
  -Body '{"full_name":"Demo Admin","email":"demo@example.edu","password":"password123"}'
```

Promote that account to admin in MySQL (see Authentication Overview), then log in and keep the token:

```powershell
$token = (Invoke-RestMethod -Method Post -Uri http://localhost:3000/auth/login `
  -ContentType "application/json" `
  -Body '{"email":"demo@example.edu","password":"password123"}').token

$headers = @{ Authorization = "Bearer $token" }

# Create a resource (admin only)
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/resources `
  -Headers $headers -ContentType "application/json" `
  -Body '{"resource_name":"Study Room B","resource_type":"study_room","location":"Library"}'

# Reserve it (any logged-in user)
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/reservations `
  -Headers $headers -ContentType "application/json" `
  -Body '{"resource_id":1,"start_time":"2030-01-15 09:00:00","end_time":"2030-01-15 10:00:00"}'

# List reservations (public)
Invoke-RestMethod http://localhost:3000/api/reservations
```

Sending the same reservation again fails with `409 Conflict`, and leaving out `-Headers $headers` fails with `401 Unauthorized`. PowerShell reports these as errors; the JSON message from the API is in the error details (in PowerShell 7, add `-SkipHttpErrorCheck` to see it directly).

**On macOS, Linux, or Git Bash**, the same requests with curl:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@example.edu","password":"password123"}'

curl -X POST http://localhost:3000/api/reservations \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"resource_id":1,"start_time":"2030-01-15 09:00:00","end_time":"2030-01-15 10:00:00"}'
```

**Troubleshooting**

| Symptom | Likely cause |
|---|---|
| `JWT_SECRET is not set` | `.env` is missing, is named `.env.txt`, or does not define `JWT_SECRET` |
| `Could not connect to MySQL: Access denied` | `DB_USER` / `DB_PASSWORD` in `.env` are wrong. On Ubuntu, `root` usually cannot log in with a password (see the Ubuntu note under Database Initialization Steps) |
| `Could not connect to MySQL: Unknown database` | The schema script has not been run, or `DB_NAME` does not match |
| `Could not connect to MySQL: connect ECONNREFUSED` | The MySQL service is not running. On Windows, start it from Services (`MySQL80`). On Ubuntu, run `sudo systemctl start mysql` |
| `'mysql' is not recognized` | MySQL's `bin` folder is not on your PATH (see Setup Instructions) |
| `EADDRINUSE` | Another program is using the port. Change `PORT` in `.env`, or run `netstat -ano` and look for the line with `:3000` |
| Login always returns `401` for sample users | They have no password; register a new account |

## Project Structure

```
src/
  server.js         entry point: checks config and the database, then listens
  app.js            Express app: global middleware, routes, 404, error handler
  db.js             MySQL connection pool
  routes/           maps each URL to its middleware chain and controller
  controllers/      request handling and business rules
  models/           all SQL queries
  middleware/       logging, authentication, roles, validation, error handling
  utils/            shared helpers (httpError.js, password.js)
database/           MySQL schema and migration scripts
docs/               design notes and per-milestone testing notes
reflections/        individual reflection for the final milestone
```

## Refinement and Optimization

### What was cleaned up or improved
- **Organization:** Route files only connect URLs to middleware and controllers. Request handling moved to `src/controllers`. Unused placeholder files were removed (including the leftover `.gitkeep` files).
- **Less duplication:** Registration and admin user creation share one `createUser` query and one `hashPassword` helper. Repeated `try/catch` blocks were removed because Express 5 passes errors from async handlers to the error handler.
- **Database:** All SQL lives in `src/models`. List queries name their columns instead of using `SELECT *`. Single-user and availability lookups return `null` when nothing matches, and list queries return an empty array.
- **Configuration:** Database settings are read from `.env`. `package-lock.json` was updated so `npm ci` works.

### Middleware flow
The global order is: request logger, JSON parser, routes, 404 handler, error handler. Protected routes run authentication, role check (admin routes), required fields, any format rules, then the controller. Unauthorized requests are rejected before field validation, and invalid input is rejected before password hashing or database work. All errors go to `errorHandler.js`. No global middleware needed to be removed.

### Performance improvement
Creating a reservation used separate queries to check that the resource exists and to check for overlapping times. `checkAvailability` does both in one query, so a successful booking takes 2 database queries instead of 3.

### Why it matters
URLs and access rules are in routes, business rules in controllers, SQL in models, and input rules in validators. A shared query or rule only needs to be fixed once, and shorter handlers are easier to read and review.

## Testing and Documentation

Each milestone has testing notes with real requests and responses:

| Milestone | Topic | Document |
|---|---|---|
| 2 | Database design | `docs/milestone2_design_explanation.md` |
| 3 | Basic REST API | `docs/milestone3_api_testing.md` |
| 4 | Middleware and business rules | `docs/milestone4_testing.md` |
| 5 | Authentication and authorization | `docs/milestone5_testing.md` |
| 6 | Logging and error handling | `docs/milestone6_testing.md` |
| 7 | Refinement and optimization | See Refinement and Optimization above |
| 8 | Final integration check and hardening | `docs/milestone8_testing.md` |

The individual reflection for the final milestone is in `reflections/reflection_justin.md`.

## Current Project Status
**Module 1 (complete):** Express server foundation
- Node.js project initialized with Express installed and configured
- Server starts without errors and listens on a defined port
- Working health route (`/health`) for testing
- Folder structure set up for routes, controllers, models, and middleware

**Module 2 (complete):** Database schema design
- MySQL schema for users, resources, and reservations
- Constraints to prevent bad data and extra fields for realism
- Design explanation documented in `docs/`

**Module 3 (complete):** Basic REST API
- Express routes for users, resources, and reservations under `/api`
- `GET` and `POST` endpoints for each, connected to MySQL with mysql2
- Testing notes in `docs/milestone3_api_testing.md`

**Module 4 (complete):** Middleware and business rules
- Validation middleware applied to all POST routes (users, resources, reservations)
- Centralized error handler registered last in `src/app.js`
- Business rules: end time after start time, resource must exist, overlapping reservations rejected
- Testing notes in `docs/milestone4_testing.md`

**Module 5 (complete):** Authentication and authorization
- Passwords hashed with bcrypt, never stored in plain text
- `POST /auth/register` and `POST /auth/login` (returns a JWT)
- `authMiddleware.js` verifies the token; `roleMiddleware.js` enforces `user` / `admin` roles
- Reservation creation requires login; resource creation and user management require admin
- Database migration in `database/milestone5_auth.sql`
- Testing notes in `docs/milestone5_testing.md`

**Module 6 (complete):** Logging, error handling, and reliability
- Request logger records the timestamp, method, and path of every request
- Centralized error handler returns a consistent JSON error response
- Unknown routes return 404, and validation messages are consistent
- Testing notes in `docs/milestone6_testing.md`

**Module 7 (complete):** Refinement and optimization
- Code split into routes, controllers, models, middleware, and utilities
- Resource lookup and overlap check combined into one query (`checkAvailability`)
- README updated with a Refinement and Optimization section

**Module 8 (complete):** Final integration, cleanup, and documentation
- Full route check against MySQL; fixed a startup crash on case-sensitive systems (`resourceModel.js` file name)
- Input validation hardened so wrong types and bad dates return 400, and duplicate emails return 409
- Server checks `JWT_SECRET` and the database connection before it starts listening
- `.env.example` added, README rewritten, testing notes in `docs/milestone8_testing.md`
- Individual reflection added in `reflections/reflection_justin.md`

## Known Limitations

- Reservations cannot be cancelled or edited, and resources cannot be updated or deactivated, through the API (`is_active` is changed in MySQL). They are outside this project's scope.
- The overlap check and the insert are separate statements, so two simultaneous requests for the same slot could in theory both succeed. A production system would add a transaction or row lock.
- Tokens cannot be revoked before they expire (1 hour).
- `nodemon` (dev only) has two moderate `npm audit` advisories in a dependency of its own; production dependencies have none.
