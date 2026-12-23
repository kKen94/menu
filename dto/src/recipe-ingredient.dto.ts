import { IsBoolean, IsIn, IsNumber, IsOptional, IsString } from 'class-validator';
import { RECIPE_VALUES } from './constants.ts';

/**
 * An ingredient, for the recipe's own servings. Its amount is a quantity with a unit, or some words, or neither: then
 * nobody wrote how much, which is not the same as `to taste`.
 */
export class RecipeIngredientDto {
  @IsString()
  name!: string;

  /** The name of more than one, for an ingredient that is counted: `Uova` for `Uovo`. */
  @IsOptional()
  @IsString()
  namePlural?: string;

  @IsOptional()
  @IsNumber()
  quantity?: number;

  /** The upper end, when the quantity is a range: 80 to 100 g. */
  @IsOptional()
  @IsNumber()
  quantityMax?: number;

  /** Always there with a quantity; `piece` counts whole things, such as eggs. */
  @IsOptional()
  @IsIn(RECIPE_VALUES.UNITS)
  unit?: (typeof RECIPE_VALUES.UNITS)[number];

  /** The amount in words, which does not change with the servings. */
  @IsOptional()
  @IsString()
  amountText?: string;

  /** Whether it only comes whole, as an egg does: a quantity recalculated for other servings is rounded up. */
  @IsBoolean()
  wholeOnly!: boolean;

  /** Where it comes from, so a shopping list can be split by shop. */
  @IsIn(RECIPE_VALUES.AISLES)
  aisle!: (typeof RECIPE_VALUES.AISLES)[number];

  /** What to buy, when it is not the quantity itself: `1 pack of 1 kg`. */
  @IsOptional()
  @IsString()
  buyAs?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
