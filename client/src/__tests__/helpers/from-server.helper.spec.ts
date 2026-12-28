import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { backFromServer, fromServer } from '@helpers';

describe('Given a page to ask the server for, so that its login comes', () => {
  afterEach(() => {
    history.replaceState(null, '', '/');
  });

  it.each([
    [undefined, '/?ngsw-bypass'],
    ['/spesa', '/spesa?ngsw-bypass'],
    ['/ricette#cerca', '/ricette?ngsw-bypass'],
    ['/ricette?tag=pesce#cerca', '/ricette?tag=pesce&ngsw-bypass'],
  ])('Then the service worker leaves %s alone', (url, address) => {
    expect.assertions(1);

    expect(fromServer(url)).toBe(address);
  });

  it.each([
    ['/spesa?ngsw-bypass', '/spesa'],
    ['/ricette?tag=pesce&ngsw-bypass=#cerca', '/ricette?tag=pesce#cerca'],
    ['/ricette?tag=pesce', '/ricette?tag=pesce'],
  ])('Then the login that comes back to %s leaves the page at %s', (from, to) => {
    expect.assertions(2);
    history.replaceState({ kept: true }, '', from);

    TestBed.runInInjectionContext(backFromServer);

    expect(TestBed.inject(DOCUMENT).location.href.replace(location.origin, '')).toBe(to);
    expect(history.state).toEqual({ kept: true });
  });
});
