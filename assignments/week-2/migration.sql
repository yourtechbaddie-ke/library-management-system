-- Week 2 hosted PostgreSQL schema migration.
-- Mirrors api/prisma/schema.prisma. Apply once to a clean database.
CREATE TYPE "Role" AS ENUM ('PATRON', 'LIBRARIAN');

CREATE TABLE "User" (
  "id" SERIAL NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "passwordHash" TEXT,
  "role" "Role" NOT NULL DEFAULT 'PATRON',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Genre" (
  "id" SERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  CONSTRAINT "Genre_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Book" (
  "id" SERIAL NOT NULL,
  "title" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "isbn" TEXT NOT NULL,
  "publishedYear" INTEGER NOT NULL,
  "copies" INTEGER NOT NULL DEFAULT 1,
  "genreId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Book_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Review" (
  "id" SERIAL NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "bookId" INTEGER NOT NULL,
  "userId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Genre_name_key" ON "Genre"("name");
CREATE UNIQUE INDEX "Book_isbn_key" ON "Book"("isbn");
CREATE INDEX "Book_genreId_idx" ON "Book"("genreId");
CREATE UNIQUE INDEX "Review_bookId_userId_key" ON "Review"("bookId", "userId");
CREATE INDEX "Review_bookId_idx" ON "Review"("bookId");

ALTER TABLE "Book" ADD CONSTRAINT "Book_genreId_fkey"
  FOREIGN KEY ("genreId") REFERENCES "Genre"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_bookId_fkey"
  FOREIGN KEY ("bookId") REFERENCES "Book"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
