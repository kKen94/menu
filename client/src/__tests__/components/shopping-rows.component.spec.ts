import { describe, expect, it, vi } from 'vitest';
import { ShoppingRowsComponent } from '@components';
import type { ShoppingRow } from '@models';
import { find, render, textOf } from '../support/render';

const LEMONS: ShoppingRow = {
  key: 'lemon',
  ids: [2, 5],
  name: 'lemons',
  amount: '3',
  detail: 'Unwaxed',
  pressed: false,
};
const SALT: ShoppingRow = { key: 'salt', ids: [7], name: 'Salt', amount: '', detail: '', pressed: true };

describe('Given some things on the shopping list', () => {
  it.each([
    [false, ['lemons Unwaxed 3', 'Salt']],
    // At home, pressed means that it is missing: it says where it went.
    [true, ['lemons Unwaxed 3', 'Salt In lista']],
  ])('Then each says what it is, and how much (usually at home: %s)', (atHome, texts) => {
    expect.assertions(1);

    const element = render(ShoppingRowsComponent, { rows: [LEMONS, SALT], atHome }).nativeElement as HTMLElement;

    expect([...element.querySelectorAll('li')].map(textOf)).toEqual(texts);
  });

  it('Then what is missing at home still says what there is to know about it', () => {
    expect.assertions(1);

    const element = render(ShoppingRowsComponent, { rows: [{ ...LEMONS, pressed: true }], atHome: true })
      .nativeElement as HTMLElement;

    expect(textOf(find(element, 'small'))).toBe('In lista · Unwaxed');
  });

  it('Then a button is pressed when its thing is, and a press says which it was', () => {
    expect.assertions(2);
    const chosen = vi.fn<(row: ShoppingRow) => void>();
    const fixture = render(ShoppingRowsComponent, { rows: [LEMONS, SALT] });
    fixture.componentInstance.choose.subscribe(chosen);
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];

    buttons[0]?.click();

    expect(buttons.map(button => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(chosen.mock.calls).toEqual([[LEMONS]]);
  });
});
