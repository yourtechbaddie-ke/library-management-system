import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({ controllers: [BookingsController], providers: [BookingsService, RolesGuard] })
export class BookingsModule {}