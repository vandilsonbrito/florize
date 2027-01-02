import type { BrandColor } from '../../../lib/brand-colors';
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
  brandColor: BrandColor;
  /** `null` without a logo, as `logoUrl`. */
  logoPhotoId: string | null;
  logoUrl: string | null;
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
    brandColor: settings.brandColor,
  };
}

/** What `PUT /store/settings` takes. The rules of the fields are only in the api. */
export function readFormValues(form: HTMLFormElement): Record<string, unknown> {
  const values = Object.fromEntries(new FormData(form));
  // A text that is not a number becomes 0, which the api refuses as out of range.
  return {
    ...values,
    maxAdvanceDays: Number(values.maxAdvanceDays) || 0,
    // Empty is without a logo.
    logoPhotoId: values.logoPhotoId || null,
  };
}

/** Shows what was saved, except in a field that the person changed after it was `sent`. */
export function fillForm(form: HTMLFormElement, settings: StoreSettings, sent: FormData): void {
  for (const [name, value] of Object.entries(toFieldValues(settings))) {
    // A group of radios, as the colours, also has one `value`.
    const field = form.elements.namedItem(name) as HTMLInputElement | RadioNodeList;
    if (field.value === sent.get(name)) field.value = value;
  }
}
