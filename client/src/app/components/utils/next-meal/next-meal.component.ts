import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TodayMeal } from '@models';
import { ShoppingService } from '@services';
import { IconComponent } from '../icon/icon.component';

/** The meal to cook next: what it is, with the ways to start cooking, and what the shopping for it still lacks. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid' },
  imports: [IconComponent, RouterLink],
  selector: 'menu-next-meal',
  templateUrl: './next-meal.component.html',
})
export class NextMealComponent {
  /** The meal, which has something planned. */
  readonly meal = input.required<TodayMeal>();

  private readonly shopping = inject(ShoppingService);

  /** How many things of its recipes the shopping list still has to buy. */
  protected readonly missing = computed(() => {
    const ids = this.meal().dishes.map(({ id }) => id);
    const items = this.shopping.items() ?? [];
    return items.filter(({ recipe, status }) => recipe && ids.includes(recipe.id) && status === 'to_buy').length;
  });
  /** Its facts, one by one. */
  protected readonly facts = computed(() => [...this.meal().facts.split(' · '), `Per ${this.meal().servings}`]);

  constructor() {
    this.shopping.refresh();
  }
}
