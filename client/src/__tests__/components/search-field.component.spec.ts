import { describe, expect, it, vi } from 'vitest';
import { SearchFieldComponent } from '@components';
import { find, render } from '../support/render';

describe('Given a field to search the recipes', () => {
  it('Then it has a name, shows the words, and says what the person does with them', () => {
    expect.assertions(6);
    const [typed, left, sent] = [vi.fn<(words: string) => void>(), vi.fn<() => void>(), vi.fn<() => void>()];
    const fixture = render(SearchFieldComponent, { label: 'Cerca tra le ricette', words: 'lemon' });
    fixture.componentInstance.typed.subscribe(typed);
    fixture.componentInstance.left.subscribe(left);
    fixture.componentInstance.sent.subscribe(sent);
    const field = find(fixture.nativeElement as HTMLElement, 'input') as HTMLInputElement;

    expect(field.getAttribute('aria-label')).toBe('Cerca tra le ricette');
    expect(field.value).toBe('lemon');

    field.value = 'leeks';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    const sending = new Event('submit', { cancelable: true });
    find(fixture.nativeElement as HTMLElement, 'form').dispatchEvent(sending);

    expect(typed).toHaveBeenCalledExactlyOnceWith('leeks');
    expect(left).toHaveBeenCalledOnce();
    expect(sent).toHaveBeenCalledOnce();
    // The browser would open the page again.
    expect(sending.defaultPrevented).toBe(true);
  });
});
