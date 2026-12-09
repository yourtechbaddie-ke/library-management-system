import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';

@Controller('reader')
@UseGuards(JwtAuthGuard)
export class ReaderController {
  constructor(private readonly firebase: FirebaseService, private readonly catalog: GutendexService) {}

  @Get('borrow-requests')
  async borrowRequests(@Req() req: { user: { id: string } }) {
    const result = await this.firebase.db.collection('borrowRequests')
      .where('userId', '==', req.user.id).orderBy('requestedAt', 'desc').get();
    return Promise.all(result.docs.map(async (doc) => {
      const data = doc.data();
      const liveBook = await this.catalog.findById(data.bookId).catch(() => null);
      const localBook = liveBook ? null : await this.firebase.db.collection('books').doc(data.bookId).get();
      const localData = localBook?.data();
      return { id: doc.id, ...data, book: liveBook || (localBook?.exists ? { id: localBook.id, ...localData } : null) };
    }));
  }

  @Get('bookings')
  async bookings(@Req() req: { user: { id: string } }) {
    const result = await this.firebase.db.collection('bookings')
      .where('userId', '==', req.user.id).orderBy('startAt', 'desc').get();
    return Promise.all(result.docs.map(async (doc) => {
      const data = doc.data();
      const space = await this.firebase.db.collection('spaces').doc(data.spaceId).get();
      return { id: doc.id, ...data, space: space.exists ? { id: space.id, ...space.data() } : null };
    }));
  }
}