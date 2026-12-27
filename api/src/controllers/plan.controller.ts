import { HttpErrorDto, MealChangesDto, PlanDto, PlanStartDto } from 'dto';
import { Body, Get, JsonController, Patch, QueryParams } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toPlanDto } from '@mappers';
import { planService } from '@services';

/**
 * The weekly plan, as the app reads and writes it (S1, S2, S3, ADR 0019). Both routes answer with seven days of it as
 * they are after the request, so the page never has to ask for them again.
 */
@JsonController('/plan')
export class PlanController {
  /**
   * @param start - the first day.
   * @returns the seven days.
   */
  @Get()
  @OpenAPI({
    summary: 'Seven days of the plan',
    description:
      'The seven days that start with `from`, or with the Monday of this week in Rome: each has its `lunch` and its ' +
      '`dinner`, left out when nothing is planned, with the `servings` and the `dishes`, the main one first, each with ' +
      'its `outcome` once somebody says how it turned out that day. ' +
      '`proteins` are the portions those meals give one person, beside the `weekly` ones the CREA guidelines suggest. ' +
      'A `from` that is not a day gets a 400.',
  })
  @ResponseSchema(PlanDto, { description: 'The seven days.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: '`from` is not a day.' })
  async read(@QueryParams() { from }: PlanStartDto): Promise<PlanDto> {
    return toPlanDto(await planService.read(from));
  }

  /**
   * @param start - the first of the days to answer with.
   * @param changes - what some meals are from now on.
   * @returns the seven days, with those meals as they are said to be.
   */
  @Patch('/meals')
  @OpenAPI({
    summary: 'Says what some meals are from now on',
    description:
      'Each of the `meals` is a `day`, `lunch` or `dinner`, and the ids of the `recipes` to have, the main one first, ' +
      'for the `servings` given, from 1 to 20, or for as many as the first recipe. What was there gives way, and with ' +
      'no recipe nothing is planned any more: it says how the meal is, not what changes, so the same request sent ' +
      'twice leaves the same plan. Two meals are swapped by saying that each is the other. They all change, or none: ' +
      'a value that is wrong gets a 400, and a recipe that does not exist a 404. It answers with the seven days that ' +
      'start with `from`, or with the Monday of the week the first meal is in.',
  })
  @ResponseSchema(PlanDto, { description: 'The seven days, with the meals as they are now.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'A meal comes twice, or a value is wrong.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 404, description: 'No recipe has one of the ids.' })
  async change(@QueryParams() { from }: PlanStartDto, @Body() { meals }: MealChangesDto): Promise<PlanDto> {
    return toPlanDto(
      await planService.change(
        meals.map(meal => ({ ...meal, servings: meal.servings ?? null })),
        from,
      ),
    );
  }
}
