'use client';

import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { Button } from '../../../components/button/button';
import { Switch } from '../../../components/switch/switch';
import { useIsReady } from '../../../lib/use-is-ready';
import { ArchiveProduct } from './archive-product';
import { ProductFields } from './product-fields';
import { ProductPhotos } from './product-photos';
import type { Product } from './products';
import styles from './products.module.css';
import { SaveFailure } from './save-failure';
import { askForTitleFocus } from './saved-notice';
import { usePhotoUploads } from './use-photo-uploads';
import { useSaveProduct } from './use-save-product';

/** Creates a product or, when one is given, edits it. Nothing is stored before "Salvar produto". */
export function ProductForm({ product }: { product?: Product }) {
  const uploads = usePhotoUploads(product?.photos ?? []);
  const { form, submit, isSaving, errors, failure, isAvailable, setAvailable } = useSaveProduct(
    product,
    uploads,
  );

  return (
    <form ref={form} method="post" noValidate className={styles.page} onSubmit={submit}>
      <FormHeader product={product} isSaving={isSaving} isSending={uploads.isSending} />
      {failure && <SaveFailure failure={failure} />}
      <div className={styles.columns}>
        <div className={styles.column}>
          <ProductFields product={product} errors={errors} />
          <div className={styles.sale}>
            <div>
              <strong>À venda na loja</strong>
              <p className={styles.subtitle}>Desligado, some da vitrine sem apagar pedidos.</p>
            </div>
            <Switch label="À venda na loja" checked={isAvailable} onChange={setAvailable} />
          </div>
        </div>
        <div className={styles.column}>
          <ProductPhotos uploads={uploads} />
        </div>
      </div>
      {product && <ArchiveProduct product={product} unavailable={isSaving} />}
    </form>
  );
}

interface FormHeaderProps {
  product?: Product;
  isSaving: boolean;
  isSending: boolean;
}

function FormHeader({ product, isSaving, isSending }: FormHeaderProps) {
  const router = useRouter();
  const isReady = useIsReady();
  const waitId = useId();

  function cancel(): void {
    askForTitleFocus();
    router.push('/painel/produtos');
  }

  return (
    <header className={styles.header}>
      <div>
        <h1>{product ? 'Editar produto' : 'Novo produto'}</h1>
        {product && <p className={styles.subtitle}>{product.name}</p>}
      </div>
      <div className={styles.actions}>
        <Button variant="secondary" unavailable={isSaving} onClick={cancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={!isReady}
          saving={isSaving}
          unavailable={isSending}
          aria-describedby={isSending ? waitId : undefined}
        >
          Salvar produto
        </Button>
      </div>
      {/* Always in the page, so that screen readers announce it. */}
      <p id={waitId} role="status" className={styles.wait}>
        {isSending && 'Aguarde o envio das fotos para salvar.'}
      </p>
    </header>
  );
}
