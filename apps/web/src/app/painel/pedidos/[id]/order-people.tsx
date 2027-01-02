import { Card } from '../../../../components/card/card';
import { formatCep } from '../../../../components/cep-field/cep';
import { formatPhone } from '../../configuracoes/format-phone';
import type { Order } from '../order';
import styles from './order.module.css';

export function OrderPeople({ order }: { order: Order }) {
  const { fulfillment, recipient, buyer, address } = order;

  return (
    <div className={styles.people}>
      <Card title={fulfillment === 'pickup' ? 'Retirada' : 'Destinatário'}>
        <strong>{recipient.name}</strong>
        {recipient.phone && <span className={styles.line}>{formatPhone(recipient.phone)}</span>}
        {address && <AddressLines address={address} />}
      </Card>
      <Card title="Comprador">
        <strong>{buyer.name}</strong>
        <span className={styles.line}>{formatPhone(buyer.phone)}</span>
        <span className={styles.line}>{buyer.email}</span>
      </Card>
    </div>
  );
}

function AddressLines({ address }: { address: NonNullable<Order['address']> }) {
  const { street, number, complement, neighborhood, city, cep } = address;
  return (
    <>
      <span className={styles.line}>{[street, number, complement].filter(Boolean).join(', ')}</span>
      <span className={styles.line}>
        {neighborhood}, {city}
      </span>
      <span className={styles.line}>CEP {formatCep(cep)}</span>
    </>
  );
}
