import { beforeEach, describe, expect, it } from 'vitest';
import { keepPlace } from '@helpers';
import { find } from '../support/render';

describe('Given the keyboard on a button that is about to go', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div tabindex="-1"><button id="gone"></button></div><button id="other"></button>';
    find(document.body, '#gone').focus();
  });

  it('Then once the button is gone, what held it takes the place', () => {
    expect.assertions(1);
    const holder = find(document.body, 'div');
    find(document.body, '#gone').remove();

    keepPlace(holder);

    expect(document.activeElement).toBe(holder);
  });

  it('Then a person who has moved on stays there', () => {
    expect.assertions(1);
    const other = find(document.body, '#other');
    other.focus();

    keepPlace(find(document.body, 'div'));

    expect(document.activeElement).toBe(other);
  });
});
