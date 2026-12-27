import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installApp } from '../support/installed-app';

/** The time a page waits for the network, in milliseconds. */
const PAGE_LIMIT = 3000;

describe('Given the app installed on a phone, with its service worker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Then it is the one the app registers', () => {
    expect.assertions(1);
    const config = readFileSync(resolve(import.meta.dirname, '../../app/app.config.ts'), 'utf8');

    expect(config).toContain("provideServiceWorker('service-worker.js'");
  });

  it('Then a page that opens is the one the server answers: a new release, or the login', async () => {
    expect.assertions(1);
    const app = await installApp();

    await expect(app.open('/spesa')).resolves.toBe('the page of the server');
  });

  it('Then with no network it is the one kept on the phone, at once', async () => {
    expect.assertions(1);
    const app = await installApp();
    app.setNetwork(() => Promise.reject(new TypeError('Failed to fetch')));

    await expect(app.open('/spesa')).resolves.toBe('the page kept on the phone');
  });

  it('Then with a network that never answers it is the one kept on the phone, once the limit has passed', async () => {
    expect.assertions(2);
    const app = await installApp();
    app.setNetwork(() => new Promise(() => undefined));
    const opened = vi.fn();
    void app.open('/spesa').then(opened);

    await vi.advanceTimersByTimeAsync(PAGE_LIMIT - 1);

    expect(opened).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    expect(opened).toHaveBeenCalledExactlyOnceWith('the page kept on the phone');
  });

  it('Then what a page asks the server for has no limit here, since each page sets its own', async () => {
    expect.assertions(1);
    const app = await installApp();
    app.setNetwork(path => new Promise(resolve => setTimeout(resolve, PAGE_LIMIT * 10, new Response(`late ${path}`))));

    const asked = app.ask('/api/shopping');
    await vi.advanceTimersByTimeAsync(PAGE_LIMIT * 10);

    await expect(asked).resolves.toBe('late /api/shopping');
  });
});
