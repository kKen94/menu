import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { CONSTANTS } from '@constants';
import { CLOCK, cookingsOf, recentCookingsOf } from '@helpers';
import type { Cooking } from '@models';

/**
 * How far the cooking of each recipe is: the servings chosen and the steps done. The browser keeps it for some hours,
 * because a phone closes the app when another one takes its place, and the cooking goes on.
 */
@Injectable({ providedIn: 'root' })
export class CookingService {
  private readonly document = inject(DOCUMENT);
  private readonly now = inject(CLOCK);
  private readonly cookings = signal(recentCookingsOf(this.saved(), this.now()));

  /**
   * How far a recipe is.
   *
   * @param id - the recipe's id.
   * @returns the servings chosen, when they were, and the steps done.
   */
  of(id: string): Omit<Cooking, 'at'> {
    return this.cookings()[id] ?? { done: [] };
  }

  /** Forgets the recipes nobody has touched for hours, such as yesterday's in a page left open. */
  forgetOld(): void {
    this.cookings.update(cookings => recentCookingsOf(cookings, this.now()));
  }

  /**
   * Chooses the servings of a recipe.
   *
   * @param id - the recipe's id.
   * @param servings - how many; fewer or more than there can be change nothing.
   */
  setServings(id: string, servings: number): void {
    if (servings < CONSTANTS.SERVINGS.MIN || servings > CONSTANTS.SERVINGS.MAX) return;
    this.change(id, { servings });
  }

  /**
   * Marks a step as done, or as still to do when it was done.
   *
   * @param id - the recipe's id.
   * @param step - the step's number, from 1.
   */
  toggleStep(id: string, step: number): void {
    const { done } = this.of(id);
    this.change(id, { done: done.includes(step) ? done.filter(number => number !== step) : [...done, step] });
  }

  /**
   * Marks every step of a recipe as still to do.
   *
   * @param id - the recipe's id.
   */
  restart(id: string): void {
    this.change(id, { done: [] });
  }

  /**
   * Changes how far a recipe is, and has the browser keep it.
   *
   * @param id - the recipe's id.
   * @param change - what changes.
   */
  private change(id: string, change: Partial<Cooking>): void {
    this.cookings.update(cookings => ({
      ...cookings,
      [id]: { ...this.of(id), ...change, at: this.now().getTime() },
    }));
    try {
      const saved = JSON.stringify(this.cookings());
      this.document.defaultView?.localStorage.setItem(CONSTANTS.COOKING_STORAGE_KEY, saved);
    } catch {
      // The browser refused its storage: it holds until the app closes.
    }
  }

  /**
   * Reads what the browser kept.
   *
   * @returns how far each recipe was; nothing when the browser refuses its storage.
   */
  private saved(): Readonly<Record<string, Cooking>> {
    try {
      return cookingsOf(this.document.defaultView?.localStorage.getItem(CONSTANTS.COOKING_STORAGE_KEY) ?? null);
    } catch {
      return {};
    }
  }
}
