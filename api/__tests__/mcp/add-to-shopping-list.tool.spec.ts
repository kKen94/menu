import { describe, expect, it, vi } from 'vitest';
import { shoppingListOf } from '@helpers';
import { AddToShoppingListTool } from '@mcp';
import { NotFoundError } from '@models';
import { shoppingService } from '@services';
import { sampleItem } from '../support/sample-shopping.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules.
describe('Given the add_to_shopping_list tool', () => {
  const additions = {
    recipes: [{ id: 'soup', servings: 2 }],
    items: [{ name: 'Bread', amountText: null, aisle: null, note: null }],
  };

  describe('When the service adds what it is given', () => {
    it('Then it returns how many lines the list has, and none of them', async () => {
      expect.assertions(2);
      const add = vi
        .spyOn(shoppingService, 'add')
        .mockResolvedValue(shoppingListOf([sampleItem(), sampleItem({ status: 'to_check' }), sampleItem()]));

      await expect(new AddToShoppingListTool().run(additions)).resolves.toStrictEqual({
        toCheck: 1,
        toBuy: 2,
        taken: 0,
      });
      expect(add).toHaveBeenCalledExactlyOnceWith(additions);
    });
  });

  describe('When there is no such recipe', () => {
    it('Then the service’s error goes on, for the MCP middleware to answer as a tool error', async () => {
      expect.assertions(1);
      const failure = new NotFoundError('There is no recipe with the id "soup"');
      vi.spyOn(shoppingService, 'add').mockRejectedValue(failure);

      await expect(new AddToShoppingListTool().run(additions)).rejects.toBe(failure);
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it writes, that it can replace lines, and that a second time changes nothing', () => {
      expect.assertions(1);

      expect(new AddToShoppingListTool().annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
