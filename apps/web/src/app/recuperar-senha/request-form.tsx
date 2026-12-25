'use client';

import { Alert } from '../../components/alert/alert';
import { Button } from '../../components/button/button';
import { Field } from '../../components/field/field';
import { useApiForm } from '../../lib/use-api-form';
import { useIsReady } from '../../lib/use-is-ready';
import styles from '../access-form.module.css';

export function RequestForm() {
  const { form, isSending, isSent, message, submit, getFieldError } = useApiForm({
    path: '/api/v1/password-resets',
    action: 'enviar o link',
  });
  const isReady = useIsReady();

  return (
    <form ref={form} method="post" noValidate className={styles.form} onSubmit={submit}>
      {message && <Alert tone="error" title={message} />}
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="username"
        error={getFieldError('email')}
      />
      <Button type="submit" size="large" fullWidth disabled={!isReady} saving={isSending}>
        Enviar link
      </Button>
      {isSent && (
        <Alert tone="success" title="Confira seu e-mail">
          Se houver uma conta com esse endereço, o link chega em alguns minutos.
        </Alert>
      )}
    </form>
  );
}
