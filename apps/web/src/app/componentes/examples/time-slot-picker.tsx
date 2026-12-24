'use client';

import { useState } from 'react';
import type { PickerDay, PickerSlot } from '../../../components/time-slot-picker/availability';
import {
  TimeSlotPicker,
  type TimeSlotPickerProps,
} from '../../../components/time-slot-picker/time-slot-picker';
import styles from './time-slot-picker.module.css';

type Selection = Parameters<TimeSlotPickerProps['onSelect']>[0];

const HOURS = ['8h às 10h', '10h às 12h', '14h às 16h', '16h às 18h'];

/** The slots of a day, in order, from the vacancies of each one. */
function buildSlots(...vacancies: number[]): PickerSlot[] {
  return vacancies.map((count, index) => ({
    id: `slot-${index}`,
    label: HOURS[index] ?? '',
    vacancies: count,
    isPastLeadTime: false,
  }));
}

function buildDay(dayOfMonth: number, weekday: string, name: string, slots: PickerSlot[]) {
  return {
    date: `2027-05-${String(dayOfMonth).padStart(2, '0')}`,
    weekday,
    dayOfMonth,
    month: 'maio',
    heading: `${name}, ${dayOfMonth} de maio`,
    isClosed: slots.length === 0,
    slots,
  };
}

const SHEET_DAYS: PickerDay[] = [
  buildDay(6, 'qui.', 'Quinta', buildSlots(0, 0, 0, 2)),
  buildDay(7, 'sex.', 'Sexta', buildSlots(0, 5, 5, 1)),
  buildDay(8, 'sáb.', 'Sábado', buildSlots(0, 2, 4, 1)),
  buildDay(9, 'dom.', 'Domingo', buildSlots(0, 0)),
  buildDay(10, 'seg.', 'Segunda', []),
  buildDay(11, 'ter.', 'Terça', buildSlots(6, 10, 8, 4)),
  buildDay(12, 'qua.', 'Quarta', buildSlots(6, 9, 8, 4)),
];

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  const [selection, setSelection] = useState<Selection>({ date: '2027-05-07', slotId: 'slot-1' });

  return (
    <>
      <TimeSlotPicker
        days={SHEET_DAYS}
        quantity={2}
        selectedDate={selection.date}
        selectedSlotId={selection.slotId}
        onSelect={setSelection}
        onRequestOtherDate={() => {}}
      />
      <span className={styles.note}>
        Três estados: disponível (círculo vazio), selecionado (visto e fundo cheio) e indisponível
        (riscado, com o motivo).
      </span>
    </>
  );
}

const TODAY_SLOTS = buildSlots(5, 0, 1).map((slot, index) => ({
  ...slot,
  isPastLeadTime: index === 0,
}));
const EXTRA_DAYS: PickerDay[] = [
  buildDay(6, 'qui.', 'Quinta', TODAY_SLOTS),
  buildDay(7, 'sex.', 'Sexta', buildSlots(2, 3, 8)),
  buildDay(8, 'sáb.', 'Sábado', []),
];

/** The day sold out while the page was open: nothing is selected until the person chooses again. */
export function ExtraExample() {
  const [selection, setSelection] = useState<Selection>({ date: '2027-05-06', slotId: null });
  const [requests, setRequests] = useState(0);
  const day = EXTRA_DAYS.find(({ date }) => date === selection.date);
  const slot = day?.slots.find(({ id }) => id === selection.slotId);

  return (
    <>
      <TimeSlotPicker
        days={EXTRA_DAYS}
        quantity={3}
        selectedDate={selection.date}
        selectedSlotId={selection.slotId}
        onSelect={setSelection}
        onRequestOtherDate={() => setRequests((previous) => previous + 1)}
      />
      <span role="status">
        {`Escolha: ${slot ? `${selection.date}, ${slot.label}` : 'nenhuma'}. `}
        {`"Outra data" acionado ${requests} ${requests === 1 ? 'vez' : 'vezes'}.`}
      </span>
    </>
  );
}
