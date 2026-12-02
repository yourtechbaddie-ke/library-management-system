# Week 3 — Build the Library Catalog & Search

This assignment adds a patron-facing React/Vite catalogue under `client/`, while retaining the existing Next.js application under the repository root `app/`. The standalone Vite client is deliberately isolated so the required assignment file paths and commands are reproducible without replacing the existing app.

## Deliverables

- `client/src/main.jsx`: mounts `<App />` inside `<BrowserRouter>`.
- `client/src/App.jsx`: declares the catalogue route `/` and detail route `/books/:id`.
- `client/src/pages/HomePage.jsx`: owns shared search, genre and sort state and renders the search bar, genre filter and book grid together.
- `client/src/components/BookGrid.jsx`: requests `GET /books` with optional `genreId` and `search` query parameters; supports the paginated API response shape and plain arrays; provides skeleton loading, error/retry and empty states.
- `client/src/components/BookCard.jsx`: renders one linked book card; cards are keyed by `book.id` in the grid.
- `client/src/components/SearchBar.jsx`: debounces input using `setTimeout` and clears the pending timeout in the effect cleanup.
- `client/src/pages/BookDetail.jsx`: reads `id` with `useParams()` and requests `GET /books/:id`.
- `client/.env.example`: documents the Vite API base URL for local development. A real `client/.env` is local-only and must not be committed.
- `client/vercel.json`: rewrites client-side routes to the Vite entry point so direct visits and refreshes on `/books/:id` work on Vercel.

## API configuration

The NestJS API uses the global `/api` prefix and defaults to port `3001`. The client therefore uses:

```env
VITE_API_URL=http://localhost:3001/api
```

Do not add a trailing slash or place secrets in Vite variables. Vite exposes `VITE_*` values to browser code.

## Run locally

Terminal 1 — API (configure `api/.env` and ensure the database/migrations are ready):

```bash
cd api
npm install
npm run start:dev
```

Terminal 2 — Vite client:

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open the Vite URL printed by the terminal (normally `http://localhost:5173`). The API CORS `WEB_ORIGIN` must include that origin for browser requests; for this standalone client set `WEB_ORIGIN=http://localhost:5173` in the API environment. If also using the Next.js frontend, include both origins as a comma-separated list.

## Features

- Responsive book grid with book title, author, genre, publication year and copy count.
- Genre filtering and debounced title/author search.
- Book detail page with ISBN, publication year, copies and genre information.
- Sort by title or author.
- Skeleton loading plus accessible error, retry and empty states.
- Aborted fetch requests on unmount/filter changes to prevent stale responses.

## Vercel deployment

The Vite client is deployed as its own Vercel project, with `client/` as the project root:

- Framework preset: Vite
- Root directory: `client`
- Build command: `npm run build`
- Output directory: `dist`
- Production environment variable: `VITE_API_URL=https://YOUR-DEPLOYED-API-HOST/api`

The API must be deployed separately with a reachable PostgreSQL database and server-side `DATABASE_URL`, `JWT_SECRET`, and `WEB_ORIGIN` values. Never put database credentials or JWT secrets in Vite environment variables. Until a real API URL is configured, the client intentionally shows a clear configuration error instead of trying to call a visitor's localhost.

## Verification checklist

From `client/` run:

```bash
npm install
npm run build
```

Then verify against a running API:

1. Open `/` and confirm books load.
2. Search a title and an author; confirm the request waits for the debounce interval.
3. Choose a genre and confirm the list updates.
4. Change sort order to Title and Author.
5. Open a card and confirm `/books/:id` displays the full book record.
6. Test no matches, an invalid book ID, and an unavailable API.
7. Open a book detail URL directly and refresh it on the deployed Vercel site.

The source has been reviewed against the repository's NestJS controller/service response contracts. A real dependency install and production build must be confirmed by the Vercel build; a successful frontend build does not prove that the separate API/database is deployed or reachable.
