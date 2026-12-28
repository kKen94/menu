import { and, eq } from 'drizzle-orm';
import { alarms } from '@db';
import { deps } from '@deps';
import type { Alarm } from '@models';

/** Keeps the alarms that are still to ring, so that they ring even when the api stops and starts again. */
export class AlarmRepository {
  /**
   * @returns every alarm.
   */
  async all(): Promise<Alarm[]> {
    return deps().database.select().from(alarms);
  }

  /**
   * @param id - the id of an alarm.
   * @returns the alarm as it is now, or nothing when it is no longer there.
   */
  async find(id: string): Promise<Alarm | undefined> {
    const [alarm] = await deps().database.select().from(alarms).where(eq(alarms.id, id));
    return alarm;
  }

  /**
   * Sets an alarm, whatever it was before.
   *
   * @param alarm - the alarm, already checked by the service.
   */
  async put({ id, ...alarm }: Alarm): Promise<void> {
    await deps()
      .database.insert(alarms)
      .values({ id, ...alarm })
      .onConflictDoUpdate({ target: alarms.id, set: alarm });
  }

  /**
   * Takes an alarm away; when it is not there, nothing changes.
   *
   * @param id - its id.
   * @param ringsAt - when it was to ring: one set again meanwhile stays. Left out, it goes whenever it was to ring.
   * @returns whether it was there.
   */
  async remove(id: string, ringsAt?: Date): Promise<boolean> {
    const removed = await deps()
      .database.delete(alarms)
      .where(and(eq(alarms.id, id), ringsAt && eq(alarms.ringsAt, ringsAt)))
      .returning({ id: alarms.id });
    return removed.length > 0;
  }
}

/** The instance the services use. */
export const alarmRepository = new AlarmRepository();
