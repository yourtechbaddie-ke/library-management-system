# Deployment and Verification

## 1. Deployment topology

- Official frontend: root Next.js App Router application.
- Frontend host: Vercel project `library-management-system-web`.
- Target production domain: https://library-management-system-web-two.vercel.app
- Backend: NestJS API on a Node.js host (current project host: Render).
- Database: Firebase Cloud Firestore.
- Live book metadata: Gutendex / Project Gutenberg.

The old PostgreSQL/Prisma configuration is no longer used by the Week 6 capstone API. Do not run Prisma migrations or a Prisma seed command for this release.

## 2. Frontend selection and the brief's client/ reference

The assignment handout describes deployment steps for `api/` and `client/`. The approved capstone architecture deliberately has one official frontend: the Next.js App Router application at the repository root. Therefore, the production frontend deployment steps below apply to the root application, not to a second Vite deployment. The `client/` Vite application remains preserved as earlier weekly assignment evidence and is not deployed as a parallel official site.

## 3. Firebase Spark plan and setup

Firebase offers a no-cost Spark plan without requiring a payment method for eligible products. Cloud Firestore's published no-cost quota includes:
- 1 GiB stored data;
- 50,000 document reads per day;
- 20,000 document writes per day;
- 20,000 document deletes per day;
- 10 GiB outbound transfer per month.

These are quotas, not unlimited service. Only one Firestore database per Firebase project qualifies for the free quota. On Spark, a product that exceeds its no-cost quota can be shut off for the rest of the billing cycle. Review the current Firebase pricing and quota pages before launch.

1. Create a Firebase project in the Firebase Console.
2. Add a Cloud Firestore database in Native mode.
3. Choose the database region carefully; Firestore's location cannot be changed after creation. Keep the API host geographically close to the database where possible.
4. Publish `api/firestore.rules`. The rules deny direct browser access; the API uses the Firebase Admin SDK.
5. Deploy `api/firestore.indexes.json` using Firebase CLI or the Firebase Console.
6. Create a service account credential with the minimum Firestore access needed by the API.
7. Keep the service-account JSON private. Never commit it to GitHub or paste it into a chat.

## 4. API host environment

Set these private environment variables on the API host:

| Variable | Purpose |
|---|---|
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Complete service-account JSON, stored as a secret |
| `JWT_SECRET` | Random secret of at least 32 characters |
| `WEB_ORIGIN` | Exact official website origin, e.g. `https://library-management-system-web-two.vercel.app` |
| `BORROW_FINE_RATE_PER_DAY` | Fine rate; defaults to 50 if omitted |
| `PORT` | Supplied by the hosting provider |
| `INITIAL_LIBRARIAN_EMAIL` | Exact email for the first librarian account |
| `INITIAL_LIBRARIAN_PASSWORD` | Strong one-time password for the first librarian registration |

### First librarian account

Public registration creates PATRON accounts by default. The first account becomes LIBRARIAN only if:
- the Firestore `users` collection is empty;
- the submitted email exactly matches `INITIAL_LIBRARIAN_EMAIL`; and
- the submitted password exactly matches `INITIAL_LIBRARIAN_PASSWORD`.

Set the two initial-librarian variables privately on the API host, register that account through the website, then remove `INITIAL_LIBRARIAN_PASSWORD` from the host environment. Do not share or commit the password. Later registrations are patrons. A separate one-time script `npm run bootstrap:librarian` is also available for hosts that provide a secure command runner.

## 5. Frontend environment

Set the Vercel production environment variable:

- `NEXT_PUBLIC_API_URL`: API origin only, without a trailing `/api` path.

If a server-only `LIBRARY_API_URL` override is used, set it to the same API origin. Never put Firebase service-account credentials, JWT secrets or other private values in frontend variables.

## 6. Deployment order

1. Create the Firebase project and Firestore database.
2. Configure Firestore rules and indexes.
3. Configure the API host environment variables.
4. Deploy the NestJS API from the repository's `api/` directory.
5. Check `GET /api/health`; it must report `status: ok` and `database: firestore`.
6. Register the first librarian using the one-time bootstrap values.
7. Sign in as librarian and create the first active study spaces. No default spaces or book catalogue are seeded.
8. Configure Vercel's API origin to point to the deployed API.
9. Deploy the root Next.js application to Vercel.
10. Run the full smoke-test checklist below and capture real screenshots.

A Vercel READY state is not sufficient proof of a healthy API or database.

## 7. Local development and CI

The local API uses the Firestore Emulator. No production service-account key is needed for emulator tests.

```bash
cd api
npm install
npx firebase emulators:start --project demo-library --only firestore
```

In another terminal, set `FIREBASE_PROJECT_ID=demo-library`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` and a test-only `JWT_SECRET`, then run the API. CI builds the API, runs Jest unit tests, and runs end-to-end tests inside `firebase emulators:exec`.

## 8. Post-deployment smoke tests

- Open the official website in a private browser session.
- Confirm the homepage displays actual live book results from the external catalogue.
- Search for a known published title and filter by subject.
- Open a book detail URL directly and refresh it.
- Follow the Project Gutenberg landing-page link.
- Register the configured first librarian, sign in and confirm the Operations navigation appears.
- Remove the one-time librarian password from the API host after the first account is created.
- Create at least one active study space from Operations.
- Register a separate patron account and sign in.
- Save and remove a book from the reading list.
- Submit a book access request and verify it appears in My Library and the librarian queue.
- Submit a non-overlapping study-space booking and verify it appears in My Library.
- Submit an overlapping booking and confirm the API rejects it.
- Submit a star rating and comment, refresh the book page, and confirm the review persists.
- Confirm a patron cannot access librarian-only API operations.
- Confirm the catalogue shows an explicit error state rather than fake books if Gutendex is unavailable.
- Check API logs for unexpected errors and confirm no secrets are logged.

Record each result with pass/fail and capture genuine screenshots from the deployed version.

## 9. Known limitations and release gates

- The Spark plan is quota-limited; monitor Firestore reads, writes, storage and egress.
- Gutendex is a community API, not an SLA-backed commercial catalogue. Handle outages without substituting sample data.
- The rights filter is conservative metadata screening, not a legal opinion. Edition and translation rights must be reviewed before redistribution.
- The API host must support outbound HTTPS to Firebase and Gutendex.
- Do not publish the production URL as capstone-ready until Firebase credentials are configured and all smoke tests pass.
