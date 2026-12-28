import { AlarmDto, AlarmSetDto, HttpErrorDto } from 'dto';
import { Body, Delete, HttpCode, JsonController, Param, Put } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toAlarmSetDto } from '@mappers';
import { alarmService } from '@services';

/**
 * The alarms of the timers (C3, ADR 0022). A timer lives in the page that started it; the api only has it ring when the
 * phone is locked or the app is closed.
 */
@JsonController('/alarms')
export class AlarmController {
  /**
   * @param id - the timer's id.
   * @param alarm - in how many seconds it rings, what its notification says, and what the timer is called until then.
   * @returns whether Home Assistant shows the timer.
   */
  @Put('/:id')
  @OpenAPI({
    summary: 'Sets the alarm of a timer',
    description:
      'In `seconds` from now, every device that wants the notifications (`PUT /api/push/device`) shows one with these ' +
      'words. The `id` is a UUID the page makes for its timer: sent again, it changes the alarm, so a timer has one. ' +
      'The `seconds` go from 1 to 604800, a week, and the `path` is a page of the app. ' +
      'When Home Assistant is connected (`PUT /api/home`) it hears of the timer now, to show it as `runningTitle` and ' +
      '`runningBody` say, and then rings in place of the notifications. `home` says whether it has the timer: with ' +
      '`no_answer`, five seconds later at most, or with `not_connected`, the notifications ring.',
  })
  @ResponseSchema(AlarmSetDto, { description: 'The alarm is set, and this is what Home Assistant made of it.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 400, description: 'The id is not a UUID, or a value is wrong.' })
  async set(@Param('id') id: string, @Body() alarm: AlarmDto): Promise<AlarmSetDto> {
    const { seconds, title, body, path, runningTitle, runningBody } = alarm;
    return toAlarmSetDto(await alarmService.set(id, { seconds, title, body, path, runningTitle, runningBody }));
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
