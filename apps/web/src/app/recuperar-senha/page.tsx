import type { Metadata } from 'next';
import Link from 'next/link';
import { AccessPage } from '../access-page';
import formStyles from '../access-form.module.css';
import { RequestForm } from './request-form';

export const metadata: Metadata = {
  title: 'Recuperar a senha',
};

export default function Page() {
  return (
    <AccessPage title="Recuperar a senha">
      <p>Informe seu e-mail. Enviamos um link para criar uma senha nova.</p>
      <RequestForm />
      <Link href="/entrar" className={formStyles.link}>
        Voltar para o login
      </Link>
    </AccessPage>
  );
}
