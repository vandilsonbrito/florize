'use client';

import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { ConfirmDialog } from '../../../components/confirm-dialog/confirm-dialog';
import type { Invitation } from './team';
import { useInvitationActions } from './use-invitation-actions';

export function InvitationActions({ id, email }: Invitation) {
  const { resend, cancel, isResending, isCancelling, isOpen, setIsOpen, message } =
    useInvitationActions(id);

  return (
    <>
      <Button
        variant="secondary"
        saving={isResending}
        savingText="Enviando"
        onClick={() => void resend()}
      >
        Reenviar convite
      </Button>
      <Button variant="danger-outline" onClick={() => setIsOpen(true)}>
        Cancelar convite
      </Button>
      <ConfirmDialog
        open={isOpen}
        title={`Cancelar o convite de ${email}?`}
        confirmLabel="Cancelar o convite"
        cancelLabel="Manter convite"
        confirmVariant="danger"
        saving={isCancelling}
        onConfirm={() => void cancel()}
        onCancel={() => setIsOpen(false)}
      >
        <p>O link enviado para de funcionar.</p>
        {message && <Alert tone="error" title={message} />}
      </ConfirmDialog>
    </>
  );
}
