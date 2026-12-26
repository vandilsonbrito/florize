import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { IconButton } from '../../../../components/icon-button/icon-button';
import { Logo } from '../../../../components/logo/logo';
import { readStore } from '../read-store';
import { ScheduleView } from './schedule-view';
import styles from './schedule.module.css';

export const metadata: Metadata = { title: 'Entrega e horário' };

export default async function SchedulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore(slug);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <IconButton href={`/loja/${slug}/carrinho`} label="Voltar" icon={<ArrowLeft />} />
        <span className={styles.heading}>Entrega e horário</span>
        <Logo variant="simbolo" height={32} />
      </header>
      <ScheduleView slug={slug} storeId={store.id} />
    </div>
  );
}
