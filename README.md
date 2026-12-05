# Midnight Library — Library Management System

A full-stack library catalogue with a Midnight Library editorial interface, a NestJS REST API, Prisma and PostgreSQL.

## Project structure

- `app/` — **primary Next.js frontend** (the application served from the repository root).
- `api/` — NestJS REST API, authentication, Prisma data layer, migrations and seed script.
- `client/` — standalone React/Vite patron-facing catalogue for Week 3.
- `web/` — standalone HTML catalogue preview.
- `docs/` — API request collection.
- `assignments/` — weekly PLP assignment deliverables and verification instructions.

## Frontend design

The main application uses the Midnight Library direction: midnight charcoal, forest green, warm ivory and antique gold; Playfair Display editorial headings; a responsive sidebar; genre browsing; reading-list saves; and carefully constrained book-cover typography. Long titles and author names are clamped inside their cover frames and catalogue cards.

## Week 3 — Build the Library Catalog & Search

The patron-facing React/Vite application is in `client/`. It includes the catalogue route `/`, book detail route `/books/:id`, debounced title/author search, genre filtering, title/author sorting, loading/error/empty states and API integration.

- Assignment brief and run instructions: [assignments/week-3/README.md](assignments/week-3/README.md)
- Vite entry point: `client/src/main.jsx`
- Catalogue page: `client/src/pages/HomePage.jsx`
- Book grid and cards: `client/src/components/`
- Detail page: `client/src/pages/BookDetail.jsx`
- Vercel SPA fallback: `client/vercel.json`

For local development, copy `client/.env.example` to `client/.env` and set `VITE_API_URL=http://localhost:3001/api`. Configure the deployed Vite project with the public origin of the separately deployed API plus `/api`. Do not put database credentials or JWT secrets in Vite variables.

## Week 4 & 5 — Reading List, Auth Flow & Space Booking

The Week 4 frontend work is documented in [assignments/week-4/README.md](assignments/week-4/README.md): a localStorage-persisted reading-list reducer/context, controlled authentication forms, JWT-based protected routes, a navbar reading-list count, and the initial controlled space-booking form. Week 5 extends the backend with borrow tracking, the booking API, librarian-only management routes, and the `/admin` dashboard; see [assignments/week-5/README.md](assignments/week-5/README.md) for its migration, API contract, business rules, and verification record.

## Week 6 — React Hooks Refresher

The Week 6 implementation is documented in [assignments/week-6/README.md](assignments/week-6/README.md). It builds on the Week 4–5 features without replacing them:

- `useState` powers the controlled login, registration, and space-booking forms.
- `useContext` exposes shared authentication state through `client/src/context/AuthContext.jsx`; the Navbar, login page, and protected routes consume it directly.
- `useReducer` continues to manage reading-list actions in `client/src/context/ReadingListContext.jsx`, including duplicate protection and localStorage persistence.
- `ProtectedRoute` uses the shared auth context for frontend navigation while NestJS JWT and role guards remain the actual security boundary.

The dedicated Week 6 folder contains the assignment guide, progress log, and implementation snapshots. The canonical running application remains under `client/src/`.

## Frontend API configuration

The Next.js frontend can run in preview mode with sample catalogue data. To load live records, set the public environment variable:

```env
NEXT_PUBLIC_API_URL=https://your-api-host.example
```

Use the API origin only (no trailing slash and no `/api` suffix). The Next.js frontend calls `/api/books`, `/api/genres`, and `/api/auth/login` itself.

## API environment

Configure these server-side variables on the API host. Never commit real credentials:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-characters
WEB_ORIGIN=https://your-frontend-domain.example
```

The API mounts its routes under the global `/api` prefix. CORS allows only the origin(s) listed in `WEB_ORIGIN` (comma-separated if multiple). The API requires a reachable PostgreSQL database and the Prisma migrations to be applied before live data is available.

## Run locally

1. Create a PostgreSQL database and configure `api/.env` using `api/.env.example`.
2. From `api/`, install dependencies and start the API:

   ```bash
   npm install
   npx prisma validate
   npx prisma generate
   npx prisma migrate deploy
   npm run seed
   npm run start:dev
   ```

   The API listens on `http://localhost:3001` by default.

3. From `client/`, copy the example environment file and start the Week 3 client:

   ```bash
   cp .env.example .env
   npm install
   npm run dev
   ```

   The Vite client normally runs at `http://localhost:5173`. Include this origin in the API's `WEB_ORIGIN`.

4. From the repository root, set `NEXT_PUBLIC_API_URL=http://localhost:3001`, then run:

   ```bash
   npm install
   npm run dev
   ```

5. Open the Next.js development URL shown by the terminal (normally `http://localhost:3000`).

## Deployment

- Deploy the repository root as the Next.js frontend (root directory `.`).
- Deploy the Week 3 Vite client as a separate Vercel project with root directory `client`, framework Vite, build command `npm run build`, and output directory `dist`.
- Set `VITE_API_URL` in the Vite project to the deployed API origin ending in `/api`.
- Deploy `api/` as a separate NestJS service with its own `DATABASE_URL`, `JWT_SECRET`, and `WEB_ORIGIN` environment variables.
- Apply Prisma migrations and seed data against the production database before expecting live catalogue records.

The frontend's sample catalogue is a preview fallback, not a substitute for a configured API and production database.

## Schema Decisions

The catalogue uses a relational design with separate `User`, `Genre`, and `Book` models. `Role` is an enum with the two allowed values, `PATRON` and `LIBRARIAN`, so the database and generated Prisma client share a constrained set of user roles.

A `Book` references a `Genre` through the scalar foreign key `genreId` and the Prisma relation `genre`. Genre information is stored once and reused by many books (one-to-many). This avoids repeating genre names and descriptions in every book row, prevents inconsistent spellings or descriptions, and lets PostgreSQL enforce referential integrity. The `genreId` index supports common catalogue lookups.

The optional stretch requirement is included through `Review`: each review belongs to one book and one user. A compound unique constraint on `(bookId, userId)` prevents the same user from reviewing the same book more than once. Reviews are deleted when their associated book or user is deleted; a genre cannot be deleted while books still reference it.

**Prisma vs. a document database:** in a document database, it can feel natural to embed a genre object inside each book document. In Prisma with PostgreSQL, the relationship is modeled explicitly using a foreign key and relation field. This requires thinking about joins and referential actions, but it keeps shared genre data normalized and consistent.

## Week 1 — Design & Migrate Your Library Schema

The Week 1 assignment deliverables are organized in [assignments/week-1/README.md](assignments/week-1/README.md). The canonical implementation remains under `api/prisma/` so the NestJS application and database migration workflow use the same schema.

- Prisma schema: `api/prisma/schema.prisma`
- Idempotent seed: `api/prisma/seed.ts` (5 genres and 16 books)
- NestJS Prisma lifecycle: `api/src/prisma/prisma.service.ts`
- Safe environment template: `api/.env.example`
- Initial SQL migration: `api/prisma/migrations/20261202100000_week_1_library_schema/migration.sql`

Run the validation, generation, migration, and seed commands from `api/` after configuring a private `.env`. The seed uses upserts and is safe to run repeatedly.
