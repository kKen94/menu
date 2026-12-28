import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGE_FILE } from '../support/paths';

describe('Given the page that makes the app installable', () => {
  it('Then the browser asks for the manifest with the cookies of the login', () => {
    expect.assertions(2);
    const page = new DOMParser().parseFromString(readFileSync(PAGE_FILE, 'utf8'), 'text/html');
    const link = page.querySelector('link[rel="manifest"]');

    expect(link?.getAttribute('href')).toBe('manifest.webmanifest');
    // Without this a browser leaves the cookies out, even on the same site, and Authelia answers with its login (ADR 0007).
    expect(link?.getAttribute('crossorigin')).toBe('use-credentials');
  });
});
