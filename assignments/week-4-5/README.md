# Week 4 & 5 — Reading List, Auth Flow & Space Booking Form

This assignment extends the Week 3 React/Vite patron catalogue in `client/`. It implements the required reading-list reducer/context, API-backed registration and login, token-based route protection, and controlled space-booking form.

## Required deliverables

| Required file | Implementation |
|---|---|
| `client/src/context/ReadingListContext.jsx` | `readingListReducer` handles `ADD_BOOK`, `REMOVE_BOOK`, and `CLEAR_LIST`. Initial state restores from localStorage; every state change is persisted. Duplicate book IDs are ignored. |
| `client/src/App.jsx` | Wraps the application routes in `ReadingListProvider`; includes catalogue, details, login, register, reading-list and protected booking routes. |
| `client/src/pages/LoginPage.jsx` | Controlled email/password form posts JSON to `POST /api/auth/login`; stores `access_token` in `midnight-library-token` and user details in `midnight-library-user`. |
| `client/src/pages/RegisterPage.jsx` | Controlled name/email/password form posts JSON to `POST /api/auth/register`; reports API errors and directs a successful registrant to sign in. |
| `client/src/components/ProtectedRoute.jsx` | Checks for the stored JWT and redirects unauthenticated visitors to `/login`, preserving the requested destination. |
| `client/src/pages/SpaceBookingPage.jsx` | Controlled space dropdown, date, start-time and end-time fields; validates that the end time follows the start time. |
| `client/src/components/Navbar.jsx` | Reads the reading-list count from `useReadingList()`; displays catalogue, saved-list, booking and authentication navigation. |

## Additional supporting work

- `client/src/pages/ReadingListPage.jsx` displays saved books and supports remove/clear actions.
- `client/src/components/BookCard.jsx` adds and removes books from the reading list.
- `client/src/App.jsx` protects both the saved reading-list page and the space-booking page.
- `client/src/styles.css` provides responsive styles for the new pages and controls.

## Authentication API contract

The existing NestJS API uses a global `/api` prefix. The client uses the `VITE_API_URL` base (for example, `https://your-api-host.example/api`).

### Register

`POST /api/auth/register`

Request:

```json
{
  "name": "Reader Name",
  "email": "reader@example.com",
  "password": "at-least-8-characters"
}
```

The current API returns the created user record, not a JWT. Therefore, after successful registration the UI sends the patron to the login page. This is deliberate and matches the actual API response contract.

### Login

`POST /api/auth/login`

Request:

```json
{
  "email": "reader@example.com",
  "password": "at-least-8-characters"
}
```

The API returns `access_token` and a `user` object. The client stores the token and user under `midnight-library-token` and `midnight-library-user`. Protected API requests in future work should send:

```http
Authorization: Bearer <access_token>
```

## Space booking scope and limitation

The provided Week 4–5 brief asks for a controlled space-booking form UI and a protected route. The current NestJS API does not contain a space model, booking controller, booking service, or booking endpoint. The form therefore validates the selected space/date/time and explains that online booking submission is not yet enabled. It does not pretend to create a reservation or persist a booking.

A later backend extension can add a `Space` and `SpaceBooking` Prisma model, authenticated booking endpoint, overlap validation and booking history. Those are not silently claimed as completed in this assignment.

## Stretch task

The optional guest-list merge is not implemented. Guest reading-list data remains in localStorage after login, but there is no account reading-list endpoint or merge contract in the existing API.

## Run and verify

From `client/`:

```bash
npm install
npm run build
npm run dev
```

Set `VITE_API_URL` to a reachable API base ending in `/api`. For local development, use `http://localhost:3001/api` and ensure the API's `WEB_ORIGIN` includes the Vite origin `http://localhost:5173`.

Manual checklist:

1. Open the catalogue and add a book to the reading list.
2. Refresh the page; confirm the list and navbar count remain correct.
3. Remove one book and use Clear list; confirm localStorage updates.
4. Register a new patron; confirm API validation and duplicate-email errors are displayed.
5. Sign in; confirm a JWT is stored and the user is redirected to the requested protected page.
6. Clear the token and open `/spaces/book` or `/reading-list`; confirm redirect to `/login`.
7. Sign in and open the booking form; confirm all four controls are controlled and required.
8. Try an end time earlier than or equal to the start time; confirm validation.
9. Confirm the form clearly states that server-side booking submission is not yet available.

## Notes on deployment

The Vercel client requires `VITE_API_URL` to be configured at build time. The backend must be deployed separately and must have a working PostgreSQL connection, migrations and JWT secret. A successful static frontend build does not prove that authentication works against a live API.
