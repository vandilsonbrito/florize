import { apiFetch } from '../../../../../../lib/api-fetch';
import { isLinkToken } from '../../../../../../lib/link-token';
import type { Payment } from './use-payment';

/** `null` for a link that does not exist. The token never goes into an error. */
export async function readPayment(token: string): Promise<Payment | null> {
  if (!isLinkToken(token)) return null;

  const response = await apiFetch(`/api/v1/order-links/${token}/payment`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The api answered ${response.status} for a payment`);
  return (await response.json()) as Payment;
}
