# Week 5 — Borrow Tracking, Space Booking & Admin Routes

**Repository:** `library-management-system`  
**Assignment:** Complete the transactional core of the library system.

This folder is dedicated to the Week 5 assignment. It records the required deliverables, implementation paths, API behaviour, and verification checklist. The application source of truth remains under `api/` (and any optional admin UI under `client/`); this folder is the assignment record, not a second copy of the application.

## Assignment requirements

### 1. Prisma data model and migration

**File:** `api/prisma/schema.prisma`

- [ ] Add a `BorrowStatus` enum.
- [ ] Add a `BookingStatus` enum.
- [ ] Add the `BorrowRequest` model and its relations to users and books.
- [ ] Add the `Space` model.
- [ ] Add the `Booking` model and its relations to users and spaces.
- [ ] Preserve the existing `User`, `Book`, and `Role` schema and add relations without breaking existing models.
- [ ] Create and verify a migration using `npx prisma migrate dev`.
- [ ] Regenerate Prisma Client and confirm the API builds.

### 2. Borrow requests

Required files:

- `api/src/borrow-requests/borrow-requests.controller.ts`
- `api/src/borrow-requests/borrow-requests.service.ts`
- `api/src/borrow-requests/borrow-requests.module.ts`
- `api/src/borrow-requests/dto/create-borrow-request.dto.ts`
- `api/src/borrow-requests/fine-calculator.ts`
- `api/src/borrow-requests/fine-calculator.spec.ts`

Required behaviour:

- [ ] `POST /borrow-requests` creates a borrow request using the authenticated patron and the selected book(s) from their reading list/request payload.
- [ ] Validate book IDs and request data; do not trust a client-supplied user ID.
- [ ] Provide a librarian-only `PATCH` status update endpoint.
- [ ] When a request is marked returned, calculate and persist the late fine using the due date, return date, and configured daily rate.
- [ ] Keep fine calculation in a pure, typed `calculateFine(dueDate, returnDate, ratePerDay)` function.
- [ ] Add Jest tests for an on-time return (zero fine) and a late return (positive fine).

### 3. Space bookings

Required files:

- `api/src/bookings/bookings.controller.ts`
- `api/src/bookings/bookings.service.ts`
- `api/src/bookings/bookings.module.ts`
- `api/src/bookings/dto/create-booking.dto.ts`

Required behaviour:

- [ ] `POST /bookings` validates the requested space and booking interval.
- [ ] Before creating a booking, use Prisma `findFirst` to check for an overlapping active booking.
- [ ] Treat time intervals as half-open ranges: an existing booking conflicts when its start is before the requested end and its end is after the requested start. Back-to-back bookings therefore remain possible.
- [ ] Throw NestJS `ConflictException` when a conflict exists.
- [ ] Persist the booking only after validation and the conflict check.

### 4. Protected admin/librarian routes

- [ ] Add protected routes to list borrow requests.
- [ ] Add protected routes to update borrow-request status.
- [ ] Add protected routes to view bookings.
- [ ] Enforce authorization on the server, not merely by hiding frontend controls.
- [ ] Use the existing JWT and role-guard pattern.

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

The daily fine rate should be a deliberate configuration/business rule, not an arbitrary value silently embedded in the controller.

## Verification checklist

- [ ] `npx prisma validate`
- [ ] `npx prisma migrate dev` completes successfully against the configured development database.
- [ ] `npx prisma generate` completes successfully.
- [ ] `npm run build` passes from `api/`.
- [ ] Borrow-request creation rejects invalid/missing books and derives the patron from authentication.
- [ ] Only a librarian can update borrow-request status.
- [ ] Returning on time stores a zero fine; returning late stores the calculated fine.
- [ ] Fine-calculator Jest tests pass for on-time and late returns.
- [ ] Booking creation rejects invalid intervals and unknown spaces.
- [ ] Overlapping bookings return HTTP 409; non-overlapping and back-to-back bookings can be created.
- [ ] Unauthenticated and non-librarian users cannot access management routes.
- [ ] Admin frontend stretch tasks, if implemented, are tested against the real API.

## Repository context

The current backend already uses NestJS, Prisma, PostgreSQL, JWT authentication, and role guards. Existing role definitions are in `api/prisma/schema.prisma`; authorization helpers are in `api/src/auth/roles.decorator.ts` and `api/src/auth/roles.guard.ts`. Register new feature modules in `api/src/app.module.ts`.

## Scope and status

This README establishes the Week 5 assignment folder and its acceptance checklist. It does **not** claim that the Week 5 API, schema migration, tests, or optional frontend have been implemented. Those deliverables should be checked off only after the corresponding code is added and verified.
