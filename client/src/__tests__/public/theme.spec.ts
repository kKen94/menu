import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';

/** public/theme.js, the script index.html runs before the first paint. */
const SCRIPT = readFileSync(resolve(import.meta.dirname, '../../../public/theme.js'), 'utf8');

/** Runs the script as the browser does, with this page's document and storage as its globals. */
function runScript(): void {
  runInNewContext(SCRIPT, { document, localStorage });
}

describe('Given the script that sets the theme before the first paint', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  it('Then it reads the key the theme service saves under', () => {
    expect.assertions(1);

    expect(SCRIPT).toContain(`'${CONSTANTS.THEME_STORAGE_KEY}'`);
  });

  it.each([['light'], ['dark']])('Then a saved %s is set on <html>', mode => {
    expect.assertions(1);
    localStorage.setItem(CONSTANTS.THEME_STORAGE_KEY, mode);

    runScript();

    expect(document.documentElement.dataset['theme']).toBe(mode);
  });

  it.each([
    ['nothing saved', null],
    ['a value it does not know', 'blue'],
  ])('Then %s leaves the system theme', (_case, saved) => {
    expect.assertions(1);
    if (saved !== null) localStorage.setItem(CONSTANTS.THEME_STORAGE_KEY, saved);

    runScript();

    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });

  it('Then a browser that refuses its storage leaves the system theme, without an error', () => {
    expect.assertions(2);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The storage is off.', 'SecurityError');
    });

    expect(runScript).not.toThrow();
    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });
});
