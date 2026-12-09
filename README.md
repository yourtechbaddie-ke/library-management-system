# Midnight Library — Library Management System

A full-stack library application with one official **Next.js + React** frontend, a **NestJS** REST API, **Firebase Cloud Firestore**, and a live public-domain book catalogue.

## Official application

**Official frontend target:** https://library-management-system-web-two.vercel.app

This is the existing Vercel production domain. The Firebase-backed capstone release is not considered live/approved until its Firebase project credentials are configured, the API is deployed, and the post-deployment checks in [DEPLOYMENT.md](DEPLOYMENT.md) pass.

The root Next.js App Router application is the only official frontend. The Vite app in `client/` remains preserved for earlier weekly assignment evidence and is not a second production application.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| API | NestJS REST API |
| Database | Firebase Cloud Firestore |
| Server-side database access | Firebase Admin SDK |
| Authentication | JWT + bcrypt; HTTP-only session cookie |
| Live catalogue | Gutendex API over Project Gutenberg metadata |
| Testing | Jest unit tests + Firestore Emulator e2e tests |
| Frontend hosting | Vercel |
| API hosting | Render or another Node.js host |

## Features

### Patron experience
- Search and browse real published books from the live Project Gutenberg catalogue.
- Filter live titles by subject and language.
- Open book details and follow links to the official ebook landing page.
- Register and sign in securely.
- Save titles to a personal reading list.
- Submit book access requests and view personal request history.
- Browse active study spaces and reserve a time slot.
- Submit one-to-five-star reviews and optional comments.

### Librarian experience
- View live catalogue results and create librarian-managed local catalogue records.
- Manage book request statuses.
- View study-space bookings.
- Create study spaces and subject labels.
- Access the operations workspace only with a librarian account.

### Data and copyright approach
- No sample book catalogue is seeded into the application.
- The catalogue is fetched live from Gutendex.
- The app displays a conservative public-domain-candidate label only when the upstream metadata reports `copyright=false` and all named authors have known death years no later than 1975.
- This screening does not guarantee rights in every jurisdiction or for every translation/edition. The app links to the source landing page and does not rehost or redistribute ebook files or cover art.

## Repository structure

- `app/` — official Next.js capstone frontend.
- `api/` — NestJS API, Firestore integration, live catalogue provider, authentication, services and tests.
- `client/` — preserved Vite weekly assignment implementation; not deployed as a second official frontend.
- `assignments/week-1/` through `assignments/week-5/` — protected earlier assignment evidence.
- `assignments/week-6/capstone-submission/` — Week 6 capstone submission documents and evidence.
- `SYSTEM_DESIGN.md` — system architecture, data model, security and workflows.\n- `BOOK_RIGHTS.md` — real published book examples and rights-screening notes.
- `DEPLOYMENT.md` — Firebase, API and Vercel configuration and release checklist.
- `CONTRIBUTIONS.md` — individual contribution record.
- `DEMO_SCRIPT.md` — 5–7 minute walkthrough.
- `TESTING.md` — test strategy and coverage map.\n- `REQUIREMENTS_TRACEABILITY.md` — assignment rubric and deliverables mapped to implementation.

## API routes

The API uses the global `/api` prefix.

| Route | Access | Purpose |
|---|---|---|
| GET /api/health | Public | Firestore health check |
| GET /api/books | Public | Live published-book search |
| GET /api/books/:id | Public | Live book details or librarian-managed record |
| GET /api/genres | Public | Live subjects plus local labels |
| POST /api/auth/register | Public | Create patron; first account can be one-time configured librarian |
| POST /api/auth/login | Public | Verify password and issue JWT |
| GET /api/users/profile | Authenticated | Current member profile |
| POST /api/borrow-requests | Patron | Request book access |
| GET /api/reader/borrow-requests | Patron | Own request history |
| GET /api/reader/bookings | Patron | Own booking history |
| GET /api/spaces | Public | Active study spaces |
| POST /api/bookings | Authenticated | Reserve a study space |
| GET /api/reviews/book/:bookId | Public | Reviews and rating summary |
| POST /api/reviews/book/:bookId | Authenticated | Create/update own review |
| GET /api/borrow-requests | Librarian | All member requests |
| PATCH /api/borrow-requests/:id | Librarian | Update request status |
| GET /api/bookings | Librarian | All bookings |
| POST /api/books | Librarian | Add local catalogue record |
| POST /api/spaces | Librarian | Create study space |

## Local development

### 1. Start the Firestore emulator

From `api/`:

```bash
npm install
npx firebase emulators:start --project demo-library --only firestore
```

### 2. Configure and run the API

Create `api/.env` from `api/.env.example`:

```env
FIREBASE_PROJECT_ID=demo-library
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-characters
WEB_ORIGIN=http://localhost:3000
BORROW_FINE_RATE_PER_DAY=50
PORT=3001
```

Then run:

```bash
cd api
npm run start:dev
```

### 3. Run the official frontend

From the repository root, create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Then run:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Tests

From `api/`:

```bash
npm test
npx firebase emulators:exec --project demo-library --only firestore "npm run test:e2e"
```

From the repository root:

```bash
npm run build
```

See [TESTING.md](TESTING.md) for coverage details.

## Screenshots

The final submission README must include genuine screenshots from the deployed capstone. Add them to `assignments/week-6/capstone-submission/screenshots/` after the Firebase-backed preview has been deployed and manually inspected. Do not use mock or generated screenshots as evidence of working functionality.

## Deployment

The existing Vercel production domain is the target official website. The Firebase-backed capstone release requires a Firebase project and a private service-account credential configured on the API host before it can be declared production-ready. Follow [DEPLOYMENT.md](DEPLOYMENT.md) in order.

## Individual completion note

The lecturer approved individual capstone completion. The contribution log therefore records one author and does not claim false multi-contributor commits or reviews.
