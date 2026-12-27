import Link from 'next/link';
import { Alert } from '../../../../components/alert/alert';
import type { ApiFailure } from '../../../../lib/api-client';
import { getFailureMessage } from '../../../../lib/error-messages';
import {
  ChangedValues,
  UnavailableProducts,
  type PriceChanges,
  type Unavailable,
} from './changed-values';
import styles from './customer.module.css';

/** Why the order was not made, when it is not about one field. */
export function PurchaseRefusal({ slug, failure }: { slug: string; failure: ApiFailure }) {
  if (failure.code === 'PAYMENT_PROVIDER_UNAVAILABLE') {
    return (
      <Alert tone="error" title="O pagamento não abriu">
        Nada foi cobrado. Toque em “Pagar com Pix” para tentar de novo.
      </Alert>
    );
  }
  if (failure.code === 'FULFILLMENT_UNAVAILABLE') {
    return (
      <Alert
        tone="error"
        title="A loja não atende mais essa forma de receber"
        actions={
          <Link href={`/loja/${slug}/horario`} className={styles.change}>
            Escolher de novo
          </Link>
        }
      >
        Nada foi cobrado. Seu carrinho e os dados estão salvos.
      </Alert>
    );
  }
  if (failure.code === 'PRICES_CHANGED') {
    return <ChangedValues {...(failure.details as unknown as PriceChanges)} />;
  }
  if (failure.code === 'PRODUCT_UNAVAILABLE') {
    return <UnavailableProducts slug={slug} {...(failure.details as unknown as Unavailable)} />;
  }
  return <Alert tone="error" title={getFailureMessage(failure, 'criar o pedido')} />;
}
