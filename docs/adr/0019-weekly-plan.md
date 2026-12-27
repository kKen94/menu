# 0019. The weekly plan

- **Status:** accepted, 2026-12-27
- **Criteria:** S1, S2, S3, P1, M2

## Context

The app opens on today's lunch and dinner, and shows the week from Monday to Sunday: for each meal, what there is and
for how many. The week's proteins and the shopping for it come from there.

Claude writes the plan from chat, and the person changes it in the app, at times both in the same minutes. A plan
changes often: a dinner slips to the day after, two meals swap places.

## Options

1. **A row for each meal,** with its day, lunch or dinner and its servings, and a row for each of its dishes. A change
   says what some meals are from now on.
2. **One document for each week,** read and written whole. A single row, but whoever writes last undoes what the other
   has just changed, even in a meal they never touched.
3. **Events in a calendar,** which a phone already shows. A meal would get a time of day
   ([0014](0014-plan-days-without-time.md)), and the servings, the proteins and the shopping would need a second place.

## Decision

Option 1.

- **A meal is a day, and lunch or dinner,** with the servings of the whole meal and one dish or more, the main one
  first. A meal with nothing planned is not there: the app does not ask why.
- **A change says what a meal is, not what to do to it.** The same change made twice leaves the same plan. A swap is two
  meals in one request, each said to be the other, and taking it back is one more: they all change, or none does.
- **The plan is read seven days at a time, from any day:** from Monday for the week, from today for the page that opens
  first, which also says what comes next.
- **The proteins are counted when the plan is read,** and never kept, so a recipe that changes changes them too. The
  portions of a recipe are for one person, whatever the servings of the meal. Beside them stand the ones that the CREA
  guidelines of 2018 (table 9.1) suggest for a week.
- **The plan never touches the shopping list** (P3). A button in the week does: it adds the meals still to cook up,
  recipe by recipe, and writes the same lines as a recipe's own button ([0018](0018-shopping-list-in-the-app.md)).

## Consequences

- A recipe that is deleted leaves the plan too, and a meal left without a dish counts as not planned.
- Past meals stay: they say what has been eaten, which the outcomes (E1) and what Claude suggests next start from.
- Two people changing the same meal at once: the last one wins, and both see the seven days as they are afterwards.
- The plan needs the network, like the recipes ([0008](0008-angular-tailwind-pwa-ui.md)); only the shopping list does
  without.
- Checked by the specs of the plan's rules, of its service and of its routes, and by the one of its repository on a real
  Postgres, where a change made twice at the same moment leaves each meal once.
