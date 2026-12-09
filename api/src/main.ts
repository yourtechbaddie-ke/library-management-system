import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const configuredOrigins = (process.env.WEB_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const defaultOrigins = process.env.NODE_ENV === 'production'
    ? ['https://library-management-system-web-two.vercel.app']
    : ['http://localhost:3000'];
  const allowedOrigins = new Set([...configuredOrigins, ...defaultOrigins]);

  app.enableCors({
    origin: (origin, callback) => {
      // Server-to-server requests have no Origin header. Browser requests must
      // come from an explicitly configured website origin.
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin not allowed by CORS'), false);
      }
    },
    credentials: true,
  });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
}

void bootstrap();
