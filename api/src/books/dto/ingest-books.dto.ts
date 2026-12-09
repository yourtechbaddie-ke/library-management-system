import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class IngestBooksDto {
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(200)
  targetCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  copies?: number;
}
