'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Field } from '../../../components/field/field';
import { useApiForm } from '../../../lib/use-api-form';
import { useIsReady } from '../../../lib/use-is-ready';
import styles from '../../access-form.module.css';

export function ExistingAccountForm({ token, email }: { token: string; email: string }) {
  const { form, isSending, failure, message, submit, getFieldError } = useApiForm({
    path: `/api/v1/invitation-links/${token}/acceptance`,
    nextPage: '/painel/pedidos',
    action: 'aceitar o convite',
    replacesPage: true,
    outdatedPageCodes: ['NOT_FOUND', 'ALREADY_HAS_STORE'],
  });
  const isReady = useIsReady();
  const isWrongPassword = failure?.code === 'INVALID_CREDENTIALS';

  useEffect(() => {
    if (isWrongPassword)
      form.current?.querySelector<HTMLInputElement>('[name="password"]')?.focus();
  }, [isWrongPassword, failure, form]);

  return (
    // `post` keeps the password out of the address when the browser sends the form by itself.
    <form ref={form} method="post" noValidate className={styles.form} onSubmit={submit}>
      {message && <Alert tone="error" title={isWrongPassword ? 'Senha incorreta.' : message} />}
      {/* Without a name: the api takes the e-mail of the invitation. */}
      <Field label="E-mail" type="email" autoComplete="username" value={email} readOnly />
      <Field
        label="Sua senha"
        name="password"
        type="password"
        autoComplete="current-password"
        help="A mesma que você já usa no Florize."
        error={getFieldError('password')}
      />
      <Button type="submit" size="large" fullWidth disabled={!isReady} saving={isSending}>
        Aceitar convite
      </Button>
      {/* The server builds the page on each visit, so there is nothing to fetch before a click. */}
      <Link href="/recuperar-senha" prefetch={false} className={styles.link}>
        Esqueci a senha
      </Link>
    </form>
  );
}
