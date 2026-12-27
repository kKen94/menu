import { HttpErrorDto, RecipeDto, RecipeFiltersDto, RecipeListDto } from 'dto';
import { Get, JsonController, Param, QueryParams } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toRecipeDto, toRecipeListDto } from '@mappers';
import { recipeService } from '@services';

/**
 * The recipes, as the app reads them: the list with its filters (R3), and a whole recipe (R1, R2, R5). Nothing here
 * writes one: they come in through the MCP tools.
 */
@JsonController('/recipes')
export class RecipeController {
  /**
   * @param filters - what to look for.
   * @returns the recipes that meet the filters, and what the whole book can be filtered by.
   */
  @Get()
  @OpenAPI({
    summary: 'The recipes that meet the filters',
    description:
      'Every filter is optional, and a recipe is listed when it meets all the ones given; with none, `recipes` holds ' +
      'the whole book. Capitals and accents never count. `words` are what the person is looking for, as they would say ' +
      'it: the recipes close to them are listed, by what they are called, what is in them and what they are like. ' +
      '`cuisine` and `tag` are whole values, and `ingredient` can be a part of a name; `maxMinutes` is the longest ' +
      'total time; `audience` is who the recipe is for, `stimulus` something it trains, and `status` whether it was ' +
      'ever made, which its outcomes say. The recipes come all, the closest to the words first, or the newest first ' +
      'without words, each as a list shows it, with how it turned out the last time. `cuisines` and `tags` are the ' +
      'ones of the whole book, whatever the filters, the most used first. A filter with a wrong value gets a 400 that ' +
      'says what to change.',
  })
  @ResponseSchema(RecipeListDto, { description: 'The recipes, and what the list can be filtered by.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'A filter has a value it cannot have.' })
  async list(@QueryParams() filters: RecipeFiltersDto): Promise<RecipeListDto> {
    return toRecipeListDto(await recipeService.list(filters));
  }

  /**
   * @param id - the recipe's id.
   * @returns the whole recipe.
   */
  @Get('/:id')
  @OpenAPI({
    summary: 'A whole recipe',
    description:
      'Everything the recipe holds: what a list shows of it, then `timeNote`, `lesson`, `equipment`, the ' +
      '`ingredients` with the quantities for its own `servings`, the `steps` in the order to follow them, the ' +
      '`notes`, the `sources`, the `proteins` one person gets, and the `outcomes`, one for each day it was made, the ' +
      'last one first. A field with nothing in it is left out. When no recipe has the `id`, it answers 404.',
  })
  @ResponseSchema(RecipeDto, { description: 'The recipe.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'No recipe has this id.' })
  async get(@Param('id') id: string): Promise<RecipeDto> {
    return toRecipeDto(await recipeService.get(id));
  }
}
