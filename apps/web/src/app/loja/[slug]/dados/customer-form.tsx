import { CheckoutSteps } from '../../../../components/checkout-steps/checkout-steps';
import { TwoColumns } from '../../../../components/two-columns/two-columns';
import type { CartItem } from '../../../../lib/cart/cart';
import { AddressFields } from './address-fields';
import { BuyerFields } from './buyer-fields';
import type { ChosenTime } from './chosen-time';
import { CustomerSummary } from './customer-summary';
import styles from './customer.module.css';
import { RecipientFields } from './recipient-fields';
import { useCustomerForm } from './use-customer-form';
import { usePurchase } from './use-purchase';

const FORM_ID = 'customer-form';

export function CustomerForm({
  slug,
  storeId,
  items,
  choice,
  isPaymentSimulated,
  onFeeChange,
}: {
  slug: string;
  storeId: string;
  items: CartItem[];
  choice: ChosenTime;
  isPaymentSimulated: boolean;
  onFeeChange: (feeCents: number) => void;
}) {
  const purchase = usePurchase(slug, storeId, items, choice, onFeeChange);
  const { formRef, form } = useCustomerForm(storeId, choice, purchase);

  const content = (
    <>
      <CheckoutSteps current={2} />
      <form id={FORM_ID} ref={formRef} className={styles.form} noValidate onSubmit={form.submit}>
        <BuyerFields form={form} />
        <RecipientFields form={form} method={choice.method}>
          {choice.method === 'delivery' && (
            <AddressFields slug={slug} form={form} choice={choice} />
          )}
        </RecipientFields>
      </form>
    </>
  );
  const summary = (
    <CustomerSummary
      slug={slug}
      items={items}
      choice={choice}
      purchase={purchase}
      isPaymentSimulated={isPaymentSimulated}
      formId={FORM_ID}
    />
  );

  return (
    <main className={styles.main}>
      <TwoColumns tinted content={content} summary={summary} />
    </main>
  );
}
