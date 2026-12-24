'use client';

import { useState } from 'react';
import { Button } from '../../../components/button/button';
import { Toast, ToastContent, type ToastProps } from '../../../components/toast/toast';
import styles from './toast.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return <ToastContent message="Pedido 1036 marcado como pronto" />;
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [toast, setToast] = useState<ToastProps['toast']>(null);
  const [undoCount, setUndoCount] = useState(0);
  const undo = () => setUndoCount((previous) => previous + 1);

  const confirmStatus = () =>
    setToast({ id: crypto.randomUUID(), message: 'Pedido 1036 marcado como pronto' });
  const removeFlowers = () =>
    setToast({
      id: crypto.randomUUID(),
      message: 'Cravos rosa fora do carrinho',
      action: { label: 'Desfazer', onAction: undo },
    });

  return (
    <div className={styles.row}>
      <Button variant="secondary" onClick={confirmStatus}>
        Marcar pedido 1036 como pronto
      </Button>
      <Button variant="secondary" onClick={removeFlowers}>
        Remover Cravos rosa
      </Button>
      <span>{`Desfeito ${undoCount} ${undoCount === 1 ? 'vez' : 'vezes'}`}</span>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
