import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FirebaseService } from '../firebase/firebase.service';

@Controller('reader')
@UseGuards(JwtAuthGuard)
export class ReaderController {
  constructor(private readonly firebase: FirebaseService) {}

  @Get('borrow-requests')
  async borrowRequests(@Req() req: { user: { id: string } }) {
    const result = await this.firebase.db.collection('borrowRequests')
      .where('userId', '==', req.user.id).orderBy('requestedAt', 'desc').get();
    return result.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }

  @Get('bookings')
  async bookings(@Req() req: { user: { id: string } }) {
    const result = await this.firebase.db.collection('bookings')
      .where('userId', '==', req.user.id).orderBy('startAt', 'desc').get();
    return result.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
}