import { IsNumber } from 'class-validator';
import { RecipeProteinDto } from './recipe-protein.dto.ts';

/** How much of a protein food the seven days give one person, beside what the guidelines suggest (S3). */
export class PlanProteinDto extends RecipeProteinDto {
  /** How many portions a week the CREA guidelines suggest. */
  @IsNumber()
  weekly!: number;
}
