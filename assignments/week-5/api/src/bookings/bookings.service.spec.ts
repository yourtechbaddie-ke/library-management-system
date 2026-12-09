import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  let service: BookingsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      space: { findUnique: jest.fn().mockResolvedValue({ id: 3, isActive: true }) },
      booking: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data, include }) => Promise.resolve({ id: 9, ...data, include })),
        findMany: jest.fn(),
      },
    };
    service = new BookingsService(prisma as PrismaService);
  });

  it('creates a booking when no active booking overlaps', async () => {
    await service.create(12, {
      spaceId: 3,
      startAt: '2026-12-10T10:00:00.000Z',
      endAt: '2026-12-10T11:00:00.000Z',
      purpose: 'Study group',
    });

    expect(prisma.booking.findFirst).toHaveBeenCalledWith({
      where: {
        spaceId: 3,
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        startAt: { lt: new Date('2026-12-10T11:00:00.000Z') },
        endAt: { gt: new Date('2026-12-10T10:00:00.000Z') },
      },
    });
    expect(prisma.booking.create).toHaveBeenCalled();
  });

  it('rejects an overlapping booking', async () => {
    prisma.booking.findFirst.mockResolvedValue({ id: 5 });

    await expect(service.create(12, {
      spaceId: 3,
      startAt: '2026-12-10T10:30:00.000Z',
      endAt: '2026-12-10T11:30:00.000Z',
    })).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.booking.create).not.toHaveBeenCalled();
  });

  it('allows adjacent bookings because the time ranges are half-open', async () => {
    await service.create(12, {
      spaceId: 3,
      startAt: '2026-12-10T11:00:00.000Z',
      endAt: '2026-12-10T12:00:00.000Z',
    });

    expect(prisma.booking.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        startAt: { lt: new Date('2026-12-10T12:00:00.000Z') },
        endAt: { gt: new Date('2026-12-10T11:00:00.000Z') },
      }),
    }));
    expect(prisma.booking.create).toHaveBeenCalled();
  });

  it('rejects invalid or reversed time ranges', async () => {
    await expect(service.create(12, {
      spaceId: 3,
      startAt: '2026-12-10T12:00:00.000Z',
      endAt: '2026-12-10T11:00:00.000Z',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.space.findUnique).not.toHaveBeenCalled();
  });

  it('rejects inactive spaces', async () => {
    prisma.space.findUnique.mockResolvedValue({ id: 3, isActive: false });

    await expect(service.create(12, {
      spaceId: 3,
      startAt: '2026-12-10T10:00:00.000Z',
      endAt: '2026-12-10T11:00:00.000Z',
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.booking.create).not.toHaveBeenCalled();
  });
});
