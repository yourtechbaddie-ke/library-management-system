import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { CreateGenreDto } from './dto/create-genre.dto';
import { UpdateGenreDto } from './dto/update-genre.dto';

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

@Injectable()
export class GenresService {
  constructor(private readonly firebase: FirebaseService, private readonly catalog: GutendexService) {}

  async findAll() {
    const [live, local] = await Promise.all([
      this.catalog.search('', 1).catch(() => ({ data: [] as Array<{ subjects: string[] }> })),
      this.firebase.db.collection('genres').orderBy('name').get(),
    ]);
    const subjects = new Map<string, { id: string; name: string; source: string }>();
    for (const book of live.data) for (const subject of book.subjects) {
      const id = subject;
      if (id && !subjects.has(id)) subjects.set(id, { id, name: subject, source: 'Project Gutenberg' });
    }
    for (const doc of local.docs) subjects.set(doc.id, { id: doc.id, name: doc.data().name, source: 'Library' });
    return Array.from(subjects.values()).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 60);
  }

  async create(dto: CreateGenreDto) {
    const id = slug(dto.name);
    const ref = this.firebase.db.collection('genres').doc(id);
    if ((await ref.get()).exists) throw new ConflictException('Genre already exists');
    const data = { ...dto, createdAt: new Date().toISOString() };
    await ref.create(data);
    return { id, ...data };
  }

  async findOne(id: string) {
    const doc = await this.firebase.db.collection('genres').doc(id).get();
    if (!doc.exists) throw new NotFoundException('Genre not found');
    return { id: doc.id, ...doc.data() };
  }

  async update(id: string, dto: UpdateGenreDto) {
    const ref = this.firebase.db.collection('genres').doc(id);
    if (!(await ref.get()).exists) throw new NotFoundException('Genre not found');
    await ref.update({ ...dto });
    return { id, ...(await ref.get()).data() };
  }

  async remove(id: string) {
    const ref = this.firebase.db.collection('genres').doc(id);
    if (!(await ref.get()).exists) throw new NotFoundException('Genre not found');
    await ref.delete();
    return { deleted: true, id };
  }
}