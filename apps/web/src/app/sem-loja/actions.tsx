'use client';

import { Alert } from '../../components/alert/alert';
import { Button } from '../../components/button/button';
import { useSignOut } from '../../lib/use-sign-out';
import styles from './page.module.css';

export function Actions() {
  const { signOut, isSigningOut, error } = useSignOut();
  return (
    <>
      <div className={styles.actions}>
        <Button href="/cadastro">Cadastrar minha loja</Button>
        <Button variant="secondary" onClick={signOut} saving={isSigningOut} savingText="Saindo">
          Sair
        </Button>
      </div>
      {error && <Alert tone="error" title={error} />}
    </>
  );
}
