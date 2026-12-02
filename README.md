# EventHive API

A modular REST API for community events and ticket booking. Organizers publish events with limited seats. Attendees browse, search and book tickets, and seat inventory is checked and updated inside database transactions.

- **Live API:** https://eventhive-api-nizamchy.vercel.app
- **Base URL:** `https://eventhive-api-nizamchy.vercel.app/api/v1`
- **Interview video:** https://drive.google.com/file/d/1uMk7flQFxpdjHywy_1znsbfHGwieT0zd/view?usp=sharing

---

## Features

- JWT authentication. Tokens are accepted as `Authorization: Bearer <token>` or `Authorization: <token>`.
- Role-based access with two roles, `attendee` and `organizer`.
- Event CRUD with case-insensitive search on title and description.
- Ticket booking that checks available seats, calculates the price automatically and blocks booking of past events.
- Seat inventory is protected with `SELECT ... FOR UPDATE` row locks, so concurrent bookings can never oversell.
- Booking cancellation returns the seats to the event.
- Raw SQL with parameterized queries only (`pg` Pool, no ORM).
- Data rules enforced in PostgreSQL too: `CHECK`, `UNIQUE`, `NOT NULL`, foreign keys and an `updated_at` trigger.
- Zod validation middleware and a centralized error handler built on a custom `AppError` class.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 24 |
| Language | TypeScript (strict mode) |
| Framework | Express 5 |
| Database | PostgreSQL (NeonDB) via native `pg` Pool |
| Auth | jsonwebtoken, bcrypt (10 salt rounds) |
| Validation | Zod |
| Hosting | Vercel |

## Project Structure

```text
src/
├── app.ts                    # Express app (middleware, routes, error handler)
├── server.ts                 # Local HTTP server entry
├── config/
│   ├── env.ts                # Environment variables
│   └── db.ts                 # pg Pool
├── db/
│   ├── schema.sql            # Tables, constraints, indexes, triggers
│   └── init.ts               # Applies schema.sql
├── middleware/
│   ├── auth.middleware.ts    # JWT verification + role guard
│   ├── validate.middleware.ts
│   └── error.middleware.ts   # Centralized error handler
├── types/express.d.ts        # req.user type augmentation
├── utils/                    # AppError, jwt, sendResponse, transactions
└── modules/
    ├── auth/                 # route → controller → service → repository
    ├── event/
    └── booking/
```

Each module follows the same layers: **route → controller → service → repository**.

## Getting Started

### Prerequisites

- Node.js 22 or 24
- A PostgreSQL database (local, NeonDB, Supabase or Aiven)

### Setup

```bash
git clone https://github.com/NizamChy/eventhive-api.git
cd eventhive-api
npm install
cp .env.example .env        # then fill in the values
npm run db:init             # creates tables, constraints and triggers
npm run dev                 # http://localhost:5000
```

### Environment Variables

```env
DATABASE_URL=postgresql://user:password@host:5432/eventhive?sslmode=require
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
PORT=5000
```

### Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start in watch mode with `tsx` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run typecheck` | Type-check without emitting |
| `npm run db:init` | Apply `src/db/schema.sql` |

---

## Database Schema

| Table | Key columns and rules |
| --- | --- |
| `users` | `email` is unique. `role` is `attendee` (default) or `organizer`. `password` is a bcrypt hash and is never returned. |
| `events` | `total_seats > 0`. `0 <= available_seats <= total_seats`. `price >= 0` stored as `NUMERIC(10,2)`. `organizer_id` references `users.id`. |
| `bookings` | `tickets_booked > 0`. `total_price` is `NUMERIC(10,2)`. `status` is `confirmed` (default) or `cancelled`. `event_id` references `events.id` with `ON DELETE CASCADE`. |

All tables have `created_at` and `updated_at`. A trigger refreshes `updated_at` on every update.

---

## API Reference

All responses share one envelope.

```json
{ "success": true, "message": "Operation description", "data": {} }
```

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

| # | Method | Endpoint | Access |
| --- | --- | --- | --- |
| 1 | POST | `/api/v1/auth/signup` | Public |
| 2 | POST | `/api/v1/auth/login` | Public |
| 3 | POST | `/api/v1/events` | Organizer |
| 4 | GET | `/api/v1/events?search=` | Public |
| 5 | GET | `/api/v1/events/:id` | Public |
| 6 | PATCH | `/api/v1/events/:id` | Organizer (owner) |
| 7 | DELETE | `/api/v1/events/:id` | Organizer (owner) |
| 8 | POST | `/api/v1/bookings` | Attendee / Organizer |
| 9 | GET | `/api/v1/bookings` | Authenticated |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

### Auth

#### 1. `POST /api/v1/auth/signup`

`role` is optional and defaults to `attendee`.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

**201 Created**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Errors: `400` validation · `409` email already registered

#### 2. `POST /api/v1/auth/login`

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

**200 OK**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer" }
  }
}
```

Errors: `400` validation · `401` invalid email or password (the same message for both)

### Events

#### 3. `POST /api/v1/events` (organizer)

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

**201 Created**: returns the event. `available_seats` starts equal to `total_seats`, and `organizer_id` is taken from the token.

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: `400` validation · `401` missing or invalid token · `403` not an organizer

#### 4. `GET /api/v1/events`

Optional `?search=` runs a case-insensitive partial match on `title` or `description`. Results are ordered newest first.

**200 OK**: `{ "success": true, "message": "Events retrieved successfully", "data": [ ...events ] }`. If nothing matches, `data` is `[]`.

#### 5. `GET /api/v1/events/:id`

**200 OK**: the event plus a nested `organizer`.

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "...": "...",
    "organizer_id": 1,
    "organizer": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com" },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: `400` invalid id · `404` event not found

#### 6. `PATCH /api/v1/events/:id` (owner organizer)

Updatable fields are `title`, `description`, `category`, `date`, `location`, `total_seats` and `price`. At least one is required, and only the fields you send are changed.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

**Seat rule:** when `total_seats` changes, `available_seats = new total_seats − confirmed tickets sold`. If the new total is lower than the tickets already sold, the request fails with `400`. A price change applies only to future bookings.

**200 OK**: `{ "success": true, "message": "Event updated successfully", "data": { ...event } }`

Errors: `400` validation, empty body, or `total_seats` below tickets sold · `401` · `403` not the owner · `404` not found

#### 7. `DELETE /api/v1/events/:id` (owner organizer)

An event with any confirmed booking cannot be deleted (`400`). Cancelled bookings are deleted along with the event (cascade).

**200 OK**

```json
{ "success": true, "message": "Event deleted successfully", "data": null }
```

Errors: `400` has confirmed bookings · `401` · `403` not the owner · `404` not found

### Bookings

#### 8. `POST /api/v1/bookings`

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Rules are checked in this order:

1. The event must exist (`404`).
2. Organizers cannot book their own event (`403`).
3. The event must not have started yet (`400`).
4. Enough seats must be available (`400`).

If all pass, `total_price = price × tickets_booked` and the seats are decremented.

**201 Created**

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

Errors: `400` validation, insufficient seats, or event already passed · `401` · `403` own event · `404` event not found

#### 9. `GET /api/v1/bookings`

Returns only the caller's bookings, newest first.

**200 OK**

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

Errors: `401` missing or invalid token

#### 10. `PATCH /api/v1/bookings/:id/cancel`

Checks run in this order:

1. The booking must exist (`404`).
2. The caller must own it (`403`).
3. It must not already be cancelled (`409`).
4. The event must not have started (`400`).

If all pass, the status becomes `cancelled` and the seats return to the event.

**200 OK**: `{ "success": true, "message": "Booking cancelled successfully", "data": { ...booking, "status": "cancelled" } }`

Errors: `400` invalid id or event already started · `401` · `403` · `404` · `409` already cancelled

---

## HTTP Status Codes

| Code | Meaning |
| --- | --- |
| 200 | Successful GET / PATCH / DELETE |
| 201 | Resource created |
| 400 | Validation error or a broken business rule |
| 401 | Missing, invalid or expired token |
| 403 | Wrong role or not the resource owner |
| 404 | Resource not found |
| 409 | Duplicate email or booking already cancelled |
| 500 | Unexpected server error (no stack traces are exposed) |

## License

MIT
