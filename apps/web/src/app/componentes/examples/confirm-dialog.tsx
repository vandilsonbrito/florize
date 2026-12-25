'use client';

import { useState } from 'react';
import { Button } from '../../../components/button/button';
import {
  ConfirmDialog,
  ConfirmDialogContent,
} from '../../../components/confirm-dialog/confirm-dialog';
import styles from './confirm-dialog.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <div className={styles.backdrop}>
      <ConfirmDialogContent
        id="close-store"
        title="Fechar a loja em 25 de junho?"
        confirmLabel="Fechar data"
        cancelLabel="Voltar"
      >
        Nenhum horário desse dia aparece na vitrine. Você pode reabrir depois.
      </ConfirmDialogContent>
    </div>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [isOpen, setIsOpen] = useState(false);
  const [cancelledCount, setCancelledCount] = useState(0);

  const cancelOrder = () => {
    setCancelledCount((previous) => previous + 1);
    setIsOpen(false);
  };

  return (
    <div className={styles.row}>
      <Button variant="danger-outline" onClick={() => setIsOpen(true)}>
        Cancelar pedido
      </Button>
      <span>{`Pedidos cancelados: ${cancelledCount}`}</span>
      <ConfirmDialog
        open={isOpen}
        title="Cancelar o pedido 1042?"
        confirmLabel="Cancelar e estornar"
        cancelLabel="Manter pedido"
        confirmVariant="danger"
        onConfirm={cancelOrder}
        onCancel={() => setIsOpen(false)}
      >
        Vamos solicitar o estorno de R$&nbsp;326,00 para Rafael e liberar 2 vagas das 10h às 12h.
        Não dá para desfazer.
      </ConfirmDialog>
    </div>
  );
}
