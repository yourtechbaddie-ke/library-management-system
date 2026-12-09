import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { SpacesController } from './spaces.controller';
import { SpacesService } from './spaces.service';

@Module({ controllers: [SpacesController], providers: [SpacesService, RolesGuard] })
export class SpacesModule {}