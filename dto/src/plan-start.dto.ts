import { IsOptional, IsString } from 'class-validator';

/** Which seven days of the plan a route answers with, in the query string. */
export class PlanStartDto {
  /** The first of them, as `YYYY-MM-DD`; without it, the Monday of a week, which each route chooses. */
  @IsOptional()
  @IsString()
  from?: string;
}
