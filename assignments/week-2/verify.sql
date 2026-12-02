-- Run after applying the schema and seed.
SELECT 'Genre' AS table_name, COUNT(*) AS row_count FROM "Genre"
UNION ALL
SELECT 'Book', COUNT(*) FROM "Book"
UNION ALL
SELECT 'User', COUNT(*) FROM "User"
UNION ALL
SELECT 'Review', COUNT(*) FROM "Review";

-- Confirm book-to-genre foreign-key coverage and distribution.
SELECT g.name AS genre, COUNT(b.id) AS books
FROM "Genre" g
LEFT JOIN "Book" b ON b."genreId" = g.id
GROUP BY g.id, g.name
ORDER BY g.name;

-- This query must return zero rows.
SELECT b.id, b.title, b."genreId"
FROM "Book" b
LEFT JOIN "Genre" g ON g.id = b."genreId"
WHERE g.id IS NULL;
