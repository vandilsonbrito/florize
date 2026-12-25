'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { ConfirmDialog } from '../../../components/confirm-dialog/confirm-dialog';
import { sendToApi } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import type { Product } from './products';
import styles from './products.module.css';
import { askForTitleFocus } from './saved-notice';

interface ArchiveProductProps {
  product: Product;
  /** As while the form is being saved. */
  unavailable: boolean;
}

export function ArchiveProduct({ product, unavailable }: ArchiveProductProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState<string>();

  function open(): void {
    setMessage(undefined);
    setIsOpen(true);
  }

  async function archive(): Promise<void> {
    setIsSending(true);
    setMessage(undefined);
    const failure = await sendToApi('PUT', `/api/v1/products/${product.id}/archive`);
    if (failure) {
      setIsSending(false);
      return setMessage(getFailureMessage(failure, 'arquivar o produto'));
    }
    askForTitleFocus();
    // Stays busy until the list takes the place of the form.
    router.replace('/painel/produtos');
  }

  return (
    <div className={styles.archive}>
      <Button variant="danger-outline" unavailable={unavailable} onClick={open}>
        Arquivar produto
      </Button>
      <ConfirmDialog
        open={isOpen}
        title={`Arquivar ${product.name}?`}
        confirmLabel="Arquivar produto"
        savingText="Arquivando"
        cancelLabel="Manter produto"
        confirmVariant="danger"
        saving={isSending}
        onConfirm={() => void archive()}
        onCancel={() => setIsOpen(false)}
      >
        <p>
          Ele sai da lista e da vitrine. Os pedidos que já existem continuam. Não dá para desfazer.
        </p>
        {message && <Alert tone="error" title={message} />}
      </ConfirmDialog>
    </div>
  );
}
