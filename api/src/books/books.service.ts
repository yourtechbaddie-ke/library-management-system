import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

@Injectable()
export class BooksService {
  constructor(private readonly firebase: FirebaseService, private readonly catalog: GutendexService) {}

  async findAll(params: { genreId?: string; search?: string; page: number; limit: number }) {
    const live = await this.catalog.search(params.search ?? '', params.page, params.genreId);
    const localSnapshot = params.page === 1
      ? await this.firebase.db.collection('books').orderBy('title').get()
      : null;
    const local = (localSnapshot?.docs ?? []).map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((book: any) => book.source === 'LIBRARIAN_CATALOGUE')
      .filter((book: any) => !params.search || [book.title, book.author, book.isbn].join(' ').toLowerCase().includes(params.search.toLowerCase()))
      .filter((book: any) => !params.genreId || book.genreId === params.genreId);
    const liveIds = new Set(live.data.map((book) => book.id));
    const additionalLocal = local.filter((book: any) => !liveIds.has(book.id));
    const total = live.meta.total + additionalLocal.length;
    return {
      data: [...live.data, ...additionalLocal].slice(0, params.limit),
      meta: { ...live.meta, total, totalPages: Math.ceil(total / params.limit), hasMore: live.meta.hasMore, source: 'Project Gutenberg live catalogue plus librarian-managed records' },
    };
  }

  async findOne(id: string) {
    const live = await this.catalog.findById(id).catch(() => null);
    if (live) return live;
    const doc = await this.firebase.db.collection('books').doc(id).get();
    if (!doc.exists) throw new NotFoundException('Book not found');
    return { id: doc.id, ...doc.data() };
  }

  async create(dto: CreateBookDto) {
    const ref = this.firebase.db.collection('books').doc();
    const data = {
      ...dto, isbn: dto.isbn ?? null, publishedYear: dto.publishedYear ?? null,
      copies: dto.copies ?? 1, genreId: dto.genreId ?? null,
      source: 'LIBRARIAN_CATALOGUE', digitalAccess: false,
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