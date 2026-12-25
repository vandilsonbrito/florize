import { describe, expect, it } from 'vitest';
import { TIMEZONES } from './timezones';

const ids = TIMEZONES.map(({ id }) => id);
const names = TIMEZONES.map(({ name }) => name);

describe('time zones of Brazil', () => {
  it('CONF-19 names the 16 time zones, once each, in alphabetical order', () => {
    expect(new Set(ids).size).toBe(16);
    expect(new Set(names).size).toBe(16);
    expect(names).toEqual([...names].sort(new Intl.Collator('pt-BR').compare));
  });

  it('CONF-19 has only time zones that exist', () => {
    for (const timeZone of ids) {
      expect(() => new Intl.DateTimeFormat('pt-BR', { timeZone })).not.toThrow();
    }
  });

  it('CONF-18 shows the default time zone as São Paulo', () => {
    expect(TIMEZONES.find(({ id }) => id === 'America/Sao_Paulo')?.name).toBe('São Paulo');
  });
});
