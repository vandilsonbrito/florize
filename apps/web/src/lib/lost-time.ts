/** Why the person is back at the choice of the time, as the address of the page says it. */
export type LostReason = 'preenchido' | 'indisponivel' | 'pagamento';

export interface LostTime {
  reason: LostReason;
  /** The refused start, as "2027-05-07T10:00": only later times are suggested. */
  after: string | null;
}

const REASONS = new Map<string, LostReason>([
  ['SLOT_FULL', 'preenchido'],
  ['SLOT_UNAVAILABLE', 'indisponivel'],
  ['ORDER_EXPIRED', 'pagamento'],
]);

// It goes into the question to the api: anything else is left out.
const START = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Where a refusal of the order leads, or `null` when it stays in the step of the data. */
export function lostTimeAddress(
  slug: string,
  code: string,
  { date, startsAt }: { date: string; startsAt: string },
): string | null {
  const reason = REASONS.get(code);
  if (!reason) return null;

  const after = reason === 'pagamento' ? '' : `&depois=${date}T${startsAt}`;
  return `/loja/${slug}/horario?aviso=${reason}${after}`;
}

/** What the address says. It may be typed by anyone. */
export function readLostTime({ aviso, depois }: { aviso?: unknown; depois?: unknown }) {
  const reason = [...REASONS.values()].find((value) => value === aviso);
  if (!reason) return null;

  const after = typeof depois === 'string' && START.test(depois) ? depois : null;
  return { reason, after } satisfies LostTime;
}
