import { Store } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ScreenState } from '../../components/screen-state/screen-state';
import { getAccess } from '../../lib/access';
import { Actions } from './actions';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Conta sem loja',
};

export default async function Page() {
  const access = await getAccess();
  if (!access) redirect('/entrar');
  if (access.store) redirect('/painel/pedidos');

  return (
    <main className={styles.page}>
      <ScreenState
        icon={<Store />}
        title="Sua conta não participa de nenhuma loja"
        action={<Actions />}
      >
        Cadastre a sua loja para começar. Se você trabalha em uma loja que já usa o Florize, peça um
        convite à dona ou ao dono.
      </ScreenState>
    </main>
  );
}
