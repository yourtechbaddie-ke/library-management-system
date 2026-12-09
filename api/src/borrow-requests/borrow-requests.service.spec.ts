import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { BorrowRequestsService } from './borrow-requests.service';

describe('BorrowRequestsService availability', () => {
  let service: BorrowRequestsService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      borrowRequest: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 1, bookId: 1, userId: 9 }),
      },
    };
    prisma = {
      book: { findMany: jest.fn().mockResolvedValue([{ id: 1, title: 'Dune', copies: 1 }]) },
      $transaction: jest.fn(async (callback: (transaction: any) => unknown) => callback(tx)),
    };
    service = new BorrowRequestsService(prisma as PrismaService, {} as ConfigService);
  });

  it('creates a request when a copy is available', async () => {
    const result = await service.create(9, { bookIds: [1] });
    expect(result).toHaveLength(1);
    expect(tx.borrowRequest.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { userId: 9, bookId: 1 },
    }));
  });

  it('rejects requests when all copies are already active', async () => {
    tx.borrowRequest.count.mockResolvedValue(1);
    await expect(service.create(9, { bookIds: [1] })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.borrowRequest.create).not.toHaveBeenCalled();
  });

  it('prevents the same patron from creating duplicate active requests', async () => {
    tx.borrowRequest.findFirst.mockResolvedValue({ id: 5 });
    await expect(service.create(9, { bookIds: [1] })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.borrowRequest.count).not.toHaveBeenCalled();
  });
});