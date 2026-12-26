import { useLayoutEffect, useRef, useState } from 'react';
import { DayGrid, SlotList } from '../../../../components/time-slot-picker/time-slot-picker';
import { pickSelection, type Selection } from './pick-selection';
import styles from './schedule.module.css';
import { toPickerDays } from './to-picker-days';
import type { Availability } from './use-availability';
import { WeekNavigation } from './week-navigation';

const describePlaces = (count: number) =>
  count === 1 ? 'Seu arranjo ocupa 1 vaga.' : `Seus ${count} arranjos ocupam ${count} vagas.`;

const describeNoTimes = (count: number) =>
  `Não há horários para ${count === 1 ? '1 arranjo' : `${count} arranjos`} nas datas que a loja atende.`;

export function DayAndTime({
  availability,
  arrangements,
  onChangeWeek,
}: {
  availability: Availability;
  /** In the cart, which may be empty. */
  arrangements: number;
  onChangeWeek: (date: string) => void;
}) {
  const [wanted, setWanted] = useState<Selection | null>(null);
  // An empty cart sees the times of one arrangement.
  const quantity = arrangements || 1;
  const days = toPickerDays(availability.days);
  const selection = pickSelection(days, quantity, wanted);
  const day = days.find((item) => item.date === selection?.date);
  const { previousDate, nextDate } = availability;

  const [hasChangedWeek, setHasChangedWeek] = useState(false);
  // Who opens on a later week also needs the way back.
  const isBrowsing = hasChangedWeek || previousDate !== null;
  const grid = useRef<HTMLDivElement>(null);
  const isChanging = useRef(false);

  function changeWeek(date: string) {
    isChanging.current = true;
    setHasChangedWeek(true);
    onChangeWeek(date);
  }

  // The button that was used may have left or stopped working: the focus goes to the new days.
  useLayoutEffect(() => {
    if (!isChanging.current) return;
    isChanging.current = false;
    grid.current?.focus();
  }, [availability]);

  return (
    <section className={styles.schedule}>
      <h2 className={styles.title}>Que dia?</h2>
      <DayGrid
        ref={grid}
        days={days}
        quantity={quantity}
        selectedDate={selection?.date ?? ''}
        onSelect={setWanted}
        onRequestOtherDate={
          !isBrowsing && nextDate !== null ? () => changeWeek(nextDate) : undefined
        }
      />
      {isBrowsing && (
        <WeekNavigation previousDate={previousDate} nextDate={nextDate} onChange={changeWeek} />
      )}
      {!availability.firstAvailable && (
        <p className={styles.none}>
          {describeNoTimes(quantity)}
          {arrangements > 0 && ' Seu carrinho está salvo.'}
        </p>
      )}
      {day && (
        <>
          <div className={styles.dayHeading}>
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
