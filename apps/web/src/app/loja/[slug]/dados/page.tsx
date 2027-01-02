import type { Metadata } from 'next';
import { StoreFrame } from '../../../../components/store-frame/store-frame';
import { readSuggestions } from '../carrinho/read-suggestions';
import { readStore } from '../read-store';
import { CustomerView } from './customer-view';
import styles from './customer.module.css';

export const metadata: Metadata = { title: 'Seus dados' };

export default async function CustomerDataPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore(slug);

  return (
    <StoreFrame
      slug={slug}
      store={store}
      back={{ href: `/loja/${slug}/horario`, label: 'Voltar', title: 'Seus dados' }}
    >
      <div className={styles.page}>
        <CustomerView slug={slug} store={store} suggestions={await readSuggestions(slug)} />
      </div>
    </StoreFrame>
  );
}
