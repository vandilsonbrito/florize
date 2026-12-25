'use client';

import { useEffect, useState } from 'react';
import { Alert } from '../../components/alert/alert';
import { Button } from '../../components/button/button';
import { Field } from '../../components/field/field';
import { useApiForm } from '../../lib/use-api-form';
import { useIsReady } from '../../lib/use-is-ready';
import styles from '../access-form.module.css';
import { AccountFields } from './account-fields';

/** Who already has an account gives only the store. */
export function StoreForm({ hasAccount }: { hasAccount: boolean }) {
  const [slug, setSlug] = useState('');
  const { form, isSending, message, submit, getFieldCode, getFieldError } = useApiForm({
    path: hasAccount ? '/api/v1/stores' : '/api/v1/signup',
    nextPage: '/painel/agenda',
    action: 'criar a loja',
  });
  const isReady = useIsReady();

  // What was typed before the JavaScript arrived raised no `change` event.
  useEffect(() => {
    setSlug(form.current?.querySelector<HTMLInputElement>('[name="slug"]')?.value ?? '');
  }, [form]);

  return (
    // `post` keeps the password out of the address when the browser sends the form by itself.
    <form ref={form} method="post" noValidate className={styles.form} onSubmit={submit}>
      {message && <Alert tone="error" title={message} />}
      <Field
        label="Nome da loja"
        name="storeName"
        autoComplete="organization"
        error={getFieldError('storeName')}
      />
      <Field
        label="Endereço da loja online"
        name="slug"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        help={`É o final do link da vitrine: /loja/${slug}`}
        error={getFieldError('slug')}
        onChange={(event) => setSlug(event.target.value)}
      />
      {!hasAccount && (
        <AccountFields
          getFieldError={getFieldError}
          isEmailTaken={getFieldCode('email') === 'EMAIL_TAKEN'}
        />
      )}
      <Button type="submit" size="large" fullWidth disabled={!isReady} saving={isSending}>
        Criar loja
      </Button>
    </form>
  );
}
