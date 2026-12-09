import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';
export class CreateBookingDto {
  @IsString() @MaxLength(128) spaceId: string;
  @IsDateString() startAt: string;
  @IsDateString() endAt: string;
  @IsOptional() @IsString() @MaxLength(500) purpose?: string;
}