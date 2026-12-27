import Link from 'next/link';
import { Alert } from '../../../../components/alert/alert';
import { formatPrice } from '../../../../lib/format-price';
import styles from './customer.module.css';

/** The `details` of the 409 of values that changed since the customer saw them. */
export interface PriceChanges {
  priceChanges: { productId: string; name: string; seenPriceCents: number; priceCents: number }[];
  feeChange: { seenFeeCents: number; feeCents: number } | null;
  totalCents: number;
}

/** The `details` of the 409 of what is not on sale. The total is without it. */
export interface Unavailable {
  unavailable: { productId: string; name: string }[];
  totalCents: number;
}

/** An arrangement in two lines of the cart comes twice. */
const once = <Item extends { productId: string }>(items: Item[]) => [
  ...new Map(items.map((item) => [item.productId, item])).values(),
];

const change = (from: number, to: number) => `de ${formatPrice(from)} para ${formatPrice(to)}`;

export function ChangedValues({ priceChanges, feeChange, totalCents }: PriceChanges) {
  return (
    <Alert tone="error" title="Os valores mudaram">
      <ul className={styles.changes}>
        {once(priceChanges).map((item) => (
          <li key={item.productId}>
            {item.name}: {change(item.seenPriceCents, item.priceCents)} cada
          </li>
        ))}
        {feeChange && <li>Entrega: {change(feeChange.seenFeeCents, feeChange.feeCents)}</li>}
      </ul>
      <p>
        <strong>Novo total: {formatPrice(totalCents)}</strong>
      </p>
      Nada foi cobrado. Toque em “Pagar com Pix” para continuar.
    </Alert>
  );
}

export function UnavailableProducts({
  slug,
  unavailable,
  totalCents,
}: Unavailable & { slug: string }) {
  const gone = once(unavailable);
  const isOne = gone.length === 1;

  return (
    <Alert
      tone="error"
      title={isOne ? 'Um arranjo saiu de venda' : 'Alguns arranjos saíram de venda'}
      actions={
        <Link href={`/loja/${slug}/carrinho`} className={styles.change}>
          Ir para o carrinho
        </Link>
      }
    >
      <ul className={styles.changes}>
        {gone.map((item) => (
          <li key={item.productId}>{item.name}</li>
        ))}
      </ul>
      <p>
        <strong>
          Total sem {isOne ? 'ele' : 'eles'}: {formatPrice(totalCents)}
        </strong>
      </p>
      Nada foi cobrado. Remova do carrinho para continuar.
    </Alert>
  );
}
