import { Injectable, ServiceUnavailableException } from '@nestjs/common';

type GutendexAuthor = { name: string; birth_year?: number | null; death_year?: number | null };
type GutendexBook = {
  id: number; title: string; authors?: GutendexAuthor[]; subjects?: string[];
  bookshelves?: string[]; languages?: string[]; copyright?: boolean;
  download_count?: number; formats?: Record<string, string>;
};
type GutendexPage = { count: number; next: string | null; previous: string | null; results: GutendexBook[] };

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

@Injectable()
export class GutendexService {
  private readonly baseUrl = 'https://gutendex.com/books/';

  private mapBook(book: GutendexBook) {
    const authors = book.authors ?? [];
    const conservativePublicDomainCandidate =
      book.copyright === false &&
      authors.length > 0 &&
      authors.every((author) => typeof author.death_year === 'number' && author.death_year <= 1975);
    const formats = book.formats ?? {};
    const textUrl = formats['text/html; charset=utf-8'] || formats['text/html'] ||
      formats['text/plain; charset=utf-8'] || formats['text/plain'] || null;
    const subjects = book.subjects ?? [];
    const genre = subjects[0] || 'Public-domain classics';
    return {
      id: 'gutenberg-' + book.id,
      source: 'Project Gutenberg via Gutendex',
      sourceId: book.id,
      title: book.title,
      author: authors.map((author) => author.name).join(', ') || 'Unknown author',
      authors,
      subjects,
      genreId: slug(genre),
      genre: { id: slug(genre), name: genre, source: 'Project Gutenberg' },
      languages: book.languages ?? [],
      downloadCount: book.download_count ?? 0,
      coverUrl: null,
      fullTextUrl: conservativePublicDomainCandidate ? textUrl : null,
      ebookUrl: 'https://www.gutenberg.org/ebooks/' + book.id,
      rightsStatus: conservativePublicDomainCandidate ? 'PUBLIC_DOMAIN_CANDIDATE' : 'RIGHTS_REQUIRE_REVIEW',
      publicDomainCandidate: conservativePublicDomainCandidate,
      digitalAccess: true,
      copies: 1,
      availableCopies: 1,
      publishedYear: null,
      isbn: null,
      description: subjects.slice(0, 5).join(' • '),
    };
  }

  async search(query: string, page = 1, topic?: string) {
    const url = new URL(this.baseUrl);
    if (query.trim()) url.searchParams.set('search', query.trim());
    if (topic) url.searchParams.set('topic', topic);
    url.searchParams.set('page', String(Math.max(1, page)));
    url.searchParams.set('copyright', 'false');
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'MidnightLibraryCapstone/1.0 (+https://github.com/yourtechbaddie-ke/library-management-system)' },
        signal: AbortSignal.timeout(12000),
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Gutendex returned HTTP ' + response.status);
      const payload = await response.json() as GutendexPage;
      const results = (payload.results ?? []).map((book) => this.mapBook(book))
        .filter((book) => book.publicDomainCandidate);
      return {
        data: results,
        meta: { total: payload.count, page, limit: 32, totalPages: Math.ceil(payload.count / 32), source: 'Project Gutenberg via Gutendex' },
      };
    } catch {
      throw new ServiceUnavailableException('The live public-domain book catalogue is temporarily unavailable. Please try again shortly.');
    }
  }

  async findById(id: string) {
    const match = /^gutenberg-(\d+)$/.exec(id);
    if (!match) return null;
    try {
      const response = await fetch(this.baseUrl + match[1] + '/', {
        headers: { Accept: 'application/json', 'User-Agent': 'MidnightLibraryCapstone/1.0 (+https://github.com/yourtechbaddie-ke/library-management-system)' },
        signal: AbortSignal.timeout(12000),
        cache: 'no-store',
      });
      if (!response.ok) return null;
      const book = this.mapBook(await response.json() as GutendexBook);
      return book.publicDomainCandidate ? book : null;
    } catch {
      throw new ServiceUnavailableException('The live book record is temporarily unavailable.');
    }
  }
}