/** Something to buy by its name alone. */
export const BREAD = { name: 'Bread', amountText: null, aisle: null, note: null };

/** What a recipe needs, for two, and the bread. */
export const ADDITIONS = { recipes: [{ id: 'soup', servings: 2 }], items: [BREAD] };

/** The list, as every route answers with it. */
export const SHOPPING_LIST = {
  items: [
    {
      id: 7,
      name: 'Peas',
      quantity: 150,
      unit: 'g',
      wholeOnly: false,
      aisle: 'shelf',
      status: 'to_buy',
      recipe: { id: 'soup', title: 'Soup', servings: 2 },
    },
  ],
};
