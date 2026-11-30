# Campus Resource Reservation API

## Description
A backend-only API for managing reservable campus resources such as study rooms, lab spaces, and equipment. Users can view resources, log in, and create reservations. This project is being built incrementally as part of a backend development course.

## Scope
**In scope:**
- Managing campus resources (study rooms, lab spaces, equipment)
- Creating and viewing reservations
- Checking resource availability
- User registration, login (JWT), and role-based access (`user` / `admin`)

**Out of scope (for now):**
- Payment processing
- Frontend/UI
- Notifications (email/SMS)

The purpose of this system is to solve the problem of coordinating limited, shared campus resources among multiple users in an organized, conflict-free way, not to serve as a full-featured campus portal.

## Technologies Used
- Node.js
- Express.js
- MySQL (mysql2)
- bcrypt (password hashing)
- jsonwebtoken (JWT authentication)
- Git / GitHub
- Postman (for testing)

Using a consistent toolset across the course matters because backend development rarely happens in isolation. In a real job, developers inherit existing codebases, work alongside teammates, and follow whatever stack a company has already standardized on. Sticking to one set of tools throughout this course mirrors that reality: it builds familiarity with a specific environment, makes debugging predictable since everyone hits the same kinds of issues, and reinforces good habits like using Git properly and structuring an Express app consistently.

## Running the Server Locally

### Prerequisites
- Node.js (v18 or newer) and npm
- MySQL (8.0.16 or newer recommended so CHECK constraints are enforced)
- Git

### Steps
1. Clone the repo:
```
git clone https://github.com/JustinBoyd822/Campus-Resource-Reservation-API.git
cd Campus-Resource-Reservation-API
```

2. Install dependencies:
```
npm install
```

3. Create a `.env` file in the project root:
```
PORT=3000
JWT_SECRET=your_long_random_secret_here
DB_PASSWORD=your_mysql_password
```
`JWT_SECRET` is required. The server will not start without it. `PORT` is optional and defaults to 3000. Set `DB_PASSWORD` to your MySQL password. `DB_HOST`, `DB_USER`, and `DB_NAME` are optional and default to `localhost`, `root`, and `campus_reservation`. The `.env` file is ignored by Git, so your secrets are never pushed.

4. Set up the database (see below).

5. Start the server:
```
npm start
```
To restart automatically when files change, use `npm run dev` instead.

6. Test that it works by opening this in your browser or Postman:
```
http://localhost:3000/health
```
You should get a response confirming the server is running.

## Database Setup
The MySQL schema is in `database/milestone2_schema.sql`. To create the database and tables, run:
```
mysql -u root -p < database/milestone2_schema.sql
```
Running the script drops and recreates the `campus_reservation` database, so it is safe to re-run but will erase existing data.

Then apply the Milestone 5 authentication changes:
```
mysql -u root -p campus_reservation < database/milestone5_auth.sql
```
This adds the `password_hash` column, changes the default role to `user`, and limits roles to `user` and `admin`.

To check that it worked, log in to MySQL and run:
```
USE campus_reservation;
SHOW TABLES;
DESCRIBE users;
```

### Schema Overview
- `users` - people who can log in and make reservations (name, unique email, hashed password, role)
- `resources` - reservable rooms and equipment (name, type, location, description, capacity, active flag)
- `reservations` - a user's booking of a resource for a time range (start and end time, purpose, status)

Each reservation links to one user and one resource through foreign keys. The schema also includes CHECK constraints that require a reservation's end time to be after its start time, limit reservation status to `active`, `cancelled`, or `completed`, and require capacity to be greater than zero. A design explanation is in `docs/milestone2_design_explanation.md`.

## Authentication and Authorization

### Endpoints
- `POST /auth/register` - body: `full_name`, `email`, `password` (min 8 characters). Hashes the password and creates a user with role `user`.
- `POST /auth/login` - body: `email`, `password`. Returns a JWT that expires in 1 hour.

Send the token on protected routes as a header:
```
Authorization: Bearer <token>
```

### Creating an admin
Register a user normally, then promote them in MySQL:
```
UPDATE users SET role = 'admin' WHERE email = 'your_email@example.com';
```
Log in again afterward so the new token includes the admin role.

### Protected routes
| Route | Access |
|---|---|
| `POST /api/reservations` | any logged-in user |
| `POST /api/resources` | admin only |
| `GET /api/users` | admin only |
| `POST /api/users` | admin only |

All other routes (`/health`, `/auth/*`, `GET /api/resources`, `GET /api/reservations`) are public.

## Project Structure
- `src/server.js` - server entry point
- `src/app.js` - Express app, global middleware, and route setup
- `src/db.js` - MySQL connection pool
- `src/routes` - maps each URL to its middleware chain and controller
- `src/controllers` - request handling and business rules
- `src/models` - all SQL queries
- `src/middleware` - logging, authentication, roles, validation, and error handling
- `src/utils` - shared helpers (`httpError.js`, `password.js`)
- `database/` - MySQL schema and migrations
- `docs/` - design and testing documentation

## Refinement and Optimization

### What was cleaned up or improved
- **Organization:** Route files only connect URLs to middleware and controllers. Request handling moved to `src/controllers`. Unused placeholder files were removed.
- **Less duplication:** Registration and admin user creation share one `createUser` query and one `hashPassword` helper. Repeated `try/catch` blocks were removed because Express 5 passes errors from async handlers to the error handler.
- **Database:** All SQL lives in `src/models`. List queries name their columns instead of using `SELECT *`. Single-user and availability lookups return `null` when nothing matches, and list queries return an empty array.
- **Configuration:** Database settings are read from `.env`. `package-lock.json` was updated so `npm ci` works.

### Middleware flow
The global order is: request logger, JSON parser, routes, 404 handler, error handler. Protected routes run authentication, role check (admin routes), required fields, any format rules, then the controller. Unauthorized requests are rejected before field validation, and invalid input is rejected before password hashing or database work. All errors go to `errorHandler.js`. No global middleware needed to be removed.

### Performance improvement
Creating a reservation used separate queries to check that the resource exists and to check for overlapping times. `checkAvailability` does both in one query, so a successful booking takes 2 database queries instead of 3.

### Why it matters
URLs and access rules are in routes, business rules in controllers, SQL in models, and input rules in validators. A shared query or rule only needs to be fixed once, and shorter handlers are easier to read and review.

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
 
