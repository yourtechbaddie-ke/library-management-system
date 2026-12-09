import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  it('creates or updates one review per member and book', async () => {
    const saved: any[] = [];
    const ref: any = {
      id: 'gutenberg-1342__patron-1',
      get: jest.fn(async () => ({ exists: saved.length > 0, data: () => saved[0] })),
    };
    const collection: any = { doc: jest.fn(() => ref) };
    const db: any = {
      collection: jest.fn(() => collection),
      runTransaction: jest.fn(async (callback: any) => callback({
        get: jest.fn(async () => ({ exists: false })),
        set: jest.fn((target: any, data: any) => saved.push(data)),
      })),
    };
    const firebase = { db } as unknown as FirebaseService;
    const catalog = { findById: jest.fn().mockResolvedValue({ id: 'gutenberg-1342' }) } as unknown as GutendexService;
    const service = new ReviewsService(firebase, catalog);

    const result = await service.upsertForUser('patron-1', 'gutenberg-1342', { rating: 5, comment: 'A classic.' });
    expect(result).toMatchObject({ id: 'gutenberg-1342__patron-1', rating: 5, comment: 'A classic.' });
    expect(db.runTransaction).toHaveBeenCalledTimes(1);
  });
});