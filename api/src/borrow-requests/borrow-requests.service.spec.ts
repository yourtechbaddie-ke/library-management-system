import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { BorrowRequestsService } from './borrow-requests.service';

describe('BorrowRequestsService Firestore rules', () => {
  it('rejects duplicate active requests for the same member and book', async () => {
    const collection: any = {
      doc: jest.fn(() => ({ id: 'request-1' })),
      where: jest.fn(function(this: any) { return this; }),
      limit: jest.fn(function(this: any) { return this; }),
    };
    const db: any = {
      collection: jest.fn(() => collection),
      runTransaction: jest.fn(async (callback: any) => callback({
        get: jest.fn(async (target: any) => target.id ? { exists: false } : { empty: false, docs: [] }),
        create: jest.fn(),
      })),
    };
    const firebase = { db } as unknown as FirebaseService;
    const catalog = { findById: jest.fn().mockResolvedValue({ id: 'gutenberg-1342', title: 'Pride and Prejudice' }) } as unknown as GutendexService;
    const service = new BorrowRequestsService(firebase, catalog, {} as ConfigService);

    await expect(service.create('patron-1', { bookIds: ['gutenberg-1342'] })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates a Firestore loan request for a live public-domain book', async () => {
    const writes: any[] = [];
    const collection: any = {
      doc: jest.fn(() => ({ id: 'request-1' })),
      where: jest.fn(function(this: any) { return this; }),
      limit: jest.fn(function(this: any) { return this; }),
    };
    const db: any = {
      collection: jest.fn(() => collection),
      runTransaction: jest.fn(async (callback: any) => callback({
        get: jest.fn(async (target: any) => ({ id: target.id, exists: false, empty: true, docs: [] })),
        create: jest.fn((ref: any, data: any) => writes.push({ id: ref.id, data })),
      })),
    };
    const firebase = { db } as unknown as FirebaseService;
    const book = { id: 'gutenberg-1342', title: 'Pride and Prejudice', sourceId: 1342, publicDomainCandidate: true, ebookUrl: 'https://www.gutenberg.org/ebooks/1342' };
    const catalog = { findById: jest.fn().mockResolvedValue(book) } as unknown as GutendexService;
    const service = new BorrowRequestsService(firebase, catalog, {} as ConfigService);

    const result = await service.create('patron-1', { bookIds: ['gutenberg-1342'] });
    expect(result[0]).toMatchObject({ id: 'request-1', userId: 'patron-1', bookId: 'gutenberg-1342' });
    expect(writes).toHaveLength(2);
  });
});