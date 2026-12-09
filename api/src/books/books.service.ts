import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { OpenLibraryIngestionService } from '../catalog/open-library-ingestion.service';
import { CreateBookDto } from './dto/create-book.dto';
import { IngestBooksDto } from './dto/ingest-books.dto';
import { UpdateBookDto } from './dto/update-book.dto';

@Injectable()
export class BooksService {
  constructor(
    private readonly firebase: FirebaseService,
    private readonly catalog: GutendexService,
    private readonly ingestion: OpenLibraryIngestionService,
  ) {}

  async findAll(params: { genreId?: string; search?: string; page: number; limit: number }) {
    const [live, localSnapshot] = await Promise.all([
      this.catalog.search(params.search ?? '', params.page, params.genreId).catch(() => ({
        data: [] as any[],
        meta: { total: 0, page: params.page, limit: params.limit, totalPages: 1, hasMore: false },
      })),
      params.page === 1
        ? this.firebase.db.collection('books').orderBy('title').get()
        : Promise.resolve(null),
    ]);

    const local = (localSnapshot?.docs ?? [])
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((book: any) =>
        ['LIBRARIAN_CATALOGUE', 'Open Library Ingestion', 'Firestore Inventory'].includes(book.source),
      )
      .filter(
        (book: any) =>
          !params.search ||
          [book.title, book.author, book.isbn]
            .join(' ')
            .toLowerCase()
            .includes(params.search.toLowerCase()),
      )
      .filter((book: any) => !params.genreId || book.genreId === params.genreId);

    const liveIds = new Set(live.data.map((book) => book.id));
    const additionalLocal = local.filter((book: any) => !liveIds.has(book.id));
    const total = live.meta.total + additionalLocal.length;
    return {
      data: [...additionalLocal, ...live.data].slice(0, params.limit),
      meta: {
        ...live.meta,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.limit)),
        hasMore: live.meta.hasMore,
        source: 'Firestore Inventory + Live Public-Domain Catalogue',
      },
    };
  }

  async findOne(id: string) {
    const live = await this.catalog.findById(id).catch(() => null);
    if (live) return live;
    const doc = await this.firebase.db.collection('books').doc(id).get();
    if (!doc.exists) throw new NotFoundException('Book not found');
    return { id: doc.id, ...doc.data() };
  }

  async ingestPublicDomain(userId: string, dto: IngestBooksDto) {
    return this.ingestion.ingest({
      targetCount: dto.targetCount ?? 60,
      search: dto.search,
      copies: dto.copies ?? 2,
      createdBy: userId,
    });
  }

  async create(dto: CreateBookDto) {
    const ref = this.firebase.db.collection('books').doc();
    const data = {
      ...dto,
      isbn: dto.isbn ?? null,
      publishedYear: dto.publishedYear ?? null,
      copies: dto.copies ?? 1,
      genreId: dto.genreId ?? null,
      source: 'LIBRARIAN_CATALOGUE',
      digitalAccess: false,
      createdAt: new Date().toISOString(),
    };
    await ref.create(data);
    return { id: ref.id, ...data };
  }

  async update(id: string, dto: UpdateBookDto) {
    const ref = this.firebase.db.collection('books').doc(id);
    const doc = await ref.get();
    if (!doc.exists) throw new NotFoundException('Only librarian-managed catalogue records can be edited');
    await ref.update({ ...dto, updatedAt: new Date().toISOString() });
    return { id, ...(await ref.get()).data() };
  }

  async remove(id: string) {
    const ref = this.firebase.db.collection('books').doc(id);
    const doc = await ref.get();
    if (!doc.exists) throw new NotFoundException('Only librarian-managed catalogue records can be removed');
    await ref.delete();
    return { deleted: true, id };
  }
}