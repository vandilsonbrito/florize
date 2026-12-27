import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { IconButton } from '../../../../components/icon-button/icon-button';
import { Logo } from '../../../../components/logo/logo';
import { readSuggestions } from '../carrinho/read-suggestions';
import { readStore } from '../read-store';
import { CustomerView } from './customer-view';
import styles from './customer.module.css';

export const metadata: Metadata = { title: 'Seus dados' };

export default async function CustomerDataPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore(slug);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <IconButton href={`/loja/${slug}/horario`} label="Voltar" icon={<ArrowLeft />} />
        <span className={styles.heading}>Seus dados</span>
        <Logo variant="simbolo" height={32} />
      </header>
      <CustomerView slug={slug} store={store} suggestions={await readSuggestions(slug)} />
    </div>
  );
}
