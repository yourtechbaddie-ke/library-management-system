import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { BookingStatus } from '../common/domain';
import { CreateBookingDto } from './dto/create-booking.dto';

export function intervalsOverlap(requestStart: string, requestEnd: string, existingStart: string, existingEnd: string) {
  return new Date(existingStart).getTime() < new Date(requestEnd).getTime() &&
    new Date(existingEnd).getTime() > new Date(requestStart).getTime();
}

@Injectable()
export class BookingsService {
  constructor(private readonly firebase: FirebaseService) {}

  async create(userId: string, dto: CreateBookingDto) {
    const startAt = new Date(dto.startAt), endAt = new Date(dto.endAt);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      throw new BadRequestException('endAt must be later than startAt');
    }
    const spaces = this.firebase.db.collection('spaces');
    const bookings = this.firebase.db.collection('bookings');
    const spaceRef = spaces.doc(dto.spaceId);
    const bookingRef = bookings.doc();
    await this.firebase.db.runTransaction(async (tx) => {
      const space = await tx.get(spaceRef);
      if (!space.exists || !space.data()?.isActive) throw new NotFoundException('Space not found or inactive');
      const query = bookings
        .where('spaceId', '==', dto.spaceId)
        .where('status', 'in', [BookingStatus.PENDING, BookingStatus.CONFIRMED])
        .where('startAt', '<', endAt.toISOString())
        .where('endAt', '>', startAt.toISOString());
      const conflicts = await tx.get(query);
      const overlap = conflicts.docs.some((doc) => {
        const existing = doc.data();
        return intervalsOverlap(startAt.toISOString(), endAt.toISOString(), existing.startAt, existing.endAt);
      });
      if (overlap) throw new ConflictException('The requested space is already booked for this time');
      tx.create(bookingRef, {
        userId, spaceId: dto.spaceId, startAt: startAt.toISOString(), endAt: endAt.toISOString(),
        purpose: dto.purpose ?? null, status: BookingStatus.CONFIRMED, createdAt: new Date().toISOString(),
      });
    });
    const saved = await bookingRef.get();
    return { id: bookingRef.id, ...saved.data() };
  }

  async findAll() {
    const result = await this.firebase.db.collection('bookings').orderBy('startAt', 'asc').get();
    return result.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
}