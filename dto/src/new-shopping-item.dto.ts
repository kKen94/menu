import { IsString } from 'class-validator';

/** What `POST /api/shopping/items` takes: something to buy that is for no recipe, written by hand. */
export class NewShoppingItemDto {
  /** What to buy, as the list shows it: `Paper towels`. */
  @IsString()
  name!: string;
}
