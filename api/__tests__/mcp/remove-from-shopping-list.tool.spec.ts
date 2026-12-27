import { describe, expect, it, vi } from 'vitest';
import { shoppingListOf } from '@helpers';
import { RemoveFromShoppingListTool } from '@mcp';
import { shoppingService } from '@services';
import { sampleItem } from '../support/sample-shopping.ts';

// The service is replaced here, at the tool's edge.
describe('Given the remove_from_shopping_list tool', () => {
  describe('When Claude gives it some ids', () => {
    it('Then the service takes those lines out, and it returns how many are left', async () => {
      expect.assertions(2);
      const remove = vi
        .spyOn(shoppingService, 'remove')
        .mockResolvedValue(shoppingListOf([sampleItem({ status: 'taken' })]));

      await expect(new RemoveFromShoppingListTool().run({ ids: [3, 4] })).resolves.toStrictEqual({
        toCheck: 0,
        toBuy: 0,
        taken: 1,
      });
      expect(remove).toHaveBeenCalledExactlyOnceWith([3, 4]);
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it takes something away, and that a second time changes nothing', () => {
      expect.assertions(1);

      expect(new RemoveFromShoppingListTool().annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
