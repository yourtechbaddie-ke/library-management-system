import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '../common/domain';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly service: BookingsService) {}
  @Post()
  create(@Req() req: { user: { id: string } }, @Body() dto: CreateBookingDto) {
    return this.service.create(req.user.id, dto);
  }
  @Get()
  @UseGuards(RolesGuard) @Roles(Role.LIBRARIAN)
  findAll() { return this.service.findAll(); }
}