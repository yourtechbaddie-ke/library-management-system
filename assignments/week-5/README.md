# Week 5 — Borrow Tracking, Space Booking & Admin Routes

**Repository:** `library-management-system`  
**Assignment:** Complete the transactional core of the library system.

This folder is dedicated to the Week 5 assignment. The backend implementation is in `api/`; this README records its API contract and verification state. The application source of truth remains under `api/` (and any optional admin UI under `client/`).

## Assignment requirements

### 1. Prisma data model and migration

**File:** `api/prisma/schema.prisma`

- [x] Add a `BorrowStatus` enum.
- [x] Add a `BookingStatus` enum.
- [x] Add the `BorrowRequest` model and its relations to users and books.
- [x] Add the `Space` model.
- [x] Add the `Booking` model and its relations to users and spaces.
- [x] Preserve the existing `User`, `Book`, and `Role` schema and add relations without breaking existing models.
- [x] Add a SQL migration file. Applying it with `npx prisma migrate dev` still requires a reachable configured PostgreSQL database.
- [ ] Regenerate Prisma Client and confirm the API builds (not yet executed).

### 2. Borrow requests

Required files:

- `api/src/borrow-requests/borrow-requests.controller.ts`
- `api/src/borrow-requests/borrow-requests.service.ts`
- `api/src/borrow-requests/borrow-requests.module.ts`
- `api/src/borrow-requests/dto/create-borrow-request.dto.ts`
- `api/src/borrow-requests/fine-calculator.ts`
- `api/src/borrow-requests/fine-calculator.spec.ts`

Required behaviour:

- [x] `POST /borrow-requests` creates one borrow request per selected book ID from the authenticated patron's request payload.
- [x] Validate selected book IDs and derive the patron ID from JWT authentication.
- [x] Provide a librarian-only `PATCH` status update endpoint.
- [x] When a request is marked returned, calculate and persist the late fine using the due date, return date, and configured daily rate.
- [x] Keep fine calculation in a pure, typed `calculateFine(dueDate, returnDate, ratePerDay)` function.
- [x] Add Jest tests for on-time, late, and invalid-rate cases; test execution remains pending.

### 3. Space bookings

Required files:

- `api/src/bookings/bookings.controller.ts`
- `api/src/bookings/bookings.service.ts`
- `api/src/bookings/bookings.module.ts`
- `api/src/bookings/dto/create-booking.dto.ts`

Required behaviour:

- [x] `POST /bookings` validates the requested space and booking interval.
- [x] Before creating a booking, use Prisma `findFirst` to check for an overlapping active booking.
- [x] Treat time intervals as half-open ranges; back-to-back bookings remain possible.
- [x] Throw NestJS `ConflictException` when a conflict exists.
- [x] Persist the booking only after validation and the conflict check.

### 4. Protected admin/librarian routes

- [x] Add protected routes to list borrow requests.
- [x] Add protected routes to update borrow-request status.
- [x] Add protected routes to view bookings.
- [x] Enforce authorization on the server, not merely by hiding frontend controls.
- [x] Use the existing JWT and role-guard pattern.

**Existing-repository compatibility note:** the current Prisma `Role` enum contains `PATRON` and `LIBRARIAN`, and the API already has `Roles` / `RolesGuard` support. Unless the assignment notes specify a separate `ADMIN` role, librarian-only and admin-only management access should be mapped deliberately to the existing `LIBRARIAN` role rather than introducing an incompatible role name.

### 5. Optional stretch — admin frontend

- [ ] Add a React page to review and manage borrow requests.
- [ ] Add a React page to view/manage space bookings.
- [ ] Restrict these pages to authorized users while retaining backend authorization.
- [ ] Include loading, empty, validation, and API-error states.

## Suggested API surface

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/borrow-requests` | Authenticated patron | Create a borrow request |
| GET | `/borrow-requests` | Librarian | List requests for administration |
| PATCH | `/borrow-requests/:id` | Librarian | Update request status and calculate fine on return |
| POST | `/bookings` | Authenticated user | Create a space booking after conflict check |
| GET | `/bookings` | Librarian | View bookings for administration |

Route naming may be aligned with the existing controller conventions, but the required behaviours and access controls must remain.

## Fine-calculation contract

`calculateFine(dueDate, returnDate, ratePerDay)` should be deterministic and side-effect free.

- On or before the due date: return `0`.
- After the due date: calculate the number of overdue calendar days multiplied by `ratePerDay`.
- Clamp the result at zero and validate inputs/rate.
- Document the chosen day-boundary and currency precision policy in the implementation.

The daily fine rate is read from `BORROW_FINE_RATE_PER_DAY`; the service defaults to `50` when the variable is absent. Set the environment variable to the library's chosen amount per overdue day before production use.

## Verification checklist

- [ ] `npx prisma validate` (not run in this environment)
- [ ] `npx prisma migrate dev` completes successfully against the configured development database (not run; database credentials are not available to this editing session).
- [ ] `npx prisma generate` completes successfully (not run).
- [ ] `npm run build` passes from `api/` (not run; dependency installation/build environment is unavailable here).
- [ ] Borrow-request creation rejects invalid/missing books and derives the patron from authentication.
- [ ] Only a librarian can update borrow-request status.
- [ ] Returning on time stores a zero fine; returning late stores the calculated fine.
- [ ] Fine-calculator Jest tests pass for on-time and late returns (test suite added; execution pending).
- [ ] Booking creation rejects invalid intervals and unknown spaces.
- [ ] Overlapping bookings return HTTP 409; non-overlapping and back-to-back bookings can be created.
- [ ] Unauthenticated and non-librarian users cannot access management routes.
- [ ] Admin frontend stretch tasks, if implemented, are tested against the real API.

## Implementation notes

- `POST /api/borrow-requests` accepts `{ "bookIds": [1, 2] }`; the authenticated user is taken from the JWT, never from the body. Each selected book becomes its own request.
- `PATCH /api/borrow-requests/:id` accepts a `BorrowStatus` value and optional ISO `returnedAt`. Approval/borrow status sets a 14-day due date if one has not already been set. The fine default is 50 currency units per overdue UTC calendar day; configure `BORROW_FINE_RATE_PER_DAY` to the actual policy.
- `POST /api/bookings` accepts `spaceId`, ISO `startAt`, ISO `endAt`, and optional `purpose`. Seed data now creates three bookable spaces.
- `GET /api/borrow-requests` and `GET /api/bookings`, plus the borrow status PATCH, are restricted to the existing `LIBRARIAN` role.
- The overlap query follows the required `findFirst` approach. It prevents ordinary conflicting requests but is not by itself a database-level concurrency lock; simultaneous requests can still race. A PostgreSQL exclusion constraint/transactional locking strategy is a production hardening step.

## Repository context

The current backend already uses NestJS, Prisma, PostgreSQL, JWT authentication, and role guards. Existing role definitions are in `api/prisma/schema.prisma`; authorization helpers are in `api/src/auth/roles.decorator.ts` and `api/src/auth/roles.guard.ts`. Register new feature modules in `api/src/app.module.ts`.

## Scope and status

The Week 5 schema, SQL migration file, NestJS modules/controllers/services, DTOs, seed spaces, fine calculator, and Jest test file have been committed. Runtime verification is still pending: this session could not reach GitHub from a local build container and has no configured PostgreSQL connection, so Prisma validation/generation, migration application, compilation, and Jest execution have **not** been claimed as passing. The optional React admin frontend has not been implemented.
