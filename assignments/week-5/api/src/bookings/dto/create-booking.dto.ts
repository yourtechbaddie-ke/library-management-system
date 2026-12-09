import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
export class CreateBookingDto {
  @Type(() => Number) @IsInt() @Min(1) spaceId: number;
  @IsDateString() startAt: string;
  @IsDateString() endAt: string;
  @IsOptional() @IsString() @MaxLength(500) purpose?: string;
}