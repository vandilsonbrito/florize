'use client';

import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Field } from '../../../components/field/field';
import { useApiForm } from '../../../lib/use-api-form';
import { useIsReady } from '../../../lib/use-is-ready';
import styles from '../../access-form.module.css';

export function NewAccountForm({ token, email }: { token: string; email: string }) {
  const { form, isSending, message, submit, getFieldError } = useApiForm({
    path: `/api/v1/invitation-links/${token}/account`,
    nextPage: '/painel/pedidos',
    action: 'aceitar o convite',
    replacesPage: true,
    outdatedPageCodes: ['NOT_FOUND', 'EMAIL_TAKEN'],
  });
  const isReady = useIsReady();

  return (
    // `post` keeps the password out of the address when the browser sends the form by itself.
    <form ref={form} method="post" noValidate className={styles.form} onSubmit={submit}>
      {message && <Alert tone="error" title={message} />}
      {/* Without a name: the api takes the e-mail of the invitation. */}
      <Field label="E-mail" type="email" autoComplete="username" value={email} readOnly />
      <Field label="Seu nome" name="name" autoComplete="name" error={getFieldError('name')} />
      <Field
        label="Crie uma senha"
        name="password"
        type="password"
        autoComplete="new-password"
        help="Pelo menos 10 caracteres."
        error={getFieldError('password')}
      />
      <Button type="submit" size="large" fullWidth disabled={!isReady} saving={isSending}>
        Aceitar convite
      </Button>
    </form>
  );
}
