import { AlarmDto, HttpErrorDto } from 'dto';
import { Body, Delete, HttpCode, JsonController, Param, Put } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { alarmService } from '@services';

/**
 * The alarms of the timers (C3, ADR 0022). A timer lives in the page that started it; the api only rings for it, with a
 * notification, when the phone is locked or the app is closed.
 */
@JsonController('/alarms')
export class AlarmController {
  /**
   * @param id - the timer's id.
   * @param alarm - in how many seconds it rings, and what its notification says.
   */
  @Put('/:id')
  @HttpCode(204)
  @OpenAPI({
    summary: 'Sets the alarm of a timer',
    description:
      'In `seconds` from now, every device that wants the notifications (`PUT /api/push/device`) shows one with these ' +
      'words. The `id` is a UUID the page makes for its timer: sent again, it changes the alarm, so a timer has one. ' +
      'The `seconds` go from 1 to 604800, a week, and the `path` is a page of the app.',
  })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The id is not a UUID, or a value is wrong.' })
  async set(@Param('id') id: string, @Body() { seconds, title, body, path }: AlarmDto): Promise<void> {
    await alarmService.set(id, { seconds, title, body, path });
  }

  /**
   * @param id - the timer's id.
   */
  @Delete('/:id')
  @HttpCode(204)
  @OpenAPI({
    summary: 'Takes the alarm of a timer away',
    description:
      'For a timer that is paused or stopped. When it has no alarm, or it has rung already, nothing changes, with no ' +
      'error.',
  })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The id is not a UUID.' })
  async cancel(@Param('id') id: string): Promise<void> {
    await alarmService.cancel(id);
  }
}
