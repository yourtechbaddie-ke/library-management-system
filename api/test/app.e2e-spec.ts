import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { FirebaseService } from '../src/firebase/firebase.service';

describe('Library API (Firestore emulator)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let spaceId: string;

  beforeAll(async () => {
    process.env.FIREBASE_PROJECT_ID = 'demo-library';
    const module = await NestFactory.create(AppModule, { logger: false });
    module.setGlobalPrefix('api');
    module.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app = module;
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
      await app.get(FirebaseService).db.collection('spaces').doc(spaceId).delete().catch(() => undefined);
      await app.get(FirebaseService).db.recursiveDelete(app.get(FirebaseService).db.collection('users')).catch(() => undefined);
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
    expect(payload.access_token).toBeTruthy();
  });

  it('rejects access to librarian-only requests for an unauthenticated user', async () => {
    const response = await fetch(baseUrl + '/api/borrow-requests');
    expect(response.status).toBe(401);
  });
});