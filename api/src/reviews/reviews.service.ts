import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findForBook(bookId: number) {
    const book = await this.prisma.book.findUnique({ where: { id: bookId }, select: { id: true } });
    if (!book) throw new NotFoundException('Book not found');

    const reviews = await this.prisma.review.findMany({
      where: { bookId },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const totalReviews = reviews.length;
    const averageRating = totalReviews
      ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews).toFixed(2))
      : 0;

    return { data: reviews, summary: { averageRating, totalReviews } };
  }

  async upsertForUser(userId: number, bookId: number, dto: CreateReviewDto) {
    const book = await this.prisma.book.findUnique({ where: { id: bookId }, select: { id: true } });
    if (!book) throw new NotFoundException('Book not found');

    return this.prisma.review.upsert({
      where: { bookId_userId: { bookId, userId } },
      create: { bookId, userId, rating: dto.rating, comment: dto.comment },
      update: { rating: dto.rating, comment: dto.comment },
      include: { user: { select: { id: true, name: true } } },
    });
  }

  async removeForUser(userId: number, bookId: number) {
    const result = await this.prisma.review.deleteMany({ where: { userId, bookId } });
    return { deleted: result.count > 0 };
  }
}