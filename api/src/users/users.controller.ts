import { Controller, Get, NotFoundException, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FirebaseService } from '../firebase/firebase.service';

@Controller('users')
export class UsersController {
  constructor(private readonly firebase: FirebaseService) {}

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async profile(@Req() req: { user: { id: string } }) {
    const doc = await this.firebase.db.collection('users').doc(req.user.id).get();
    if (!doc.exists) throw new NotFoundException('Member account not found');
    const user = doc.data()!;
    return { id: doc.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
  }
}