import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** index.html, the page that links public/manifest.webmanifest. */
const PAGE = readFileSync(resolve(import.meta.dirname, '../../index.html'), 'utf8');

describe('Given the page that makes the app installable', () => {
  it('Then the browser asks for the manifest with the cookies of the login', () => {
    expect.assertions(2);
    const link = new DOMParser().parseFromString(PAGE, 'text/html').querySelector('link[rel="manifest"]');

    expect(link?.getAttribute('href')).toBe('manifest.webmanifest');
    // Without this a browser leaves the cookies out, even on the same site, and Authelia answers with its login (ADR 0007).
    expect(link?.getAttribute('crossorigin')).toBe('use-credentials');
  });
});
