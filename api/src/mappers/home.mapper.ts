import { AlarmSetDto, HomeDto } from 'dto';
import type { HomeAnswer } from '@models';

/**
 * Turns whether Home Assistant is there into the dto the client reads.
 *
 * @param connected - whether it is.
 * @returns the dto `GET /api/home` answers with.
 */
export function toHomeDto(connected: boolean): HomeDto {
  return Object.assign(new HomeDto(), { connected } satisfies HomeDto);
}

/**
 * Turns what Home Assistant made of a timer into the dto the client reads.
 *
 * @param home - its answer.
 * @returns the dto `PUT /api/alarms/:id` answers with.
 */
export function toAlarmSetDto(home: HomeAnswer): AlarmSetDto {
  return Object.assign(new AlarmSetDto(), { home } satisfies AlarmSetDto);
}
