import { ArrayNotEmpty, ArrayUnique, IsArray, IsString, Matches } from 'class-validator';
export class CreateBorrowRequestDto {
  @IsArray() @ArrayNotEmpty() @ArrayUnique()
  @IsString({ each: true }) @Matches(/^(?:gutenberg-\d+|[A-Za-z0-9_-]{8,})$/, { each: true })
  bookIds: string[];
}