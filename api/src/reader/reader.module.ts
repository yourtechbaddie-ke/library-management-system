import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { ReaderController } from './reader.controller';

@Module({ imports: [CatalogModule], controllers: [ReaderController] })
export class ReaderModule {}