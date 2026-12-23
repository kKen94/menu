import { describe, expect, it } from 'vitest';
import { refuseProblems } from '@helpers';
import { BadRequestError } from '@models';

describe('Given refuseProblems', () => {
  describe('When there is no problem', () => {
    it('Then nothing happens', () => {
      expect.assertions(1);

      expect(() => refuseProblems([])).not.toThrow();
    });
  });

  describe('When there are several, two of them on one field', () => {
    it('Then the 400 has them all in its message, and by field in its details', () => {
      expect.assertions(2);

      let thrown: unknown;
      try {
        refuseProblems([
          { field: 'title', problem: 'is blank' },
          { field: 'steps.0.heatLevel', problem: 'is 12' },
          { field: 'title', problem: 'is too long' },
        ]);
      } catch (error: unknown) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(BadRequestError);
      expect((thrown as BadRequestError).toJSON()).toEqual({
        code: 400,
        name: 'BadRequestError',
        message: 'title is blank; steps.0.heatLevel is 12; title is too long',
        errors: {
          validations: {
            title: ['title is blank', 'title is too long'],
            'steps.0.heatLevel': ['steps.0.heatLevel is 12'],
          },
        },
      });
    });
  });
});
