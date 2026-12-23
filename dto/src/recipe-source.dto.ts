import { IsOptional, IsString } from 'class-validator';

/** Where a recipe comes from. */
export class RecipeSourceDto {
  @IsString()
  label!: string;

  /** Its web address, `https://` or `http://`; none for a book or a person. */
  @IsOptional()
  @IsString()
  url?: string;
}
