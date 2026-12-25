'use client';

import { useEffect } from 'react';
import { Alert } from '../../components/alert/alert';
import { Button } from '../../components/button/button';
import { Field } from '../../components/field/field';
import { useApiForm } from '../../lib/use-api-form';
import { useIsReady } from '../../lib/use-is-ready';
import styles from '../access-form.module.css';

export function SignInForm() {
  const { form, isSending, failure, message, submit, getFieldError } = useApiForm({
    path: '/api/v1/session',
    nextPage: '/painel/pedidos',
    action: 'entrar',
  });

  const isReady = useIsReady();

  // The api does not say which of the two is wrong. The password is the one nobody can see.
  useEffect(() => {
    if (failure?.code !== 'INVALID_CREDENTIALS') return;
    form.current?.querySelector<HTMLInputElement>('[name="password"]')?.focus();
  }, [failure, form]);

  return (
    // `post` keeps the password out of the address when the browser sends the form by itself.
    <form ref={form} method="post" noValidate className={styles.form} onSubmit={submit}>
      {message && <Alert tone="error" title={message} />}
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="username"
        error={getFieldError('email')}
      />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        error={getFieldError('password')}
      />
      <Button
        type="submit"
        size="large"
        fullWidth
        disabled={!isReady}
        saving={isSending}
        savingText="Entrando"
      >
        Entrar
      </Button>
    </form>
  );
}
