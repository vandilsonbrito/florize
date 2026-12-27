import { Button } from '../../../../components/button/button';
import { formatPrice } from '../../../../lib/format-price';
import type { Method } from './receive-choice';
import styles from './order-summary.module.css';

export function OrderSummary({
  slug,
  when,
  method,
  subtotalCents,
  feeCents,
  withTotal,
}: {
  slug: string;
  /** "Sexta, 7 de maio, 10h às 12h" */
  when: string;
  method: Method;
  subtotalCents: number;
  /** `null` with a delivery to a CEP that is not served yet, and with a pickup. */
  feeCents: number | null;
  withTotal: boolean;
}) {
  const isDelivery = method === 'delivery';
  const canGoOn = !isDelivery || feeCents !== null;

  return (
    <div className={styles.summary}>
      <div aria-live="polite">
        <strong>{when}</strong>
        {withTotal && (
          <p className={styles.total}>
            <span>{isDelivery ? 'Entrega' : 'Retirada na loja'}, total</span>
            <span className={styles.price}>{formatPrice(subtotalCents + (feeCents ?? 0))}</span>
          </p>
        )}
      </div>
      {canGoOn ? (
        <Button href={`/loja/${slug}/dados`} size="large" fullWidth>
          Usar este horário
        </Button>
      ) : (
        <p className={styles.missing}>Informe um CEP atendido para continuar.</p>
      )}
    </div>
  );
}

/** With nothing in the cart there is no order to go on with. */
export function EmptyCartSummary({ slug }: { slug: string }) {
  return (
    <div className={styles.summary}>
      <Button href={`/loja/${slug}#arranjos`} size="large" fullWidth>
        Escolher arranjos
      </Button>
    </div>
  );
}
