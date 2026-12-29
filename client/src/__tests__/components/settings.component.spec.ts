import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { PAGE_RELEASE } from '@helpers';
import type { HomeAnswer } from '@models';
import { HOME_URL } from '../mocks/address.mock';
import { TRIAL_ID, TRIAL_URL, WEBHOOK } from '../mocks/home.mock';
import { PUBLIC_KEY } from '../mocks/push.mock';
import { type FakePhone, takePhoneAway, useFakePhone } from '../support/fake-phone';
import { type FakePush, useFakePush } from '../support/fake-push';
import { hideApp, takeScreenAway, useFakeScreen } from '../support/fake-screen';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, lose, press, textsOf } from '../support/page-actions';
import { describedBy, find, textOf } from '../support/render';

describe('Given the page Impostazioni', () => {
  let device: FakePhone;
  let push: FakePush;

  /**
   * Opens it.
   *
   * @param permission - what the person has said of the notifications.
   * @returns the page, which waits to know whether Home Assistant is connected.
   */
  const open = (permission: NotificationPermission): Promise<OpenPage> => {
    push = useFakePush(permission);
    return openPage('/impostazioni', undefined, [
      device.provider,
      push.provider,
      { provide: PAGE_RELEASE, useValue: '927d7e264a8cdc93d184dbf94f1212bd5ba7c51f' },
    ]);
  };

  /**
   * Opens it, and says whether Home Assistant is connected.
   *
   * @param permission - what the person has said of the notifications.
   * @param connected - whether it is.
   * @returns the page.
   */
  const openWith = async (permission: NotificationPermission, connected: boolean): Promise<OpenPage> => {
    const page = await open(permission);
    await answer(page, HOME_URL, { connected });
    return page;
  };

  /**
   * Reads a part of the page.
   *
   * @param page - the page.
   * @param part - its name.
   * @returns what it says; nothing when it is not there.
   */
  const says = (page: OpenPage, part: string): string =>
    textOf(page.element().querySelector(`[data-automation=${part}]`));

  /** Lets this device receive the notifications, as the api does. */
  const giveKey = async (page: OpenPage): Promise<void> => {
    await answer(page, '/api/push/key', { publicKey: PUBLIC_KEY });
    await answer(page, '/api/push/device', {});
  };

  beforeEach(() => {
    localStorage.clear();
    device = useFakePhone();
    useFakeScreen();
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(TRIAL_ID);
  });

  afterEach(() => {
    takePhoneAway();
    takeScreenAway();
    vi.unstubAllGlobals();
  });

  it('Then it says which release of the app this is', async () => {
    expect.assertions(1);

    expect(says(await open('default'), 'release')).toBe('Versione 927d7e2');
  });

  describe('When the screen is to stay on', () => {
    it('Then it is off at first, and a press turns it on and off', async () => {
      expect.assertions(5);
      const page = await open('default');
      const control = (): HTMLElement => find(page.element(), '[data-automation=screen] [role=switch]');

      expect(textOf(find(page.element(), `#${control().getAttribute('aria-labelledby')}`))).toBe(
        'Tieni acceso lo schermo',
      );
      expect(says(page, 'screen')).toBe(
        'Tieni acceso lo schermo Con una ricetta aperta non si spegne da solo. Vale per questo dispositivo.',
      );
      expect(control().getAttribute('aria-checked')).toBe('false');

      await press(page, '[data-automation=screen] [role=switch]');

      expect(control().getAttribute('aria-checked')).toBe('true');

      await press(page, '[data-automation=screen] [role=switch]');

      expect(control().getAttribute('aria-checked')).toBe('false');
    });

    it('Then a browser that cannot says so, and offers nothing', async () => {
      expect.assertions(2);
      takeScreenAway();

      const page = await open('default');

      expect(says(page, 'screen')).toBe('Tieni acceso lo schermo Questo browser non sa tenerlo acceso.');
      expect(page.element().querySelector('[data-automation=screen] [role=switch]')).toBeNull();
    });
  });

  describe('When the timers are to start on the iPhone too', () => {
    it('Then they do not at first; once they do there is a trial of them alone', async () => {
      expect.assertions(8);
      const page = await open('default');
      const control = (): HTMLElement => find(page.element(), '[data-automation=phone] [role=switch]');

      expect(textOf(find(page.element(), `#${control().getAttribute('aria-labelledby')}`))).toBe('Timer dell’iPhone');
      expect(describedBy(control())).toBe(
        'I timer dei passi partono lì: si vedono a telefono bloccato e nella Dynamic Island, e suonano da lì. Vale per ' +
          'questo dispositivo. A ogni avvio si apre Comandi Rapidi: torni qui con la freccia in alto a sinistra.',
      );
      expect(find(page.element(), '[data-automation=phone] a').getAttribute('href')).toBe(
        CONSTANTS.PHONE_TIMER.GUIDE_URL,
      );
      expect(control().getAttribute('aria-checked')).toBe('false');
      expect(page.element().querySelector('[data-automation=try-phone]')).toBeNull();

      await press(page, '[data-automation=phone] [role=switch]');

      expect(control().getAttribute('aria-checked')).toBe('true');

      await press(page, '[data-automation=try-phone]');

      expect(device.shortcuts()).toEqual([['Timer di Menu', 'Timer di Menu: 15 secondi']]);
      expect(
        page.http.match(({ url }) => url.startsWith('/api/alarms')),
        'the api has no part in it',
      ).toEqual([]);
    });

    it('Then anywhere else the page says where it can be done, and offers nothing', async () => {
      expect.assertions(2);
      takePhoneAway();

      const page = await open('default');

      expect(says(page, 'phone')).toBe('Timer dell’iPhone Si accende dall’iPhone.');
      expect(page.element().querySelector('[data-automation=phone] :is(button, a)')).toBeNull();
    });
  });

  describe('When the timers are to ring with the app closed', () => {
    it('Then the person allows the notifications, and sees it being done', async () => {
      expect.assertions(5);
      const page = await openWith('default', false);

      expect(textsOf(page, '[data-automation=allow]')).toEqual(['Attiva le notifiche']);

      await press(page, '[data-automation=allow]');

      expect(push.ask).toHaveBeenCalledOnce();
      expect(says(page, 'notifications')).toContain('Le sto attivando…');
      expect(document.activeElement).toBe(find(page.element(), '[data-automation=notifications]'));

      await giveKey(page);

      expect(says(page, 'notifications')).toContain('Attive su questo dispositivo');
    });

    it('Then where they are off it says how they come back', async () => {
      expect.assertions(1);

      expect(says(await open('denied'), 'notifications')).toContain(
        'Qui sono spente. Su iPhone ci vuole l’app sulla schermata Home; se c’è già, si riaccendono da Impostazioni → ' +
          'Notifiche → Menu.',
      );
    });

    it('Then an api that does not know this device is told again', async () => {
      expect.assertions(2);
      const page = await openWith('granted', false);
      await press(page, '[data-automation=try]');
      await lose(page, '/api/push/key');
      await answer(page, TRIAL_URL, { home: 'not_connected' });

      expect(says(page, 'notifications')).toContain('Non arrivo al server: per ora non ti raggiungono.');

      await press(page, '[data-automation=notifications] [data-automation=retry]');
      await giveKey(page);

      expect(says(page, 'notifications')).not.toContain('Non arrivo al server');
    });
  });

  describe('When Home Assistant is to have them', () => {
    it('Then the page says that it is asking, and then how it is connected', async () => {
      expect.assertions(4);
      const page = await open('default');

      expect(says(page, 'home')).toContain('Controllo se è collegato…');

      await answer(page, HOME_URL, { connected: false });

      expect(says(page, 'home')).toContain('Indirizzo del webhook');
      expect(find(page.element(), 'menu-home-connection a').getAttribute('href')).toBe(CONSTANTS.HOME_GUIDE_URL);
      expect(page.element().querySelector('[data-automation=trial]')).toBeNull();
    });

    it('Then the field says how the address is made, and when nobody answers from it', async () => {
      expect.assertions(4);
      const page = await openWith('default', false);
      const field = find(page.element(), 'input');

      expect(describedBy(field)).toBe('È fatto così: http://…:8123/api/webhook/…');
      expect(field.getAttribute('aria-invalid')).toBeNull();

      await connect(page, WEBHOOK);
      page.http.expectOne(HOME_URL).flush(null, { status: 400, statusText: 'Bad Request' });
      await page.settle();

      expect(describedBy(field)).toBe(`È fatto così: http://…:8123/api/webhook/… ${says(page, 'no-receipt')}`);
      expect(field.getAttribute('aria-invalid')).toBe('true');
    });

    it('Then an address it answers from connects it, and is not on the page any more', async () => {
      expect.assertions(5);
      const page = await openWith('default', false);

      await connect(page, `  ${WEBHOOK} `);

      expect(says(page, 'connect')).toBe('Collego…');

      const asked = await answer(page, HOME_URL, {});

      expect(asked).toEqual(['PUT', HOME_URL, { webhook: WEBHOOK }]);
      expect(says(page, 'connected')).toBe('Collegato');
      expect(page.element().querySelector('input')).toBeNull();
      expect(document.activeElement?.localName).toBe('menu-home-connection');
    });

    it('Then one it does not answer from stays there, to be corrected', async () => {
      expect.assertions(4);
      const page = await openWith('default', false);

      await connect(page, WEBHOOK);
      page.http.expectOne(HOME_URL).flush(null, { status: 400, statusText: 'Bad Request' });
      await page.settle();

      expect(says(page, 'no-receipt')).toBe(
        'Da questo indirizzo non mi risponde nessuno: controlla che sia giusto e che l’automazione sia accesa.',
      );
      expect((find(page.element(), 'input') as HTMLInputElement).value).toBe(WEBHOOK);
      expect(says(page, 'connect')).toBe('Collega');

      await connect(page, WEBHOOK);

      expect(says(page, 'no-receipt'), 'what was said goes with the next try').toBe('');
    });

    it('Then nothing is sent without an address, nor twice at once', async () => {
      expect.assertions(3);
      const page = await openWith('default', false);

      await press(page, '[data-automation=connect]');

      expect(document.activeElement).toBe(find(page.element(), 'input'));
      await expect(countAsked(page, HOME_URL)).resolves.toBe(0);

      await connect(page, WEBHOOK);
      await press(page, '[data-automation=connect]');

      await expect(countAsked(page, HOME_URL)).resolves.toBe(1);
    });

    it('Then it can be disconnected, and a network that is missing says that it was not', async () => {
      expect.assertions(4);
      const page = await openWith('default', true);

      await press(page, '[data-automation=disconnect]');
      await lose(page, HOME_URL);

      expect(says(page, 'home')).toContain('Non arrivo al server: qui non è cambiato niente.');
      expect(says(page, 'connected')).toBe('Collegato');

      await press(page, '[data-automation=disconnect]');

      await expect(answer(page, HOME_URL, {})).resolves.toEqual(['DELETE', HOME_URL, null]);
      expect(says(page, 'home')).toContain('Indirizzo del webhook');
    });

    it('Then one nobody could ask about says so, and is asked about again', async () => {
      expect.assertions(2);
      const page = await open('default');

      await lose(page, HOME_URL);

      expect(says(page, 'home')).toContain('Non arrivo al server: non so se è collegato.');

      await press(page, '[data-automation=retry]');
      await answer(page, HOME_URL, { connected: true });

      expect(says(page, 'connected')).toBe('Collegato');
    });

    it('Then it is asked about again when the app comes back in front, and not when it leaves', async () => {
      expect.assertions(2);
      const page = await openWith('default', false);

      hideApp(true);

      await expect(countAsked(page, HOME_URL)).resolves.toBe(0);

      hideApp(false);

      await expect(countAsked(page, HOME_URL)).resolves.toBe(1);
    });
  });

  describe('When the person tries them', () => {
    it.each<[string, NotificationPermission, HomeAnswer, string]>([
      ['Home Assistant', 'denied', 'taken', 'Partito: ce l’ha Home Assistant. Blocca il telefono e aspetta che suoni.'],
      ['the app', 'granted', 'not_connected', 'Partito: suona la notifica dell’app. Blocca il telefono e aspetta.'],
      [
        'the app in its place',
        'granted',
        'no_answer',
        'Home Assistant non risponde. Partito: suona la notifica dell’app. Blocca il telefono e aspetta.',
      ],
      [
        'nobody',
        'denied',
        'no_answer',
        'Home Assistant non risponde. Non suonerà niente: attiva le notifiche qui sopra.',
      ],
    ])('Then the page says that it is %s that rings', async (_ringer, permission, home, text) => {
      expect.assertions(5);
      const page = await openWith(permission, home !== 'not_connected');

      await press(page, '[data-automation=try]');
      if (permission === 'granted') await giveKey(page);

      expect(says(page, 'try')).toBe('Lo faccio partire…');

      const [method, , alarm] = await answer(page, TRIAL_URL, { home });

      expect([method, alarm]).toEqual(['PUT', CONSTANTS.ALARM.TRIAL]);
      expect(says(page, 'trial-answer')).toBe(text);
      expect(says(page, 'try')).toBe('Fai partire la prova');

      await press(page, '[data-automation=try]');

      expect(says(page, 'trial-answer'), 'another one, not started yet').toBe('');
    });

    it('Then one that does not get through says so, and is tried again', async () => {
      expect.assertions(4);
      const page = await openWith('denied', true);

      await press(page, '[data-automation=try]');
      await press(page, '[data-automation=try]');
      await lose(page, TRIAL_URL);

      expect(says(page, 'trial')).toContain('Non arrivo al server: la prova non è partita.');
      expect(says(page, 'trial-answer')).toBe('');

      await press(page, '[data-automation=trial] [data-automation=retry]');
      await answer(page, TRIAL_URL, {});
      const [method] = await answer(page, TRIAL_URL, { home: 'taken' });

      expect(method, 'after the one that may have got there is taken away').toBe('PUT');

      expect(says(page, 'trial')).not.toContain('Non arrivo al server');
    });
  });

  /**
   * Writes the address of a webhook, and sends it.
   *
   * @param page - the page.
   * @param address - the address.
   */
  async function connect(page: OpenPage, address: string): Promise<void> {
    (find(page.element(), 'input') as HTMLInputElement).value = address;
    await press(page, '[data-automation=connect]');
  }
});
