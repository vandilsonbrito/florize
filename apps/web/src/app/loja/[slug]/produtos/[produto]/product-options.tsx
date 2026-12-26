'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../../../../components/alert/alert';
import { Button } from '../../../../../components/button/button';
import { Field } from '../../../../../components/field/field';
import { countArrangements, cutMessage, MAX_ARRANGEMENTS } from '../../../../../lib/cart/cart';
import type { CartItem } from '../../../../../lib/cart/cart';
import { describeRemaining, LIMIT_TEXT } from '../../../../../lib/cart/cart-texts';
import { useCart } from '../../../../../lib/cart/use-cart';
import { formatPrice } from '../../../../../lib/format-price';
import { useIsReady } from '../../../../../lib/use-is-ready';
import { QuantityStepper } from '../../quantity-stepper';
import { askTitleFocus } from '../../carrinho/title-focus';
import styles from './product-options.module.css';

export interface ProductOptionsProps {
  slug: string;
  storeId: string;
  product: { id: string; name: string; priceCents: number };
  /** The line of the cart being edited. */
  lineId?: string;
}

/** Starts again when the cart is read and the line to edit is found. */
export function ProductOptions(props: ProductOptionsProps) {
  const cart = useCart(props.storeId);
  const line = cart.items?.find(
    (item) => item.id === props.lineId && item.productId === props.product.id,
  );
  return <Options key={line?.id ?? 'new'} {...props} cart={cart} line={line} />;
}

type OptionsProps = ProductOptionsProps & { cart: ReturnType<typeof useCart>; line?: CartItem };

function Options({ slug, product, cart, line }: OptionsProps) {
  const router = useRouter();
  const isReady = useIsReady();
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [message, setMessage] = useState(line?.message ?? '');
  const [isRefused, setIsRefused] = useState(false);
  // A ref and not a state: a second tap may come before the screen is drawn again.
  const isLeaving = useRef(false);
  const others = countArrangements(cart.items ?? []) - (line?.quantity ?? 0);
  const max = MAX_ARRANGEMENTS - others;

  function save(event: FormEvent) {
    event.preventDefault();
    // The cart takes a while to open, and the button is still here.
    if (isLeaving.current) return;
    const chosen = {
      productId: product.id,
      name: product.name,
      seenPriceCents: product.priceCents,
      quantity,
      message,
    };
    const isSaved = line ? cart.update({ ...chosen, id: line.id }) : cart.add(chosen);
    setIsRefused(!isSaved);
    if (!isSaved) return;
    isLeaving.current = true;
    // The button leaves with this page: the title of the cart takes the focus.
    askTitleFocus();
    // Never the message: the address stays in the history and in the records.
    if (line) router.replace(`/loja/${slug}/carrinho`);
    else router.push(`/loja/${slug}/carrinho?de=${product.id}`);
  }

  const action = line ? 'Salvar alterações' : 'Adicionar ao carrinho';
  return (
    <form className={styles.form} onSubmit={save}>
      <div className={styles.quantity}>
        <span>Quantidade</span>
        <QuantityStepper bordered quantity={quantity} max={max} onChange={setQuantity} />
      </div>
      {quantity >= max && (
        <p className={styles.limit} role="status">
          {LIMIT_TEXT}
        </p>
      )}
      <section className={styles.card} aria-labelledby="card-title">
        <h2 id="card-title" className={styles.cardTitle}>
          Mensagem do cartão
        </h2>
        <Field
          as="textarea"
          rows={4}
          label="Escrevemos à mão, do jeito que você digitar. Pode deixar em branco."
          help={describeRemaining(message)}
          value={message}
          onChange={(event) => setMessage(cutMessage(event.target.value))}
        />
      </section>
      <div className={styles.footer}>
        {isRefused && (
          <Alert tone="error" title="Nada foi adicionado">
            {LIMIT_TEXT}
          </Alert>
        )}
        <Button type="submit" size="large" fullWidth disabled={!isReady}>
          {`${action}, ${formatPrice(product.priceCents * quantity)}`}
        </Button>
      </div>
    </form>
  );
}
