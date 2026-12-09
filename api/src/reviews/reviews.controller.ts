import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('book/:bookId')
  findForBook(@Param('bookId') bookId: string) {
    return this.reviewsService.findForBook(bookId);
  }

  @Post('book/:bookId')
  @UseGuards(JwtAuthGuard)
  upsertForUser(@Req() req: { user: { id: string } }, @Param('bookId') bookId: string, @Body() dto: CreateReviewDto) {
    return this.reviewsService.upsertForUser(req.user.id, bookId, dto);
  }

  @Delete('book/:bookId')
  @UseGuards(JwtAuthGuard)
  removeForUser(@Req() req: { user: { id: string } }, @Param('bookId') bookId: string) {
    return this.reviewsService.removeForUser(req.user.id, bookId);
  }
}