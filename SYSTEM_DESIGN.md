# Midnight Library — Week 6 System Design

## 1. Purpose and scope

Midnight Library is a full-stack library management application. The Week 6 capstone consolidates the catalogue, authentication, borrowing, space-booking and librarian workflows into **one official React application**.

The official frontend is the Next.js App Router application in the repository root (app/). The separate client/ Vite application remains as a historical Week 3/4/5 learning and assignment implementation. It is not a second production frontend and its files are not deleted or rewritten by the capstone.

## 2. Architecture

The application uses a layered, API-driven architecture:

~~~mermaid
flowchart TB
  Browser[Patron or Librarian Browser]
  Next[Next.js App Router / React / TypeScript]
  Session[Same-origin Next.js session and API routes]
  API[NestJS REST API]
  Auth[JWT Authentication and Role Guards]
  Modules[Catalogue · Genres · Reviews · Reader · Borrowing · Spaces · Bookings]
  Prisma[Prisma ORM]
  DB[(PostgreSQL)]
  Browser --> Next
  Next --> Session
  Session --> API
  API --> Auth
  API --> Modules
  Modules --> Prisma
  Prisma --> DB
~~~

### Responsibilities

| Layer | Responsibility |
|---|---|
| Next.js / React | Routing, responsive user interface, accessible forms, page state and user journeys |
| Next.js route handlers | Same-origin browser requests and secure HTTP-only session cookie handling |
| NestJS | Business rules, validation, authentication, authorization and REST contracts |
| Prisma | Typed database access, transactions and schema migrations |
| PostgreSQL | Durable relational records and referential integrity |
| Vercel | Official Next.js website deployment |
| API host | NestJS API runtime; configured separately from the frontend |

The browser must never connect directly to PostgreSQL or receive database credentials. All persistent operations go through the NestJS API.

## 3. Official technology choices

- Frontend: Next.js 16.5.0 App Router, React 19.2.6, TypeScript 5.6.
- API: NestJS modular monolith and REST.
- Persistence: PostgreSQL.
- ORM and migrations: Prisma.
- Authentication: JWT issued by NestJS and held by the Next.js server in an HTTP-only cookie.
- Authorization: API-side JWT and role guards; frontend route checks are for user experience only.
- Styling: the existing Midnight Library design language, consolidated into reusable responsive components and design tokens.
- Quality: TypeScript checks, API unit tests, CI builds and a deployment smoke-test checklist.

The existing backend is retained. A framework rewrite or database migration to a different database would add risk without solving a demonstrated problem.

## 4. Main application areas

1. **Public catalogue** — browse, search, filter and paginate books and genres.
2. **Book detail** — bibliographic details, availability, reading information and reader reviews.
3. **Authentication** — register as a patron, sign in, retrieve the current profile and sign out.
4. **Reading list** — save and remove books for later.
5. **My library** — submit borrow requests and view the signed-in patron's request history and booking history.
6. **Space booking** — view active spaces, request a time slot and receive clear conflict feedback.
7. **Librarian workspace** — manage catalogue records, review borrow requests, inspect bookings and manage library spaces.
8. **Reviews and star ratings** — authenticated patrons submit one rating per book; an existing review can be updated. Public book detail pages show review summaries and comments.

## 5. Data model

The canonical Prisma schema is in api/prisma/schema.prisma.

- User has a role of PATRON or LIBRARIAN.
- Genre has many Book records.
- Book belongs to one Genre and has many Review and BorrowRequest records.
- Review belongs to one User and one Book; the compound unique key (bookId, userId) prevents duplicate reviews by the same user for a book.
- BorrowRequest belongs to one user and one book and tracks status, due date, return date and fine.
- Space has many Booking records.
- Booking belongs to one user and one space and records a start/end interval and status.

PostgreSQL foreign keys and Prisma relations are the source of truth. The frontend must not invent records or treat local preview data as live data.

## 6. Security model

- Public registration always creates a PATRON; a request body cannot grant librarian privileges. A controlled seed-time bootstrap can promote an explicitly configured account to LIBRARIAN.
- Passwords are hashed by the API. Plain-text passwords are never stored or logged.
- The API validates incoming DTOs and protects patron and librarian operations with JWT and role guards.
- The browser receives a same-origin session cookie with HttpOnly, Secure in production, SameSite=Lax, and a bounded lifetime. The JWT is not stored in localStorage or exposed to client JavaScript.
- Librarian permissions are enforced by the API, not by hiding buttons in React.
- CORS is restricted to approved frontend origins. Secrets stay on the API host or server-side deployment environment.
- Errors shown to users are actionable but do not expose stack traces, tokens or database connection details.

## 7. Important workflows

### Sign-in

~~~mermaid
sequenceDiagram
  participant U as Browser
  participant N as Next.js
  participant A as NestJS
  participant D as PostgreSQL
  U->>N: POST credentials to same-origin auth route
  N->>A: POST /api/auth/login
  A->>D: Find user and verify password hash
  D-->>A: User record
  A-->>N: JWT and safe user profile
  N-->>U: HTTP-only session cookie and safe profile
~~~

### Borrow request

1. Patron signs in.
2. Patron chooses one or more books.
3. Next.js sends the request through the same-origin API route.
4. NestJS derives the patron ID from the verified JWT, validates the selected books and creates request records.
5. The patron sees the saved request in My Library; a librarian processes it from the operations workspace.

### Space booking

1. Patron views active spaces and chooses a valid start/end time.
2. NestJS validates the space and time interval.
3. The service rejects overlapping active bookings; adjacent intervals remain valid.
4. The patron sees the persisted booking in My Library.

### Book review

1. A signed-in patron selects a one-to-five-star rating and optional comment.
2. NestJS derives the user ID from JWT and validates the book and rating.
3. The unique book/user key ensures one review per patron per book.
4. The API returns the saved review and updated rating summary.

## 8. Deployment topology

~~~mermaid
flowchart LR
  Visitor[Public website visitor]
  Vercel[Vercel — Next.js production domain]
  Host[NestJS API host]
  DB[(Hosted PostgreSQL)]
  Visitor -->|HTTPS| Vercel
  Vercel -->|HTTPS API requests| Host
  Host -->|Prisma / TLS| DB
~~~

The current Vercel frontend project is library-management-system-web. Its verified production domain association is https://library-management-system-web-two.vercel.app. Its production deployment is reported as READY by Vercel. The frontend project has a configured NEXT_PUBLIC_API_URL pointing to the existing Render API origin. A READY build and a configured domain do not, by themselves, prove that the live API and database are reachable; that must be confirmed by the post-deployment smoke tests.

## 9. Protected repository boundaries

The capstone work is developed on capstone/week-6-nextjs-completion and is reviewed before merging. The following are protected from capstone implementation edits:

- assignments/week-1/
- assignments/week-2/
- assignments/week-3/
- assignments/week-4/
- assignments/week-5/
- Existing Week 6 assignment evidence unless a documentation correction is explicitly required.

Changes to shared root application/API source are kept additive where practical. The Week 5 archived API snapshot remains unchanged.

## 10. Definition of done

- One official Next.js frontend and one official production URL.
- No preview/demo data silently presented as live catalogue data.
- All user journeys above are connected to real API operations.
- Patron and librarian permissions are enforced server-side.
- Reviews and ratings persist in PostgreSQL.
- Responsive, keyboard-accessible layouts with loading, empty, validation and error states.
- API tests and frontend production build pass in CI.
- Deployment variables, API origin, CORS and database migrations are verified.
- The official production URL and API health are checked after deployment.
- README, deployment guide and individual contribution record match the final implementation.
