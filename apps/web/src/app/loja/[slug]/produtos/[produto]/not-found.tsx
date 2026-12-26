'use client';

import { Flower2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { Button } from '../../../../../components/button/button';
import { ScreenState } from '../../../../../components/screen-state/screen-state';
import styles from '../../../../error.module.css';

/** The store is public and the arrangement is not: there is a way to the others. */
export default function ProductNotFound() {
  const { slug } = useParams<{ slug: string }>();

  return (
    <main className={styles.page}>
      <ScreenState
        icon={<Flower2 />}
        title="Arranjo não encontrado"
        action={<Button href={`/loja/${slug}#arranjos`}>Ver os arranjos da loja</Button>}
      >
        Ele não está à venda nesta loja.
      </ScreenState>
    </main>
  );
}
