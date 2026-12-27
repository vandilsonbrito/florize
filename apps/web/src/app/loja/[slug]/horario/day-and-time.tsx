import { useLayoutEffect, useRef, useState } from 'react';
import type { PickerDay } from '../../../../components/time-slot-picker/availability';
import { DayGrid, SlotList } from '../../../../components/time-slot-picker/time-slot-picker';
import type { Selection } from './pick-selection';
import styles from './schedule.module.css';
import type { Availability } from './use-availability';
import { WeekNavigation } from './week-navigation';

const describePlaces = (count: number) =>
  count === 1 ? 'Seu arranjo ocupa 1 vaga.' : `Seus ${count} arranjos ocupam ${count} vagas.`;

const describeNoTimes = (count: number, where: string) =>
  `Não há horários para ${count === 1 ? '1 arranjo' : `${count} arranjos`} ${where}.`;

export function DayAndTime({
  availability,
  days,
  selection,
  arrangements,
  isPickingAgain,
  onSelect,
  onChangeWeek,
}: {
  availability: Availability;
  days: PickerDay[];
  selection: Selection | null;
  /** In the cart, which may be empty. */
  arrangements: number;
  /** After a lost time: the times of the day come first, and the other days after them. */
  isPickingAgain: boolean;
  onSelect: (selection: Selection) => void;
  onChangeWeek: (date: string) => void;
}) {
  // An empty cart sees the times of one arrangement.
  const quantity = arrangements || 1;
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

  const otherDays = (
    <>
      <h2 className={styles.title}>{isPickingAgain ? 'Ou outro dia' : 'Que dia?'}</h2>
      <DayGrid
        ref={grid}
        days={days}
        quantity={quantity}
        selectedDate={selection?.date ?? ''}
        onSelect={onSelect}
        onRequestOtherDate={
          !isBrowsing && nextDate !== null ? () => changeWeek(nextDate) : undefined
        }
      />
      {isBrowsing && (
        <WeekNavigation previousDate={previousDate} nextDate={nextDate} onChange={changeWeek} />
      )}
    </>
  );
  const times = day && (
    <>
      <div className={styles.dayHeading}>
        <h2 className={styles.title}>{day.heading}</h2>
        {arrangements > 0 && !isPickingAgain && (
          <p className={styles.places}>{describePlaces(arrangements)}</p>
        )}
      </div>
      <SlotList
        day={day}
        quantity={quantity}
        selectedSlotId={selection?.slotId ?? null}
        onSelect={onSelect}
      />
    </>
  );

  return (
    <section className={styles.schedule}>
      {isPickingAgain ? times : otherDays}
      {/* After a lost time, the notice already says that there is nothing later. */}
      {!isPickingAgain && !availability.firstAvailable && (
        <p className={styles.none}>
          {describeNoTimes(quantity, 'nas datas que a loja atende')}
          {arrangements > 0 && ' Seu carrinho está salvo.'}
        </p>
      )}
      {!isPickingAgain && !selection && availability.firstAvailable && (
        <p className={styles.none}>
          {describeNoTimes(quantity, 'nesta semana')} Veja outra semana.
        </p>
      )}
      {isPickingAgain ? otherDays : times}
    </section>
  );
}
