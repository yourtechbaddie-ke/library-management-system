import { Module } from '@nestjs/common';
import { GutendexService } from './gutendex.service';
import { OpenLibraryIngestionService } from './open-library-ingestion.service';

@Module({
  providers: [GutendexService, OpenLibraryIngestionService],
  exports: [GutendexService, OpenLibraryIngestionService],
})
export class CatalogModule {}