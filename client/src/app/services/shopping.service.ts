import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { type Observable, firstValueFrom } from 'rxjs';
import { ShoppingController, type ShoppingListDto } from '@api';
import { CONSTANTS } from '@constants';
import { holdAppWhile, keptShoppingOf, loadProblemOf, shoppingItemsOf, unsentAfter } from '@helpers';
import { ApiError, type KeptShopping, type LoadProblem, type RecipeServings, type ShoppingStatus } from '@models';

/**
 * The shopping list (ADR 0018). The browser keeps the last one that arrived and the ticks the api does not know yet: in a
 * shop without a network the list is there, and no tick is lost. They go out before the next request, whichever it is.
 *
 * Each request waits for the one before. Every answer is the whole list, so the last to arrive has to be the last asked.
 */
@Injectable({ providedIn: 'root' })
export class ShoppingService {
  private readonly api = inject(ShoppingController);
  private readonly document = inject(DOCUMENT);
  private readonly options = { timeout: CONSTANTS.SHOPPING_TIMEOUT_MS };
  private readonly kept = signal(this.saved());
  private readonly asked = signal(0);
  private readonly failure = signal<LoadProblem | undefined>(undefined);
  /** The end of the last request asked for: it never fails. */
  private last: Promise<unknown> = Promise.resolve();
  /** What the app is to ask by itself and still waits its turn: once is enough, however slow the network is. */
  private readonly waiting = new Set<'list' | 'ticks'>();
  /** How many changes the person has asked for are still to get through: only the ticks are in the browser too. */
  private changing = 0;

  /** The lines, each as the person left it; nothing until the list is known. */
  readonly items = computed(() => shoppingItemsOf(this.kept()));
  /** Whether an answer is on its way. */
  readonly loading = computed(() => this.asked() > 0);
  /** Why the list did not come up to date, or the ticks did not go out; nothing once they do. */
  readonly problem = this.failure.asReadonly();

  constructor() {
    holdAppWhile(() => this.changing > 0);
  }

  /** Brings the list up to date. */
  refresh(): void {
    void this.askByItself('list', () => this.api.list(this.options));
  }

  /**
   * Says what some lines wait for now. It shows at once, and goes out as soon as it can.
   *
   * @param ids - the ids of the lines.
   * @param status - what they wait for.
   */
  setStatus(ids: readonly number[], status: ShoppingStatus): void {
    const { items, unsent } = this.kept();
    this.keep({ items, unsent: { ...unsent, ...Object.fromEntries(ids.map(id => [id, status])) } });
    void this.askByItself('ticks');
  }

  /**
   * Adds something to buy, for no recipe.
   *
   * @param name - what to buy.
   * @returns why it did not get through, or nothing when it did.
   */
  add(name: string): Promise<LoadProblem | undefined> {
    return this.change(() => this.api.addItem({ name }, this.options));
  }

  /**
   * Puts the ingredients of a recipe in the list, in place of the ones already there for it.
   *
   * @param id - the recipe's id.
   * @param servings - how many servings to buy for.
   * @returns why it did not get through, or nothing when it did.
   */
  addRecipe(id: string, servings: number): Promise<LoadProblem | undefined> {
    return this.change(() => this.api.putRecipe(id, { servings }, this.options));
  }

  /**
   * Puts the ingredients of some recipes in the list, each in place of the ones already there for it: all or none.
   *
   * @param recipes - the recipes, each once, with the servings to buy for.
   * @returns why it did not get through, or nothing when it did.
   */
  addRecipes(recipes: readonly RecipeServings[]): Promise<LoadProblem | undefined> {
    return this.change(() => this.api.putRecipes({ recipes: [...recipes] }, this.options));
  }

  /**
   * Takes out what is there for a recipe.
   *
   * @param id - the recipe's id.
   * @returns why it did not get through, or nothing when it did.
   */
  removeRecipe(id: string): Promise<LoadProblem | undefined> {
    return this.change(() => this.api.removeRecipe(id, this.options));
  }

  /**
   * Takes out what is taken, once the shopping is done.
   *
   * @returns why it did not get through, or nothing when it did.
   */
  removeTaken(): Promise<LoadProblem | undefined> {
    return this.change(() => this.api.removeTaken(this.options));
  }

  /**
   * Makes a change the person has asked for: the app does not start again before it gets through, or fails.
   *
   * @param request - makes the request.
   * @returns why it did not get through, or nothing when it did.
   */
  private async change(request: () => Observable<ShoppingListDto>): Promise<LoadProblem | undefined> {
    this.changing += 1;
    const problem = await this.ask(request);
    this.changing -= 1;
    return problem;
  }

  /**
   * Makes a request nobody waits for, unless one like it still waits its turn: that one does. When it does not get
   * through, the page says why, until one does.
   *
   * @param what - what it is for.
   * @param request - makes the request; left out when there are only the ticks to send.
   */
  private async askByItself(what: 'list' | 'ticks', request?: () => Observable<ShoppingListDto>): Promise<void> {
    if (this.waiting.has(what)) return;
    this.waiting.add(what);
    void this.last.then(() => this.waiting.delete(what));
    const problem = await this.ask(request);
    if (problem) this.failure.set(problem);
  }

  /**
   * Makes a request once the ones before have ended, after sending the ticks the api does not know yet.
   *
   * @param request - makes the request; left out when there are only the ticks to send.
   * @returns why it did not get through, or nothing when it did.
   */
  private ask(request?: () => Observable<ShoppingListDto>): Promise<LoadProblem | undefined> {
    this.asked.update(count => count + 1);
    const answer = this.last.then(async () => {
      try {
        await this.sendTicks();
        if (request) await this.receive(request());
        this.failure.set(undefined);
        return undefined;
      } catch (error) {
        return loadProblemOf(error);
      } finally {
        this.asked.update(count => count - 1);
      }
    });
    this.last = answer;
    return answer;
  }

  /** Sends the ticks the api does not know yet, if there are any. */
  private async sendTicks(): Promise<void> {
    const { unsent } = this.kept();
    const items = Object.entries(unsent).map(([id, status]) => ({ id: Number(id), status }));
    if (items.length === 0) return;
    try {
      await this.receive(this.api.setStatuses({ items }, this.options), unsent);
    } catch (error) {
      // Refused once, they would be every time, and no other request would ever leave.
      if (error instanceof ApiError && error.code === 400) this.forget(unsent);
      throw error;
    }
  }

  /**
   * Takes the list from an answer.
   *
   * @param answer - the answer, still to come.
   * @param sent - the ticks it answers, which the api knows from now on.
   */
  private async receive(answer: Observable<ShoppingListDto>, sent: KeptShopping['unsent'] = {}): Promise<void> {
    const { items } = await firstValueFrom(answer);
    this.keep({ items, unsent: unsentAfter(this.kept().unsent, sent) });
  }

  /**
   * Forgets some ticks.
   *
   * @param ticks - the ticks; the ones the person changed meanwhile stay.
   */
  private forget(ticks: KeptShopping['unsent']): void {
    const { items, unsent } = this.kept();
    this.keep({ items, unsent: unsentAfter(unsent, ticks) });
  }

  /**
   * Keeps the list, and has the browser keep it.
   *
   * @param kept - the list, with the ticks still to send.
   */
  private keep(kept: KeptShopping): void {
    this.kept.set(kept);
    try {
      this.document.defaultView?.localStorage.setItem(CONSTANTS.SHOPPING_STORAGE_KEY, JSON.stringify(kept));
    } catch {
      // The browser refused its storage: it holds until the app closes.
    }
  }

  /**
   * Reads what the browser kept.
   *
   * @returns the list, with the ticks still to send; nothing when the browser refuses its storage.
   */
  private saved(): KeptShopping {
    try {
      return keptShoppingOf(this.document.defaultView?.localStorage.getItem(CONSTANTS.SHOPPING_STORAGE_KEY) ?? null);
    } catch {
      return { unsent: {} };
    }
  }
}
