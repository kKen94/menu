import { type SQL, sql } from 'drizzle-orm';
import { CONSTANTS } from '@constants';
import { recipeIngredients, recipes, searchableText } from '@db';
import { deps } from '@deps';

/** Finds the recipes by what a person writes in the search (R4, ADR 0021). */
export class RecipeWordsRepository {
  /**
   * Finds the recipes closest to some words. A recipe is the closer the more of them it has, the fewer recipes have
   * them, and the more they count where it has them. A word stands for its other forms, for itself with a typing
   * mistake and, when it is the last one, for the words that begin with it: it may still be on its way.
   *
   * @param words - what the person wrote.
   * @param among - the condition of the recipes to look among; all of them without one.
   * @returns their ids: the closest first, and the newest first among those as close. The far ones are left out.
   */
  async closest(words: string, among: SQL | undefined): Promise<string[]> {
    const { LANGUAGE, DICTIONARY, LAST_LETTERS, WEIGHTS, WHOLE_PHRASE, TYPO_LIKENESS, CLOSE_ENOUGH } =
      CONSTANTS.RECIPE.SEARCH;
    const question = searchableText(words);
    const found = await deps().database.execute<{ id: string }>(sql`
      with part as (
        select ${recipes.id} as id, ${searchableText(sql`text`)} as text, weight
        from ${recipes} cross join lateral (values
          (concat_ws(' ', ${recipes.title}, ${recipes.cuisine}, array_to_string(${recipes.tags}, ' ')), ${WEIGHTS.NAME}::real),
          (array_to_string(${recipes.searchWords}, ' '), ${WEIGHTS.SEARCH_WORDS}::real),
          (concat_ws(' ', ${recipes.subtitle}, (
            select string_agg(concat_ws(' ', ${recipeIngredients.name}, ${recipeIngredients.namePlural}), ' ')
            from ${recipeIngredients} where ${recipeIngredients.recipeId} = ${recipes.id}
          )), ${WEIGHTS.REST}::real)
        ) as parts(text, weight)
        ${among && sql`where ${among}`}
      ),
      written as (
        select id, word.lexeme as word, max(weight) as weight
        from part cross join lateral unnest(to_tsvector('simple', text)) as word
        group by id, word.lexeme
      ),
      book as (
        select word, stem, rtrim(word, ${LAST_LETTERS}) as root
        from (select distinct word, (ts_lexize(${DICTIONARY}, word))[1] as stem from written) as stems
        where stem is not null
      ),
      asked as (
        select word, stem, case when stem is not null then rtrim(word, ${LAST_LETTERS}) end as root, is_last
        from (
          select lexeme as word, (ts_lexize(${DICTIONARY}, lexeme))[1] as stem,
            positions[cardinality(positions)] = max(positions[cardinality(positions)]) over () as is_last
          from unnest(to_tsvector('simple', ${question}))
        ) as stems
      ),
      alike as (
        select asked.word as asked, book.word, greatest(
          case when book.stem = asked.stem or book.root = asked.root then 1 end,
          case when asked.is_last and starts_with(book.word, asked.word) then length(asked.word)::real / length(book.word) end,
          case when asked.stem is not null and similarity(book.word, asked.word) >= ${TYPO_LIKENESS} then similarity(book.word, asked.word) end
        ) as likeness
        from asked cross join book
      ),
      held as (
        select id, asked, max(likeness * weight) as weight
        from alike join written using (word) where likeness is not null
        group by id, asked
      ),
      rarity as (
        select asked, ln(1 + (select count(distinct id) from written)::real / count(*)) as rarity from held group by asked
      ),
      near as (
        select id, sum(weight * rarity) * case when id in (
          select id from part where to_tsvector(${LANGUAGE}, text) @@ phraseto_tsquery(${LANGUAGE}, ${question})
        ) then ${WHOLE_PHRASE}::real else 1 end as closeness
        from held join rarity using (asked) group by id
      )
      select id from near join ${recipes} using (id)
      where closeness >= ${CLOSE_ENOUGH}::real * (select max(closeness) from near)
      order by closeness desc, ${recipes.createdAt} desc, id
    `);
    return found.rows.map(({ id }) => id);
  }
}

/** The instance the recipe repository uses. */
export const recipeWordsRepository = new RecipeWordsRepository();
