import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { BorrowRequestsController } from './borrow-requests.controller';
import { BorrowRequestsService } from './borrow-requests.service';
@Module({ imports: [PrismaModule, ConfigModule], controllers: [BorrowRequestsController], providers: [BorrowRequestsService] })
export class BorrowRequestsModule {}