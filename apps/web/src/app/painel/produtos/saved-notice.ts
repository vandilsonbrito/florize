// What the form leaves for the list to say. It lasts while the page is open, and is said once.
let notice: string | undefined;

export function keepNotice(message: string): void {
  notice = message;
}

export function takeNotice(): string | undefined {
  const message = notice;
  notice = undefined;
  return message;
}

// The control that the person used on the form is gone on the list.
let isTitleWaiting = false;

/** Until the person does something else: the list can give way to its skeleton and come back. */
export function askForTitleFocus(): void {
  isTitleWaiting = true;
  for (const type of ['keydown', 'pointerdown']) {
    window.addEventListener(type, () => (isTitleWaiting = false), { once: true, capture: true });
  }
}

export function isTitleFocusWaiting(): boolean {
  return isTitleWaiting;
}
