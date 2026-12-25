'use client';

import { UserPlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';
import { TeamHeader } from './team-header';
import styles from './team.module.css';
import { useInvite } from './use-invite';

/** The header of the page, with the button that opens the form below it. */
export function InviteSection({ subtitle }: { subtitle: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => setIsOpen(false);
  // The button, which stays in the page, takes the focus of the form that leaves it.
  const leave = () => opener.current?.focus();

  return (
    <>
      <TeamHeader subtitle={subtitle}>
        <Button ref={opener} icon={<UserPlus />} onClick={() => setIsOpen(true)}>
          Convidar pessoa
        </Button>
      </TeamHeader>
      {isOpen && (
        <InviteForm
          onSent={() => {
            leave();
            close();
          }}
          onClose={() => {
            close();
            leave();
          }}
        />
      )}
    </>
  );
}

function InviteForm({ onSent, onClose }: { onSent(): void; onClose(): void }) {
  const { form, isSending, submit, fieldError, message } = useInvite(onSent);

  return (
    <Card title="Convidar pessoa">
      <form ref={form} className={styles.invite} noValidate onSubmit={submit}>
        <Field
          label="E-mail"
          name="email"
          type="email"
          autoComplete="off"
          autoFocus
          help="A pessoa entra como funcionária ou funcionário."
          error={fieldError}
        />
        {message && <Alert tone="error" title={message} />}
        <div className={styles.actions}>
          <Button type="submit" variant="secondary" saving={isSending} savingText="Enviando">
            Enviar convite
          </Button>
          <Button variant="quiet" unavailable={isSending} onClick={onClose}>
            Fechar
          </Button>
        </div>
      </form>
    </Card>
  );
}
