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
  private readonly cache = new Map<string, { expiresAt: number; value: unknown }>();

  private async getJson<T>(url: string): Promise<T> {
    const cached = this.cache.get(url);
    if (cached && cached.expiresAt > Date.now()) return cached.value as T;
    const response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'MidnightLibraryCapstone/1.0 (+https://github.com/yourtechbaddie-ke/library-management-system)' },
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Gutendex returned HTTP ' + response.status);
    const value = await response.json() as T;
    // Cache live upstream responses for 15 minutes; this is a runtime cache, not seeded catalogue data.
    this.cache.set(url, { expiresAt: Date.now() + 15 * 60 * 1000, value });
    return value;
  }

  private mapBook(book: GutendexBook) {
    const authors = book.authors ?? [];
    const conservativePublicDomainCandidate =
      book.copyright === false &&
      authors.length > 0 &&
      authors.every((author) => typeof author.death_year === 'number' && author.death_year <= 1975);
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
      genreId: genre,
      genre: { id: genre, name: genre, source: 'Project Gutenberg' },
      languages: book.languages ?? [],
      downloadCount: book.download_count ?? 0,
      coverUrl: null,
      fullTextUrl: null,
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
      const payload = await this.getJson<GutendexPage>(url.toString());
      const results = (payload.results ?? []).map((book) => this.mapBook(book))
        .filter((book) => book.publicDomainCandidate);
      const total = payload.count;
      return {
        data: results,
        meta: { total, page, limit: 32, totalPages: Math.ceil(total / 32), hasMore: Boolean(payload.next), source: 'Project Gutenberg via Gutendex' },
      };
    } catch {
      throw new ServiceUnavailableException('The live public-domain book catalogue is temporarily unavailable. Please try again shortly.');
    }
  }

  async findById(id: string) {
    const match = /^gutenberg-(\d+)$/.exec(id);
    if (!match) return null;
    try {
      const book = this.mapBook(await this.getJson<GutendexBook>(this.baseUrl + match[1] + '/'));
      return book.publicDomainCandidate ? book : null;
    } catch {
      throw new ServiceUnavailableException('The live book record is temporarily unavailable.');
    }
  }
}