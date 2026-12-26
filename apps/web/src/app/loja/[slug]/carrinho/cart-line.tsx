import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { IconButton } from '../../../../components/icon-button/icon-button';
import type { CartItem } from '../../../../lib/cart/cart';
import { formatPrice } from '../../../../lib/format-price';
import { QuantityStepper } from '../quantity-stepper';
import styles from './cart-line.module.css';

export function CartLine({
  slug,
  item,
  max,
  onQuantity,
  onRemove,
}: {
  slug: string;
  item: CartItem;
  max: number;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  // Only the code of the line: the message never goes into the address.
  const edit = `/loja/${slug}/produtos/${item.productId}?item=${item.id}`;
  const editLink = (text: string) => (
    <Link href={edit} prefetch={false} className={styles.edit}>
      {text}
      <span className="visually-hidden"> de {item.name}</span>
    </Link>
  );

  return (
    <li className={styles.line}>
      {/* The address of a photo expires, so it is not saved: the name holds its space. */}
      <span className={styles.photo} aria-hidden="true">
        {item.name}
      </span>
      <div className={styles.head}>
        <h2 className={styles.name}>{item.name}</h2>
        <span className={styles.value}>{formatPrice(item.seenPriceCents * item.quantity)}</span>
      </div>
      <div className={styles.card}>
        {item.message ? (
          <>
            <p>Cartão: “{item.message}”</p>
            {editLink('Editar cartão')}
          </>
        ) : (
          <p>Sem mensagem. {editLink('Escrever cartão')}</p>
        )}
      </div>
      <div className={styles.controls}>
        <QuantityStepper quantity={item.quantity} max={max} onChange={onQuantity} of={item.name} />
        <IconButton label={`Remover ${item.name}`} icon={<Trash2 />} onClick={onRemove} />
      </div>
    </li>
  );
}
