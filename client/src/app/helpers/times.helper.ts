/**
 * How the pages write a time in minutes.
 *
 * @param minutes - the minutes, a whole number from 1.
 * @returns the time in hours and minutes: `25 min`, `1 h`, `2 h 30 min`.
 */
export function minutesLabelOf(minutes: number): string {
  return durationLabelOf(minutes * 60);
}

/**
 * How the pages write how long a step takes.
 *
 * @param seconds - the seconds, or the fewest when it is a range.
 * @param maxSeconds - the most, when it is a range.
 * @returns the time in hours, minutes and seconds: `30 s`, `8–10 min`, `1 h 30 min–2 h`.
 */
export function durationLabelOf(seconds: number, maxSeconds = seconds): string {
  const from = partsOf(seconds);
  const to = partsOf(maxSeconds);
  const until = to.map(({ amount, unit }) => `${amount} ${unit}`).join(' ');
  if (maxSeconds <= seconds) return until;
  // `8–10 min`: the unit is written once when both ends are a number of the same one.
  const [first] = from;
  if (from.length === 1 && to.length === 1 && first?.unit === to[0]?.unit) return `${first?.amount}–${until}`;
  return `${from.map(({ amount, unit }) => `${amount} ${unit}`).join(' ')}–${until}`;
}

/**
 * Splits a time into hours, minutes and seconds.
 *
 * @param seconds - the seconds.
 * @returns its parts, the largest first, without those that are zero.
 */
function partsOf(seconds: number): { amount: number; unit: string }[] {
  return [
    { amount: Math.floor(seconds / 3600), unit: 'h' },
    { amount: Math.floor((seconds % 3600) / 60), unit: 'min' },
    { amount: Math.round(seconds % 60), unit: 's' },
  ].filter(({ amount }) => amount > 0);
}
