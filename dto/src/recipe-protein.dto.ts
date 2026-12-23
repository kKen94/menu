import { IsIn, IsNumber } from 'class-validator';
import { RECIPE_VALUES } from './constants.ts';

/** How much of a protein food one person gets from a recipe, in portions of the CREA guidelines (S3). */
export class RecipeProteinDto {
  @IsIn(RECIPE_VALUES.PROTEIN_FOODS)
  food!: (typeof RECIPE_VALUES.PROTEIN_FOODS)[number];

  @IsNumber()
  portions!: number;
}
