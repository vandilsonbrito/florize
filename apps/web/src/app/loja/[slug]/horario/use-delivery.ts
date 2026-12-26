import type { Address } from '../../../../lib/time-choice';
import { useAnswer } from '../../../../lib/use-answer';

/** What `GET /stores/{slug}/delivery` answers. */
export type DeliveryAnswer = { isServed: true; feeCents: number } | { isServed: false };

const CEP_LENGTH = 8;

/**
 * The fee and the address of a CEP, once it has its 8 numbers. They are asked apart, so that the
 * fee never waits for the address.
 */
export function useDelivery(slug: string, cep: string) {
  const urlOf = (resource: string) =>
    cep.length === CEP_LENGTH ? `/api/v1/stores/${slug}/${resource}?cep=${cep}` : null;
  const fee = useAnswer<DeliveryAnswer>(urlOf('delivery'));
  const address = useAnswer<{ address: Address | null }>(urlOf('address'));

  return {
    answer: fee.data,
    address: address.data?.address ?? null,
    hasFailed: fee.hasFailed,
    isGone: fee.isGone,
    retry() {
      fee.retry();
      address.retry();
    },
  };
}

export type Delivery = ReturnType<typeof useDelivery>;
