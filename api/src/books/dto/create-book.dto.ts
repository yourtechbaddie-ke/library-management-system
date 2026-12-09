import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateBookDto {
  @IsString() @IsNotEmpty() @MaxLength(255)
  title: string;

  @IsString() @IsNotEmpty() @MaxLength(255)
  author: string;

  @IsOptional() @IsString() @MaxLength(32)
  isbn?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  publishedYear?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  copies?: number;

  @IsOptional() @IsString() @MaxLength(128)
  genreId?: string;
}