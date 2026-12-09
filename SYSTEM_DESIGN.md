# Midnight Library — Week 6 Capstone System Design

## 1. Purpose and approved application

Midnight Library is a library management system delivered as **one official React application**. The production frontend is the Next.js App Router application in the repository root. The earlier Vite application under client/ is retained as weekly assignment evidence and is not a second production frontend.

The Week 6 capstone combines catalogue discovery, patron authentication, reading lists, borrow tracking, study-space booking, librarian operations, and the advanced feature: **book reviews and star ratings**.

## 2. Architecture

```mermaid
flowchart TB
  Browser[Patron / Librarian Browser]
  Next[Next.js 16 + React 19]
  Session[Same-origin Next.js route handlers]
  API[NestJS REST API]
  Auth[JWT authentication + role guards]
  Modules[Catalogue · Reviews · Reader · Borrowing · Spaces · Bookings · Admin]
  Firestore[(Firebase Cloud Firestore)]
  Gutendex[Gutendex live metadata API]
  PG[Project Gutenberg book landing pages]
  Browser --> Next
  Next --> Session
  Session --> API
  API --> Auth
  API --> Modules
  Modules --> Firestore
  Modules --> Gutendex
  Browser -. reader follows source link .-> PG
```

| Layer | Responsibility |
|---|---|
| Next.js / React | Responsive UI, accessible forms, routing, client state and page composition |
| Next.js route handlers | Same-origin browser API calls and secure HTTP-only session cookie |
| NestJS | Validation, business rules, authentication, authorization and REST contracts |
| Firebase Admin SDK | Server-side access to Cloud Firestore |
| Cloud Firestore | Accounts, librarian-managed records, reviews, borrow requests, spaces and bookings |
| Gutendex | Live search and lookup of published Project Gutenberg catalogue metadata |
| Project Gutenberg | Source landing pages for the linked ebooks; the application does not rehost book files |
| Vercel | Official Next.js frontend hosting |
| API host | NestJS runtime, configured separately from the frontend |

The browser never receives Firebase Admin credentials and never writes directly to Firestore. All persistent operations pass through the NestJS API.

## 3. Technology stack

- Frontend: Next.js 16 App Router, React 19, TypeScript.
- Backend: NestJS modular REST API.
- Database: Firebase Cloud Firestore (Spark plan while within no-cost quotas).
- Server-side database access: Firebase Admin SDK.
- Authentication: API-issued JWT, stored in an HTTP-only same-origin cookie by Next.js.
- Authorization: NestJS JWT and role guards.
- Book discovery: Gutendex live JSON API over Project Gutenberg catalogue metadata.
- Testing: Jest unit tests and Firestore Emulator end-to-end tests.
- Hosting: Vercel frontend; API host configured with Firebase project credentials.

## 4. Data model

Firestore uses these collections:

| Collection | Document ID | Main fields |
|---|---|---|
| users | Firestore auto ID | name, email, passwordHash, role, createdAt |
| books | Firestore auto ID or external Gutenberg ID | title, author, ISBN where known, source, sourceId, rightsStatus, metadata |
| genres | normalized subject slug | name, description, createdAt |
| reviews | bookId + memberId | bookId, userId, rating, comment, createdAt, updatedAt |
| borrowRequests | Firestore auto ID | userId, bookId, status, requestedAt, dueDate, returnedAt, fineAmount |
| spaces | Firestore auto ID | name, description, capacity, location, isActive |
| bookings | Firestore auto ID | userId, spaceId, startAt, endAt, purpose, status, createdAt |

Book discovery records are fetched live from Gutendex. They are not inserted as a preloaded catalogue or copied into Firestore. A Firestore book record is created only when a patron requests a book or a librarian explicitly creates a local catalogue record. No sample books or default catalogue data are seeded.

## 5. Live book catalogue and rights screening

The catalogue queries Gutendex, a community API that serves Project Gutenberg catalogue metadata. The API returns actual published book records, authors, subjects, languages, download counts and source landing pages.

The application applies a conservative filter before describing a work as a **public-domain candidate**:
- the source metadata reports `copyright=false`;
- the record has at least one named author; and
- every named author has a known death year no later than 1975.

The year threshold is a conservative screening heuristic informed by the 50-year post-mortem term in section 23(2) of Kenya's Copyright Act for applicable works. It is not a legal guarantee and does not resolve foreign-work, translation, edition or other rights layers. A translation, edited edition, illustration, joint authorship or other rights layer may still be protected. The app links to the official Project Gutenberg book landing page and does not download, rehost or redistribute the text or cover art.

If the live source is unavailable, the app shows an explicit unavailable/error state. It never replaces the live catalogue with fake or seeded books.

## 6. Security model

- Public registration creates a PATRON by default.
- The first librarian can be created only when the user collection is empty and the submitted email and password exactly match the private one-time `INITIAL_LIBRARIAN_EMAIL` and `INITIAL_LIBRARIAN_PASSWORD` environment values. Remove the password variable after the first librarian account is created.
- Passwords are hashed with bcrypt. Plain-text passwords are never stored or logged.
- JWTs are verified by NestJS. Patron and librarian routes enforce roles server-side.
- Next.js holds the JWT in an HTTP-only cookie; it is not placed in localStorage or exposed to client-side JavaScript.
- Firestore security rules deny direct browser access. The NestJS API uses the Admin SDK.
- CORS allows only configured website origins.
- Service account credentials and JWT secrets are stored only in the API host's private environment.
- Input DTOs are validated. User-facing errors do not expose secrets, stack traces or database credentials.

## 7. Core workflows

### Sign-in

```mermaid
sequenceDiagram
  participant U as Browser
  participant N as Next.js
  participant A as NestJS
  participant F as Firestore
  U->>N: Submit credentials to same-origin route
  N->>A: POST /api/auth/login
  A->>F: Find account by normalized email
  F-->>A: User document
  A->>A: Verify bcrypt password and sign JWT
  A-->>N: JWT + safe user profile
  N-->>U: HTTP-only cookie + safe profile
```

### Borrow request
1. Patron signs in and selects a live book record.
2. Next.js forwards the request to NestJS.
3. NestJS derives the patron ID from the verified JWT.
4. The API resolves the book from Gutendex and creates the request transactionally in Firestore.
5. The request appears in the patron's My Library view and the librarian queue.

### Space booking
1. Patron selects an active space and a start/end time.
2. NestJS validates the interval and space.
3. A Firestore transaction checks overlapping active bookings and creates the booking only when no conflict exists.
4. Adjacent time intervals are allowed; overlapping intervals are rejected.

### Reviews and ratings
1. An authenticated patron submits a rating from one to five stars and an optional comment.
2. NestJS validates the book and derives the user ID from JWT.
3. A deterministic Firestore document key enforces one review per patron per book; subsequent submissions update that review.
4. Public book details show the reviews and calculated average rating.

## 8. Deployment topology

```mermaid
flowchart LR
  Visitor[Website visitor]
  Vercel[Vercel — official Next.js domain]
  API[NestJS API host]
  Firebase[(Firebase Cloud Firestore)]
  Catalog[Gutendex live catalogue]
  Visitor -->|HTTPS| Vercel
  Vercel -->|HTTPS same-origin proxy| API
  API --> Firebase
  API --> Catalog
```

The frontend and API are separate deployments. The API must be configured with the Firebase project ID, a private service-account credential, JWT secret and exact website origin. A Vercel READY build does not prove Firestore or the live catalogue is healthy. Production acceptance requires API health and end-to-end smoke tests.

## 9. Protected repository boundaries

The capstone branch is isolated from the weekly assignment snapshots. The contents of `assignments/week-1/` through `assignments/week-5/` must remain unchanged. The original Week 6 React Hooks evidence is also preserved; the new capstone deliverables live under `assignments/week-6/capstone-submission/`.

## 10. Definition of done

- One official Next.js/React frontend and one production website URL.
- Firebase Firestore is the only application database; no Prisma/PostgreSQL runtime remains in the capstone API.
- No fake or seeded book catalogue data.
- Live book metadata comes from Gutendex and links to source book pages.
- Patron and librarian roles are enforced by the API.
- Reading list, borrow tracking, space booking, admin operations and reviews work end-to-end.
- Unit tests cover booking overlap, duplicate requests, review uniqueness, rights filtering and fine calculation.
- End-to-end tests run against Firestore Emulator.
- CI passes, deployment variables are configured, and production smoke tests are recorded.
- README, system design, deployment guide, contribution record, screenshots and demo notes match the shipped product.
