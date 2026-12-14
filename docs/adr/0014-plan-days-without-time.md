# 0014. Weekly plan days have no time of day

- **Status:** accepted, 2026-12-14
- **Criteria:** S1, S2, E1

## Context

A meal is "Monday 14, dinner", not an instant. With a timestamp, a different time zone between server (often UTC),
browser and database moves a dinner to the day before, especially near midnight and on the days the clocks change.

## Options

1. **Calendar dates:** the `date` type in Postgres and the `YYYY-MM-DD` string on the wire, plus the meal (lunch or
   dinner); "today" is computed in the `Europe/Rome` time zone.
2. **Timestamps with a time zone,** for example 20:00 Rome time. It works, but every read has to convert back, and one
   forgotten conversion is enough.
3. **UTC timestamps at noon.** A trick that holds as long as nobody forgets it.

## Decision

Option 1. Outcomes (E1) also have the date of the day the dish is cooked, in `Europe/Rome`. Technical fields, such as
the creation date, stay timestamps.

## Consequences

- "Today" and the days of the week, Monday to Sunday (S2), are computed by a single helper, in the api and in the
  client. No `new Date('2026-12-14')`, which is midnight UTC.
- Tests run with a fixed time zone, and check that it really is that one.
- Tests cover 00:30 Rome time, when it is still the day before in UTC, and 2026-03-29, the 23-hour day.
- When traveling, in another time zone, "today" stays Rome's: for a recipe book that is fine.
