import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Alert } from '../../components/alert/alert';
import { Logo } from '../../components/logo/logo';
import { getAccess, hasSessionCookie } from '../../lib/access';
import { joinClasses } from '../../lib/join-classes';
import formStyles from '../access-form.module.css';
import photo from './buque-astromelias.webp';
import styles from './page.module.css';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = {
  title: 'Entrar no painel',
};

export default async function Page({ searchParams }: PageProps<'/entrar'>) {
  const access = await getAccess();
  if (access) redirect(access.store ? '/painel/pedidos' : '/sem-loja');
  const { sessao, senha } = await searchParams;
  const hasNewPassword = senha === 'trocada';
  // From here on, a cookie that is still there belongs to a session that ended.
  const hasSessionEnded = !hasNewPassword && (sessao === 'encerrada' || (await hasSessionCookie()));

  return (
    <main className={styles.page}>
      <div className={joinClasses(styles.side, styles.access)}>
        <div className={styles.logo}>
          <Logo variant="principal" height={44} />
        </div>
        <h1 className={styles.title}>Entrar no painel</h1>
        {hasNewPassword && <Alert tone="success" title="Senha trocada. Entre com a senha nova." />}
        {hasSessionEnded && (
          <Alert tone="info" title="Sua sessão terminou">
            Entre de novo para continuar.
          </Alert>
        )}
        <SignInForm />
        {/* The server builds both pages on each visit, so there is nothing to fetch before a click. */}
        <div className={styles.links}>
          <Link href="/recuperar-senha" prefetch={false} className={formStyles.link}>
            Esqueci a senha
          </Link>
          <Link href="/cadastro" prefetch={false} className={formStyles.link}>
            Cadastrar minha loja
          </Link>
        </div>
      </div>
      <div className={joinClasses(styles.side, styles.photo)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already in the final size and format */}
        <img src={photo.src} alt="" width={photo.width} height={photo.height} />
      </div>
    </main>
  );
}
