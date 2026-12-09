import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { FirebaseService } from '../src/firebase/firebase.service';

describe('Library API (Firestore emulator)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let spaceId: string;
  let patronToken = '';

  beforeAll(async () => {
    process.env.FIREBASE_PROJECT_ID = 'demo-library';
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    const firebase = app.get(FirebaseService);
    spaceId = 'e2e-study-room';
    await firebase.db.collection('spaces').doc(spaceId).set({
      name: 'E2E Study Room', capacity: 4, isActive: true, createdAt: new Date().toISOString(),
    });
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  }, 60000);

  afterAll(async () => {
    if (app) {
      const db = app.get(FirebaseService).db;
      for (const name of ['spaces', 'users', 'bookings', 'borrowRequests', 'reviews', 'books', 'genres']) {
        await db.recursiveDelete(db.collection(name)).catch(() => undefined);
      }
      await app.close();
    }
  });

  it('reports a live Firestore connection', async () => {
    const response = await fetch(baseUrl + '/api/health');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ status: 'ok', database: 'firestore' });
  });

  it('registers and authenticates a patron', async () => {
    const email = 'e2e-' + Date.now() + '@example.test';
    const registration = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'E2E Patron', email, password: 'StrongPassword!234' }),
    });
    expect(registration.status).toBe(201);
    const login = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'StrongPassword!234' }),
    });
    expect(login.status).toBe(200);
    const payload = await login.json() as { access_token: string };
    patronToken = payload.access_token;
    expect(patronToken).toBeTruthy();
  });

  it('rejects unauthenticated access to librarian-only operations', async () => {
    const response = await fetch(baseUrl + '/api/borrow-requests');
    expect(response.status).toBe(401);
  });

  it('rejects a patron token on librarian-only operations', async () => {
    const response = await fetch(baseUrl + '/api/borrow-requests', {
      headers: { Authorization: 'Bearer ' + patronToken },
    });
    expect(response.status).toBe(403);
  });

  it('rejects overlapping study-space bookings', async () => {
    const first = await fetch(baseUrl + '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + patronToken },
      body: JSON.stringify({ spaceId, startAt: '2035-05-01T10:00:00.000Z', endAt: '2035-05-01T11:00:00.000Z', purpose: 'First test booking' }),
    });
    expect(first.status).toBe(201);

    const overlap = await fetch(baseUrl + '/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + patronToken },
      body: JSON.stringify({ spaceId, startAt: '2035-05-01T10:30:00.000Z', endAt: '2035-05-01T11:30:00.000Z', purpose: 'Overlapping test booking' }),
    });
    expect(overlap.status).toBe(409);
  });
});