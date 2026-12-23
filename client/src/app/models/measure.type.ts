import type { Unit } from './unit.type';

/** The units a scale and a jug measure: a recipe gives them in numbers, and never in fractions. */
export type Measure = Extract<Unit, 'g' | 'ml'>;
