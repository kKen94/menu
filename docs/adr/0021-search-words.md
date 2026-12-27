# 0021. The search finds by words that say what a recipe is like

- **Status:** accepted, 2026-12-27
- **Criteria:** R3, R4

## Context

"Something light with fish" must find spaghetti alle vongole (R4). [0012](0012-semantic-search.md) chose a small
language model for it, next to Postgres's text search, to be picked with a test on the real recipes. The test was made
on 2026-12-27, on 41 recipes, and showed that the model was not the part that mattered.

Two things have changed since 0012. Every recipe is written by Claude, who knows that vongole are seafood, that the dish
is light and that it suits a summer evening: it can write it down once, when it saves the recipe. And the app's
container has 256 MB of memory.

## Options

1. **The model of 0012,** merged with the text search. The best of the two candidates, `multilingual-e5-small`, adds
   about 130 MB to the image and takes about 800 MB of memory while it is loaded, so the container's limit has to grow.
2. **Search words:** Claude writes with each recipe ten to twenty words that say what it is like, and Postgres's text
   search looks at them too. Nothing to install, to load or to keep up to date.
3. **Both.**

Somebody who had seen the recipes, and not the search words, wrote 45 questions with the recipes they expected: single
words, whole sentences, typing mistakes, and five that no recipe answers. Of the other 40:

| What searches                                   | The first recipe is right | One of the first three is |
| ----------------------------------------------- | ------------------------- | ------------------------- |
| the text of the recipe alone                    | 14                        | 17                        |
| option 1: the text and the model                | 19                        | 24                        |
| option 2: the text and the search words         | 29                        | 35                        |
| option 3: the text, the search words, the model | 33                        | 37                        |
| option 2, with richer search words              | 32                        | 38                        |
| option 3, with richer search words              | 33                        | 38                        |

The richer search words were written after reading where the questions had failed, one or more for each kind of thing
people ask for. So the last two rows compare the options with each other, and are no longer a blind test. The rows with
the model are the best of the three ways tried to give it the recipe.

## Decision

Option 2.

- **`searchWords` belongs to the recipe,** from 8 to 25, and `create_recipe` asks for them, kind by kind: the family of
  the foods, the kind of dish, where it comes from, what it is like, how long it takes, when it is good, who can eat it,
  how it is cooked, what it uses up. No page shows them.
- **The closest recipes come first.** A recipe is the closer the more words of the question it has, the fewer recipes
  have them, and the more they count where it has them: most in the title, the cuisine and the tags, then in the search
  words, then in the subtitle and the ingredients. The ones less than half as close as the first are left out.
- **A word stands for its other forms** ("leggera" finds "leggero"), for itself with a typing mistake, and for what it
  is the beginning of when it is the last one: the search answers while the person types.
- **"Senza" sticks to what follows it:** who looks for "carne" does not find a dish "senza carne".

## Consequences

- A recipe is found as well as its search words are written: a new one without them is refused, and says what is
  missing. The ones saved before have none until somebody writes them.
- The numbers of the ranking are in `CONSTANTS.RECIPE.SEARCH`. Changing each of them, one at a time, moved the results
  by a question or two: they are not worth tuning without new questions.
- Each search reads the words of the whole book: on a laptop it takes 10 ms with 41 recipes and 76 with 410. If it
  becomes slow, the words can go in a table of their own.
- The `vector` extension stays in the database, unused: a later decision can bring the model back without touching the
  service that Postgres runs in.
- Checked by the spec of the repository on a real Postgres, with Italian words.
