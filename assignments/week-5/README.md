# Week 5 — Borrow Tracking, Space Booking & Admin Routes

**Repository:** `library-management-system`  
**Assignment:** Complete the transactional core of the library system.

The Week 5 backend implementation lives in `api/`. This folder tracks the assignment requirements and verification evidence. The application source of truth remains under `api/`; the optional React admin UI is not yet implemented.

## Assignment requirements

### 1. Prisma data model and migration

**File:** `api/prisma/schema.prisma`

- [x] Add `BorrowStatus` and `BookingStatus` enums.
- [x] Add `BorrowRequest`, `Space`, and `Booking` models with their user/book/space relations.
- [x] Preserve existing `User`, `Book`, and `Role` models and relations.
- [x] Add a versioned SQL migration with indexes and foreign keys.
- [x] Render deployment logs confirm Prisma found six migrations and reported **“No pending migrations to apply”** against the configured PostgreSQL database.
- [x] Prisma Client generation and API build completed successfully in the deployed Render build/startup path.

### 2. Borrow requests

- [x] `POST /api/borrow-requests` creates one request per selected book ID.
- [x] Validate selected book IDs and derive the patron ID from JWT authentication.
- [x] Librarian-only `GET /api/borrow-requests` and `PATCH /api/borrow-requests/:id`.
- [x] On return, calculate and persist the fine using the due date, return date, and configured daily rate.
- [x] Implement pure typed `calculateFine(dueDate, returnDate, ratePerDay)`.
- [x] Add fine-calculator tests for early/on-time return, late return, rounding, invalid dates, and invalid rates.

### 3. Space bookings

- [x] `POST /api/bookings` validates the requested space and booking interval.
- [x] Check active overlaps with Prisma `findFirst` before creating a booking.
- [x] Use half-open intervals; back-to-back bookings are allowed.
- [x] Throw `ConflictException` when a conflict exists.
- [x] Add service tests for successful creation, overlap conflicts, adjacent bookings, invalid intervals, and inactive spaces.

### 4. Protected librarian routes

- [x] List borrow requests.
- [x] Update borrow-request status.
- [x] View bookings.
- [x] Enforce access on the backend using JWT authentication and the existing role guard.

**Role compatibility:** the existing Prisma `Role` enum contains `PATRON` and `LIBRARIAN`. The management routes use `LIBRARIAN` rather than introducing an incompatible `ADMIN` role.

### 5. Optional admin frontend

- [ ] React admin page to review/manage borrow requests.
- [ ] React admin page to view/manage bookings.
- [ ] Restrict admin pages to authorized users and retain backend authorization.

## API contract

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/borrow-requests` | Authenticated patron | Create a request for selected books |
| GET | `/api/borrow-requests` | Librarian | List requests |
| PATCH | `/api/borrow-requests/:id` | Librarian | Update status and calculate fine on return |
| POST | `/api/bookings` | Authenticated user | Create a space booking |
| GET | `/api/bookings` | Librarian | View bookings |

## Business rules

### Fine calculation

- On or before the due date: zero fine.
- After the due date: overdue UTC calendar days multiplied by the daily rate.
- Result is clamped at zero and rounded to two decimal places.
- The service reads `BORROW_FINE_RATE_PER_DAY`; it defaults to `50` if the variable is absent. Set this to the library's actual policy before production use.
- Approval/borrow status sets a due date 14 days ahead if no due date exists.

### Booking overlap

The overlap check uses half-open intervals `[startAt, endAt)`. An existing booking conflicts when its start is before the requested end and its end is after the requested start. Cancelled bookings do not block a new booking.

The required `findFirst` check prevents ordinary overlaps, but a read-then-create check alone is not a database-level concurrency lock. For high-concurrency production use, add a PostgreSQL exclusion constraint or transactional locking.

## Verification status

- [x] Prisma schema and migration files committed.
- [x] Render deployment logs: Prisma found six migrations and no pending migrations on the configured PostgreSQL database.
- [x] Render deployment logs: seed command completed; three spaces were seeded.
- [x] Render startup logs: NestJS successfully started and registered the borrow-request and booking routes.
- [x] Existing GitHub Actions verification previously recorded for Prisma validation, Prisma Client generation, API build, and Jest (commit `8056ea6`).
- [x] Added a GitHub Actions API CI workflow for schema validation, generation, build, and tests.
- [x] Expanded fine calculator tests and added booking service tests.
- [ ] Confirm the latest expanded Jest test suite passes in CI; no run for the newest test commit has been returned yet.
- [ ] Exercise authenticated patron and librarian flows end-to-end against the deployed API.
- [ ] Implement the optional React admin frontend.

## Implementation details

- Borrow creation accepts `{ "bookIds": [1, 2] }`; the authenticated user is derived from JWT, never trusted from the request body.
- Borrow status PATCH accepts a `BorrowStatus` and optional ISO `returnedAt`.
- Booking creation accepts `spaceId`, ISO `startAt`, ISO `endAt`, and optional `purpose`.
- The seed script reports three bookable spaces.
- Existing authorization helpers are in `api/src/auth/roles.decorator.ts` and `api/src/auth/roles.guard.ts`.

## Main files

- Prisma schema: `api/prisma/schema.prisma`
- Migration: `api/prisma/migrations/20261205140000_week5_borrow_tracking_space_booking/migration.sql`
- Fine calculator: `api/src/borrow-requests/fine-calculator.ts`
- Fine tests: `api/src/borrow-requests/fine-calculator.spec.ts`
- Booking service tests: `api/src/bookings/bookings.service.spec.ts`
- CI workflow: `.github/workflows/api-ci.yml`
