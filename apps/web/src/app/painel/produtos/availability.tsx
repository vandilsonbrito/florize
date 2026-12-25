'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from 'react';
import { Alert } from '../../../components/alert/alert';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { TITLE_ID } from './list-title';
import type { ProductItem } from './products';

type Product = Pick<ProductItem, 'id' | 'name' | 'isAvailable'>;

const AvailabilityContext = createContext<{
  isOn(product: Product): boolean;
  change(product: Product, isAvailable: boolean): void;
} | null>(null);

/** The switches of the list and the counts above it show the same thing, before the api answers. */
export function useAvailability() {
  return useContext(AvailabilityContext)!;
}

export function AvailabilityProvider({
  address,
  children,
}: {
  /** The address of the list. A refusal belongs to the one where it happened. */
  address: string;
  children: ReactNode;
}) {
  const { asked, refusal, change } = useChanges(address);
  const isOn = ({ id, isAvailable }: Product) => asked.get(id) ?? isAvailable;

  return (
    <AvailabilityContext value={{ isOn, change }}>
      {refusal?.address === address && (
        <Alert tone="error" title={`A mudança em ${refusal.name} não foi salva`}>
          {getFailureMessage(refusal.failure, 'mudar o produto')}
        </Alert>
      )}
      {children}
    </AvailabilityContext>
  );
}

function useChanges(address: string) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  // What the person asked for, until the list brings it.
  const [asked, setAsked] = useState(new Map<string, boolean>());
  const [refusal, setRefusal] = useState<{ address: string; name: string; failure: ApiFailure }>();
  // The last thing asked for each product that has a change on the way.
  const sending = useRef(new Map<string, boolean>());

  const show = (id: string, value?: boolean) =>
    setAsked((current) => {
      const next = new Map(current);
      if (value === undefined) next.delete(id);
      else next.set(id, value);
      return next;
    });

  function change(product: Product, isAvailable: boolean): void {
    setRefusal(undefined);
    show(product.id, isAvailable);
    const isSending = sending.current.has(product.id);
    sending.current.set(product.id, isAvailable);
    // One at a time for each product: two on the way could arrive in the other order.
    if (!isSending) void send(product, !isAvailable);
  }

  async function send({ id, name }: Product, before: boolean): Promise<void> {
    let saved = before;
    let failure: ApiFailure | null = null;
    while (!failure && sending.current.get(id) !== saved) {
      const isAvailable = sending.current.get(id)!;
      failure = await sendToApi('PUT', `/api/v1/products/${id}/availability`, { isAvailable });
      if (!failure) saved = isAvailable;
    }
    sending.current.delete(id);
    if (failure) setRefusal({ address, name, failure });

    // With nothing saved, and no news from others, the list on the screen is still right. Reading it
    // again with the api down would replace the page, and the message with it.
    if (saved === before && failure && failure.code !== 'PRODUCT_ARCHIVED') return show(id);
    show(id, saved);
    // The row is about to leave, with the switch that had the focus.
    if (failure?.code === 'PRODUCT_ARCHIVED') document.getElementById(TITLE_ID)?.focus();
    startRefresh(() => {
      router.refresh();
      show(id);
    });
  }

  return { asked, refusal, change };
}
