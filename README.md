# Midnight Library — Library Management System

A full-stack library management application built around a single official Next.js and React frontend, a NestJS REST API, Prisma and PostgreSQL.

## Official application

**Official frontend:** https://library-management-system-web-two.vercel.app

The only official capstone frontend is the Next.js App Router application in the repository root under app/. The Vite application in client/ is retained as historical Week 3/4/5 assignment and reference work; it is not a second production frontend.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.5.0 App Router, React 19.2.6, TypeScript 5.6 |
| Browser session | Same-origin Next.js route handlers and HTTP-only cookie |
| Backend | NestJS REST API |
| Database | PostgreSQL |
| ORM and migrations | Prisma |
| Authentication | JWT with API-side role guards |
| Frontend hosting | Vercel |
| API hosting | Render |

The backend remains a modular monolith. The browser communicates with same-origin Next.js API routes, which forward approved requests to the NestJS API. Database credentials and JWT signing secrets are never exposed to browser code.

## Application capabilities

### Patron experience

- Browse the live catalogue and filter by genre.
- Search titles, authors and ISBNs.
- Open individual book details.
- Register as a patron and sign in.
- Save books to a browser-persisted reading list.
- Submit borrow requests and view personal request history.
- Browse study spaces and reserve time slots.
- Submit one-to-five-star book reviews and update an existing review.

### Librarian experience

- Manage catalogue records and genres.
- Review and update borrow-request statuses.
- Inspect space bookings.
- Add study spaces.
- Access the librarian workspace only with a librarian account.

All privileged actions are protected by NestJS JWT and role guards. Frontend navigation is not the security boundary.

## Repository structure

- app/ — **official Next.js capstone frontend**.
- api/ — NestJS REST API, authentication, Prisma schema, migrations, seed and tests.
- client/ — standalone React/Vite implementation retained for earlier weekly assignment evidence.
- web/ — standalone HTML catalogue preview retained as earlier work.
- docs/ — API request collection.
- assignments/ — weekly PLP assignment deliverables and implementation evidence.
- SYSTEM_DESIGN.md — architecture, workflows, data model and security decisions.
- DEPLOYMENT.md — environment configuration and release/smoke-test procedure.
- CONTRIBUTIONS.md — individual contribution record.

## System design

Read [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) for the architecture diagram, data model, authentication flow, borrow and booking workflows, security model, deployment topology and protected repository boundaries.

## API routes

The NestJS API applies the global /api prefix. Important routes include:

| Route | Access | Purpose |
|---|---|---|
| GET /api/health | Public | API and database health |
| GET /api/books | Public | Paginated catalogue |
| GET /api/books/:id | Public | Book details |
| GET /api/genres | Public | Genre catalogue |
| POST /api/auth/register | Public | Create a patron account |
| POST /api/auth/login | Public | Issue a JWT |
| GET /api/users/profile | Authenticated | Current member profile |
| POST /api/borrow-requests | Patron | Submit borrow request |
| GET /api/reader/borrow-requests | Patron | Own borrow history |
| GET /api/reader/bookings | Patron | Own booking history |
| GET /api/spaces | Public | Active study spaces |
| POST /api/bookings | Authenticated | Reserve a space |
| GET /api/reviews/book/:bookId | Public | Reviews and rating summary |
| POST /api/reviews/book/:bookId | Authenticated | Create or update own review |
| GET /api/borrow-requests | Librarian | All borrow requests |
| PATCH /api/borrow-requests/:id | Librarian | Update request status |
| GET /api/bookings | Librarian | All space bookings |
| POST /api/books | Librarian | Add catalogue record |
| PATCH /api/books/:id | Librarian | Update catalogue record |
| DELETE /api/books/:id | Librarian | Remove catalogue record |
| POST /api/spaces | Librarian | Create study space |

## Local development

### 1. Configure the API

Create api/.env from api/.env.example and set a private PostgreSQL connection string and JWT secret.

~~~bash
cd api
npm install
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run start:dev
~~~

The API defaults to http://localhost:3001.

### 2. Configure the Next.js frontend

From the repository root, create a private .env.local file:

~~~env
NEXT_PUBLIC_API_URL=http://localhost:3001
~~~

Then run:

~~~bash
npm install
npm run dev
~~~

Open http://localhost:3000.

The Next.js application reads the API origin server-side. The browser calls same-origin Next.js routes; it does not receive the JWT.

## Deployment

- Vercel project: library-management-system-web.
- Vercel root directory: repository root.
- Official production domain: https://library-management-system-web-two.vercel.app.
- API service: midnight-library-api on Render.
- API origin: https://midnight-library-api.onrender.com.
- Configure the frontend API origin in Vercel using NEXT_PUBLIC_API_URL or the server-only LIBRARY_API_URL.
- Configure DATABASE_URL, JWT_SECRET and WEB_ORIGIN on the API host. Set INITIAL_LIBRARIAN_EMAIL (and, only when needed, INITIAL_LIBRARIAN_PASSWORD) to bootstrap the approved librarian account; see DEPLOYMENT.md.
- Apply Prisma migrations with prisma migrate deploy before releasing API code.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the full release order and post-deployment smoke tests.

**Database continuity warning:** the currently linked Render free PostgreSQL instance is scheduled to expire on 1 January 2027. A durable replacement and verified data migration are required before that date. Do not assume a READY frontend deployment means the database is permanent or the API is healthy.

## Weekly assignment evidence

The earlier weekly assignment folders remain part of the submission and are not replaced by the capstone frontend.

- [Week 1 — Schema design and migration](assignments/week-1/README.md)
- [Week 2 — Database relationships](assignments/week-2/README.md)
- [Week 3 — Library catalogue and search](assignments/week-3/README.md)
- [Week 4 — Reading list, authentication and booking form](assignments/week-4/README.md)
- [Week 5 — Borrow tracking and space booking API](assignments/week-5/README.md)
- [Week 6 — Hooks refresher and implementation evidence](assignments/week-6/README.md)

The root Next.js app is the official integrated capstone application. The Week 3 Vite client and Week 6 snapshots remain preserved as evidence of the earlier weekly work.

## Quality checks

The GitHub Actions workflow validates the Prisma schema, applies migrations to a disposable CI PostgreSQL service, builds the NestJS API, runs API unit tests, builds the historical Vite assignment client and builds the official Next.js frontend.

A successful build does not by itself prove that the production API, database, authentication or user journeys work. Use the smoke-test checklist in DEPLOYMENT.md and record the actual results.
