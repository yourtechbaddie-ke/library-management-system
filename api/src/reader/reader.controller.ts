import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('reader')
@UseGuards(JwtAuthGuard)
export class ReaderController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('borrow-requests')
  borrowRequests(@Req() req: { user: { id: number } }) {
    return this.prisma.borrowRequest.findMany({
      where: { userId: req.user.id },
      include: { book: { include: { genre: true } } },
      orderBy: { requestedAt: 'desc' },
    });
  }

  @Get('bookings')
  bookings(@Req() req: { user: { id: number } }) {
    return this.prisma.booking.findMany({
      where: { userId: req.user.id },
      include: { space: true },
      orderBy: { startAt: 'desc' },
    });
  }
}