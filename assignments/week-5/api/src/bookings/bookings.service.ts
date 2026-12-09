import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}
  async create(userId: number, dto: CreateBookingDto) {
    const startAt = new Date(dto.startAt), endAt = new Date(dto.endAt);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      throw new BadRequestException('endAt must be later than startAt');
    }
    const space = await this.prisma.space.findUnique({ where: { id: dto.spaceId } });
    if (!space || !space.isActive) throw new NotFoundException('Space not found or inactive');
    // Half-open intervals [startAt, endAt): back-to-back bookings are allowed.
    const conflict = await this.prisma.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
    });
    if (conflict) throw new ConflictException('The requested space is already booked for this time');
    return this.prisma.booking.create({
      data: { userId, spaceId: dto.spaceId, startAt, endAt, purpose: dto.purpose },
      include: { space: true },
    });
  }
  findAll() {
    return this.prisma.booking.findMany({
      include: { space: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: { startAt: 'asc' },
    });
  }
}