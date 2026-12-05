# Week 4 — Reading List, Authentication & Protected Routes

This folder documents the Week 4 work extending the React/Vite patron catalogue in `client/`.

## Deliverables documented

| Area | Implementation |
|---|---|
| Reading-list state | `client/src/context/ReadingListContext.jsx` provides a reducer/context for `ADD_BOOK`, `REMOVE_BOOK`, and `CLEAR_LIST`. Initial state is restored from localStorage, updates are persisted, and duplicate book IDs are ignored. |
| Application integration | `client/src/App.jsx` wraps the application routes in `ReadingListProvider` and registers the catalogue, details, login, register, reading-list and protected booking routes. |
| Login | `client/src/pages/LoginPage.jsx` submits controlled email/password fields to `POST /api/auth/login`, then stores the returned `access_token` and user details. |
| Registration | `client/src/pages/RegisterPage.jsx` submits controlled name/email/password fields to `POST /api/auth/register`, displays API errors and directs successful registrants to sign in. |
| Route protection | `client/src/components/ProtectedRoute.jsx` checks for the stored JWT and redirects unauthenticated visitors to `/login`, preserving the requested destination. |
| Reading-list page | `client/src/pages/ReadingListPage.jsx` displays saved books and supports remove/clear actions. |
| Book cards | `client/src/components/BookCard.jsx` supports adding and removing books from the reading list. |
| Navigation | `client/src/components/Navbar.jsx` displays reading-list count and navigation links. |

## Submitted implementation snapshots

The Week 4 implementation files are also included in this folder under [`implementation/`](./implementation/) so the assignment is self-contained. The live application continues to use the canonical files under `client/src/`; these snapshots mirror the exact source files at the time of submission. Included files: `App.jsx`, `ReadingListContext.jsx`, `ProtectedRoute.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ReadingListPage.jsx`, `BookCard.jsx`, and `Navbar.jsx`.

## Authentication API contract

The NestJS API uses the global `/api` prefix. Configure `VITE_API_URL` to the API base URL ending in `/api`.

### Register

`POST /api/auth/register`

```json
{
  "name": "Reader Name",
  "email": "reader@example.com",
  "password": "at-least-8-characters"
}
```

The current API returns the created user record, not a JWT. After successful registration, the UI directs the patron to the login page.

### Login

`POST /api/auth/login`

```json
{
  "email": "reader@example.com",
  "password": "at-least-8-characters"
}
```

The API returns `access_token` and a `user` object. The client stores these as `midnight-library-token` and `midnight-library-user`.

Authenticated API requests should send:

```http
Authorization: Bearer <access_token>
```

## Run and verify

From `client/`:

```bash
npm install
npm run build
npm run dev
```

Set `VITE_API_URL` to a reachable API base ending in `/api`. For local development, use `http://localhost:3001/api` and ensure the API's `WEB_ORIGIN` includes `http://localhost:5173`.

Manual verification checklist:

1. Add a book to the reading list and refresh; confirm the list and navbar count persist.
2. Remove a book and clear the list; confirm localStorage updates.
3. Register a patron; confirm API validation and duplicate-email errors are displayed.
4. Sign in; confirm the JWT is stored and the user is redirected to the requested protected page.
5. Clear the token and open a protected route; confirm redirect to `/login`.

## Scope note

The existing combined Week 4–5 notes also described a controlled space-booking form and its limitations. Those details have intentionally not been included here as Week 4 deliverables because the previous README did not establish which week they belong to. No claim is made here that booking submission is supported by the backend.
