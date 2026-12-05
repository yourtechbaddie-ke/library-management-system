import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BorrowStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto';
import { calculateFine } from './fine-calculator';
@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}
  async create(userId: number, dto: CreateBorrowRequestDto) {
    if (!Number.isInteger(userId) || userId < 1) throw new BadRequestException('Authenticated user is invalid');
    const books = await this.prisma.book.findMany({ where: { id: { in: dto.bookIds } }, select: { id: true } });
    if (books.length !== dto.bookIds.length) throw new NotFoundException('One or more selected books do not exist');
    return this.prisma.$transaction(dto.bookIds.map(bookId =>
      this.prisma.borrowRequest.create({ data: { userId, bookId }, include: { book: true } }),
    ));
  }
  findAll() {
    return this.prisma.borrowRequest.findMany({
      include: { user: { select: { id: true, name: true, email: true } }, book: true },
      orderBy: { requestedAt: 'desc' },
    });
  }
  async updateStatus(id: number, dto: UpdateBorrowRequestDto) {
    const current = await this.prisma.borrowRequest.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Borrow request not found');
    const data: Prisma.BorrowRequestUpdateInput = { status: dto.status };
    if (dto.status === BorrowStatus.APPROVED || dto.status === BorrowStatus.BORROWED) {
      if (!current.dueDate) {
        const due = new Date();
        due.setUTCDate(due.getUTCDate() + 14);
        data.dueDate = due;
      }
    }
    if (dto.status === BorrowStatus.RETURNED) {
      const returnedAt = dto.returnedAt ? new Date(dto.returnedAt) : new Date();
      if (Number.isNaN(returnedAt.getTime())) throw new BadRequestException('returnedAt must be a valid date');
      if (!current.dueDate) throw new BadRequestException('A due date must be set before return');
      const rate = Number(this.config.get<string>('BORROW_FINE_RATE_PER_DAY') ?? '50');
      if (!Number.isFinite(rate) || rate < 0) throw new BadRequestException('BORROW_FINE_RATE_PER_DAY must be non-negative');
      data.returnedAt = returnedAt;
      data.fineAmount = new Prisma.Decimal(calculateFine(current.dueDate, returnedAt, rate).toFixed(2));
    }
    return this.prisma.borrowRequest.update({
      where: { id }, data,
      include: { user: { select: { id: true, name: true, email: true } }, book: true },
    });
  }
}