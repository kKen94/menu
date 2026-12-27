import { validateSync } from 'class-validator';
import { PushKeyDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { newPushKeys } from '@helpers';
import { toPushKeyDto } from '@mappers';

describe('Given the api’s public key', () => {
  describe('When it is mapped to the dto', () => {
    it('Then the dto carries it alone, and passes its own validation', () => {
      expect.assertions(3);
      const { publicKey } = newPushKeys();

      const dto = toPushKeyDto(publicKey);

      expect(dto).toBeInstanceOf(PushKeyDto);
      expect({ ...dto }).toStrictEqual({ publicKey });
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    });
  });
});
