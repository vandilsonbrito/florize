import { formatPhone } from './format-phone';

/** What `GET` and `PUT /store/settings` answer. */
export interface StoreSettings {
  name: string;
  slug: string;
  /** Only the digits. */
  phone: string | null;
  pickupAddress: string | null;
  timezone: string;
  maxAdvanceDays: number;
  isPublished: boolean;
}

/** The text of each field, by its name, which is its name in the api. */
export function toFieldValues(settings: StoreSettings) {
  return {
    name: settings.name,
    slug: settings.slug,
    phone: formatPhone(settings.phone),
    pickupAddress: settings.pickupAddress ?? '',
    timezone: settings.timezone,
    maxAdvanceDays: String(settings.maxAdvanceDays),
  };
}

/** What `PUT /store/settings` takes. The rules of the fields are only in the api. */
export function readFormValues(form: HTMLFormElement): Record<string, unknown> {
  const values = Object.fromEntries(new FormData(form));
  // A text that is not a number becomes 0, which the api refuses as out of range.
  return { ...values, maxAdvanceDays: Number(values.maxAdvanceDays) || 0 };
}

/** Shows what was saved, except in a field that the person changed after it was `sent`. */
export function fillForm(form: HTMLFormElement, settings: StoreSettings, sent: FormData): void {
  for (const [name, value] of Object.entries(toFieldValues(settings))) {
    const field = form.elements.namedItem(name) as HTMLInputElement;
    if (field.value === sent.get(name)) field.value = value;
  }
}
