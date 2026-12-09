# Deployment and Verification

## Official frontend

The sole official frontend is the Next.js application at the repository root.

- Vercel project: library-management-system-web
- Vercel root directory: repository root (.)
- Production domain: https://library-management-system-web-two.vercel.app
- Framework: Next.js App Router

Do not configure the Vite client/ folder as another production application for this capstone.

## Frontend environment

The frontend currently has NEXT_PUBLIC_API_URL configured in Vercel as the API origin (without /api). The application may use a server-only LIBRARY_API_URL setting for server-side route handlers; if set, it must point to the same API origin. Never put database credentials or JWT signing secrets in frontend variables.

## API environment

Configure the following on the NestJS API host:

- DATABASE_URL: PostgreSQL connection string with TLS settings required by the provider.
- JWT_SECRET: long, random secret of at least 32 characters.
- WEB_ORIGIN: exact approved production website origin; add local development origin only where required.
- PORT: supplied by the hosting provider or defaulted by the API.
- INITIAL_LIBRARIAN_EMAIL: optional email to promote an existing member account to librarian.
- INITIAL_LIBRARIAN_PASSWORD: required only if the selected account is new or has no password hash.
- INITIAL_LIBRARIAN_NAME: optional display name when the bootstrap creates a new account.

### Initial librarian account

The sample librarian@example.com record is seeded without a password and cannot be used to sign in. Register the real librarian account through the website first, then set INITIAL_LIBRARIAN_EMAIL to that account's email on the Render API service and redeploy. The seed promotes the account while preserving its existing password hash. If the account does not exist yet, set both INITIAL_LIBRARIAN_EMAIL and INITIAL_LIBRARIAN_PASSWORD so the seed can create it with a bcrypt password hash. Remove INITIAL_LIBRARIAN_PASSWORD from the service environment after the initial setup. Never commit or share the password.

Do not commit actual environment files or credentials. Do not paste secrets into source control or chat.

## Database release order

1. Confirm the API host and production database are the intended resources.
2. Back up the production database using the provider's supported backup process.
3. Validate Prisma schema and migration history in CI.
4. Apply migrations with npx prisma migrate deploy from api/.
5. Run the seed only when explicitly intended; the seed is designed to be repeatable but must not overwrite production data unexpectedly.
6. Deploy the API.
7. Deploy the Next.js frontend after the API is healthy.

Do not run prisma migrate dev against production.

## Runtime requirements

- Node.js 24 LTS is used by CI; Next.js 16 requires Node.js 20.9 or newer.
- Production frontend dependencies are pinned to Next.js 16.5.0 and React 19.2.6.

## Local development

API:

~~~bash
cd api
npm install
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npm run start:dev
~~~

Frontend:

~~~bash
npm install
NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev
~~~

Use private local environment files for credentials. The API defaults to port 3001 and the Next.js development server defaults to port 3000.

## Post-deployment smoke tests

- Open the official production URL in a private browser session.
- Confirm the home page loads and the catalogue is populated from the live API.
- Search for a known title and filter by genre.
- Open a book detail URL directly and refresh it.
- Register a new patron and sign in.
- Save and remove a book from the reading list.
- Submit a borrow request and verify it appears in My Library.
- View active spaces and submit a non-conflicting booking.
- Submit a review and confirm its rating appears after refresh.
- Confirm a patron cannot access librarian operations.
- Sign in with an approved librarian account and verify book/borrow/booking management.
- Check API logs for unexpected 4xx/5xx responses and confirm there are no secrets in logs.

A successful Vercel build is not proof that the API or database is healthy. Record each smoke-test result separately.
