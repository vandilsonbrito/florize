/** The same address, however it was typed. The database refuses any other form. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
