import { validateSync } from 'class-validator';
import { OutcomeDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { toOutcomeDto } from '@mappers';
import { sampleOutcome } from '../support/sample-outcome.ts';

describe('Given how a recipe turned out', () => {
  describe('When it is mapped to the dto', () => {
    it('Then the dto carries the day, the rating and the note, and passes its own validation', () => {
      expect.assertions(3);

      const dto = toOutcomeDto(sampleOutcome());

      expect(dto).toBeInstanceOf(OutcomeDto);
      expect(dto).toEqual({ day: '2026-12-20', rating: 'ok', note: 'Less salt' });
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    });

    it('Then a note that is not there is left out', () => {
      expect.assertions(1);

      expect(JSON.parse(JSON.stringify(toOutcomeDto(sampleOutcome({ note: null }))))).toStrictEqual({
        day: '2026-12-20',
        rating: 'ok',
      });
    });
  });
});
