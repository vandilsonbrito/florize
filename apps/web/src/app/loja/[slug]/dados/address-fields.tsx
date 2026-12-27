import Link from 'next/link';
import { formatCep } from '../../../../components/cep-field/cep';
import { Field } from '../../../../components/field/field';
import type { CustomerData } from '../../../../lib/customer-data';
import type { ChosenTime } from './chosen-time';
import styles from './customer.module.css';
import { isReadyAddress } from './start-address';
import type { CustomerFormState } from './use-customer-form';

type Part = keyof CustomerData['address'];

/** Ready when the CEP gave street, neighborhood and city. Otherwise, it is typed. */
export function AddressFields({
  slug,
  form,
  choice,
}: {
  slug: string;
  form: CustomerFormState;
  choice: ChosenTime;
}) {
  const found = choice.address;
  const ready = isReadyAddress(found)
    ? [found!.street, found!.neighborhood, found!.city].join(', ')
    : null;

  return (
    <>
      <div className={styles.address}>
        <p>
          {ready && <span>{ready}</span>}
          <span>CEP {formatCep(choice.cep)}</span>
        </p>
        <Link href={`/loja/${slug}/horario`} className={styles.change}>
          Trocar
        </Link>
      </div>
      {!ready && (
        <>
          <AddressField form={form} part="street" label="Rua" />
          <AddressField form={form} part="neighborhood" label="Bairro" />
          <AddressField form={form} part="city" label="Cidade" />
        </>
      )}
      <div className={styles.numbers}>
        <AddressField form={form} part="number" label="Número" />
        <AddressField form={form} part="complement" label="Complemento" optional />
      </div>
    </>
  );
}

function AddressField({
  form,
  part,
  label,
  optional,
}: {
  form: CustomerFormState;
  part: Part;
  label: string;
  optional?: boolean;
}) {
  const { address } = form.data;
  const path = `address.${part}`;

  return (
    <Field
      label={label}
      optional={optional}
      // Not the address of who buys, which the browser would offer.
      autoComplete="off"
      value={address[part]}
      onChange={(event) => form.change('address', { ...address, [part]: event.target.value })}
      onBlur={() => form.leave(path)}
      error={form.getError(path)}
    />
  );
}
