import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { BorrowRequestsController } from './borrow-requests.controller';
import { BorrowRequestsService } from './borrow-requests.service';
@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [BorrowRequestsController],
  providers: [BorrowRequestsService, RolesGuard],
})
export class BorrowRequestsModule {}