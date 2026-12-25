import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PickerDay, PickerSlot } from './availability';
import { SlotList, TimeSlotPicker } from './time-slot-picker';

const SLOT: PickerSlot = { id: 'a', label: '8h às 10h', vacancies: 5, isPastLeadTime: false };
const DAY: PickerDay = {
  date: '2027-05-07',
  weekday: 'sex.',
  dayOfMonth: 7,
  month: 'maio',
  heading: 'Sexta, 7 de maio',
  isClosed: false,
  slots: [SLOT],
};

interface Changes {
  day?: Partial<PickerDay>;
  slot?: Partial<PickerSlot>;
  selectedSlotId?: string | null;
}

/** The buttons of a picker with one day and one slot, both chosen. The cart has 2 arrangements. */
function render({ day, slot, selectedSlotId = 'a' }: Changes = {}) {
  const html = renderToStaticMarkup(
    <TimeSlotPicker
      days={[{ ...DAY, slots: [{ ...SLOT, ...slot }], ...day }]}
      quantity={2}
      selectedDate="2027-05-07"
      selectedSlotId={selectedSlotId}
      onSelect={() => {}}
      onRequestOtherDate={() => {}}
    />,
  );
  const buttons = html.match(/<button.*?<\/button>/g) ?? [];
  return { dayButton: buttons[0] ?? '', slotButton: buttons[2] ?? '' };
}

const readText = (html: string) => html.replace(/<[^>]*>/g, '');

describe('TimeSlotPicker', () => {
  it('says the whole date of a day in the text of the button', () => {
    const { dayButton } = render();

    expect(readText(dayButton)).toBe('sex. 7 de maio, Com vaga');
    expect(dayButton).toContain('aria-pressed="true"');
    // Who uses voice control says what they read, and an `aria-label` would replace it.
    expect(dayButton).not.toContain('aria-label');
  });

  it('shows an available slot with an empty circle and the vacancies', () => {
    const { slotButton } = render({ selectedSlotId: null });

    expect(readText(slotButton)).toBe('8h às 10h 5 vagas');
    expect(slotButton).toMatch(/lucide-circle[ "]/);
    expect(slotButton).toContain('aria-pressed="false"');
    expect(slotButton).not.toContain('disabled');
  });

  it.each([
    ['DSYS-86', { vacancies: 1 }, 'Só 1 vaga, você precisa de 2'],
    ['DSYS-87', { vacancies: 0 }, 'Esgotado'],
    ['DSYS-138', { isPastLeadTime: true }, 'Prazo encerrado'],
  ])('%s makes a slot unavailable with %o and says "%s"', (_, slot, note) => {
    const { slotButton } = render({ slot, selectedSlotId: null });

    expect(slotButton).toMatch(/^<button [^>]*\bdisabled=""/);
    expect(slotButton).toContain('lucide-ban');
    expect(readText(slotButton)).toBe(`8h às 10h ${note}`);
  });

  it.each([
    ['DSYS-88', { isClosed: true, slots: [] }, 'Fechado'],
    ['DSYS-137', { slots: [{ ...SLOT, vacancies: 1 }] }, 'Esgotado'],
  ])('%s makes a day unavailable and says "%s"', (_, day, note) => {
    const { dayButton } = render({ day });

    expect(dayButton).toMatch(/^<button [^>]*\bdisabled=""/);
    expect(readText(dayButton)).toBe(`sex. 7 de maio, ${note}`);
  });

  it('DSYS-88 makes the slots of a day that closed unavailable, with nothing selected', () => {
    const { dayButton, slotButton } = render({ day: { isClosed: true } });
    const slotAlone = renderToStaticMarkup(
      <SlotList
        day={{ ...DAY, isClosed: true }}
        quantity={2}
        selectedSlotId="a"
        onSelect={() => {}}
      />,
    );

    expect(dayButton).not.toContain('aria-pressed="true"');
    for (const slot of [slotButton, slotAlone]) {
      expect(slot).toMatch(/<button [^>]*\bdisabled=""/);
      expect(slot).toContain('aria-pressed="false"');
      expect(readText(slot)).toBe('8h às 10h Fechado');
    }
  });

  it('DSYS-134 has nothing selected when the chosen slot no longer serves the cart', () => {
    const { dayButton, slotButton } = render({ slot: { vacancies: 1 } });

    expect(dayButton + slotButton).not.toContain('aria-pressed="true"');
    expect(readText(slotButton)).not.toContain('selecionado');
  });
});
