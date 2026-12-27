import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { ShoppingStatusDto } from './shopping-status.dto.ts';

/** What `PATCH /api/shopping/items` takes: how some lines are now, each once. */
export class ShoppingStatusesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ShoppingStatusDto)
  items!: ShoppingStatusDto[];
}
