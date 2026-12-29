import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { PhoneTimerService } from '@services';
import { type FakePhone, takePhoneAway, useFakePhone } from '../support/fake-phone';

describe('Given the timers of the iPhone', () => {
  let device: FakePhone;
  let phone: PhoneTimerService;

  /** Opens the app, as if for the first time: nothing is left of it but what the browser kept. */
  const openApp = (): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), device.provider] });
    phone = TestBed.inject(PhoneTimerService);
  };

  beforeEach(() => {
    localStorage.clear();
    device = useFakePhone();
    openApp();
  });

  afterEach(() => {
    takePhoneAway();
  });

  it('Then they are off until the person turns them on, and the browser remembers it', () => {
    expect.assertions(4);
    expect(phone.canStart).toBe(true);
    expect(phone.isOn()).toBe(false);

    phone.turn(true);

    expect(phone.isOn()).toBe(true);

    openApp();

    expect(phone.isOn()).toBe(true);
  });

  it('Then turned off they are off the next time too', () => {
    expect.assertions(2);
    phone.turn(true);

    phone.turn(false);
    openApp();

    expect(phone.isOn()).toBe(false);
    expect(localStorage.getItem(CONSTANTS.PHONE_TIMER.STORAGE_KEY)).toBeNull();
  });

  it('Then one starts through the shortcut, which is given its seconds', () => {
    expect.assertions(1);

    phone.start(480);

    expect(device.shortcuts()).toEqual([['Timer di Menu', 'Timer di Menu: 480 secondi']]);
  });

  it('Then where there is no iPhone they are off, whatever the browser kept', () => {
    expect.assertions(2);
    phone.turn(true);
    takePhoneAway();

    openApp();

    expect(phone.canStart).toBe(false);
    expect(phone.isOn()).toBe(false);
  });

  it('Then a browser that refuses its storage keeps the choice until the app closes', () => {
    expect.assertions(2);
    const refuse = (): never => {
      throw new DOMException('The storage is off.', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    openApp();

    expect(phone.isOn()).toBe(false);

    phone.turn(true);

    expect(phone.isOn()).toBe(true);
  });
});
