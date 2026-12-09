import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  let service: ReviewsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      book: { findUnique: jest.fn().mockResolvedValue({ id: 7 }) },
      review: {
        findMany: jest.fn().mockResolvedValue([
          { id: 1, rating: 5, user: { id: 2, name: 'Reader' } },
          { id: 2, rating: 3, user: { id: 3, name: 'Another reader' } },
        ]),
        upsert: jest.fn().mockResolvedValue({ id: 1, rating: 4 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    service = new ReviewsService(prisma as PrismaService);
  });

  it('returns reviews and a calculated rating summary', async () => {
    const result = await service.findForBook(7);
    expect(result.summary).toEqual({ averageRating: 4, totalReviews: 2 });
    expect(prisma.review.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { bookId: 7 } }));
  });

  it('returns an empty rating summary when a book has no reviews', async () => {
    prisma.review.findMany.mockResolvedValue([]);
    const result = await service.findForBook(7);
    expect(result.summary).toEqual({ averageRating: 0, totalReviews: 0 });
  });

  it('rejects reviews for an unknown book', async () => {
    prisma.book.findUnique.mockResolvedValue(null);
    await expect(service.findForBook(999)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.review.findMany).not.toHaveBeenCalled();
  });

  it('creates or updates the current user review using the compound unique key', async () => {
    await service.upsertForUser(4, 7, { rating: 4, comment: 'Thoughtful read.' });
    expect(prisma.review.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { bookId_userId: { bookId: 7, userId: 4 } },
      create: { bookId: 7, userId: 4, rating: 4, comment: 'Thoughtful read.' },
    }));
  });

  it('deletes only the current user review for the selected book', async () => {
    const result = await service.removeForUser(4, 7);
    expect(result).toEqual({ deleted: true });
    expect(prisma.review.deleteMany).toHaveBeenCalledWith({ where: { userId: 4, bookId: 7 } });
  });
});