import type { ReactNode } from 'react';
import { RadioGroup } from '../../../../components/checkbox/checkbox';
import { Field } from '../../../../components/field/field';
import type { CustomerData } from '../../../../lib/customer-data';
import { writePhone } from './buyer-fields';
import styles from './customer.module.css';
import type { CustomerFormState } from './use-customer-form';

const WORDS = {
  delivery: {
    title: 'Quem vai receber?',
    name: 'Nome de quem recebe',
    phone: 'Celular de quem recebe',
    help: 'Só ligamos se não encontrarmos ninguém no endereço.',
  },
  pickup: {
    title: 'Quem vai retirar?',
    name: 'Nome de quem retira',
    phone: 'Celular de quem retira',
    help: undefined,
  },
};

export function RecipientFields({
  form,
  method,
  children,
}: {
  form: CustomerFormState;
  method: keyof typeof WORDS;
  children: ReactNode;
}) {
  const words = WORDS[method];

  return (
    <section className={styles.recipient} aria-labelledby="recipient-title">
      <h2 id="recipient-title" className={styles.title}>
        {words.title}
      </h2>
      <RadioGroup
        legend={words.title}
        legendHidden
        name="recipient"
        options={[
          { value: 'gift', label: 'Outra pessoa, é um presente' },
          { value: 'self', label: 'Eu mesmo' },
        ]}
        value={form.data.isGift ? 'gift' : 'self'}
        onChange={(value) => form.change('isGift', value === 'gift')}
      />
      {form.data.isGift && <OtherPerson form={form} words={words} />}
      {children}
    </section>
  );
}

function OtherPerson({
  form,
  words,
}: {
  form: CustomerFormState;
  words: (typeof WORDS)[keyof typeof WORDS];
}) {
  const { recipient } = form.data;
  const change = (part: Partial<CustomerData['recipient']>) =>
    form.change('recipient', { ...recipient, ...part });

  return (
    <div className={styles.pair}>
      <Field
        label={words.name}
        // Not the data of who buys, which the browser would offer.
        autoComplete="off"
        value={recipient.name}
        onChange={(event) => change({ name: event.target.value })}
        onBlur={() => form.leave('recipient.name')}
        error={form.getError('recipient.name')}
      />
      <Field
        label={words.phone}
        optional
        type="tel"
        autoComplete="off"
        placeholder="(00) 00000-0000"
        help={words.help}
        value={recipient.phone}
        onChange={(event) => change({ phone: event.target.value })}
        onBlur={() => {
          change({ phone: writePhone(recipient.phone) });
          form.leave('recipient.phone');
        }}
        error={form.getError('recipient.phone')}
      />
    </div>
  );
}
