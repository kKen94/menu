import { describe, expect, it } from 'vitest';
import { homeWebhookProblems } from '@helpers';

describe('Given the rules on the address of a webhook', () => {
  describe('When it is one of Home Assistant', () => {
    it.each([
      'http://homeassistant.local:8123/api/webhook/a-secret-name',
      'http://192.0.2.10:8123/api/webhook/-Menu_timers-Zk3-_9',
      'https://home.example.com/api/webhook/A1',
      `http://home.test/api/webhook/${'a'.repeat(300 - 'http://home.test/api/webhook/'.length)}`,
    ])('Then %s passes', webhook => {
      expect.assertions(1);

      expect(homeWebhookProblems(webhook)).toEqual([]);
    });
  });

  describe('When it is not', () => {
    it.each([
      ['nothing', ''],
      ['a word', 'webhook'],
      ['a path without its host', '/api/webhook/a-secret-name'],
      ['another scheme', 'ftp://home.test/api/webhook/a-secret-name'],
      ['another page of the same server', 'http://home.test/api/services/lock/unlock'],
      ['the path without a name', 'http://home.test/api/webhook/'],
      ['a path that climbs out of it', 'http://home.test/api/webhook/../services'],
      ['one that climbs once its characters are read', 'http://home.test/api/webhook/%2e%2e/services'],
      ['one that climbs once its tabs are dropped', 'http://home.test/api/webhook/.\t./services'],
      ['a slash that is written as a code', 'http://home.test/api/webhook/..%2fservices'],
      ['something after the name', 'http://home.test/api/webhook/a-secret-name/more'],
      ['a query', 'http://home.test/api/webhook/a-secret-name?to=somewhere'],
      ['a fragment', 'http://home.test/api/webhook/a-secret-name#more'],
      ['a user', 'http://somebody@home.test/api/webhook/a-secret-name'],
      ['a password', 'http://:secret@home.test/api/webhook/a-secret-name'],
    ])('Then %s is a problem', (_case, webhook) => {
      expect.assertions(1);

      expect(homeWebhookProblems(webhook)).toEqual([
        {
          field: 'webhook',
          problem:
            'is not the address of a webhook of Home Assistant, such as ' +
            'http://192.0.2.10:8123/api/webhook/a-secret-name',
        },
      ]);
    });

    it('Then one that is too long is a problem', () => {
      expect.assertions(1);
      const webhook = `http://home.test/api/webhook/${'a'.repeat(301 - 'http://home.test/api/webhook/'.length)}`;

      expect(homeWebhookProblems(webhook)).toEqual([
        { field: 'webhook', problem: 'has 301 characters: it can have 300 at most' },
      ]);
    });
  });
});
