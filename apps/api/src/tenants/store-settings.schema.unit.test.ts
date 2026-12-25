import { describe, expect, it } from 'vitest';
import { BRAZIL_TIMEZONES } from './brazil-timezones.js';
import { storeSettingsSchema } from './store-settings.schema.js';

const VALID = {
  name: 'Casa Jacinta',
  slug: 'casa-jacinta',
  phone: '41900000210',
  pickupAddress: 'Rua das Camélias, 210',
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
};

const parse = (change: Record<string, unknown>) =>
  storeSettingsSchema.safeParse({ ...VALID, ...change });

/** Every refused field with its code, as in `['phone INVALID_PHONE']`. */
const refusals = (change: Record<string, unknown>) =>
  parse(change).error?.issues.map(({ path, message }) => `${path.join('.')} ${message}`) ?? [];

const read = (change: Record<string, unknown>) => parse(change).data;

describe('store settings input', () => {
  it('CONF-07 refuses an empty name or address', () => {
    for (const empty of ['', undefined]) {
      expect(refusals({ name: empty, slug: empty })).toEqual(['name REQUIRED', 'slug REQUIRED']);
    }
    expect(refusals({ name: '   ' })).toEqual(['name REQUIRED']);
    expect(refusals({ name: '\u200B\u200B' })).toEqual(['name REQUIRED']);
  });

  it('CONF-39 refuses a name or address outside the limits', () => {
    expect(refusals({ name: 'ã'.repeat(80), slug: 'a-1' })).toEqual([]);
    expect(refusals({ slug: 'a'.repeat(50) })).toEqual([]);

    expect(refusals({ name: 'ã'.repeat(81) })).toEqual(['name TOO_LONG']);
    expect(refusals({ slug: 'ab' })).toEqual(['slug TOO_SHORT']);
    expect(refusals({ slug: 'a'.repeat(51) })).toEqual(['slug TOO_LONG']);
    for (const slug of ['Casa', 'casa jacinta', 'casa_1', 'jardím']) {
      expect(refusals({ slug }), slug).toEqual(['slug INVALID_SLUG']);
    }
  });

  it('CONF-08 stores the same phone with or without punctuation', () => {
    for (const phone of ['(41) 90000-0210', '41 90000 0210', '41900000210']) {
      expect(read({ phone })?.phone, phone).toBe('41900000210');
    }
  });

  it('CONF-40 refuses a phone without 10 or 11 digits', () => {
    expect(refusals({ phone: '4130000210' })).toEqual([]);
    expect(refusals({ phone: '41900000210' })).toEqual([]);

    for (const phone of [
      '413000021',
      '419000002100',
      '4190000021a',
      '+5541900000210',
      41900000210,
    ]) {
      expect(refusals({ phone }), String(phone)).toEqual(['phone INVALID_PHONE']);
    }
  });

  it('CONF-41 refuses a pickup address over 200 characters', () => {
    expect(read({ pickupAddress: `  ${'ã'.repeat(200)}  ` })?.pickupAddress).toBe('ã'.repeat(200));

    expect(refusals({ pickupAddress: 'a'.repeat(201) })).toEqual(['pickupAddress TOO_LONG']);
    // The database would answer a null character with an error.
    expect(refusals({ pickupAddress: 'Rua\0' })).toEqual(['pickupAddress INVALID_TEXT']);
  });

  it('CONF-49 reads an empty phone and address as none', () => {
    for (const empty of ['', '   ', null]) {
      expect(read({ phone: empty, pickupAddress: empty })).toMatchObject({
        phone: null,
        pickupAddress: null,
      });
    }
  });

  // A field left out would erase what is saved.
  it('CONF-05 asks for the six fields', () => {
    expect(storeSettingsSchema.safeParse({}).error?.issues.map(({ path }) => path[0])).toEqual(
      Object.keys(VALID),
    );
  });

  it('CONF-19 accepts the 16 time zones of Brazil', () => {
    expect(BRAZIL_TIMEZONES).toHaveLength(16);
    expect(new Set(BRAZIL_TIMEZONES).size).toBe(16);
    for (const timezone of BRAZIL_TIMEZONES) {
      expect(read({ timezone })?.timezone, timezone).toBe(timezone);
      expect(() => new Intl.DateTimeFormat('pt-BR', { timeZone: timezone })).not.toThrow();
    }
  });

  it('CONF-21 refuses a foreign time zone and a limit outside 1 to 365', () => {
    expect(refusals({ maxAdvanceDays: 1 })).toEqual([]);
    expect(refusals({ maxAdvanceDays: 365 })).toEqual([]);

    for (const timezone of ['America/New_York', 'UTC', 'america/sao_paulo', '']) {
      expect(refusals({ timezone }), timezone).toEqual(['timezone INVALID_TIMEZONE']);
    }
    for (const maxAdvanceDays of [0, 366, 1.5, 0.5, '30', null]) {
      expect(refusals({ maxAdvanceDays }), String(maxAdvanceDays)).toEqual([
        'maxAdvanceDays OUT_OF_RANGE',
      ]);
    }
  });

  it('CONF-10 drops the fields that other screens change', () => {
    const data = read({ minLeadHours: 0, isPickupEnabled: false, isPublished: true, id: 'x' });

    expect(data).toEqual(VALID);
  });
});
