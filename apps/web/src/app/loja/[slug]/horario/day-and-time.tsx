import { useState } from 'react';
import { DayGrid, SlotList } from '../../../../components/time-slot-picker/time-slot-picker';
import { pickSelection, type Selection } from './pick-selection';
import styles from './schedule.module.css';
import { toPickerDays } from './to-picker-days';
import type { Availability } from './use-availability';

const describePlaces = (count: number) =>
  count === 1 ? 'Seu arranjo ocupa 1 vaga.' : `Seus ${count} arranjos ocupam ${count} vagas.`;

const describeNoTimes = (count: number) =>
  `Não há horários para ${count === 1 ? '1 arranjo' : `${count} arranjos`} nas datas que a loja atende.`;

export function DayAndTime({
  availability,
  arrangements,
}: {
  availability: Availability;
  /** In the cart, which may be empty. */
  arrangements: number;
}) {
  const [wanted, setWanted] = useState<Selection | null>(null);
  // An empty cart sees the times of one arrangement.
  const quantity = arrangements || 1;
  const days = toPickerDays(availability.days);
  const selection = pickSelection(days, quantity, wanted);
  const day = days.find((item) => item.date === selection?.date);

  return (
    <section className={styles.schedule}>
      <h2 className={styles.title}>Que dia?</h2>
      <DayGrid
        days={days}
        quantity={quantity}
        selectedDate={selection?.date ?? ''}
        onSelect={setWanted}
      />
      {!availability.firstAvailable && (
        <p className={styles.none}>
          {describeNoTimes(quantity)}
          {arrangements > 0 && ' Seu carrinho está salvo.'}
        </p>
      )}
      {day && (
        <>
          <div>
            <h2 className={styles.title}>{day.heading}</h2>
            {arrangements > 0 && <p className={styles.places}>{describePlaces(arrangements)}</p>}
          </div>
          <SlotList
            day={day}
            quantity={quantity}
            selectedSlotId={selection?.slotId ?? null}
            onSelect={setWanted}
          />
        </>
      )}
    </section>
  );
}
