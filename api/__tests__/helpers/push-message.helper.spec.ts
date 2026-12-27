import { describe, expect, it } from 'vitest';
import { pushMessageOf } from '@helpers';

describe('Given a notification to write for the browsers', () => {
  it('Then Safari finds what to show and where a press leads, and Angular’s service worker finds the same', () => {
    expect.assertions(1);

    const message = pushMessageOf(
      { title: 'Timer: Soup', body: 'Let it simmer', path: '/ricette/soup' },
      'https://menu.test',
    );

    expect(JSON.parse(message)).toStrictEqual({
      web_push: 8030,
      notification: {
        title: 'Timer: Soup',
        body: 'Let it simmer',
        navigate: 'https://menu.test/ricette/soup',
        silent: false,
        data: {
          onActionClick: {
            default: { operation: 'navigateLastFocusedOrOpen', url: 'https://menu.test/ricette/soup' },
          },
        },
      },
    });
  });
});
