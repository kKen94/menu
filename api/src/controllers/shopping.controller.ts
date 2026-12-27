import {
  HttpErrorDto,
  NewShoppingItemDto,
  RecipesToBuyDto,
  ShoppingListDto,
  ShoppingServingsDto,
  ShoppingStatusesDto,
} from 'dto';
import { Body, Delete, Get, JsonController, Param, Patch, Post, Put } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toShoppingListDto } from '@mappers';
import { shoppingService } from '@services';

/**
 * The shopping list, as the app reads and writes it (P3, ADR 0018). Every route answers with the whole list as it is
 * after the request, so the page never has to ask for it again.
 */
@JsonController('/shopping')
export class ShoppingController {
  /**
   * @returns the list.
   */
  @Get()
  @OpenAPI({
    summary: 'The shopping list',
    description:
      'Every line, in the order they were added. A line is an ingredient, with the fields a recipe gives it: its ' +
      'quantity is the one for the `servings` of its `recipe`, and is not rounded, so lines of the same thing can be ' +
      'added up first. A line without a `recipe` was written by itself, and has its amount in words, if any. Its ' +
      '`status` is `to_check` for what is usually at home, `to_buy`, or `taken`.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'The list.' })
  async list(): Promise<ShoppingListDto> {
    return toShoppingListDto(await shoppingService.list());
  }

  /**
   * @param item - what to buy.
   * @returns the list, with the new line.
   */
  @Post('/items')
  @OpenAPI({
    summary: 'Adds something to buy, by its name',
    description:
      'The line is for no recipe, and its `aisle` is the one most recipes give to something of that name; without any, ' +
      'it is `shelf`. A line of the same name that is there by itself, whatever its capitals and accents, gives way to ' +
      'the new one, so the same request sent twice adds one line. A blank name gets a 400.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'The list, with the new line.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The name is missing or blank.' })
  async addItem(@Body() { name }: NewShoppingItemDto): Promise<ShoppingListDto> {
    return toShoppingListDto(
      await shoppingService.add({ recipes: [], items: [{ name, amountText: null, aisle: null, note: null }] }),
    );
  }

  /**
   * @param statuses - some lines, each with its status.
   * @returns the list, with those lines as they are said to be.
   */
  @Patch('/items')
  @OpenAPI({
    summary: 'Says how some lines are now',
    description:
      'Each of the `items` says that a line is `to_check`, `to_buy` or `taken`: how it is, not that it changes, so it can ' +
      'be sent again, or late, with the same result. A line that is no longer in the list is left out, with no error. ' +
      'The same line twice, or a status that does not exist, gets a 400, and nothing changes.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'The list, with the lines as they are now.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'A line comes twice, or a value is wrong.' })
  async setStatuses(@Body() { items }: ShoppingStatusesDto): Promise<ShoppingListDto> {
    return toShoppingListDto(await shoppingService.setStatuses(items));
  }

  /**
   * @returns the list, without what was taken.
   */
  @Delete('/taken')
  @OpenAPI({
    summary: 'Takes out what is taken',
    description:
      'For when the shopping is done: every line that is `taken` leaves the list. The lines `to_check` for a recipe go ' +
      'with the last one `to_buy` for it, and those for no recipe with the last one `to_buy` of the whole list.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'What is left of the list.' })
  async removeTaken(): Promise<ShoppingListDto> {
    return toShoppingListDto(await shoppingService.removeTaken());
  }

  /**
   * @param toBuy - some recipes, each with the servings to buy for.
   * @returns the list, with their ingredients.
   */
  @Put('/recipes')
  @OpenAPI({
    summary: 'Puts the ingredients of some recipes in the list',
    description:
      'What `PUT /api/shopping/recipes/{id}` does for one recipe, for all the ones given, such as the dishes of a week ' +
      '(P1): they all go in, or none. A recipe that is there twice, or no recipe at all, gets a 400: the servings of a ' +
      'dish planned twice are added up first. When no recipe has one of the ids, it answers 404.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'The list, with the ingredients of the recipes.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'A recipe comes twice, or a value is wrong.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'No recipe has one of the ids.' })
  async putRecipes(@Body() { recipes }: RecipesToBuyDto): Promise<ShoppingListDto> {
    return toShoppingListDto(await shoppingService.add({ recipes, items: [] }));
  }

  /**
   * @param id - the recipe's id.
   * @param servings - the servings to buy for.
   * @returns the list, with the recipe's ingredients.
   */
  @Put('/recipes/:id')
  @OpenAPI({
    summary: 'Puts the ingredients of a recipe in the list',
    description:
      'One line for each ingredient that can be bought, with the quantity for the `servings` given, from 1 to 20. What ' +
      'is usually at home is `to_check`, the rest `to_buy`. The lines already there for the same recipe give way to the ' +
      'new ones. When no recipe has the `id`, it answers 404.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'The list, with the ingredients of the recipe.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The servings are missing, too few or too many.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'No recipe has this id.' })
  async putRecipe(@Param('id') id: string, @Body() { servings }: ShoppingServingsDto): Promise<ShoppingListDto> {
    return toShoppingListDto(await shoppingService.add({ recipes: [{ id, servings }], items: [] }));
  }

  /**
   * @param id - the recipe's id.
   * @returns the list, without the recipe's ingredients.
   */
  @Delete('/recipes/:id')
  @OpenAPI({
    summary: 'Takes the ingredients of a recipe out of the list',
    description:
      'Every line that is there for the recipe leaves the list, taken or not. When none is, nothing changes, with no ' +
      'error.',
  })
  @ResponseSchema(ShoppingListDto, { description: 'What is left of the list.' })
  async removeRecipe(@Param('id') id: string): Promise<ShoppingListDto> {
    return toShoppingListDto(await shoppingService.removeRecipe(id));
  }
}
