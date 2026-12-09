import { PrismaService } from '../prisma/prisma.service';
import { BooksService } from './books.service';

describe('BooksService availability', () => {
  let service: BooksService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn().mockResolvedValue([
        [
          { id: 1, title: 'Dune', copies: 3, borrowRequests: [{ id: 1 }, { id: 2 }], genre: { id: 1, name: 'Science Fiction' } },
          { id: 2, title: 'Clean Code', copies: 2, borrowRequests: [], genre: { id: 2, name: 'Technology' } },
        ],
        2,
      ]),
      book: { findUnique: jest.fn() },
    };
    service = new BooksService(prisma as PrismaService);
  });

  it('calculates available copies from active borrow requests', async () => {
    const result = await service.findAll({ page: 1, limit: 10 });
    expect(result.data[0].availableCopies).toBe(1);
    expect(result.data[1].availableCopies).toBe(2);
    expect(result.data[0]).not.toHaveProperty('borrowRequests');
  });

  it('never reports negative availability', async () => {
    prisma.$transaction.mockResolvedValue([
      [{ id: 1, title: 'Dune', copies: 1, borrowRequests: [{ id: 1 }, { id: 2 }], genre: { id: 1, name: 'Science Fiction' } }],
      1,
    ]);
    const result = await service.findAll({ page: 1, limit: 10 });
    expect(result.data[0].availableCopies).toBe(0);
  });
});