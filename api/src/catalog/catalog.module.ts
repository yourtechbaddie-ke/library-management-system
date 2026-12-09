import { Module } from '@nestjs/common';
import { GutendexService } from './gutendex.service';

@Module({ providers: [GutendexService], exports: [GutendexService] })
export class CatalogModule {}