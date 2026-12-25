import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Logo } from '../../components/logo/logo';
import { getAccess } from '../../lib/access';
import formStyles from '../access-form.module.css';
import styles from './page.module.css';
import { StoreForm } from './store-form';

export const metadata: Metadata = {
  title: 'Cadastrar minha loja',
};

export default async function Page() {
  const access = await getAccess();
  if (access?.store) redirect('/painel/pedidos');
  const hasAccount = access !== null;

  return (
    <main className={styles.page}>
      <div className={styles.logo}>
        <Logo variant="principal" height={40} />
      </div>
      <h1 className={styles.title}>Cadastrar minha loja</h1>
      <StoreForm hasAccount={hasAccount} />
      {!hasAccount && (
        <Link href="/entrar" className={formStyles.link}>
          Já tenho conta
        </Link>
      )}
    </main>
  );
}
