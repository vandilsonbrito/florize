import { MapPin, RefreshCw, Store as StoreIcon, Truck } from 'lucide-react';
import { useId, useRef } from 'react';
import { Button } from '../../../../components/button/button';
import { CepField, type CepFieldProps } from '../../../../components/cep-field/cep-field';
import { formatPrice } from '../../../../lib/format-price';
import type { TimeChoice } from '../../../../lib/time-choice';
import type { Store } from '../read-store';
import styles from './receive-choice.module.css';
import type { Delivery } from './use-delivery';

export type Method = TimeChoice['method'];

const METHODS = [
  { method: 'delivery', label: 'Entrega', icon: <Truck aria-hidden /> },
  { method: 'pickup', label: 'Retirada', icon: <StoreIcon aria-hidden /> },
] as const;

export function ReceiveChoice({
  store,
  method,
  onMethod,
  cep,
  onCep,
  delivery,
}: {
  store: Store;
  method: Method;
  onMethod: (method: Method) => void;
  cep: string;
  onCep: (cep: string) => void;
  delivery: Delivery;
}) {
  const titleId = useId();
  const offered = METHODS.filter((item) =>
    item.method === 'delivery' ? store.isDeliveryOffered : store.pickupAddress !== null,
  );

  return (
    <section className={styles.receive}>
      <h1 id={titleId} className={styles.title}>
        Como quer receber?
      </h1>
      <div role="group" aria-labelledby={titleId} className={styles.methods}>
        {offered.map((item) => (
          <button
            key={item.method}
            type="button"
            className={styles.method}
            aria-pressed={item.method === method}
            onClick={() => onMethod(item.method)}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
      {method === 'delivery' ? (
        <DeliveryCep store={store} cep={cep} onCep={onCep} delivery={delivery} />
      ) : (
        <p className={styles.pickup}>
          <MapPin aria-hidden />
          <span>{store.pickupAddress}. Sem taxa.</span>
        </p>
      )}
    </section>
  );
}

function describeResult(
  store: Store,
  { answer, address, hasFailed }: Delivery,
): CepFieldProps['result'] {
  if (hasFailed) return { tone: 'error', message: 'Não foi possível consultar o CEP.' };
  if (!answer) return undefined;
  if (!answer.isServed) {
    const pickup = store.pickupAddress === null ? '' : ' ou escolha retirar na loja';
    return { tone: 'error', message: `Não atendemos esta região. Confira o CEP${pickup}.` };
  }
  const place = [address?.neighborhood, address?.city].filter(Boolean).join(', ');
  const fee = `Entrega por ${formatPrice(answer.feeCents)}.`;
  return { tone: 'success', message: place ? `${place}. ${fee}` : fee };
}

function DeliveryCep({
  store,
  cep,
  onCep,
  delivery,
}: {
  store: Store;
  cep: string;
  onCep: (cep: string) => void;
  delivery: Delivery;
}) {
  const field = useRef<HTMLDivElement>(null);

  function retry() {
    // The button that was used leaves the page.
    field.current?.querySelector('input')?.focus();
    delivery.retry();
  }

  return (
    <div ref={field} className={styles.cep}>
      <CepField
        size="large"
        label="CEP de quem vai receber"
        value={cep}
        onChange={onCep}
        // The lookup follows the value.
        onComplete={() => {}}
        result={describeResult(store, delivery)}
      />
      {delivery.hasFailed && (
        <Button variant="outline" icon={<RefreshCw />} onClick={retry}>
          Tentar de novo
        </Button>
      )}
    </div>
  );
}
