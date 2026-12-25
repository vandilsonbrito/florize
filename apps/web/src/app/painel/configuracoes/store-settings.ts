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
