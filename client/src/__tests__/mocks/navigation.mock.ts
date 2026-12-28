import { NavigationEnd } from '@angular/router';

/** What the router says once the page of the recipes has opened. */
export const ARRIVED = new NavigationEnd(1, '/ricette', '/ricette');
