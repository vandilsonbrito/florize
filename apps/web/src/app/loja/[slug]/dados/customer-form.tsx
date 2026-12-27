import { CalendarDays, ExternalLink } from 'lucide-react';
import { Button } from '../../../../components/button/button';
import { CheckoutSteps } from '../../../../components/checkout-steps/checkout-steps';
import type { CartItem } from '../../../../lib/cart/cart';
import { formatDate, formatWindow } from '../../../../lib/date-texts';
import { AddressFields } from './address-fields';
import { BuyerFields } from './buyer-fields';
import type { ChosenTime } from './chosen-time';
import styles from './customer.module.css';
import { OrderValues } from './order-values';
import { RecipientFields } from './recipient-fields';
import { useCustomerForm } from './use-customer-form';

export function CustomerForm({
  slug,
  storeId,
  items,
  choice,
}: {
  slug: string;
  storeId: string;
  items: CartItem[];
  choice: ChosenTime;
}) {
  const { formRef, form } = useCustomerForm(storeId, choice);

  return (
    <main className={styles.content}>
      <div className={styles.top}>
        <CheckoutSteps current={2} />
        <div className={styles.when}>
          <CalendarDays aria-hidden />
          <div>
            <strong>
              {formatDate(choice.date)}, {formatWindow(choice.startsAt, choice.endsAt)}
            </strong>
            <p>Ao tocar em “Pagar com Pix”, o horário fica reservado por 20 minutos.</p>
          </div>
        </div>
      </div>
      <form ref={formRef} noValidate onSubmit={form.submit}>
        <BuyerFields form={form} />
        <RecipientFields form={form} method={choice.method}>
          {choice.method === 'delivery' && (
            <AddressFields slug={slug} form={form} choice={choice} />
          )}
        </RecipientFields>
        <div className={styles.footer}>
          <OrderValues items={items} method={choice.method} feeCents={choice.feeCents} />
          <Button type="submit" size="large" fullWidth>
            Pagar com Pix <ExternalLink aria-hidden className={styles.external} />
          </Button>
          <p className={styles.note}>
            O CPF e o Pix ficam na página do Asaas. Depois você volta para cá.
          </p>
        </div>
      </form>
    </main>
  );
}
