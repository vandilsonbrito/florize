'use client';

import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Field } from '../../../components/field/field';
import { useApiForm } from '../../../lib/use-api-form';
import { useIsReady } from '../../../lib/use-is-ready';
import styles from '../../access-form.module.css';

export function NewPasswordForm({ token }: { token: string }) {
  const { form, isSending, message, submit, getFieldError } = useApiForm({
    path: `/api/v1/password-reset-links/${token}`,
    nextPage: '/entrar?senha=trocada',
    action: 'salvar a senha',
    replacesPage: true,
    outdatedPageCodes: ['NOT_FOUND'],
  });
  const isReady = useIsReady();

  return (
    // `post` keeps the password out of the address when the browser sends the form by itself.
    <form ref={form} method="post" noValidate className={styles.form} onSubmit={submit}>
      {message && <Alert tone="error" title={message} />}
      <Field
        label="Senha nova"
        name="password"
        type="password"
        autoComplete="new-password"
        help="Pelo menos 10 caracteres."
        error={getFieldError('password')}
      />
      <Button type="submit" size="large" fullWidth disabled={!isReady} saving={isSending}>
        Salvar senha
      </Button>
    </form>
  );
}
