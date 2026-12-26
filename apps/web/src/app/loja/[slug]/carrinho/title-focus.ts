// Kept in memory only: it is about the next screen of this tab.
let isWaiting = false;

/** For who is leaving to the cart and taking away what had the focus. */
export function askTitleFocus(): void {
  isWaiting = true;
}

/** Answers once for each time it was asked. */
export function takeTitleFocus(): boolean {
  const was = isWaiting;
  isWaiting = false;
  return was;
}
