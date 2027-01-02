import { describe, expect, it } from 'vitest';
import { describeConfirmed } from './confirmed-texts';

const ORDER = {
  fulfillment: 'delivery' as const,
  date: '2027-05-07',
  startsAt: '10:00',
  endsAt: '12:00',
  recipientName: 'Célia Nogueira',
  isBuyerRecipient: false,
};
const TODAY = '2027-05-06';

describe('what the confirmed order says', () => {
  it('ACOM-48 names who gets the flowers', () => {
    expect(describeConfirmed(ORDER, TODAY).title).toBe('As flores de Célia estão garantidas.');
  });

  it('ACOM-48 speaks to the buyer who is the recipient', () => {
    const own = { ...ORDER, isBuyerRecipient: true };

    expect(describeConfirmed(own, TODAY).title).toBe('Suas flores estão garantidas.');
  });

  it.each([
    ['2027-05-07', 'na sexta, 7 de maio'],
    ['2027-05-08', 'no sábado, 8 de maio'],
    ['2027-05-09', 'no domingo, 9 de maio'],
    ['2027-05-10', 'na segunda, 10 de maio'],
    [TODAY, 'hoje'],
  ])('ACOM-48 says the day of a delivery on %s', (date, day) => {
    expect(describeConfirmed({ ...ORDER, date }, TODAY).sentence).toBe(
      `Entregamos ${day}, entre 10h e 12h.`,
    );
  });

  it('ACOM-49 says when to collect a pickup', () => {
    const pickup = { ...ORDER, fulfillment: 'pickup' as const };

    expect(describeConfirmed(pickup, TODAY).sentence).toBe(
      'Retire na sexta, 7 de maio, entre 10h e 12h.',
    );
  });
});
