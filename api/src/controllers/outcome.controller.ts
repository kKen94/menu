import { HttpErrorDto, OutcomeChangeDto, RecipeDto } from 'dto';
import { Body, Delete, JsonController, Param, Put } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toRecipeDto } from '@mappers';
import { outcomeService } from '@services';

/**
 * How a recipe turned out, each day it was made (E1, ADR 0020), as the app says it. Both routes answer with the whole
 * recipe as it is after the request, so the page never has to ask for it again.
 */
@JsonController('/recipes/:id/outcomes')
export class OutcomeController {
  /**
   * @param id - the recipe's id.
   * @param day - the day it was made.
   * @param outcome - how it turned out.
   * @returns the recipe, with its outcomes.
   */
  @Put('/:day')
  @OpenAPI({
    summary: 'Says how a recipe turned out on a day',
    description:
      'The `day` is written `YYYY-MM-DD` and cannot be still to come, in Rome. The `rating` is `good`, `ok` or `redo`, ' +
      'and the `note` a few words, if any. A recipe has one outcome a day: this one takes the place of what was said of ' +
      'that day before, note included, so the same request sent twice leaves the same recipe. A value that is wrong ' +
      'gets a 400; when no recipe has the `id`, it answers 404.',
  })
  @ResponseSchema(RecipeDto, { description: 'The recipe, with its outcomes as they are now.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The day is not one, or a value is wrong.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'No recipe has this id.' })
  async record(
    @Param('id') id: string,
    @Param('day') day: string,
    @Body() { rating, note }: OutcomeChangeDto,
  ): Promise<RecipeDto> {
    return toRecipeDto(await outcomeService.record(id, { day, rating, note: note ?? null }));
  }

  /**
   * @param id - the recipe's id.
   * @param day - the day to forget.
   * @returns the recipe, with the outcomes that are left.
   */
  @Delete('/:day')
  @OpenAPI({
    summary: 'Forgets how a recipe turned out on a day',
    description:
      'For one said by mistake. When nothing was said of that `day`, nothing changes, with no error. When no recipe has ' +
      'the `id`, it answers 404.',
  })
  @ResponseSchema(RecipeDto, { description: 'The recipe, with the outcomes that are left.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The day is not one.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'No recipe has this id.' })
  async remove(@Param('id') id: string, @Param('day') day: string): Promise<RecipeDto> {
    return toRecipeDto(await outcomeService.remove(id, day));
  }
}
