import { ArrayNotEmpty, ArrayUnique, IsArray, IsString, Matches } from 'class-validator';
export class CreateBorrowRequestDto {
  @IsArray() @ArrayNotEmpty() @ArrayUnique()
  @IsString({ each: true }) @Matches(/^gutenberg-\d+$/, { each: true })
  bookIds: string[];
}