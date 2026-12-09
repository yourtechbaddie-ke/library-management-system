import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { FirebaseService } from '../firebase/firebase.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { Role } from '../common/domain';

@Injectable()
export class AuthService {
  constructor(private readonly firebase: FirebaseService, private readonly jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const users = this.firebase.db.collection('users');
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const ref = users.doc();
    let assignedRole: Role = Role.PATRON;

    await this.firebase.db.runTransaction(async (tx) => {
      const existing = await tx.get(users.where('email', '==', email).limit(1));
      if (!existing.empty) throw new ConflictException('Email already registered');
      const firstAccount = await tx.get(users.limit(1));
      const bootstrapEmail = process.env.INITIAL_LIBRARIAN_EMAIL?.trim().toLowerCase();
      const bootstrapPassword = process.env.INITIAL_LIBRARIAN_PASSWORD;
      if (firstAccount.empty && bootstrapEmail && bootstrapPassword &&
          email === bootstrapEmail && dto.password === bootstrapPassword) {
        assignedRole = Role.LIBRARIAN;
      }
      tx.create(ref, {
        name: dto.name.trim(), email, passwordHash,
        role: assignedRole, createdAt: new Date().toISOString(),
      });
    });
    return { id: ref.id, name: dto.name.trim(), email, role: assignedRole };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const result = await this.firebase.db.collection('users').where('email', '==', email).limit(1).get();
    const doc = result.docs[0];
    const user = doc?.data();
    const valid = user?.passwordHash ? await bcrypt.compare(dto.password, user.passwordHash) : false;
    if (!doc || !valid) throw new UnauthorizedException('Invalid credentials');
    const payload = { sub: doc.id, email: user.email, role: user.role };
    return {
      access_token: await this.jwt.signAsync(payload),
      user: { id: doc.id, name: user.name, email: user.email, role: user.role },
    };
  }
}