import { describe, expect, it } from 'vitest';

/**
 * The UTC offset of a zone at an instant, as Intl names it: `GMT+05:30`, or `GMT` for UTC itself.
 *
 * @param instant - the moment to look at.
 * @param timeZone - the zone, or `undefined` for the process's own.
 * @returns the offset's name.
 */
function intlOffset(instant: Date, timeZone: string | undefined): string | undefined {
  return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(instant)
    .find(part => part.type === 'timeZoneName')?.value;
}

/**
 * The same offset as Date sees it, through `getTimezoneOffset`, which knows only the process's zone.
 *
 * @param instant - the moment to look at.
 * @returns the offset in Intl's form.
 */
function dateOffset(instant: Date): string {
  const minutes = -instant.getTimezoneOffset();
  const hours = String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0');
  const rest = String(Math.abs(minutes) % 60).padStart(2, '0');
  return minutes === 0 ? 'GMT' : `GMT${minutes > 0 ? '+' : '-'}${hours}:${rest}`;
}

// vitest.config.ts fixes the time zone and the locale before the test processes start; these checks fail when a change
// to the config, or to how Vitest starts its processes, stops them from applying.
describe('Given the conditions every spec runs under', () => {
  const zone = process.env['TEST_TZ'] ?? 'Asia/Kolkata';

  it('Then TZ is the zone vitest.config.ts sets, not the machine’s', () => {
    expect.assertions(1);

    expect(process.env['TZ']).toBe(zone);
  });

  // Compared by offset in winter and in summer, not by name: ICU may name a zone by an older alias (Asia/Calcutta).
  it.each(['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z'])('Then Intl and Date both use that zone, at %s', iso => {
    expect.assertions(2);
    const instant = new Date(iso);
    const expected = intlOffset(instant, zone);

    expect(intlOffset(instant, undefined), 'Intl’s default zone').toBe(expected);
    expect(dateOffset(instant), 'Date’s zone').toBe(expected);
  });

  it('Then the locale is en-US, whatever the machine’s', () => {
    expect.assertions(3);

    expect(process.env['LC_ALL']).toBe('en_US.UTF-8');
    expect(new Intl.NumberFormat().resolvedOptions().locale).toBe('en-US');
    expect((1234.5).toLocaleString()).toBe('1,234.5');
  });
});
