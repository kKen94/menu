import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '@models';
import { outcomeRepository } from '@repositories';
import { OutcomeService, recipeService } from '@services';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// The repository is replaced here, at the service's edge: its own spec checks the queries on a real Postgres.
describe('Given the outcome service', () => {
  /** The recipe as the database holds it, before and after. */
  const before = sampleSavedRecipe({ id: 'soup' });
  const after = sampleSavedRecipe({ id: 'soup', outcomes: [sampleOutcome()] });

  beforeEach(() => {
    // 00:30 of Monday 28 December in Rome: it is still Sunday in UTC.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-27T23:30:00Z') });
    vi.spyOn(outcomeRepository, 'put').mockResolvedValue();
    vi.spyOn(outcomeRepository, 'remove').mockResolvedValue();
    vi.spyOn(recipeService, 'get').mockResolvedValueOnce(before).mockResolvedValueOnce(after);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('When somebody says how a recipe turned out', () => {
    it('Then it is saved, and what comes back is the recipe as the database holds it afterwards', async () => {
      expect.assertions(2);

      await expect(new OutcomeService().record('soup', sampleOutcome())).resolves.toBe(after);
      expect(outcomeRepository.put).toHaveBeenCalledExactlyOnceWith('soup', sampleOutcome());
    });

    it('Then without a day it is today, in Rome', async () => {
      expect.assertions(1);

      await new OutcomeService().record('soup', { rating: 'good', note: null });

      expect(outcomeRepository.put).toHaveBeenCalledExactlyOnceWith('soup', {
        day: '2026-12-28',
        rating: 'good',
        note: null,
      });
    });

    it('Then a day still to come is a 400, and nothing is saved', async () => {
      expect.assertions(2);

      await expect(new OutcomeService().record('soup', sampleOutcome({ day: '2026-12-29' }))).rejects.toMatchObject({
        statusCode: 400,
        message: 'day is 2026-12-29, which is still to come: today is 2026-12-28',
      });
      expect(outcomeRepository.put).not.toHaveBeenCalled();
    });

    it('Then a recipe that is not there is a 404, and nothing is saved', async () => {
      expect.assertions(2);
      vi.mocked(recipeService.get).mockReset().mockRejectedValue(new NotFoundError('No soup'));

      await expect(new OutcomeService().record('soup', sampleOutcome())).rejects.toMatchObject({
        statusCode: 404,
        message: 'No soup',
      });
      expect(outcomeRepository.put).not.toHaveBeenCalled();
    });
  });

  describe('When a day is to be forgotten', () => {
    it('Then it goes, and what comes back is the recipe with what is left', async () => {
      expect.assertions(2);

      await expect(new OutcomeService().remove('soup', '2026-12-20')).resolves.toBe(before);
      expect(outcomeRepository.remove).toHaveBeenCalledExactlyOnceWith('soup', '2026-12-20');
    });

    it('Then what is not a day is a 400, and nothing goes', async () => {
      expect.assertions(2);

      await expect(new OutcomeService().remove('soup', '2026-13-01')).rejects.toMatchObject({
        statusCode: 400,
        message: 'day is not a day: write it as year, month and day, such as "2026-12-28"',
      });
      expect(outcomeRepository.remove).not.toHaveBeenCalled();
    });
  });
});
