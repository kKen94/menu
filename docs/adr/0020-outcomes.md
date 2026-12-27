# 0020. How a recipe turned out

- **Status:** accepted, 2026-12-27
- **Criteria:** E1, E2, R3, R5, M2

## Context

After a meal the person says how a recipe turned out, "good", "ok" or "redo", with a few words on what to change. The
recipe shows it every time it was made, the list can keep only what is still to try, and Claude reads it before it
suggests a dish.

It is said in front of the stove, the day after, or from chat. So it takes one press, and a mistake is easy to correct.

## Options

1. **One outcome for each recipe and day.** Saying it again for the same day corrects it.
2. **One outcome for each planned meal.** The day would come from the plan, but recipes are made without being planned
   too, and a meal that moves would take its outcome along, or lose it.
3. **A line for everything that is said.** Nothing is lost, but a correction looks like another time the recipe was
   made, and somebody has to decide which of the two counts.

## Decision

Option 1.

- **An outcome is a day, a rating and, when there is something to say, a few words.** The day is today unless the person
  says another one, and it is never one still to come, in Rome ([0014](0014-plan-days-without-time.md)).
- **A recipe is "made" once it has an outcome** (R3). A past meal of the plan does not prove it: plans change at the
  last minute, and nobody goes back to correct them.
- **Saying it takes the place of what was said of that day before,** and forgetting a day that has nothing changes
  nothing: both can be asked twice.
- **The last outcome goes wherever the recipe goes:** in the lists, in the week, in what Claude finds when it searches.
  So it is seen before choosing the recipe, not after opening it. The whole recipe has them all, the last first, and a
  dish of the plan has the one of its own day.
- **The app and Claude write them through the same service.** Nothing else does, the plan included.

## Consequences

- A recipe made for lunch and for dinner of the same day has one outcome.
- An outcome goes away with its recipe, as its place in the plan does ([0019](0019-weekly-plan.md)).
- The app asks for it where the person is: in Oggi for the meals that are over, yesterday's too as long as nobody has
  said anything of them, and in the recipe for any day.
- Checked by the specs of the rules, of the service, of the routes and of the tool, and by the one of the repository on
  a real Postgres.
