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
