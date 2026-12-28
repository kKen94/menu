import { DOCUMENT, Injectable, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { catchError, defer, filter, firstValueFrom, fromEvent, map, merge, of, timer } from 'rxjs';
import { CONSTANTS } from '@constants';
import { API_RELEASE, HOLDS, PAGE_RELEASE, RESTART, sectionOf, startAgain } from '@helpers';

/**
 * Keeps the app on the release the api runs (ADR 0023). The page carries the one it was built as, and every answer of the
 * api its own: when the two differ, the app downloads the other one and starts again by itself. A phone gives back an app
 * it kept in memory without loading anything, and one that opens does it from its own copy (ADR 0027): neither would see
 * the new one.
 *
 * It starts again where it goes unnoticed: when the person comes back, before they touch anything, on the same page and at
 * the same height; or when they go to another section, which opens from its top anyway. Going back does not count: a list
 * is at the point where it was left. And never while something would be lost, as `holdAppWhile` says, nor before the api
 * has answered: without a network the page on hand would come back empty.
 */
@Injectable({ providedIn: 'root' })
export class ReleaseService {
  private readonly document = inject(DOCUMENT);
  private readonly holds = inject(HOLDS);
  private readonly ours = inject(PAGE_RELEASE);
  private readonly router = inject(Router);
  private readonly theirs = inject(API_RELEASE);
  private readonly updates = inject(SwUpdate);
  /** The other release, while it is being downloaded. */
  private coming?: string;
  /** The same, once it is on the phone. */
  private ready?: string;
  /** The one it has started again for: when it did not come, it is tried again only once the person is back. */
  private tried = inject(RESTART)?.release;
  /** The section that is open. */
  private section?: string;
  /** Whether the person has done something since the app opened, or since they came back to it. */
  private isInUse = false;

  constructor() {
    effect(() => {
      this.theirs();
      untracked(() => this.look());
    });
    merge(...CONSTANTS.RESTART.USE_EVENTS.map(type => fromEvent(this.document, type, { capture: true, passive: true })))
      .pipe(takeUntilDestroyed())
      .subscribe(() => (this.isInUse = true));
    fromEvent(this.document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.comeBack());
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationEnd) this.arrive(sectionOf(event.urlAfterRedirects));
    });
  }

  /** Has the release the api runs come to the phone, when it is another one. */
  private look(): void {
    const theirs = this.theirs();
    if (this.ours && theirs && theirs !== this.ours) void this.prepare(theirs);
  }

  /**
   * Brings another release to the phone, unless it is there already or on its way, and starts the app again on it when
   * nobody has touched the page. One that does not come leaves the page as it is, and is looked for again when the
   * person comes back, or goes to another section.
   *
   * @param release - the release.
   */
  private async prepare(release: string): Promise<void> {
    if (this.coming === release) return;
    if (this.ready !== release) {
      this.coming = release;
      const isHere = await this.download();
      this.coming = undefined;
      if (!isHere) return;
      this.ready = release;
    }
    if (!this.isInUse) this.renew(this.document.defaultView!.scrollY);
  }

  /**
   * Downloads the release the server runs, while the page is still there.
   *
   * @returns whether the next page is of that release: it has come down now, it had already, or there is no service
   *   worker and every page comes from the server. Not when it is late or broke half way: the page would open as it is.
   */
  private download(): Promise<boolean> {
    if (!this.updates.isEnabled) return Promise.resolve(true);
    const hasCome = defer(() => this.updates.checkForUpdate()).pipe(catchError(() => of(false)));
    // The service worker says so before it answers that nothing has come.
    const wasThere = this.updates.versionUpdates.pipe(
      filter(({ type }) => type === 'NO_NEW_VERSION_DETECTED'),
      map(() => true),
    );
    const isLate = timer(CONSTANTS.RESTART.DOWNLOAD_TIMEOUT_MS).pipe(map(() => false));
    return firstValueFrom(merge(wasThere, isLate, hasCome));
  }

  /**
   * The app comes into view, or leaves it: nobody has touched it yet, and a release that did not come is tried again. The
   * page asks the api for what may have changed: its answer says which release it runs now, and that there is a network.
   */
  private comeBack(): void {
    this.isInUse = false;
    this.tried = undefined;
    this.theirs.set(undefined);
  }

  /**
   * The person arrives at a page.
   *
   * @param section - the section it is; nothing for a page inside one, such as a recipe.
   */
  private arrive(section: string | undefined): void {
    const isAnother = section !== undefined && section !== this.section;
    this.section = section;
    if (!isAnother || this.router.currentNavigation()?.trigger !== 'imperative') return;
    if (this.ready === this.theirs()) this.renew(0);
    else this.look();
  }

  /**
   * Starts the app again on the release of the api, when that one is here and nothing would be lost.
   *
   * @param top - how far down the page is to be afterwards, in pixels.
   */
  private renew(top: number): void {
    const { ready: release } = this;
    if (release === undefined || release !== this.theirs() || release === this.tried || this.isHeld()) return;
    startAgain(this.document.defaultView!, { release, top });
  }

  /**
   * @returns whether something would be lost: a field is being written in, a fold is open, or somebody holds the app. Or
   * whether the app is out of view, where a phone may stop it half way.
   */
  private isHeld(): boolean {
    const { activeElement, hidden } = this.document;
    const isWriting = activeElement?.matches('input, textarea') ?? false;
    const isOpen = this.document.querySelector('details[open]') !== null;
    return hidden || isWriting || isOpen || [...this.holds].some(isGoing => isGoing());
  }
}
