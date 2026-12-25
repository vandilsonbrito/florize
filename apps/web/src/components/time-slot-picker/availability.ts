export interface PickerSlot {
  id: string;
  /** "10h às 12h" */
  label: string;
  vacancies: number;
  isPastLeadTime: boolean;
}

/** The texts come ready, in the time zone of the store: the picker never reads `date`. */
export interface PickerDay {
  /** "2027-05-07" */
  date: string;
  /** "sex." */
  weekday: string;
  dayOfMonth: number;
  /** "maio" */
  month: string;
  /** "Sexta, 7 de maio" */
  heading: string;
  /** Closed, or with every slot blocked. */
  isClosed: boolean;
  slots: PickerSlot[];
}

export interface SlotState {
  available: boolean;
  note: string;
}

interface DayState {
  available: boolean;
  note: 'Com vaga' | 'Esgotado' | 'Fechado';
}

/** Of a closed day, and of every slot in it, whatever its vacancies. */
export const CLOSED = { available: false, note: 'Fechado' } as const;

/** Each arrangement takes one vacancy, so a slot only serves if it has room for all of them. */
export function getSlotState(slot: PickerSlot, quantity: number): SlotState {
  if (slot.isPastLeadTime) return { available: false, note: 'Prazo encerrado' };
  if (slot.vacancies === 0) return { available: false, note: 'Esgotado' };

  const vacancies = slot.vacancies === 1 ? '1 vaga' : `${slot.vacancies} vagas`;
  if (slot.vacancies < quantity) {
    return { available: false, note: `Só ${vacancies}, você precisa de ${quantity}` };
  }
  return { available: true, note: vacancies };
}

export function findFirstAvailableSlot(slots: PickerSlot[], quantity: number): string | null {
  return slots.find((slot) => getSlotState(slot, quantity).available)?.id ?? null;
}

export function getDayState(day: PickerDay, quantity: number): DayState {
  if (day.isClosed) return CLOSED;
  if (findFirstAvailableSlot(day.slots, quantity) === null) {
    return { available: false, note: 'Esgotado' };
  }
  return { available: true, note: 'Com vaga' };
}
