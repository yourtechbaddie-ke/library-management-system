import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { RolesGuard } from '../auth/roles.guard';
import { BorrowRequestsController } from './borrow-requests.controller';
import { BorrowRequestsService } from './borrow-requests.service';

@Module({ imports: [CatalogModule], controllers: [BorrowRequestsController], providers: [BorrowRequestsService, RolesGuard] })
export class BorrowRequestsModule {}