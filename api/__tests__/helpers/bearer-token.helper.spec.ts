import { describe, expect, it } from 'vitest';
import { carriesBearerToken } from '@helpers';

/** The token the api is configured with, in these specs. */
const TOKEN = 'spec-token-0123456789abcdef0123456789';

describe('Given the bearer token check', () => {
  describe('When the Authorization header carries the expected token', () => {
    it.each([`Bearer ${TOKEN}`, `bearer ${TOKEN}`, `BEARER ${TOKEN}`, `Bearer   ${TOKEN}`])(
      'Then %j passes',
      authorization => {
        expect.assertions(1);

        expect(carriesBearerToken(authorization, TOKEN)).toBe(true);
      },
    );
  });

  describe('When it carries anything else', () => {
    it.each([
      ['no header', undefined],
      ['an empty header', ''],
      ['the token without the scheme', TOKEN],
      ['the scheme without a token', 'Bearer'],
      ['the scheme and a space', 'Bearer '],
      ['another scheme', `Basic ${TOKEN}`],
      ['another token of the same length', `Bearer ${TOKEN.slice(0, -1)}X`],
      ['the token without its last character', `Bearer ${TOKEN.slice(0, -1)}`],
      ['the token with one more character', `Bearer ${TOKEN}0`],
      ['a much longer token', `Bearer ${TOKEN.repeat(50)}`],
      ['the token followed by a space', `Bearer ${TOKEN} `],
      ['the token followed by another word', `Bearer ${TOKEN} more`],
      ['the scheme glued to the token', `Bearer${TOKEN}`],
      ['the token in another case', `Bearer ${TOKEN.toUpperCase()}`],
    ])('Then %s fails', (_label, authorization) => {
      expect.assertions(1);

      expect(carriesBearerToken(authorization, TOKEN)).toBe(false);
    });
  });
});
