import { ConflictException, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { BookingsService, intervalsOverlap } from './bookings.service';

describe('space booking conflict rules & transactional creation', () => {
  const start = '2030-05-01T10:00:00.000Z';
  const end = '2030-05-01T11:00:00.000Z';

  it('rejects a partially overlapping booking', () => {
    expect(intervalsOverlap(start, end, '2030-05-01T10:30:00.000Z', '2030-05-01T11:30:00.000Z')).toBe(true);
  });

  it('rejects a booking contained inside an existing booking', () => {
    expect(intervalsOverlap(start, end, '2030-05-01T10:15:00.000Z', '2030-05-01T10:45:00.000Z')).toBe(true);
  });

  it('allows adjacent bookings because intervals are half-open', () => {
    expect(intervalsOverlap(start, end, end, '2030-05-01T12:00:00.000Z')).toBe(false);
  });

  it('allows non-overlapping bookings', () => {
    expect(intervalsOverlap(start, end, '2030-05-01T11:01:00.000Z', '2030-05-01T12:00:00.000Z')).toBe(false);
  });

  it('rejects booking an inactive or missing study space', async () => {
    const spacesCollection: any = {
      doc: jest.fn(() => ({ id: 'space-1' })),
    };
    const bookingsCollection: any = {
      doc: jest.fn(() => ({ id: 'booking-1' })),
      where: jest.fn(function (this: any) { return this; }),
    };
    const db: any = {
      collection: jest.fn((name: string) => (name === 'spaces' ? spacesCollection : bookingsCollection)),
      runTransaction: jest.fn(async (cb: any) =>
        cb({
          get: jest.fn(async () => ({ exists: false })),
          create: jest.fn(),
        }),
      ),
    };
    const service = new BookingsService({ db } as unknown as FirebaseService);
    await expect(service.create('user-1', { spaceId: 'space-1', startAt: start, endAt: end })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws ConflictException when an active booking overlaps in Firestore', async () => {
    const spacesCollection: any = {
      doc: jest.fn(() => ({ id: 'space-1', path: 'spaces/space-1' })),
    };
    const bookingsCollection: any = {
      doc: jest.fn(() => ({ id: 'booking-2' })),
      where: jest.fn(function (this: any) { return this; }),
    };
    const db: any = {
      collection: jest.fn((name: string) => (name === 'spaces' ? spacesCollection : bookingsCollection)),
      runTransaction: jest.fn(async (cb: any) =>
        cb({
          get: jest.fn(async (target: any) => {
            if (target?.path === 'spaces/space-1') return { exists: true, data: () => ({ isActive: true }) };
            return { docs: [{ data: () => ({ startAt: '2030-05-01T10:30:00.000Z', endAt: '2030-05-01T11:30:00.000Z' }) }] };
          }),
          create: jest.fn(),
        }),
      ),
    };
    const service = new BookingsService({ db } as unknown as FirebaseService);
    await expect(service.create('user-1', { spaceId: 'space-1', startAt: start, endAt: end })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});