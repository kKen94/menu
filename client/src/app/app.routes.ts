import type { Routes } from '@angular/router';
import { CONSTANTS } from '@constants';
import { hasDay } from '@helpers';

/**
 * The pages, each loaded the first time it opens. The paths are in Italian, like everything the person reads; any other
 * path, the bare address included, opens Oggi.
 */
export const APP_ROUTES: Routes = [
  {
    path: 'oggi',
    title: 'Oggi · Menu',
    loadComponent: () => import('./components/views/today/today.component').then(m => m.TodayComponent),
  },
  {
    path: 'settimana',
    title: 'Settimana · Menu',
    loadComponent: () => import('./components/views/week/week.component').then(m => m.WeekComponent),
  },
  ...CONSTANTS.MEALS.map(meal => ({
    path: `settimana/:day/${CONSTANTS.MEAL_WORDS[meal].path}`,
    title: `${CONSTANTS.MEAL_WORDS[meal].label} · Menu`,
    data: { meal },
    canMatch: [hasDay],
    loadComponent: () => import('./components/views/meal/meal.component').then(m => m.MealComponent),
  })),
  {
    path: 'spesa',
    title: 'Spesa · Menu',
    loadComponent: () => import('./components/views/shopping/shopping.component').then(m => m.ShoppingComponent),
  },
  {
    path: 'ricette',
    title: 'Ricette · Menu',
    loadComponent: () => import('./components/views/recipes/recipes.component').then(m => m.RecipesComponent),
  },
  {
    path: 'ricette/:id',
    title: 'Ricetta · Menu',
    loadComponent: () => import('./components/views/recipe/recipe.component').then(m => m.RecipeComponent),
  },
  {
    path: 'impostazioni',
    title: 'Impostazioni · Menu',
    loadComponent: () => import('./components/views/settings/settings.component').then(m => m.SettingsComponent),
  },
  { path: '**', redirectTo: 'oggi' },
];
