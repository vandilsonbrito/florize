import { ClipboardList } from 'lucide-react';
import type { Metadata } from 'next';
import { Button } from '../../../../components/button/button';
import { ScreenState } from '../../../../components/screen-state/screen-state';
import { readStore } from '../read-store';
import styles from '../../../error.module.css';

export const metadata: Metadata = { title: 'Seus dados' };

/** Stands in until the step of the data is built. */
export default async function CustomerDataPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await readStore(slug);

  return (
    <main className={styles.page}>
      <ScreenState
        icon={<ClipboardList />}
        title="A etapa de dados ainda não está disponível"
        action={<Button href={`/loja/${slug}/horario`}>Voltar aos horários</Button>}
      >
        Seu carrinho e o horário escolhido estão salvos.
      </ScreenState>
    </main>
  );
}
