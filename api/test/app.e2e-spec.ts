import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';

describe('Library API end-to-end', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  it('reports API and database health', async () => {
    const response = await fetch(\`\${baseUrl}/api/health\`);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ status: 'ok', database: 'connected' });
  });

  it('serves the live book catalogue', async () => {
    const response = await fetch(\`\${baseUrl}/api/books?limit=1\`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.meta).toBeDefined();
  });

  it('serves active library spaces', async () => {
    const response = await fetch(\`\${baseUrl}/api/spaces\`);
    expect(response.status).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  });

  it('rejects patron history requests without authentication', async () => {
    const response = await fetch(\`\${baseUrl}/api/reader/bookings\`);
    expect(response.status).toBe(401);
  });

  it('validates numeric book IDs on the public reviews route', async () => {
    const response = await fetch(\`\${baseUrl}/api/reviews/book/not-a-number\`);
    expect(response.status).toBe(400);
  });
});