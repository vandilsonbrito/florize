const CONTROLS = 'a[href], :is(button, input, select, textarea):not(:disabled)';

/**
 * Makes the Tab key go around the controls of the dialog. With the dialog of the browser alone, the
 * focus leaves the page at each turn.
 */
export function moveFocusInside(dialog: HTMLElement, event: KeyboardEvent): void {
  if (event.key !== 'Tab') return;
  event.preventDefault();

  const controls = [...dialog.querySelectorAll<HTMLElement>(CONTROLS)];
  const current = controls.findIndex((control) => control === document.activeElement);
  const next = (current + 1) % controls.length;
  // `at` counts from the end when the number is negative.
  const previous = Math.max(current, 0) - 1;
  controls.at(event.shiftKey ? previous : next)?.focus();
}
