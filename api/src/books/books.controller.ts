import { Body, Controller, DefaultValuePipe, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '../common/domain';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BooksService } from './books.service';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  findAll(
    @Query('genreId') genreId?: string,
    @Query('search') search?: string,
    @Query('page', new DefaultValuePipe(1)) page = 1,
    @Query('limit', new DefaultValuePipe(32)) limit = 32,
  ) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(32, Math.max(1, Number(limit) || 32));
    return this.booksService.findAll({ genreId, search: search?.trim() || undefined, page: safePage, limit: safeLimit });
  }

  @Get(':id')
  findOne(@Param('id') id: string) { return this.booksService.findOne(id); }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.LIBRARIAN)
  create(@Body() dto: CreateBookDto) { return this.booksService.create(dto); }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.LIBRARIAN)
  update(@Param('id') id: string, @Body() dto: UpdateBookDto) { return this.booksService.update(id, dto); }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.LIBRARIAN)
  remove(@Param('id') id: string) { return this.booksService.remove(id); }
}