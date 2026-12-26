import { CalendarClock } from 'lucide-react';
import type { Metadata } from 'next';
import { Button } from '../../../../components/button/button';
import { ScreenState } from '../../../../components/screen-state/screen-state';
import { readStore } from '../read-store';
import styles from '../../../error.module.css';

export const metadata: Metadata = { title: 'Entrega e horário' };

/** Stands in until the choice of delivery and time is built. */
export default async function SchedulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await readStore(slug);

  return (
    <main className={styles.page}>
      <ScreenState
        icon={<CalendarClock />}
        title="A escolha de horário ainda não está disponível"
        action={<Button href={`/loja/${slug}`}>Voltar à loja</Button>}
      >
        Seu carrinho está salvo.
      </ScreenState>
    </main>
  );
}
