import { type Type, provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

/**
 * Renders a component by itself.
 *
 * @param component - the component.
 * @param inputs - its inputs.
 * @returns its fixture, already drawn.
 */
export function render<T>(component: Type<T>, inputs: Record<string, unknown>): ComponentFixture<T> {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
  const fixture = TestBed.createComponent(component);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return fixture;
}

/**
 * Finds an element, which has to be there.
 *
 * @param root - where to look.
 * @param selector - the element's selector.
 * @returns the element.
 * @throws Error naming the selector when nothing matches it.
 */
export function find(root: Element, selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Nothing matches '${selector}'.`);
  return element;
}

/**
 * Reads the text a person sees, on one line: the pieces the page shows apart are read apart.
 *
 * @param root - where to read; nothing reads as an empty text.
 * @returns the text.
 */
export function textOf(root: Element | null | undefined): string {
  if (!root) return '';
  const pieces: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) pieces.push(walker.currentNode.textContent ?? '');
  return pieces.join(' ').replaceAll(/\s+/g, ' ').trim();
}

/**
 * Reads what a screen reader adds of an element, after its name.
 *
 * @param element - the element, which its description points to.
 * @returns the texts that describe it, in the order it gives them.
 * @throws Error when one of them is not in the page.
 */
export function describedBy(element: HTMLElement): string {
  const ids = element.getAttribute('aria-describedby')?.split(' ') ?? [];
  return ids.map(id => textOf(find(element.ownerDocument.documentElement, `#${id}`))).join(' ');
}
