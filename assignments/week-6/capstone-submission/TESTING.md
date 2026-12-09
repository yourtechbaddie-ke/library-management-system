# Testing Strategy and Coverage Map

## Test layers
1. Unit tests use mocked Firebase/Gutendex dependencies or pure domain helpers.
2. End-to-end tests run NestJS against the Firebase Firestore Emulator.
3. The frontend production build validates the official Next.js app.
4. Manual smoke tests verify the deployed website, API, Firestore connection and patron/librarian journeys.

## Risk-based coverage

| Risk | Test evidence |
|---|---|
| No fake catalogue fallback | Gutendex provider tests verify live response mapping and explicit failure when the source is unavailable. |
| Public-domain rights screening | Unit test requires source copyright=false and known death years for all named authors. |
| Duplicate borrow requests | Borrow service unit test rejects an active request for the same member/book. |
| Borrow request persistence | Unit test verifies Firestore transaction writes book reference and request document. |
| Booking conflicts | Unit tests cover overlap, containment, adjacent intervals and non-overlap. |
| Fine calculation | Existing fine-calculator tests cover overdue-day calculations. |
| Review uniqueness | Review service test verifies deterministic member/book document handling. |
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