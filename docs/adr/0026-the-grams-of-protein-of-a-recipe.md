# 0026. A recipe says about how many grams of protein it gives

- **Status:** accepted, 2026-12-28
- **Criteria:** R1, S3

## Context

A recipe says how many portions of each protein food it gives one person, and the week adds them up beside the ones that
the CREA guidelines suggest ([0019](0019-weekly-plan.md)). For a week it is the right measure: the guidelines speak of
portions. Of a single dish it says little. A portion of chickpeas and one of beef read the same, and give about 10 and
21 grams of protein; 90 g of pasta, which is no protein food, give as much as two eggs.

## Options

1. **The app works the grams out from the ingredients,** with a table of foods. They would always follow the quantities.
   But the name of an ingredient is free text, a quantity can be in pieces, in slices or in words, and what is weighed
   is not always what is eaten: 250 g of clams are about 60 g of meat. Every new ingredient would need a row in the
   table, with the weight of a piece and the part that is eaten.
2. **The grams of each protein food,** beside its portions. The most detailed, but the pasta, the bread and the
   vegetables, about half of the total in a first course, belong to none of them.
3. **One number for the whole dish,** written with the recipe, as its portions are.

## Decision

Option 3.

- **`proteinGrams` is about how many grams of protein one serving gives,** every ingredient counted, by the CREA food
  composition tables. It is a whole number, from 0 to 200: an estimate with decimals would promise more than it knows.
- **It is empty when it was not worked out,** as when what gives the proteins has no weight. Then the page says nothing
  of it; a zero is an answer like the others.
- **The page of a recipe says it before the portions,** in one sentence: "circa 39 g in tutto, con ¾ di porzione di
  formaggi".
- **The week stays in portions.** Neither the plan nor the lists carry the grams.

## Consequences

- Nobody checks the number against the quantities: whoever changes them changes it too, as with the portions. The
  description that the MCP tools give of it says so.
- It is for one person, so it stays the same when the servings change (R6).
- A chat that was already open when this field came out can keep for hours the description the tools had before
  ([issue 45](https://github.com/anthropics/claude-ai-mcp/issues/45) of the connectors), and sends the number as text:
  the tools take that too, and their description still asks for a number.
- Worked out for the first 41 recipes, it comes within about a tenth of the grams that five of the pages they come from
  declare. Three recipes have none.
- Checked by the specs of the recipe's rules, of its mapper and of its page, and by the one of the repository on a real
  Postgres, where a dish of the plan comes back without it.
