import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { GenresController } from './genres.controller';
import { GenresService } from './genres.service';

@Module({ imports: [CatalogModule], controllers: [GenresController], providers: [GenresService] })
export class GenresModule {}