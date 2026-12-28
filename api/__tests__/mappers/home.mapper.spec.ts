import { validateSync } from 'class-validator';
import { AlarmSetDto, HomeDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { CONSTANTS } from '@constants';
import { toAlarmSetDto, toHomeDto } from '@mappers';

describe('Given whether Home Assistant is there', () => {
  describe('When it is mapped to the dto', () => {
    it.each([true, false])('Then %s is there alone, and passes its own validation', connected => {
      expect.assertions(3);

      const dto = toHomeDto(connected);

      expect(dto).toBeInstanceOf(HomeDto);
      expect({ ...dto }).toStrictEqual({ connected });
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    });
  });
});

describe('Given what Home Assistant made of a timer', () => {
  describe('When it is mapped to the dto', () => {
    it.each(CONSTANTS.HOME.ANSWERS)('Then %s is there alone, and passes its own validation', home => {
      expect.assertions(3);

      const dto = toAlarmSetDto(home);

      expect(dto).toBeInstanceOf(AlarmSetDto);
      expect({ ...dto }).toStrictEqual({ home });
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
    });
  });
});
