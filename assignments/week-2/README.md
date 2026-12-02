# Week 2 — Supabase PostgreSQL Schema & Migration

This folder contains the Week 2 solution for the library-management-system data layer. The application schema remains canonical in `api/prisma/schema.prisma`; this folder documents the hosted Supabase deployment and includes a matching SQL migration and verification queries.

## Supabase project

- Project: `library-management-system`
- Project ref: `dakehkzexbeasvzmhlgk`
- Organization: `yourtechbaddieke`
- Region: `ap-south-1` (Mumbai)
- Dashboard: https://supabase.com/dashboard/project/dakehkzexbeasvzmhlgk

Do not commit database passwords, connection strings containing credentials, service-role keys, or personal access tokens. Configure the API's private `api/.env` using `api/.env.example`.

## Solution contents

- `migration.sql`: PostgreSQL DDL for Role, User, Genre, Book and Review, including indexes and foreign keys. It mirrors the Prisma schema.
- `verify.sql`: row-count, genre-distribution and orphaned-book checks.
- `api/prisma/schema.prisma`: canonical Prisma data model.
- `api/prisma/seed.ts`: idempotent seed for five genres, 16 books, two sample users and three reviews.
- `api/src/prisma/prisma.service.ts`: NestJS Prisma client lifecycle connection.

## Apply and seed

Once the Supabase project is active and the API has a valid private `DATABASE_URL`, run from `api/`:

```bash
npm ci
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npm run seed
```

The Prisma migration under `api/prisma/migrations/` is the migration to apply for the application. The SQL file in this folder is a readable mirror/reference for the Week 2 deliverable; do not apply both to the same database because they create the same objects.

Alternatively, on a fresh Supabase database, apply this folder's `migration.sql` once through the Supabase SQL editor, then run the seed using the Prisma API configured to that database. Do not run it on a database where these tables already exist.

## Expected seed data

| Table | Expected rows |
| --- | ---: |
| Genre | 5 |
| Book | 16 |
| User | 2 |
| Review | 3 |

The seed's five genres are Fiction, Science Fiction, History, Technology and Mystery. It uses unique-key upserts, so rerunning the seed is safe.

## Verification

Run `verify.sql` in the Supabase SQL editor after migration and seeding. Confirm:
1. At least four genres and at least 15 books exist.
2. Every book has a valid `genreId`.
3. The genre distribution query returns books across all five genres.
4. The orphaned-book query returns no rows.

## Schema decisions

Genre is a separate relation because many books share a genre. `Book.genreId` is a PostgreSQL foreign key and the Prisma `genre` relation expresses the one-to-many association. This normalizes genre names/descriptions, avoids duplicated values, and lets PostgreSQL enforce referential integrity. The optional Review relation associates each review with one book and one user; a unique compound index prevents duplicate reviews by the same user for the same book.

Compared with a document database, this relational design models references explicitly and relies on foreign keys and joins instead of embedding a copy of the genre object in each book document.

## Deployment status

The existing project was restored on 2 December 2026. Supabase reported its status as `COMING_UP` during this run, so database migration and live row-count verification must only be reported complete after the project reaches `ACTIVE_HEALTHY` and the SQL checks succeed.
