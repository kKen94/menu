import { OPEN_APP } from '@helpers';

/** An iPhone, as a page sees it: jsdom is none. */
export interface FakePhone {
  /** What opens its other apps, for the providers of a spec. */
  provider: { provide: typeof OPEN_APP; useValue: (address: string) => void };
  /** Reads which shortcuts the page has opened, in order, and the text it gave to each. */
  shortcuts: () => (string | null)[][];
}

/**
 * Gives the page an iPhone. The spec takes it away with `takePhoneAway()`.
 *
 * @returns the phone's side of it.
 */
export function useFakePhone(): FakePhone {
  const opened: URL[] = [];
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
  return {
    provider: { provide: OPEN_APP, useValue: address => void opened.push(new URL(address)) },
    shortcuts: () => opened.map(({ searchParams }) => [searchParams.get('name'), searchParams.get('text')]),
  };
}

/** Takes the iPhone of {@link useFakePhone} away: from now on the page is on a computer. */
export function takePhoneAway(): void {
  Reflect.deleteProperty(navigator, 'standalone');
}
