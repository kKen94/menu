import { createECDH } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { encryptPush } from '@helpers';
import { sampleBrowser } from '../support/sample-push.ts';

describe('Given a message for a device', () => {
  describe('When it is the example of RFC 8291', () => {
    it('Then it is encrypted as the RFC writes it (section 5 and appendix A)', () => {
      expect.assertions(1);
      const pair = createECDH('prime256v1');
      pair.setPrivateKey(Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url'));

      const body = encryptPush(
        'When I grow up, I want to be a watermelon',
        {
          p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
          auth: 'BTBZMqHH6r4Tts7J_aSIgg',
        },
        { pair, salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url') },
      );

      expect(body.toString('base64url')).toBe(
        'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
          'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
          'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
      );
    });
  });

  describe('When it is sent', () => {
    it('Then the device it is for reads it, accents and symbols included', () => {
      expect.assertions(1);
      const { device, read } = sampleBrowser();

      expect(read(encryptPush('Il ragù è pronto 🍝', device))).toBe('Il ragù è pronto 🍝');
    });

    it('Then no other device reads it', () => {
      expect.assertions(1);

      const body = encryptPush('The soup is ready', sampleBrowser().device);

      expect(() => sampleBrowser().read(body)).toThrow(/unable to authenticate/);
    });

    it('Then the same message is never written the same way twice: each has its own keys and salt', () => {
      expect.assertions(2);
      const { device } = sampleBrowser();

      const [first, second] = [encryptPush('Ready', device), encryptPush('Ready', device)];

      expect(first.subarray(0, 16)).not.toEqual(second.subarray(0, 16));
      expect(first.subarray(21, 86)).not.toEqual(second.subarray(21, 86));
    });
  });
});
