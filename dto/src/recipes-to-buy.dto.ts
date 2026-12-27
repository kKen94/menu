import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { RecipeServingsDto } from './recipe-servings.dto.ts';

/** What `PUT /api/shopping/recipes` takes: some recipes to buy for, each once. */
export class RecipesToBuyDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipeServingsDto)
  recipes!: RecipeServingsDto[];
}
