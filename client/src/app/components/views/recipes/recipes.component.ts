import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Ricette: the recipe book. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'menu-recipes',
  templateUrl: './recipes.component.html',
})
export class RecipesComponent {}
