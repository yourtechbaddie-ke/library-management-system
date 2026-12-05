ALTER TABLE "Book"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "chapterSummaries" TEXT,
  ADD COLUMN "tableOfContents" TEXT,
  ADD COLUMN "readingPreview" TEXT,
  ADD COLUMN "fullTextUrl" TEXT,
  ADD COLUMN "contentSourceUrl" TEXT,
  ADD COLUMN "rightsStatus" TEXT NOT NULL DEFAULT 'COPYRIGHTED';
