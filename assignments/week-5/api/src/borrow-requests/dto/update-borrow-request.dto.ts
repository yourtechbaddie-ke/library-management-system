import { BorrowStatus } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';
export class UpdateBorrowRequestDto {
  @IsEnum(BorrowStatus) status: BorrowStatus;
  @IsOptional() @IsDateString() returnedAt?: string;
}