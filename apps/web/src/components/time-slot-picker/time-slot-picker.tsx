'use client';

import { Ban, Calendar, Circle, CircleCheck } from 'lucide-react';
import type { Ref } from 'react';
import {
  CLOSED,
  findFirstAvailableSlot,
  getDayState,
  getSlotState,
  type PickerDay,
  type SlotState,
} from './availability';
import styles from './time-slot-picker.module.css';

export interface TimeSlotPickerProps {
  days: PickerDay[];
  /** Arrangements in the cart. */
  quantity: number;
  selectedDate: string;
  selectedSlotId: string | null;
  onSelect(selection: { date: string; slotId: string | null }): void;
  onRequestOtherDate(): void;
}

export function TimeSlotPicker({ selectedSlotId, ...gridProps }: TimeSlotPickerProps) {
  const { days, quantity, selectedDate, onSelect } = gridProps;
  const day = days.find(({ date }) => date === selectedDate);

  return (
    <div className={styles.picker}>
      <DayGrid {...gridProps} />
      {day && (
        <>
          <strong className={styles.heading}>{day.heading}</strong>
          <SlotList
            day={day}
            quantity={quantity}
            selectedSlotId={selectedSlotId}
            onSelect={onSelect}
          />
        </>
      )}
    </div>
  );
}

type DayGridProps = Omit<TimeSlotPickerProps, 'selectedSlotId' | 'onRequestOtherDate'> & {
  /** Without it, the grid has only the days. */
  onRequestOtherDate?: () => void;
  /** For a screen that moves the focus to the days when they change. */
  ref?: Ref<HTMLDivElement>;
};

/** The days alone, for a screen that shows something between them and the slots. */
export function DayGrid({
  days,
  quantity,
  selectedDate,
  onSelect,
  onRequestOtherDate,
  ref,
}: DayGridProps) {
  return (
    <div
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      role="group"
      aria-label="Dia"
      className={styles.days}
    >
      {days.map((day) => (
        <DayButton
          key={day.date}
          day={day}
          quantity={quantity}
          isSelected={day.date === selectedDate}
          onClick={() =>
            onSelect({ date: day.date, slotId: findFirstAvailableSlot(day.slots, quantity) })
          }
        />
      ))}
      {onRequestOtherDate && (
        <button type="button" className={styles.otherDate} onClick={onRequestOtherDate}>
          <Calendar size={22} />
          Outra data
        </button>
      )}
    </div>
  );
}

interface DayButtonProps {
  day: PickerDay;
  quantity: number;
  isSelected: boolean;
  onClick(): void;
}

function DayButton({ day, quantity, isSelected, onClick }: DayButtonProps) {
  const { available, note } = getDayState(day, quantity);
  return (
    <button
      type="button"
      className={styles.day}
      disabled={!available}
      aria-pressed={available && isSelected}
      onClick={onClick}
    >
      <span>{day.weekday} </span>
      <b>{day.dayOfMonth}</b>
      <span className="visually-hidden"> de {day.month}, </span>
      <small>{note}</small>
    </button>
  );
}

interface SlotListProps extends Pick<
  TimeSlotPickerProps,
  'quantity' | 'selectedSlotId' | 'onSelect'
> {
  day: PickerDay;
}

/** The slots of one day alone. The screen shows the name of the day. */
export function SlotList({ day, quantity, selectedSlotId, onSelect }: SlotListProps) {
  return (
    <div role="group" aria-label={day.heading} className={styles.slots}>
      {day.slots.map((slot) => (
        <SlotButton
          key={slot.id}
          label={slot.label}
          state={day.isClosed ? CLOSED : getSlotState(slot, quantity)}
          isSelected={slot.id === selectedSlotId}
          onClick={() => onSelect({ date: day.date, slotId: slot.id })}
        />
      ))}
    </div>
  );
}

interface SlotButtonProps {
  label: string;
  state: SlotState;
  isSelected: boolean;
  onClick(): void;
}

function SlotButton({ label, state, isSelected, onClick }: SlotButtonProps) {
  const { available, note } = state;
  // The chosen slot may have sold out since: then nothing is selected.
  const isPressed = available && isSelected;
  return (
    <button
      type="button"
      className={styles.slot}
      disabled={!available}
      aria-pressed={isPressed}
      onClick={onClick}
    >
      <SlotIcon available={available} isPressed={isPressed} />
      <span className={styles.slotText}>
        <b>{label} </b>
        <span>{isPressed ? `${note}, selecionado` : note}</span>
      </span>
    </button>
  );
}

function SlotIcon({ available, isPressed }: { available: boolean; isPressed: boolean }) {
  if (!available) return <Ban size={22} />;
  return isPressed ? <CircleCheck size={22} /> : <Circle size={22} />;
}
