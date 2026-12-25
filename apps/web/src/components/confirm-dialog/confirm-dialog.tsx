'use client';

import { useEffect, useId, useRef, type ReactNode, type Ref, type SyntheticEvent } from 'react';
import { Button } from '../button/button';
import styles from './confirm-dialog.module.css';
import { moveFocusInside } from './move-focus-inside';

interface ContentProps {
  /** A question that names the target, as in "Cancelar o pedido 1042?". */
  title: string;
  /** The consequences. */
  children: ReactNode;
  confirmLabel: string;
  /** Says what stays, as in "Manter pedido". */
  cancelLabel: string;
  confirmVariant?: 'primary' | 'danger';
  saving?: boolean;
  /** What the button of the action says while `saving`. */
  savingText?: string;
}

export interface ConfirmDialogProps extends ContentProps {
  /** Close it with `false`. Taking it out of the page while open would lose the focus. */
  open: boolean;
  onConfirm(): void;
  /** The Esc key or the button that keeps everything. */
  onCancel(): void;
}

export function ConfirmDialog({ open, onCancel, ...content }: ConfirmDialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || dialog === null) return;

    dialog.showModal();
    // The browser would choose the first button, which is the one of the action.
    cancelRef.current?.focus();
    // In the document, because a click in the text takes the focus out of the dialog.
    const onKeyDown = (event: KeyboardEvent) => moveFocusInside(dialog, event);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      // Also gives the focus back to the button that opened it.
      dialog.close();
    };
  }, [open]);

  // The browser closes a dialog on a second Esc even when `cancel` was stopped, so the key is.
  useEffect(() => {
    if (!open || !content.saving) return;
    const holdEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', holdEsc);
    return () => document.removeEventListener('keydown', holdEsc);
  }, [open, content.saving]);

  /** The Esc key. The page closes the dialog, with `open`, as it does with the button. */
  const handleCancel = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!content.saving) onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      className={styles.dialog}
      onCancel={handleCancel}
    >
      <ConfirmDialogContent {...content} id={id} cancelRef={cancelRef} onCancel={onCancel} />
    </dialog>
  );
}

export interface ConfirmDialogContentProps extends ContentProps {
  /** The title and the text get their ids from it. */
  id: string;
  cancelRef?: Ref<HTMLButtonElement>;
  onConfirm?(): void;
  onCancel?(): void;
}

/** Only the looks, without the dialog. */
export function ConfirmDialogContent({
  id,
  title,
  children,
  confirmLabel,
  cancelLabel,
  confirmVariant,
  saving,
  savingText,
  cancelRef,
  onConfirm,
  onCancel,
}: ConfirmDialogContentProps) {
  return (
    <div className={styles.content}>
      <h2 id={`${id}-title`} className={styles.title}>
        {title}
      </h2>
      <div id={`${id}-text`}>{children}</div>
      <div className={styles.actions}>
        <Button
          variant={confirmVariant}
          saving={saving}
          savingText={savingText}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
        <Button ref={cancelRef} variant="secondary" unavailable={saving} onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  );
}
