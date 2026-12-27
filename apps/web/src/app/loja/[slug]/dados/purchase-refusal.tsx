import Link from 'next/link';
import { Alert } from '../../../../components/alert/alert';
import type { ApiFailure } from '../../../../lib/api-client';
import { getFailureMessage } from '../../../../lib/error-messages';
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
  return <Alert tone="error" title={getFailureMessage(failure, 'criar o pedido')} />;
}
