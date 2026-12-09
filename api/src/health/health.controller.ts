import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';

@Controller('health')
export class HealthController {
  constructor(private readonly firebase: FirebaseService) {}

  @Get()
  async check() {
    try {
      await this.firebase.checkConnection();
      return { status: 'ok', database: 'firestore', timestamp: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException('Library Firestore database is unavailable');
    }
  }
}