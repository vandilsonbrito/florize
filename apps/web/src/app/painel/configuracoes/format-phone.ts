/** The api keeps only the digits: the area code and a number of 8 or 9. */
export function formatPhone(phone: string | null): string {
  return phone?.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') ?? '';
}
