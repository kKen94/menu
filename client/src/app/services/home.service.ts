import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { HomeController } from '@api';
import { CONSTANTS } from '@constants';
import { homeAnswerOf, loadProblemOf, loaderOf } from '@helpers';
import { ApiError, type HomeAnswer, type HomeProblem, type LoadProblem } from '@models';

/**
 * Home Assistant, which can show the timers on the phone and ring when they end (C3, ADR 0024): whether it is connected,
 * and what it made of the last timer.
 */
@Injectable({ providedIn: 'root' })
export class HomeService {
  private readonly api = inject(HomeController);
  private readonly document = inject(DOCUMENT);
  private readonly loader = loaderOf(() => this.api.read());
  private readonly last = signal(this.saved());
  private readonly options = { timeout: CONSTANTS.ALARM.TIMEOUT_MS };

  /** Whether it is connected, as the api says; nothing is known until somebody asks. */
  readonly home = this.loader.state;
  /** What it made of the last timer. The browser keeps it: a timer goes on when the app closes. */
  readonly answer = this.last.asReadonly();

  /** Asks the api whether it is connected. */
  refresh(): void {
    this.loader.ask({});
  }

  /**
   * Connects it, which takes some seconds: the api waits for its receipt.
   *
   * @param webhook - the address of its webhook.
   * @returns why it is not connected, or nothing when it is.
   */
  async connect(webhook: string): Promise<HomeProblem | undefined> {
    try {
      await firstValueFrom(this.api.connect({ webhook }, this.options));
      this.loader.take({}, { connected: true });
      // The timers going already ring there too.
      this.hear('taken');
      return undefined;
    } catch (error) {
      return error instanceof ApiError && error.code === 400 ? 'no_receipt' : loadProblemOf(error);
    }
  }

  /**
   * Disconnects it.
   *
   * @returns why it is still connected, or nothing when it is not.
   */
  async disconnect(): Promise<LoadProblem | undefined> {
    try {
      await firstValueFrom(this.api.disconnect(this.options));
      this.loader.take({}, { connected: false });
      this.hear('not_connected');
      return undefined;
    } catch (error) {
      return loadProblemOf(error);
    }
  }

  /**
   * Remembers what it made of a timer.
   *
   * @param answer - what the api says of it.
   */
  hear(answer: HomeAnswer): void {
    this.last.set(answer);
    try {
      this.document.defaultView?.localStorage.setItem(CONSTANTS.HOME_STORAGE_KEY, answer);
    } catch {
      // The browser refused its storage: it holds until the app closes.
    }
  }

  /**
   * Reads what the browser kept.
   *
   * @returns what it made of the last timer; as if it were not there when the browser refuses its storage.
   */
  private saved(): HomeAnswer {
    try {
      return homeAnswerOf(this.document.defaultView?.localStorage.getItem(CONSTANTS.HOME_STORAGE_KEY) ?? null);
    } catch {
      return 'not_connected';
    }
  }
}
