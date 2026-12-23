import { IsOptional, IsString } from 'class-validator';

/** Something to know about a recipe: some text, a list, or both. */
export class RecipeNoteDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  text?: string;

  /** Empty when the note is only some text. */
  @IsString({ each: true })
  items!: string[];
}
