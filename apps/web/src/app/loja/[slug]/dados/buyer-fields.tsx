import { Field } from '../../../../components/field/field';
import type { CustomerData } from '../../../../lib/customer-data';
import { formatPhone } from '../../../painel/configuracoes/format-phone';
import styles from './customer.module.css';
import type { CustomerFormState } from './use-customer-form';
import { onlyDigits } from './validate-customer';

/** As in "(41) 90000-0142", once the number is complete. */
export function writePhone(text: string): string {
  const digits = onlyDigits(text);
  return digits.length === 11 ? formatPhone(digits) : text;
}

export function BuyerFields({
  form,
  isPaymentSimulated,
}: {
  form: CustomerFormState;
  isPaymentSimulated: boolean;
}) {
  const { buyer } = form.data;
  const change = (part: Partial<CustomerData['buyer']>) =>
    form.change('buyer', { ...buyer, ...part });

  return (
    <section className={styles.section} aria-labelledby="buyer-title">
      <h1 id="buyer-title" className={styles.title}>
        Quem está comprando?
      </h1>
      <Field
        label="Nome completo"
        autoComplete="name"
        value={buyer.name}
        onChange={(event) => change({ name: event.target.value })}
        onBlur={() => form.leave('buyer.name')}
        error={form.getError('buyer.name')}
      />
      <Field
        label="E-mail"
        type="email"
        autoComplete="email"
        // A simulated payment confirms no order, so that e-mail never comes.
        help={isPaymentSimulated ? undefined : 'Enviamos aqui o link para acompanhar o pedido.'}
        value={buyer.email}
        onChange={(event) => change({ email: event.target.value })}
        onBlur={() => form.leave('buyer.email')}
        error={form.getError('buyer.email')}
      />
      <Field
        label="Celular com DDD"
        type="tel"
        autoComplete="tel-national"
        placeholder="(00) 00000-0000"
        value={buyer.phone}
        onChange={(event) => change({ phone: event.target.value })}
        onBlur={() => {
          change({ phone: writePhone(buyer.phone) });
          form.leave('buyer.phone');
        }}
        error={form.getError('buyer.phone')}
      />
    </section>
  );
}
