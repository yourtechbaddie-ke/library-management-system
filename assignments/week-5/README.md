# Week 5 — Borrow Tracking, Space Booking & Admin Routes

**Repository:** `library-management-system`  
**Submission folder:** `assignments/week-5/`

This folder contains the Week 5 implementation files themselves, not only a requirements summary. The executable application source remains in the repository's root `api/` project; the corresponding Week 5 files are mirrored here so an assessor opening this folder can inspect every required deliverable directly.

## Deliverables included in this folder

| Requirement | Submission file |
|---|---|
| Prisma schema | `api/prisma/schema.prisma` |
| Database migration | `api/prisma/migrations/20261205140000_week5_borrow_tracking_space_booking/migration.sql` |
| Borrow request controller | `api/src/borrow-requests/borrow-requests.controller.ts` |
| Borrow request service | `api/src/borrow-requests/borrow-requests.service.ts` |
| Create borrow DTO | `api/src/borrow-requests/dto/create-borrow-request.dto.ts` |
| Update borrow DTO | `api/src/borrow-requests/dto/update-borrow-request.dto.ts` |
| Pure fine calculator | `api/src/borrow-requests/fine-calculator.ts` |
| Fine calculator Jest tests | `api/src/borrow-requests/fine-calculator.spec.ts` |
| Booking controller | `api/src/bookings/bookings.controller.ts` |
| Booking service | `api/src/bookings/bookings.service.ts` |
| Booking service Jest tests | `api/src/bookings/bookings.service.spec.ts` |
| Create booking DTO | `api/src/bookings/dto/create-booking.dto.ts` |

## 1. Prisma data model and migration

The Prisma schema defines `BorrowStatus` and `BookingStatus`, plus `BorrowRequest`, `Space`, and `Booking` models with relations to the existing users and books. The versioned SQL migration creates the related tables, foreign keys, and indexes without replacing the existing application schema.

## 2. Borrow tracking

- `POST /api/borrow-requests` creates one request for each selected book ID.
- The patron ID is taken from the authenticated JWT user, not from the request body.
- DTO validation requires a non-empty array of unique positive integer book IDs.
- Librarians can list requests and update request status through protected routes.
- Returning a request persists the return date and a calculated fine.
- The pure `calculateFine(dueDate, returnDate, ratePerDay)` function uses UTC calendar days, charges nothing through the due date, and rounds to two decimal places.

### Fine policy

The due date is free; each later UTC calendar day incurs the configured daily rate. The service reads `BORROW_FINE_RATE_PER_DAY` and defaults to `50` when the variable is not set. The library should configure the actual approved policy before production use. A due date is set 14 days ahead when a request is approved or marked borrowed and no due date already exists.

The fine calculator tests cover early/on-time returns, overdue returns, decimal rounding, invalid dates, negative rates, and non-finite rates.

## 3. Space booking

- `POST /api/bookings` validates the space and requested time interval.
- Inactive or missing spaces are rejected.
- Existing `PENDING` and `CONFIRMED` bookings are checked for overlap.
- The interval policy is half-open, `[startAt, endAt)`, so back-to-back bookings are allowed.
- A conflicting request returns `ConflictException`.
- DTO validation requires a positive integer space ID and ISO date strings.

The booking service tests cover successful creation, overlapping bookings, adjacent bookings, invalid/reversed intervals, and inactive spaces.

**Concurrency note:** the application performs a conflict lookup before insertion. This handles normal concurrent usage but is not a database-level exclusion lock. A PostgreSQL exclusion constraint or carefully designed transaction/locking strategy is required before relying on this check under high concurrent booking load.

## 4. Protected librarian routes

Borrow-request listing and status updates, and booking listing, require JWT authentication plus the `LIBRARIAN` role. The existing Prisma role enum uses `PATRON` and `LIBRARIAN`; no incompatible `ADMIN` role is introduced.

## 5. API contract

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/borrow-requests` | Authenticated patron | Create requests for selected books |
| GET | `/api/borrow-requests` | Librarian | List requests |
| PATCH | `/api/borrow-requests/:id` | Librarian | Update status and calculate fine on return |
| POST | `/api/bookings` | Authenticated user | Create a space booking |
| GET | `/api/bookings` | Librarian | View bookings |

## 6. Verification

The root API project contains the authoritative executable source and CI configuration. Run the checks from the repository root:

```bash
cd api
npm ci
npx prisma validate
npx prisma generate
npm run build
npm test -- --runInBand
```

Previously recorded repository verification includes successful Prisma validation/client generation, API build, fine-calculator tests, booking service tests, and deployment startup. These historical checks do not replace a fresh CI run for this submission branch. Authenticated patron/librarian end-to-end transactions against the live PostgreSQL database remain a separate verification item.

## Application integration

The application modules and shared authentication/Prisma infrastructure are maintained in the root `api/src/` project. The optional librarian operations UI is at `app/admin/page.tsx` and is served at `/admin`.
