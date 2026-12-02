# Week 1 — Design & Migrate Your Library Schema

This folder documents the Week 1 database-schema assignment. The implementation lives in the API so the application uses one canonical Prisma schema and migration history.

## Deliverables

| Requirement | Implementation |
| --- | --- |
| Role enum (PATRON, LIBRARIAN) | `api/prisma/schema.prisma` |
| User, Genre, and Book models | `api/prisma/schema.prisma` |
| Required Book.genreId foreign key and Prisma relation | `api/prisma/schema.prisma` |
| At least four genres and 15 books | `api/prisma/seed.ts` (5 genres, 16 books) |
| Prisma client lifecycle connection | `api/src/prisma/prisma.service.ts` |
| Safe database URL placeholder | `api/.env.example` |
| Versioned PostgreSQL migration | `api/prisma/migrations/20261202100000_week_1_library_schema/migration.sql` |
| Schema rationale and document-database comparison | Root `README.md`, Schema Decisions |

The optional Review stretch requirement is also implemented: each review belongs to one book and one user, and a user can review a given book only once.

## Install, migrate and seed

From the `api/` directory, configure a private `.env` file using `.env.example`, then run:

```bash
npm install
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npm run seed
```

This repository does not currently include `api/package-lock.json`, so use `npm install` (not `npm ci`) until a lockfile is generated and committed. The seed uses unique-key upserts, so rerunning it updates the known sample records instead of duplicating them.

## Verification

After seeding, verify the catalogue counts in PostgreSQL:

```sql
SELECT COUNT(*) AS genre_count FROM "Genre";
SELECT COUNT(*) AS book_count FROM "Book";
SELECT g.name, COUNT(b.id) AS book_count
FROM "Genre" AS g
LEFT JOIN "Book" AS b ON b."genreId" = g.id
GROUP BY g.id, g.name
ORDER BY g.name;
```

Expected minimums: 4 genres and 15 books. The included seed data produces 5 genres and 16 books.

**Hosted database status:** the Supabase migration and post-migration row-count checks have not yet been confirmed. Apply the migration only after the project reports `ACTIVE_HEALTHY`.
