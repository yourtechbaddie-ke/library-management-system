# Week 6 — React Hooks Refresher\n\n> The integrated capstone submission and its required documents are in [capstone-submission](capstone-submission/README.md). The React Hooks work below is preserved as the original Week 6 learning evidence.

**Topic:** `useState`, `useContext`, and `useReducer`  
**Application:** Midnight Library  
**Frontend:** `client/`

## Objective

Demonstrate React's built-in state and context hooks in the existing library application without duplicating or breaking the Week 4–5 work.

## Deliverables and status

| Requirement | Implementation | Status |
|---|---|---|
| Local component state with `useState` | Controlled login, registration, and space-booking forms | Implemented |
| Shared state with `useContext` | Dedicated authentication context/provider and the reading-list context | Implemented |
| Predictable state transitions with `useReducer` | Reading-list reducer: `ADD_BOOK`, `REMOVE_BOOK`, `CLEAR_LIST` | Implemented |
| Avoid prop drilling | Navbar and protected routes consume context directly; login updates the provider | Implemented |
| Protected routes | Reusable route wrapper redirects to login and preserves the requested URL | Implemented |
| Documentation | This assignment guide, implementation snapshots, and root README | Implemented; Vite build passed |

## Architecture

- `client/src/context/ReadingListContext.jsx` — reading-list reducer, provider, persistence, and `useReadingList()`.
- `client/src/context/AuthContext.jsx` — shared authentication state, login/logout actions, and `useAuth()`.
- `client/src/App.jsx` — application-level providers and route definitions.
- `client/src/components/Navbar.jsx` — reads reading-list and authentication context directly.
- `client/src/components/ProtectedRoute.jsx` — guards routes using shared authentication state.
- `client/src/pages/LoginPage.jsx` — controlled login form and authentication action.
- `client/src/pages/RegisterPage.jsx` — controlled registration form.
- `client/src/pages/SpaceBookingPage.jsx` — controlled space/date/time form.

## State design

### Reading list reducer

The reducer receives the current array and an action, then returns a new array. Duplicate book IDs are ignored. Removing a book filters by ID; clearing returns an empty array. The provider restores saved entries from localStorage and persists subsequent changes.

### Authentication context

The provider initializes from the existing `midnight-library-token` and `midnight-library-user` storage keys. Login updates React state and storage together; logout clears both. Storage failures are handled without leaving the in-memory UI in a stale signed-in state. Components use `useAuth()` rather than reading localStorage independently.

### Controlled forms

Each form stores its fields in a state object. A shared change handler uses the input's `name` as the state key. Submit handlers call `preventDefault()`, validate the input, and display loading/error feedback where applicable.

## Security

Frontend route protection improves navigation and user experience; it is not the security boundary. Protected NestJS endpoints must continue validating JWTs and roles independently. Never trust a client-side authentication flag as authorization.

## Verification

Run from `client/`:

```bash
npm install
npm run build
```

Manual checks:

1. Save a book, refresh the page, and confirm the reading list and count persist.
2. Add the same book twice and confirm it appears only once.
3. Remove one book and clear the list.
4. Log in and confirm the Navbar changes without a full-page reload.
5. Log out and confirm protected pages redirect to `/login`.
6. Open a protected URL while signed out, log in, and confirm the original destination is restored.
7. Submit invalid booking times and confirm the form rejects them.
8. Confirm the API still enforces JWT/role guards independently of frontend routes.

## Implementation snapshots

The `implementation/` directory contains Week 6 copies of the key source files for review. The canonical running application remains under `client/src/`.

## Scope

Week 6 focuses on React hooks and frontend state architecture. It does not replace the Week 5 Prisma schema, borrow-request API, booking API, librarian routes, or the existing production frontend configuration.


### Progress log

- Created the dedicated Week 6 assignment folder and initial checklist.
- Added `AuthProvider` and `useAuth()`; the existing storage keys remain compatible with current sessions.
- Wrapped the application with the auth provider.
- Refactored the Navbar, protected-route wrapper, and login page to consume shared authentication context rather than reading/writing authentication storage independently.


- Refined auth actions with stable callbacks and guarded browser-storage access.
- Added Week 6 snapshots for the context, provider integration, Navbar, protected route, and all controlled forms.
- Corrected the root README's Week 4/5 scope description: Week 5 includes the backend booking API and librarian operations.
- GitHub Actions workflow **Week 3 Vite client build #38** completed successfully after the final frontend change (`npm install` and `npm run build`).
- The repository-wide CI workflow is still running its independent API and primary Next.js checks; these are broader repository checks, not failures in the Week 6 Vite client build.
