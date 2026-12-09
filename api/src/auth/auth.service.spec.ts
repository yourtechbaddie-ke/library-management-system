import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../common/domain';
import { FirebaseService } from '../firebase/firebase.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  it('registers a new patron account when no duplicate email exists', async () => {
    const writes: any[] = [];
    const usersCollection: any = {
      doc: jest.fn(() => ({ id: 'user-1' })),
      where: jest.fn(function (this: any) { return this; }),
      limit: jest.fn(function (this: any) { return this; }),
    };
    const db: any = {
      collection: jest.fn(() => usersCollection),
      runTransaction: jest.fn(async (cb: any) =>
        cb({
          get: jest.fn(async () => ({ empty: true })),
          create: jest.fn((ref: any, data: any) => writes.push({ id: ref.id, ...data })),
        }),
      ),
    };
    const jwt = { signAsync: jest.fn() } as unknown as JwtService;
    const service = new AuthService({ db } as unknown as FirebaseService, jwt);

    const created = await service.register({
      name: 'Grace Reader',
      email: 'Grace@Example.com',
      password: 'Password123!',
    });

    expect(created).toEqual({
      id: 'user-1',
      name: 'Grace Reader',
      email: 'grace@example.com',
      role: Role.PATRON,
    });
    expect(writes).toHaveLength(1);
  });

  it('rejects duplicate email registration', async () => {
    const usersCollection: any = {
      doc: jest.fn(() => ({ id: 'user-2' })),
      where: jest.fn(function (this: any) { return this; }),
      limit: jest.fn(function (this: any) { return this; }),
    };
    const db: any = {
      collection: jest.fn(() => usersCollection),
      runTransaction: jest.fn(async (cb: any) =>
        cb({
          get: jest.fn(async () => ({ empty: false })),
          create: jest.fn(),
        }),
      ),
    };
    const service = new AuthService({ db } as unknown as FirebaseService, {} as JwtService);

    await expect(
      service.register({ name: 'Dup', email: 'dup@example.com', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects invalid credentials on login', async () => {
    const usersCollection: any = {
      where: jest.fn(function (this: any) { return this; }),
      limit: jest.fn(function (this: any) { return this; }),
      get: jest.fn(async () => ({ docs: [] })),
    };
    const db: any = { collection: jest.fn(() => usersCollection) };
    const service = new AuthService({ db } as unknown as FirebaseService, {} as JwtService);

    await expect(
      service.login({ email: 'nobody@example.com', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
