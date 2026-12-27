import { describe, expect, it, vi } from 'vitest';
import { shoppingListOf } from '@helpers';
import { GetShoppingListTool } from '@mcp';
import { shoppingService } from '@services';
import { sampleItem } from '../support/sample-shopping.ts';

// The service is replaced here, at the tool's edge.
describe('Given the get_shopping_list tool', () => {
  describe('When Claude calls it', () => {
    it('Then it returns every line, without what is empty and what only the app needs', async () => {
      expect.assertions(1);
      const recipe = { id: 'soup', title: 'Soup', servings: 3 };
      vi.spyOn(shoppingService, 'list').mockResolvedValue(
        shoppingListOf([
          sampleItem({ id: 3, name: 'Pea', namePlural: 'Peas', quantity: 150, unit: 'g', wholeOnly: true, recipe }),
          sampleItem({ id: 4, status: 'taken' }),
        ]),
      );

      const list = await new GetShoppingListTool().run();

      // As it goes on the wire, where a field with nothing in it is left out.
      expect(JSON.parse(JSON.stringify(list))).toStrictEqual({
        items: [
          { id: 3, name: 'Pea', quantity: 150, unit: 'g', aisle: 'shelf', status: 'to_buy', recipe },
          { id: 4, name: 'Bread', aisle: 'shelf', status: 'taken' },
        ],
      });
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it only reads', () => {
      expect.assertions(1);

      expect(new GetShoppingListTool().annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
