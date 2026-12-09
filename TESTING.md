# Testing Strategy and Coverage Map

## Test layers
1. Unit tests use mocked Firebase/Gutendex dependencies or pure domain helpers.
2. End-to-end tests run NestJS against the Firebase Firestore Emulator.
3. The frontend production build validates the official Next.js app.
4. Manual smoke tests verify the deployed website, API, Firestore connection and patron/librarian journeys.

## Risk-based coverage

| Risk | Test evidence |
|---|---|
| No fake catalogue fallback | Live Open Library catalogue + Firestore inventory integration; explicit error state if unreachable. |
| Public-domain rights screening | Live pre-1928 `has_fulltext=true` + `public_scan_b != false` filtering and Gutendex rights unit tests. |
| Auth & duplicate account prevention | `auth.service.spec.ts` covers registration, duplicate email rejection, and invalid credential rejection. |
| Duplicate borrow requests | Borrow service unit test rejects an active request for the same member/book. |
| Borrow request persistence | Unit test verifies Firestore transaction writes book reference and request document. |
| Booking conflicts | `bookings.service.spec.ts` covers overlap, containment, adjacent intervals, missing spaces, and Firestore transaction conflicts. |
| Fine calculation | `fine-calculator.spec.ts` covers overdue-day fine calculations. |
| Review uniqueness & attribution | `reviews.service.spec.ts` verifies deterministic member/book document handling and user attribution. |
| Firestore security rules | Audited with `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`) and deployed. |
| Auth and database | Firestore Emulator e2e tests verify health, registration and login. |
| Protected routes | API e2e and role-guard tests verify unauthenticated and patron access restrictions. |

## Commands

From `api/`:

```bash
npm test -- --coverage
npx firebase emulators:exec --project demo-library --only firestore "npm run test:e2e"
npm run build
```

From repository root:

```bash
npm run build
```

## Production acceptance
Unit tests and CI do not prove production readiness. Complete DEPLOYMENT.md against the actual deployed website and API, then record the timestamp, URL, browser and pass/fail result for each flow.