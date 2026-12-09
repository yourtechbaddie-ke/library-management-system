import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

@Injectable()
export class BooksService {
  constructor(private readonly firebase: FirebaseService, private readonly catalog: GutendexService) {}

  findAll(params: { genreId?: string; search?: string; page: number; limit: number }) {
    return this.catalog.search(params.search ?? '', params.page, params.genreId);
  }

  async findOne(id: string) {
    const live = await this.catalog.findById(id);
    if (live) return live;
    const doc = await this.firebase.db.collection('books').doc(id).get();
    if (!doc.exists) throw new NotFoundException('Book not found');
    return { id: doc.id, ...doc.data() };
  }

  async create(dto: CreateBookDto) {
    const ref = this.firebase.db.collection('books').doc();
    const data = { ...dto, createdAt: new Date().toISOString(), source: 'LIBRARIAN_CATALOGUE', digitalAccess: false };
    await ref.create(data);
    return { id: ref.id, ...data };
  }

  async update(id: string, dto: UpdateBookDto) {
    const ref = this.firebase.db.collection('books').doc(id);
    const doc = await ref.get();
    if (!doc.exists) throw new NotFoundException('Only locally managed catalogue records can be edited');
    await ref.update({ ...dto, updatedAt: new Date().toISOString() });
    return { id, ...(await ref.get()).data() };
  }

  async remove(id: string) {
    const ref = this.firebase.db.collection('books').doc(id);
    const doc = await ref.get();
    if (!doc.exists) throw new NotFoundException('Only locally managed catalogue records can be removed');
    await ref.delete();
    return { deleted: true, id };
  }
}