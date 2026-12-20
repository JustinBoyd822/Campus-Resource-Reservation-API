# Milestone 8: Final Integration Check and Hardening

Environment: Ubuntu 24.04, Node.js v22, MySQL 8.0.46. The database was built from scratch with the two scripts in the README (`milestone2_schema.sql`, then `milestone5_auth.sql`), and the server was started with `npm start`. Every route was called with curl-style requests from a script, once with valid input and then with invalid input, with and without a token, and with tokens for each role.

## 1. First finding: the server did not start on Linux

Following the README exactly on a case-sensitive file system:

```
Error: Cannot find module '../models/resourceModel'
Require stack:
- src/controllers/resourceController.js
- src/routes/resources.js
- src/app.js
```

The file was named `src/models/resourcemodel.js` but required as `resourceModel`. Windows and macOS ignore letter case in file names, so it worked during development; Linux (and most hosting) does not.

**Fix:** renamed the file with `git mv` to `resourceModel.js` (commit `final integration fix: rename resourcemodel.js ...`). After the fix, `GET /health` returns `200` and the list routes return data.

## 2. Full route check, before any hardening

67 checks ran against the code after the rename: **50 passed, 17 failed**. Everything that mattered for the core design passed: authentication, roles, overlap detection, and consistent error JSON. All 17 failures were input-handling gaps:

| Request | Before | Problem |
|---|---|---|
| `POST /auth/login` with `"email": ["user@x.edu"]` | `200` + token | An array is expanded by the driver into a normal value, so a non-string email was accepted |
| `POST /api/users` with `"email": {"a": 1}` | `201` | A user was stored with a garbage email |
| `POST /api/users` with `"email": "bad"` | `201` | No email format check on the admin route |
| `POST /api/users` with an existing email | `500` | Duplicate was only handled in `/auth/register` |
| `POST /auth/register` with a 300-character name | `500` | Database "data too long" error leaked as a server error |
| `POST /auth/register` with `"full_name": 123` | `201` | No type check |
| `POST /api/resources` with a 60-character `resource_type` | `500` | Same as above |
| `POST /api/resources` with `"location": {"a": 1}` | `201` | No type check |
| `POST /api/reservations` with `2027-04-01T10:00:00Z` | `500` | MySQL rejects the `Z` suffix, yet the API itself returns `Z` timestamps |
| `POST /api/reservations` with `"2027"` / `"Dec 1 2027 10:00"` / numbers | `500` | `new Date()` accepted them, MySQL did not |
| `POST /api/reservations` with `resource_id` `"abc"`, `{...}`, `[1, 2]` | `404` / `404` / `500` | `resource_id` was never type-checked |
| `POST /api/reservations` for a resource with `is_active = FALSE` | `201` | The active flag was ignored |

## 3. Fixes and results

All changes are in `src/middleware/validators.js` unless noted, so invalid input is rejected with a `400` before it reaches hashing or the database.

- **Types and lengths** are checked for every text field. Length limits match the column sizes in the schema.
- **Login** has its own validator (`validateLogin`), so both fields must be strings.
- **Dates** must match `YYYY-MM-DD HH:MM[:SS]` (with `T` or a space, optional `Z` / offset), be real calendar dates, and fall in years 1000-9999. JavaScript quietly turns February 30 into March 2, so the day and month are checked separately. The parsed `Date` is passed to MySQL, which makes a posted `Z` timestamp come back unchanged from `GET /api/reservations`.
- **`resource_id`** must be a positive whole number (a digit string such as `"1"` is accepted and converted).
- **Duplicate email** is translated to `409` once, inside `userModel.createUser`, so `/auth/register` and `POST /api/users` behave the same.
- **Inactive resources** return `409 "Resource is not available for reservations"` (`reservationModel.checkAvailability` now also returns `is_active`).

Re-run results: first pass **66 of 67** (the inactive-resource check, fixed next), then **76 of 76 passed, 0 failed**. The final run added 9 date and `resource_id` edge cases.

## 4. Examples from the final run

**Register, login, and a protected request**
```
POST /auth/register   {"full_name":"Demo Admin","email":"demo.admin@example.edu","password":"password123"}
201  {"user_id":30,"role":"user"}

POST /auth/login      {"email":"demo.admin@example.edu","password":"password123"}
200  {"token":"eyJhbGciOiJIUzI1NiIsInR5c..."}

POST /api/resources   (admin token)  {"resource_name":"Study Room B","resource_type":"study_room","location":"Library"}
201  {"resource_id":8}

POST /api/reservations (token)  {"resource_id":1,"start_time":"2030-01-15 09:00:00","end_time":"2030-01-15 10:00:00"}
201  {"reservation_id":27}
```

**Conflict, authorization, and validation**
```
POST /api/reservations  09:30-10:30 on the same resource  ->  409 {"error":"Resource is already reserved for that time window"}
POST /api/reservations  11:00-12:00 right after another   ->  201  (back-to-back bookings are allowed)
POST /api/reservations  no Authorization header           ->  401 {"error":"Missing authorization header"}
POST /api/reservations  token signed with another secret  ->  401 {"error":"Invalid token"}
POST /api/reservations  expired token                     ->  401 {"error":"Invalid token"}
POST /api/resources     token for a normal user           ->  403 {"error":"Access denied"}
GET  /api/users         token for a normal user           ->  403 {"error":"Access denied"}
POST /api/reservations  "start_time": "2027-02-30 10:00:00" -> 400 {"error":"start_time and end_time must be valid dates like \"2026-12-01 10:00:00\""}
POST /api/reservations  "resource_id": [1, 2]             ->  400 {"error":"resource_id must be a positive whole number"}
POST /api/users         existing email                    ->  409 {"error":"A user with that email already exists"}
```

**Middleware order checks**
- `POST /api/resources` with an empty body and no token returns `401` (authentication first).
- The same request with a normal user's token returns `403`, not `400` (role check before field validation).
- `POST /auth/register` with `"role": "admin"` in the body still creates a `user`; the row in MySQL has `role = user`.
- `GET /api/users` never contains `password_hash`.
- After all of the invalid requests above, `GET /health` still returns `200`.

**Date round trip.** Posting `2027-09-01T14:00:00Z` to `/api/reservations` and reading it back from `GET /api/reservations` returns `"start_time":"2027-09-01T14:00:00.000Z"`. Posting the wall-clock time `2027-10-01 10:00:00` stores 10:00 in MySQL.

## 5. Startup checks

`src/server.js` now verifies the database connection before it starts listening:

```
JWT_SECRET missing          ->  JWT_SECRET is not set. Add it to your .env file.            (exit code 1)
Wrong DB_PASSWORD           ->  Could not connect to MySQL: Access denied for user 'root'@'localhost' (using password: YES)
                                Check that MySQL is running and that the DB_* values in .env are correct.   (exit code 1)
Wrong DB_NAME               ->  Could not connect to MySQL: Unknown database 'nope'        (exit code 1)
Everything correct          ->  Database connected. Server running on port 3000
```

## 6. Dependencies

`npm audit` reported 4 production vulnerabilities in transitive packages (`body-parser`, `proxy-addr`, `qs`, `semver`). `npm audit fix` updated them inside their allowed version ranges (lockfile only) and `npm audit --omit=dev` now reports 0. Two moderate advisories remain in `nodemon`'s own dependency chain (development only); the available fix would downgrade nodemon, so it was left alone. The 76 checks were re-run after the final update.

## 7. Known limitations (not changed)

- No cancel, edit, or delete endpoints for reservations or resources.
- The overlap check and the insert are two statements, so a simultaneous double booking is theoretically possible. A transaction or row lock would close it.
- Tokens cannot be revoked before they expire.
