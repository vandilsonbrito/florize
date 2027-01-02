import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { IconButton } from '../../../../components/icon-button/icon-button';
import { Photo } from '../../../../components/photo/photo';
import type { CartItem } from '../../../../lib/cart/cart';
import { describePriceChange } from '../../../../lib/cart/cart-texts';
import { formatPrice } from '../../../../lib/format-price';
import { QuantityStepper } from '../quantity-stepper';
import type { ListedProduct } from '../storefront-products';
import styles from './cart-line.module.css';

export function CartLine({
  slug,
  item,
  offer,
  max,
  onQuantity,
  onRemove,
}: {
  slug: string;
  item: CartItem;
  /** Undefined until it is checked, `null` when it is not on sale any more. */
  offer: ListedProduct | null | undefined;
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

  const price = offer?.priceCents ?? item.seenPriceCents;
  const isGone = offer === null;

  return (
    <li className={styles.line}>
      {/* The address of a photo expires, so it is not saved: the name holds its space. */}
      {offer ? (
        <Photo src={offer.photoUrl} name={item.name} className={styles.photo!} />
      ) : (
        <span className={styles.photo} aria-hidden="true">
          {item.name}
        </span>
      )}
      <div className={styles.head}>
        <h2 className={styles.name}>{item.name}</h2>
        {!isGone && <span className={styles.value}>{formatPrice(price * item.quantity)}</span>}
      </div>
      <div className={styles.card}>
        {isGone && (
          <p className={styles.notice}>Indisponível. Este arranjo não está mais à venda.</p>
        )}
        {price !== item.seenPriceCents && (
          <p className={styles.notice}>{describePriceChange(item.seenPriceCents, price)}</p>
        )}
        {!isGone &&
          (item.message ? (
            <>
              <p className={styles.message}>Cartão: “{item.message}”</p> {editLink('Editar cartão')}
            </>
          ) : (
            <p>Sem mensagem. {editLink('Escrever cartão')}</p>
          ))}
      </div>
      <div className={styles.controls}>
        {!isGone && (
          <QuantityStepper
            quantity={item.quantity}
            max={max}
            onChange={onQuantity}
            of={item.name}
            bordered
          />
        )}
        <IconButton label={`Remover ${item.name}`} icon={<Trash2 />} onClick={onRemove} />
      </div>
    </li>
  );
}
