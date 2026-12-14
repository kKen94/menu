import { validateSync } from 'class-validator';
import { HealthDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { toHealthDto } from '@mappers';

describe('Given a health report', () => {
  describe('When it is mapped to the dto', () => {
    it('Then the dto carries the same status, version and database, and passes its own validation', () => {
      expect.assertions(3);

      const dto = toHealthDto({ status: 'ok', version: '3.1.4', database: 'ok' });

      expect(dto).toBeInstanceOf(HealthDto);
      expect({ ...dto }).toEqual({ status: 'ok', version: '3.1.4', database: 'ok' });
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    });
  });
});
