import { getLiveBookById } from './live-catalog';
import type { Book, BookChapter, BookChaptersPayload } from './types';

const USER_AGENT = 'MidnightLibraryCapstone/1.0 (contact: library@midnightlibrary.app)';
const MAX_CACHE_ENTRIES = 24;
const CACHE_TTL_MS = 30 * 60 * 1000;

const chapterCache = new Map<string, { expiresAt: number; value: BookChaptersPayload }>();

function readChapterCache(key: string): BookChaptersPayload | null {
  const hit = chapterCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    chapterCache.delete(key);
    return null;
  }
  return hit.value;
}

function writeChapterCache(key: string, value: BookChaptersPayload) {
  if (chapterCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = chapterCache.keys().next().value;
    if (oldestKey) chapterCache.delete(oldestKey);
  }
  chapterCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function titleSimilarityScore(expectedTitle: string, candidateTitle: string): number {
  const expectedWords = normalizeToken(expectedTitle)
    .split(' ')
    .filter((w) => w.length > 2 && !['the', 'and', 'for', 'with', 'from', 'that'].includes(w));
  const candidate = normalizeToken(candidateTitle);
  if (!expectedWords.length || !candidate) return 0;

  let hits = 0;
  for (const word of expectedWords) {
    if (candidate.includes(word)) hits += 1;
  }
  const ratio = hits / expectedWords.length;
  if (candidate === normalizeToken(expectedTitle)) return 2;
  return ratio;
}

function authorMatches(expectedAuthor: string, candidateAuthor: string): boolean {
  const cleaned = normalizeToken(expectedAuthor);
  const cand = normalizeToken(candidateAuthor);
  if (!cleaned || !cand) return true;
  const parts = cleaned.split(' ').filter((w) => w.length >= 3);
  const surname = parts[parts.length - 1];
  if (!surname) return true;
  return cand.includes(surname) || parts.some((p) => cand.includes(p));
}

function extractIaIdentifier(fullTextUrl?: string | null): string | null {
  if (!fullTextUrl) return null;
  const match = /archive\.org\/details\/([^/?#]+)/i.exec(fullTextUrl);
  return match ? decodeURIComponent(match[1]) : null;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 12000): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'text/plain, text/*;q=0.9', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) return null;
    const text = await res.text();
    const head = text.slice(0, 600).toLowerCase();
    if (
      text.length < 800 ||
      head.includes('<!doctype html') ||
      head.includes('<html') ||
      head.includes('401 authorization required') ||
      head.includes('access denied')
    ) {
      return null;
    }
    return text;
  } catch {
    return null;
  }
}

async function resolveGutenbergAndArchiveIds(params: {
  bookId: string;
  title: string;
  author: string;
  gutenbergId?: string | null;
  fullTextUrl?: string | null;
}): Promise<{ gutenbergIds: string[]; iaIds: string[] }> {
  const gutenbergIds: string[] = [];
  const iaIds: string[] = [];

  const pushPg = (id?: string | null) => {
    if (!id) return;
    const clean = String(id).trim();
    if (/^\d+$/.test(clean) && !gutenbergIds.includes(clean)) {
      gutenbergIds.push(clean);
    }
  };
  const pushIa = (id?: string | null) => {
    if (!id) return;
    const clean = String(id).trim();
    if (clean && !clean.startsWith('isbn_') && !clean.startsWith('bwb_') && !iaIds.includes(clean)) {
      iaIds.push(clean);
    }
  };

  if (params.bookId.startsWith('gutenberg-')) {
    pushPg(params.bookId.slice('gutenberg-'.length));
  }
  pushPg(params.gutenbergId);
  pushIa(extractIaIdentifier(params.fullTextUrl));

  // 1. Check Open Library work editions when bookId is an Open Library work
  if (params.bookId.startsWith('ol-') && !gutenbergIds.length) {
    const workId = params.bookId.slice(3);
    const editions = await fetchJsonWithTimeout<{
      entries?: Array<{
        identifiers?: { project_gutenberg?: string[] };
        ocaid?: string;
        languages?: Array<{ key?: string }>;
      }>;
    }>(`https://openlibrary.org/works/${encodeURIComponent(workId)}/editions.json?limit=40`, 7000);

    for (const entry of editions?.entries ?? []) {
      const pg = entry.identifiers?.project_gutenberg?.[0];
      if (pg) pushPg(pg);
      if (entry.ocaid) pushIa(entry.ocaid);
    }
  }

  // 2. Check Open Library Search index for id_project_gutenberg on the work/title
  if (!gutenbergIds.length && params.title) {
    const cleanTitle = params.title.replace(/[()[\]{}:"\\]/g, ' ').trim();
    const authorSurname = params.author
      .split(',')[0]
      ?.trim()
      .split(/\s+/)
      .pop()
      ?.replace(/[^A-Za-z-]/g, '');
    const searchUrl = new URL('https://openlibrary.org/search.json');
    searchUrl.searchParams.set('title', cleanTitle);
    if (authorSurname && authorSurname.length >= 2 && !/unknown|public/i.test(authorSurname)) {
      searchUrl.searchParams.set('author', authorSurname);
    }
    searchUrl.searchParams.set('fields', 'key,title,author_name,id_project_gutenberg,ia');
    searchUrl.searchParams.set('limit', '8');

    const olSearch = await fetchJsonWithTimeout<{
      docs?: Array<{
        key?: string;
        title?: string;
        author_name?: string[];
        id_project_gutenberg?: string[];
        ia?: string[];
      }>;
    }>(searchUrl.toString(), 7000);

    for (const doc of olSearch?.docs ?? []) {
      const sim = titleSimilarityScore(params.title, doc.title ?? '');
      if (sim < 0.55) continue;
      const sortedPgs = [...(doc.id_project_gutenberg ?? [])].sort((a, b) => Number(a) - Number(b));
      for (const pg of sortedPgs) pushPg(pg);
      for (const ia of doc.ia ?? []) pushIa(ia);
    }
  }

  // 3. Query Gutendex directly before the Archive.org fallback. Open Library work
  // records do not always expose Project Gutenberg identifiers, even when a matching
  // Gutenberg edition exists. Gutendex provides a searchable, copyright-filtered index.
  if (!gutenbergIds.length && params.title) {
    const gutendexUrl = new URL('https://gutendex.com/books/');
    gutendexUrl.searchParams.set('search', `${params.title} ${params.author}`.trim());
    gutendexUrl.searchParams.set('copyright', 'false');

    const gutendex = await fetchJsonWithTimeout<{
      results?: Array<{
        id?: number;
        title?: string;
        copyright?: boolean;
        authors?: Array<{ name?: string }>;
      }>;
    }>(gutendexUrl.toString(), 7000);

    const matches = (gutendex?.results ?? [])
      .map((candidate) => {
        const candidateAuthor = (candidate.authors ?? [])
          .map((item) => item.name ?? '')
          .filter(Boolean)
          .join(', ');
        return {
          id: candidate.id,
          score: titleSimilarityScore(params.title!, candidate.title ?? ''),
          authorOk: authorMatches(params.author, candidateAuthor),
          copyright: candidate.copyright,
        };
      })
      .filter(
        (candidate) =>
          typeof candidate.id === 'number' &&
          candidate.copyright === false &&
          candidate.authorOk &&
          candidate.score >= 0.68,
      )
      .sort((a, b) => b.score - a.score);

    for (const candidate of matches.slice(0, 3)) {
      pushPg(String(candidate.id));
    }
  }

  // 3. Query Archive.org Project Gutenberg mirror collection (`collection:gutenberg`)
  if (!gutenbergIds.length && params.title) {
    const cleanTitle = params.title
      .replace(/[^\w\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .slice(0, 6)
      .join(' ');

    if (cleanTitle) {
      const iaUrl = new URL('https://archive.org/advancedsearch.php');
      iaUrl.searchParams.set('q', `collection:gutenberg AND title:(${cleanTitle})`);
      iaUrl.searchParams.set('fl[]', 'identifier,title,creator');
      iaUrl.searchParams.set('rows', '8');
      iaUrl.searchParams.set('output', 'json');

      const iaRes = await fetchJsonWithTimeout<{
        response?: {
          docs?: Array<{
            identifier?: string;
            title?: string;
            creator?: string | string[];
          }>;
        };
      }>(iaUrl.toString(), 7000);

      const candidates = (iaRes?.response?.docs ?? [])
        .map((doc) => {
          const id = doc.identifier ?? '';
          const match = /(\d+)gut$/i.exec(id);
          if (!match) return null;
          const creatorText = Array.isArray(doc.creator) ? doc.creator.join(' ') : doc.creator ?? '';
          const sim = titleSimilarityScore(params.title, doc.title ?? '');
          const authOk = authorMatches(params.author, creatorText);
          if (sim < 0.5 || !authOk) return null;
          return { pgId: match[1], score: sim + (authOk ? 0.5 : 0) };
        })
        .filter((item): item is { pgId: string; score: number } => Boolean(item))
        .sort((a, b) => b.score - a.score);

      for (const candidate of candidates) {
        pushPg(candidate.pgId);
      }
    }
  }

  return { gutenbergIds, iaIds };
}

function stripGutenbergBoilerplate(rawText: string): string {
  let text = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  const startMatch =
    /\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i.exec(text);
  if (startMatch) {
    text = text.slice(startMatch.index + startMatch[0].length);
  }

  const endMatch =
    /\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i.exec(text);
  if (endMatch) {
    text = text.slice(0, endMatch.index);
  }

  const altEndMatch = /^End of (?:the )?Project Gutenberg(?:'s)? EBook/im.exec(text);
  if (altEndMatch) {
    text = text.slice(0, altEndMatch.index);
  }

  // Merge split lines where "CHAPTER" sits alone above its number ("CHAPTER\n\n  I. Title")
  text = text.replace(
    /^([ \t]*(?:CHAPTER|STAVE|BOOK|PART|ACT|LETTER|CANTO))[ \t]*\n{1,2}[ \t]*((?:[IVXLCDM]+|\d+)(?:[.\]:—–-][^\n]*)?)[ \t]*$/gim,
    '$1 $2',
  );

  return text.trim();
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function cleanChapterBody(raw: string): string {
  return raw
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractSubtitleAfterHeading(body: string): { subtitle: string | null; rest: string } {
  const trimmed = body.replace(/^\n+/, '');
  const lines = trimmed.split('\n');
  let idx = 0;
  // Skip leading Gutenberg [Illustration] tags before checking for a real subtitle
  while (idx < lines.length && (!lines[idx].trim() || /^\[illustration[^\]]*\]$/i.test(lines[idx].trim()))) {
    idx += 1;
  }
  const firstLine = (lines[idx] ?? '').trim();
  // Detect short chapter subtitle lines right below "CHAPTER I." (e.g. "Down the Rabbit-Hole")
  if (
    firstLine &&
    !/^\[.*\]$/.test(firstLine) &&
    firstLine.length <= 72 &&
    countWords(firstLine) <= 10 &&
    !/[,;]$/.test(firstLine) &&
    !/\.\s+[A-Z]/.test(firstLine) &&
    (lines[idx + 1] === '' || lines.length === idx + 1)
  ) {
    const restText = lines.slice(idx + 1).join('\n').trim();
    if (restText.length > 150) {
      return { subtitle: firstLine, rest: restText };
    }
  }
  return { subtitle: null, rest: cleanChapterBody(trimmed) };
}

function isBoilerplatePreamble(text: string): boolean {
  const words = countWords(text);
  if (words < 160) return true;
  const lower = text.toLowerCase();
  const nonEmptyLines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const pageNumberLines = nonEmptyLines.filter((line) => /\s{2,}\d{1,4}$/.test(line)).length;
  const looksLikeIndex =
    nonEmptyLines.length >= 10 && pageNumberLines / nonEmptyLines.length >= 0.22;
  const isToc =
    looksLikeIndex ||
    ((lower.includes('contents') || lower.includes('list of illustrations')) &&
      words < 4500 &&
      pageNumberLines >= 5);
  const isTranscriber =
    words < 450 &&
    (lower.includes('transcriber') || lower.includes('produced by') || lower.includes('etext'));
  return isToc || isTranscriber;
}

type HeadingMatch = {
  index: number;
  rawHeading: string;
  endOfHeading: number;
};

function findHeadingMatches(text: string, regex: RegExp): HeadingMatch[] {
  const matches: HeadingMatch[] = [];
  let match: RegExpExecArray | null;
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  while ((match = re.exec(text)) !== null) {
    const rawHeading = match[0].trim();
    matches.push({
      index: match.index,
      rawHeading,
      endOfHeading: match.index + match[0].length,
    });
  }
  return matches;
}

function filterOutTocStubs(text: string, matches: HeadingMatch[]): HeadingMatch[] {
  const kept: HeadingMatch[] = [];
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    const next = matches[i + 1];
    const sliceEnd = next ? next.index : text.length;
    const rawBetween = text.slice(current.endOfHeading, sliceEnd).trim();
    // Table of Contents blocks list consecutive headings with < 220 characters between them
    if (next && rawBetween.length < 220) {
      continue;
    }
    kept.push(current);
  }
  return kept;
}

function splitLongTextIntoSections(text: string, bookTitle: string): BookChapter[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (!paragraphs.length) return [];

  const targetWordsPerSection = 2800;
  const chapters: BookChapter[] = [];
  let bucket: string[] = [];
  let bucketWords = 0;

  for (const para of paragraphs) {
    const words = countWords(para);
    if (bucketWords > 0 && bucketWords + words > targetWordsPerSection && chapters.length < 80) {
      const content = cleanChapterBody(bucket.join('\n\n'));
      const num = chapters.length + 1;
      chapters.push({
        index: chapters.length,
        label: `Section ${num}`,
        title: chapters.length === 0 ? `${bookTitle} — Part ${num}` : `Section ${num}`,
        content,
        wordCount: countWords(content),
      });
      bucket = [];
      bucketWords = 0;
    }
    bucket.push(para);
    bucketWords += words;
  }

  if (bucket.length) {
    const content = cleanChapterBody(bucket.join('\n\n'));
    const num = chapters.length + 1;
    chapters.push({
      index: chapters.length,
      label: chapters.length === 0 ? 'Complete Text' : `Section ${num}`,
      title: chapters.length === 0 ? bookTitle : `Section ${num}`,
      content,
      wordCount: countWords(content),
    });
  }

  return chapters;
}

export function parseChaptersFromText(rawText: string, bookTitle: string): BookChapter[] {
  const cleanText = stripGutenbergBoilerplate(rawText);
  if (!cleanText) return [];

  // Primary: named divisions (Chapter, Stave, Letter, Act, Book, Part, Canto)
  const primaryRegex =
    /^[ \t]{0,12}(?:CHAPTER|Chapter|STAVE|Stave|LETTER|Letter|ACT|Act|BOOK|Book|PART|Part|CANTO|Canto)\s+(?:[IVXLCDM]{1,8}|\d{1,3}|[A-Z][a-z]+(?:-[A-Z]?[a-z]+)?)(?:[.\]:)—–-]{1,2}(?:\s[^\n]{0,90})?|\s+[^\n]{0,90})?[ \t]*$/gm;

  let matches = filterOutTocStubs(cleanText, findHeadingMatches(cleanText, primaryRegex));

  // Secondary: standalone Roman numeral section headings (only when primary headings weren't found)
  if (matches.length < 2) {
    const romanRegex =
      /(?:^|\n\n)[ \t]{0,12}([IVXLCDM]{1,6})\.?[ \t]*(?=\n{2,})/g;
    const romanMatches: HeadingMatch[] = [];
    let rm: RegExpExecArray | null;
    while ((rm = romanRegex.exec(cleanText)) !== null) {
      const numeral = rm[1];
      if (!numeral || numeral === 'I' && rm[0].includes('I.') === false && romanMatches.length === 0) {
        // allow I if formatted cleanly
      }
      const startOffset = rm.index + (rm[0].startsWith('\n') ? 2 : 0);
      romanMatches.push({
        index: startOffset,
        rawHeading: `Chapter ${numeral}`,
        endOfHeading: rm.index + rm[0].length,
      });
    }
    const filteredRoman = filterOutTocStubs(cleanText, romanMatches);
    if (filteredRoman.length >= 3) {
      matches = filteredRoman;
    }
  }

  if (matches.length < 2) {
    return splitLongTextIntoSections(cleanText, bookTitle);
  }

  const chapters: BookChapter[] = [];

  // Preserve substantive front matter (Preface / Introduction / Dedication) when present
  const frontMatter = cleanChapterBody(cleanText.slice(0, matches[0].index));
  if (frontMatter && !isBoilerplatePreamble(frontMatter)) {
    chapters.push({
      index: 0,
      label: 'Opening',
      title: 'Preface & Opening Matter',
      content: frontMatter,
      wordCount: countWords(frontMatter),
    });
  }

  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    const next = matches[i + 1];
    const rawSlice = cleanText.slice(current.endOfHeading, next ? next.index : cleanText.length);
    const cleanedHeading = current.rawHeading.replace(/\]+$/, '').replace(/\s+/g, ' ').trim();

    let body = cleanChapterBody(rawSlice);
    let displayTitle = cleanedHeading;

    // Check if heading doesn't already include a descriptive title
    const hasInlineTitle = cleanedHeading.split(/\s+/).length > 2;
    if (!hasInlineTitle) {
      const { subtitle, rest } = extractSubtitleAfterHeading(rawSlice);
      if (subtitle) {
        displayTitle = `${cleanedHeading.replace(/[.:]+$/, '')} · ${subtitle}`;
        body = rest;
      }
    }

    if (countWords(body) < 15) continue;

    const labelMatch = /^([A-Za-z]+\s+(?:[IVXLCDM]+|\d+|[A-Za-z-]+))/i.exec(cleanedHeading);
    const label = labelMatch ? labelMatch[1] : `Chapter ${chapters.length + 1}`;

    chapters.push({
      index: chapters.length,
      label,
      title: displayTitle,
      content: body,
      wordCount: countWords(body),
    });
  }

  if (chapters.length === 0) {
    return splitLongTextIntoSections(cleanText, bookTitle);
  }

  return chapters;
}

export async function getLiveBookChapters(params: {
  bookId: string;
  title?: string;
  author?: string;
  gutenbergId?: string | null;
  fullTextUrl?: string | null;
}): Promise<BookChaptersPayload> {
  const cacheKey = `${params.bookId}:${params.gutenbergId ?? ''}:${params.title ?? ''}`;
  const cached = readChapterCache(cacheKey);
  if (cached) return cached;

  let book: Book | null = null;
  if (!params.title || !params.author) {
    book = await getLiveBookById(params.bookId).catch(() => null);
  }

  const title = (params.title || book?.title || '').trim();
  const author = (params.author || book?.author || '').trim();
  if (!title) {
    throw new Error('Could not identify the book metadata to retrieve its full chapters.');
  }

  const { gutenbergIds, iaIds } = await resolveGutenbergAndArchiveIds({
    bookId: params.bookId,
    title,
    author,
    gutenbergId: params.gutenbergId ?? book?.gutenbergId,
    fullTextUrl: params.fullTextUrl ?? book?.fullTextUrl,
  });

  let rawText: string | null = null;
  let sourceName = '';
  let sourceUrl = '';
  let usedGutenbergId: string | null = null;

  // 1. Fetch plain-text edition from Project Gutenberg mirrors
  for (const pgId of gutenbergIds.slice(0, 3)) {
    const candidateUrls = [
      `https://www.gutenberg.org/cache/epub/${pgId}/pg${pgId}.txt`,
      `https://www.gutenberg.org/cache/epub/${pgId}/pg${pgId}.txt.utf8`,
      `https://www.gutenberg.org/files/${pgId}/${pgId}-0.txt`,
      `https://www.gutenberg.org/files/${pgId}/${pgId}-0.txt.utf8`,
      `https://www.gutenberg.org/files/${pgId}/${pgId}.txt`,
    ];
    for (const url of candidateUrls) {
      const text = await fetchTextWithTimeout(url, 12000);
      if (text) {
        rawText = text;
        usedGutenbergId = pgId;
        sourceName = `Project Gutenberg #${pgId}`;
        sourceUrl = `https://www.gutenberg.org/ebooks/${pgId}`;
        break;
      }
    }
    if (rawText) break;
  }

  // 2. Fallback to open-access Internet Archive OCR text when available without auth wall
  if (!rawText) {
    for (const iaId of iaIds.slice(0, 4)) {
      const meta = await fetchJsonWithTimeout<{
        files?: Array<{ name?: string; format?: string }>;
      }>(`https://archive.org/metadata/${encodeURIComponent(iaId)}/files`, 6000);

      const txtFile = (meta?.files ?? []).find(
        (f) =>
          f.name &&
          (f.name.endsWith('_djvu.txt') || (f.name.endsWith('.txt') && !f.name.includes('_meta'))) &&
          !f.name.includes('README'),
      );
      if (!txtFile?.name) continue;

      const dlUrl = `https://archive.org/download/${encodeURIComponent(iaId)}/${encodeURIComponent(txtFile.name)}`;
      const text = await fetchTextWithTimeout(dlUrl, 12000);
      if (text) {
        rawText = text;
        sourceName = 'Internet Archive Open Text';
        sourceUrl = `https://archive.org/details/${encodeURIComponent(iaId)}`;
        break;
      }
    }
  }

  if (!rawText) {
    throw new Error(
      `No open full-text public-domain edition could be retrieved online for "${title}". Physical holdings and catalogue summaries remain available.`,
    );
  }

  const chapters = parseChaptersFromText(rawText, title);
  if (!chapters.length) {
    throw new Error(`Full text was retrieved for "${title}", but chapter segmentation returned no readable sections.`);
  }

  const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);
  const payload: BookChaptersPayload = {
    bookId: params.bookId,
    title,
    author: author || 'Public-domain author',
    sourceName,
    sourceUrl,
    gutenbergId: usedGutenbergId,
    totalChapters: chapters.length,
    totalWords,
    chapters,
  };

  writeChapterCache(cacheKey, payload);
  return payload;
}
