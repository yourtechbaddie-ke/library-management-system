# Week 6 Capstone — Requirements Traceability

This document maps the lecturer's Week 6 capstone brief to the submitted implementation. It distinguishes implemented code from deployment and evidence items that still require live verification.

## 1. Team formation and Git workflow

| Brief requirement | Project response | Evidence / status |
|---|---|---|
| Teams of 3–4 learners | Lecturer approved individual completion. | Individual arrangement documented in CONTRIBUTIONS.md. |
| Assign team roles | Single-author responsibility across design, frontend, backend, QA and deployment. | CONTRIBUTIONS.md. |
| Shared repository and collaborators | Existing GitHub repository retained. | GitHub repository and capstone PR. |
| Feature branches, pull requests and review | Isolated capstone branch and draft PR. No false teammate review is claimed. | PR #12; CI checks. |

**Grading note:** the brief's multi-contributor-history criterion cannot be represented as completed team collaboration because the lecturer approved individual work. The submission records this exception honestly.

## 2. Required files checked for submission

| Required file / path | Contents required by brief | Current evidence |
|---|---|---|
| README.md | Features, tech stack, setup, screenshots, live URLs | Root README exists; screenshots and final deployed URLs remain release gates. |
| DEPLOYMENT.md | Deployment steps and issues resolved for API and frontend | API and official root Next.js deployment instructions documented. The brief's `client/` frontend wording is adapted because the approved architecture uses one official Next.js frontend; the Vite `client/` app is preserved as earlier weekly evidence and is not separately deployed. |
| api/test/*.e2e-spec.ts | Critical-flow e2e tests | Firestore Emulator e2e tests cover health, patron registration/login, role rejection and booking conflict. |
| api/src/**/*.spec.ts | Risk-focused unit tests | Catalogue rights filter, borrow safeguards, review persistence, booking overlap and fine calculation tests. |
| CONTRIBUTIONS.md | One personal entry per team member | Individual contribution record; lecturer-approved individual submission. |

## 3. Capstone brief functionality

| Required capability | Implementation location | Acceptance evidence |
|---|---|---|
| Catalogue browsing/search | `api/src/catalog/gutendex.service.ts`, `api/src/books/`, `app/` | Live Gutendex queries; source-linked published books; no sample book seed. |
| Authentication | `api/src/auth/`, `app/api/auth/`, `app/components/AuthProvider.tsx` | bcrypt, JWT, HTTP-only cookie and API guards. |
| Reading list | `app/components/ReadingListProvider.tsx` | Add, remove and browser persistence. |
| Borrow request tracking | `api/src/borrow-requests/`, `api/src/reader/`, `app/my-library/`, `app/admin/` | Patron request, librarian status lifecycle and return/fine fields. |
| Space booking | `api/src/bookings/`, `api/src/spaces/`, `app/spaces/` | Firestore transaction conflict prevention; adjacent slots allowed. |
| Admin routes | `app/admin/` and role-protected API controllers | Librarian queue, bookings, spaces, subjects and local catalogue records. |
| Advanced feature | `api/src/reviews/`, `app/components/ReviewForm.tsx`, book details | One-to-five-star reviews and average rating, one review per member/book. |

## 4. Advanced feature selection

**Selected:** Book reviews and star ratings.

This feature is implemented end-to-end through the API and book detail UI. It is not a mockup or a second frontend feature.

## 5. Testing and deployment

The brief calls for unit tests and end-to-end tests of role checks, booking conflicts and fine calculation. Because the capstone database was changed to Firebase Firestore, service tests mock Firebase/Gutendex dependencies and end-to-end tests use the Firestore Emulator rather than mocked Prisma.

| Risk | Test evidence |
|---|---|
| Role checks | E2E verifies unauthenticated access is 401 and patron access to librarian-only routes is 403. |
| Booking conflicts | Unit tests cover overlap, containment, adjacency and non-overlap; e2e verifies overlapping request is rejected. |
| Fine calculation | Existing fine-calculator unit tests. |
| Borrow duplicate / inventory safeguards | Borrow service unit tests. |
| Live catalogue and rights filter | Gutendex provider unit tests. |
| Reviews | Review persistence unit test. |
| Database connectivity and auth | Firestore Emulator e2e tests. |

Production deployment is not marked complete until Firebase credentials are configured, API health is green, the Vercel deployment is updated and manual smoke tests pass.

## 6. Required demo and deliverables

The 5–7 minute demo script is in DEMO_SCRIPT.md. It walks through:
1. live catalogue and book detail;
2. reading list;
3. borrow request tracking;
4. space booking;
5. librarian/admin operations;
6. reviews and star ratings;
7. architecture, testing and deployment.

The deliverables checklist is in README.md. Real screenshots must be captured from the deployed capstone and placed in `screenshots/`. Do not mark these items complete before verification.

## 7. Release checklist

- [ ] API CI passes on the final capstone commit.
- [ ] Next.js production build passes on the final capstone commit.
- [ ] Week 5 protected-folder verification passes.
- [ ] Firebase project is configured on the Spark plan and Firestore is reachable.
- [ ] API is deployed and `GET /api/health` reports Firestore healthy.
- [ ] First librarian account is securely bootstrapped.
- [ ] Official Next.js frontend is deployed against the new API.
- [ ] Search, registration, reading list, borrow/return, booking, admin and reviews are manually verified.
- [ ] Genuine screenshots are committed.
- [ ] README live URLs are updated to the final deployed frontend and API.
- [ ] Demo is rehearsed and contribution record is accurate.
