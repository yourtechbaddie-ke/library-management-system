import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  it('creates or updates one review per member and book with user attribution', async () => {
    const saved: any[] = [];
    const reviewRef: any = {
      id: 'gutenberg-1342__patron-1',
      get: jest.fn(async () => ({ exists: saved.length > 0, data: () => saved[0] })),
    };
    const userRef: any = {
      id: 'patron-1',
      get: jest.fn(async () => ({ exists: true, id: 'patron-1', data: () => ({ name: 'Amina Reader' }) })),
    };
    const reviewsCollection: any = { doc: jest.fn(() => reviewRef) };
    const usersCollection: any = { doc: jest.fn(() => userRef) };
    const db: any = {
      collection: jest.fn((name: string) => (name === 'users' ? usersCollection : reviewsCollection)),
      runTransaction: jest.fn(async (callback: any) =>
        callback({
          get: jest.fn(async () => ({ exists: false })),
          set: jest.fn((_target: any, data: any) => saved.push(data)),
        }),
      ),
    };
    const firebase = { db } as unknown as FirebaseService;
    const catalog = { findById: jest.fn().mockResolvedValue({ id: 'gutenberg-1342' }) } as unknown as GutendexService;
    const service = new ReviewsService(firebase, catalog);

    const result = await service.upsertForUser('patron-1', 'gutenberg-1342', {
      rating: 5,
      comment: 'A classic.',
    });
    expect(result).toMatchObject({
      id: 'gutenberg-1342__patron-1',
      rating: 5,
      comment: 'A classic.',
      user: { id: 'patron-1', name: 'Amina Reader' },
    });
    expect(db.runTransaction).toHaveBeenCalledTimes(1);
  });
});