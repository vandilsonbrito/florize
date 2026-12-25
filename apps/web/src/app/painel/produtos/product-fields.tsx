import { Field } from '../../../components/field/field';
import { formatAmount } from './price';
import type { Product } from './products';
import styles from './products.module.css';
import type { ProductErrors } from './read-product-form';

export function ProductFields({ product, errors }: { product?: Product; errors: ProductErrors }) {
  return (
    <>
      <Field label="Nome" name="name" defaultValue={product?.name} error={errors.name} />
      <Field
        as="textarea"
        label="Descrição"
        name="description"
        rows={5}
        defaultValue={product?.description ?? ''}
        error={errors.description}
      />
      <div className={styles.price}>
        <Field
          label="Preço (R$)"
          name="price"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={product && formatAmount(product.priceCents)}
          error={errors.price}
        />
      </div>
    </>
  );
}
