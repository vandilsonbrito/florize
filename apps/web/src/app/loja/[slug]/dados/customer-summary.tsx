import { ExternalLink } from 'lucide-react';
import { Button } from '../../../../components/button/button';
import type { CartItem } from '../../../../lib/cart/cart';
import { OrderValues } from '../carrinho/order-values';
import { ChosenWhen, YourOrder } from '../carrinho/your-order';
import type { ChosenTime } from './chosen-time';
import styles from './customer.module.css';
import { PurchaseRefusal } from './purchase-refusal';
import type { Purchase } from './use-purchase';

/** The order beside the form, with the button that sends it. */
export function CustomerSummary({
  slug,
  items,
  choice,
  purchase,
  isPaymentSimulated,
  formId,
}: {
  slug: string;
  items: CartItem[];
  choice: ChosenTime;
  purchase: Purchase;
  isPaymentSimulated: boolean;
  /** The button is outside of the form: this keeps Enter in a field sending it. */
  formId: string;
}) {
  return (
    <YourOrder slug={slug} items={items}>
      <ChosenWhen date={choice.date} startsAt={choice.startsAt} endsAt={choice.endsAt} />
      <p className={styles.hold}>
        Ao tocar em “Pagar com Pix”, o horário fica reservado por 20 minutos.
      </p>
      <OrderValues items={items} method={choice.method} feeCents={choice.feeCents} />
      {purchase.failure && purchase.failure.fields.length === 0 && (
        <PurchaseRefusal slug={slug} failure={purchase.failure} />
      )}
      <Button
        type="submit"
        form={formId}
        size="large"
        fullWidth
        saving={purchase.isSending}
        savingText="Abrindo o pagamento"
      >
        Pagar com Pix <ExternalLink aria-hidden className={styles.external} />
      </Button>
      <p className={styles.note}>
        {isPaymentSimulated
          ? 'Pagamento simulado. Nada será cobrado.'
          : 'O CPF e o Pix ficam na página do Asaas. Depois você volta para cá.'}
      </p>
    </YourOrder>
  );
}
