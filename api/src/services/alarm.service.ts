import { CONSTANTS } from '@constants';
import { alarmIdProblems, alarmProblems, causesOf, logger, refuseProblems, startedTimerOf } from '@helpers';
import type { Alarm, HomeAnswer, NewAlarm } from '@models';
import { alarmRepository } from '@repositories';
import { homeService } from './home.service.ts';
import { pushService } from './push.service.ts';

/**
 * The alarms of the timers (C3, ADR 0022): each rings at its time, whatever the phone is doing. Home Assistant rings, when
 * it is there and says it has (ADR 0024); if not, a notification of the api goes out. The database keeps the alarms, so
 * that they ring even when the api stops and starts again, as for a new release.
 */
export class AlarmService {
  /** What waits for the time of each alarm, by its id. */
  readonly #waits = new Map<string, NodeJS.Timeout>();
  /** The alarms that are ringing now. */
  readonly #ringing = new Set<Promise<void>>();

  /** Takes up the alarms set before the api stopped; one whose time has come meanwhile rings at once. */
  async start(): Promise<void> {
    for (const { id, ringsAt } of await alarmRepository.all()) this.#wait(id, ringsAt.getTime() - Date.now());
  }

  /** Stops waiting, once the alarms that are ringing have rung: the others ring after the next start. */
  async stop(): Promise<void> {
    for (const wait of this.#waits.values()) clearTimeout(wait);
    this.#waits.clear();
    await Promise.all(this.#ringing);
  }

  /**
   * Sets the alarm of a timer, or changes it: a timer has one. Home Assistant hears of it after that, so the alarm is
   * there whatever it does.
   *
   * @param id - the timer's id.
   * @param alarm - in how many seconds it rings, what its notification says, and what the timer is called until then.
   * @returns whether Home Assistant shows the timer.
   * @throws BadRequestError when something breaks a rule: then nothing changes.
   */
  async set(id: string, alarm: NewAlarm): Promise<HomeAnswer> {
    refuseProblems([...alarmIdProblems(id), ...alarmProblems(alarm)]);
    const now = new Date();
    const { seconds, title, body, path } = alarm;
    const ringsAt = new Date(now.getTime() + seconds * 1000);
    await alarmRepository.put({ id, title, body, path, ringsAt });
    this.#wait(id, ringsAt.getTime() - Date.now());
    return homeService.tell(startedTimerOf(id, alarm, now));
  }

  /**
   * Takes the alarm of a timer away, when the timer is paused or stopped. When there is none, nothing changes.
   *
   * @param id - the timer's id.
   * @throws BadRequestError when it is not an id.
   */
  async cancel(id: string): Promise<void> {
    refuseProblems(alarmIdProblems(id));
    const wasThere = await alarmRepository.remove(id);
    clearTimeout(this.#waits.get(id));
    this.#waits.delete(id);
    if (wasThere) await homeService.tell({ event: 'timer_cancelled', id });
  }

  /**
   * Waits before looking at an alarm, in place of the wait there was for it.
   *
   * @param id - the alarm's id.
   * @param milliseconds - how long; nothing, or less, when its time has come.
   */
  #wait(id: string, milliseconds: number): void {
    clearTimeout(this.#waits.get(id));
    const wait = setTimeout(() => {
      this.#waits.delete(id);
      const ringing = this.#ring(id).finally(() => this.#ringing.delete(ringing));
      this.#ringing.add(ringing);
    }, milliseconds);
    this.#waits.set(id, wait);
  }

  /**
   * Rings an alarm if its time has come, by what the database says of it now: it can have been set again meanwhile, or
   * taken away. It goes only once it has rung: if the api stops half way it rings twice, never not at all.
   *
   * @param id - the alarm's id.
   */
  async #ring(id: string): Promise<void> {
    try {
      const alarm = await alarmRepository.find(id);
      if (!alarm) return;
      const lateness = Date.now() - alarm.ringsAt.getTime();
      if (lateness < 0) {
        this.#wait(id, -lateness);
        return;
      }
      if (lateness <= CONSTANTS.ALARM.MAX_LATENESS_MS) await this.#sound(alarm);
      else await homeService.tell({ event: 'timer_cancelled', id });
      await alarmRepository.remove(id, alarm.ringsAt);
    } catch (error: unknown) {
      logger.error('An alarm could not ring, and will try again', {
        stack: error instanceof Error ? error.stack : String(error),
        ...causesOf(error),
      });
      this.#wait(id, CONSTANTS.ALARM.RETRY_MS);
    }
  }

  /**
   * Has the phone ring: through Home Assistant, or with a notification of the api when it does not say it has.
   *
   * @param alarm - the alarm.
   */
  async #sound({ id, title, body, path }: Alarm): Promise<void> {
    const answer = await homeService.tell({ event: 'timer_ended', id, title, body, path });
    if (answer !== 'taken') await pushService.notify({ title, body, path });
  }
}

/** The instance the controllers use, and server.ts, which starts it and stops it. */
export const alarmService = new AlarmService();
