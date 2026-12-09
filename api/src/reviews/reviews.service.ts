import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly firebase: FirebaseService, private readonly catalog: GutendexService) {}

  private async assertBookExists(bookId: string) {
    const live = await this.catalog.findById(bookId).catch(() => null);
    if (live) return live;
    const local = await this.firebase.db.collection('books').doc(bookId).get();
    if (!local.exists) throw new NotFoundException('Book not found');
    return { id: local.id, ...local.data() };
  }

  async findForBook(bookId: string) {
    await this.assertBookExists(bookId);
    const result = await this.firebase.db.collection('reviews').where('bookId', '==', bookId).get();
    const reviews = await Promise.all(
      result.docs.map(async (doc) => {
        const data = doc.data();
        const user = await this.firebase.db.collection('users').doc(data.userId).get();
        return {
          id: doc.id,
          ...data,
          createdAt: String(data.createdAt ?? ''),
          user: user.exists ? { id: user.id, name: user.data()?.name } : null,
        };
      }),
    );
    reviews.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const ratings = result.docs.map((doc) => Number(doc.data().rating)).filter((rating) => Number.isFinite(rating));
    const totalReviews = ratings.length;
    const averageRating = totalReviews
      ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / totalReviews).toFixed(2))
      : 0;
    return { data: reviews, summary: { averageRating, totalReviews } };
  }

  async upsertForUser(userId: string, bookId: string, dto: CreateReviewDto) {
    await this.assertBookExists(bookId);
    const ref = this.firebase.db.collection('reviews').doc(bookId + '__' + userId);
    const data = {
      bookId,
      userId,
      rating: dto.rating,
      comment: dto.comment ?? '',
      updatedAt: new Date().toISOString(),
    };
    await this.firebase.db.runTransaction(async (tx) => {
      const existing = await tx.get(ref);
      tx.set(ref, {
        ...data,
        createdAt: existing.exists ? existing.data()?.createdAt : new Date().toISOString(),
      });
    });
    const [saved, user] = await Promise.all([
      ref.get(),
      this.firebase.db.collection('users').doc(userId).get(),
    ]);
    return {
      id: ref.id,
      ...saved.data(),
      user: user.exists ? { id: user.id, name: user.data()?.name } : null,
    };
  }

  async removeForUser(userId: string, bookId: string) {
    const ref = this.firebase.db.collection('reviews').doc(bookId + '__' + userId);
    const existing = await ref.get();
    if (existing.exists) await ref.delete();
    return { deleted: existing.exists };
  }
}