import { validateSync } from 'class-validator';
import { ShoppingItemDto, ShoppingListDto, ShoppingRecipeDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { shoppingListOf } from '@helpers';
import { toShoppingListDto } from '@mappers';
import { sampleItem } from '../support/sample-shopping.ts';

describe('Given the shopping list', () => {
  describe('When it is mapped to the dto', () => {
    it('Then the dto carries every line, and passes its own validation', () => {
      expect.assertions(4);
      const peas = sampleItem({
        id: 3,
        name: 'Pea',
        namePlural: 'Peas',
        quantity: 150,
        quantityMax: 200,
        unit: 'g',
        wholeOnly: true,
        aisle: 'produce',
        buyAs: '1 bag',
        note: 'Fresh ones',
        status: 'taken',
        recipe: { id: 'soup', title: 'Soup', servings: 3 },
      });
      const towels = sampleItem({ id: 4, name: 'Paper towels', amountText: '2 rolls' });

      const dto = toShoppingListDto(shoppingListOf([peas, towels]));

      expect(dto).toBeInstanceOf(ShoppingListDto);
      expect([dto.items[0], dto.items[0]?.recipe]).toEqual([
        expect.any(ShoppingItemDto),
        expect.any(ShoppingRecipeDto),
      ]);
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
      // As it goes on the wire: the same lines, whose fields with nothing in them are left out.
      expect(JSON.parse(JSON.stringify(dto))).toStrictEqual({
        items: [
          {
            id: 3,
            name: 'Pea',
            namePlural: 'Peas',
            quantity: 150,
            quantityMax: 200,
            unit: 'g',
            wholeOnly: true,
            aisle: 'produce',
            buyAs: '1 bag',
            note: 'Fresh ones',
            status: 'taken',
            recipe: { id: 'soup', title: 'Soup', servings: 3 },
          },
          { id: 4, name: 'Paper towels', amountText: '2 rolls', wholeOnly: false, aisle: 'shelf', status: 'to_buy' },
        ],
      });
    });
  });
});
