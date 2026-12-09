import { Injectable } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { CreateSpaceDto } from './dto/create-space.dto';

@Injectable()
export class SpacesService {
  constructor(private readonly firebase: FirebaseService) {}

  async findAll() {
    const result = await this.firebase.db.collection('spaces').where('isActive', '==', true).orderBy('name').get();
    return result.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }

  async create(dto: CreateSpaceDto) {
    const ref = this.firebase.db.collection('spaces').doc();
    const data = { ...dto, isActive: true, createdAt: new Date().toISOString() };
    await ref.create(data);
    return { id: ref.id, ...data };
  }
}