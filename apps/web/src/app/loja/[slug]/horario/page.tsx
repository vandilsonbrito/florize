import type { Metadata } from 'next';
import { StoreFrame } from '../../../../components/store-frame/store-frame';
import { readLostTime } from '../../../../lib/lost-time';
import { readStore } from '../read-store';
import { ScheduleView } from './schedule-view';
import styles from './schedule.module.css';

export const metadata: Metadata = { title: 'Entrega e horário' };

export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ aviso?: string; depois?: string }>;
}) {
  const { slug } = await params;
  const lost = readLostTime(await searchParams);
  const store = await readStore(slug);

  return (
    <StoreFrame
      slug={slug}
      store={store}
      current="Horários"
      back={{ href: `/loja/${slug}/carrinho`, label: 'Voltar', title: 'Entrega e horário' }}
    >
      <div className={styles.page}>
        <ScheduleView slug={slug} store={store} lost={lost} />
      </div>
    </StoreFrame>
  );
}
