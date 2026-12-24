import { describe, expect, it } from 'vitest';
import {
  formatCountdown,
  getClockOffset,
  getDeadlineAnnouncement,
  getRemainingMs,
} from './deadline';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const SERVER_NOW = '2027-05-07T16:13:20.000Z';
const ENDS_AT = '2027-05-07T16:27:00.000Z';
const NOW = Date.parse(SERVER_NOW);

describe('getClockOffset', () => {
  it.each([
    ['right', NOW, 0],
    ['1 hour ahead', NOW + HOUR, -HOUR],
    ['1 hour behind', NOW - HOUR, HOUR],
  ])('DSYS-94 finds the difference of a clock that is %s', (_, clientNow, offset) => {
    expect(getClockOffset(SERVER_NOW, clientNow)).toBe(offset);
  });
});

describe('getRemainingMs', () => {
  it.each([0, HOUR, -HOUR])(
    'DSYS-94 gives the same time with a clock that is wrong by %i ms',
    (error) => {
      const offset = getClockOffset(SERVER_NOW, NOW + error);

      expect(getRemainingMs(ENDS_AT, NOW + error, offset)).toBe(820 * SECOND);
      expect(getRemainingMs(ENDS_AT, NOW + error + MINUTE, offset)).toBe(760 * SECOND);
    },
  );

  it('DSYS-93 reads the zone that the server sends', () => {
    expect(getRemainingMs('2027-05-07T13:27:00-03:00', NOW, 0)).toBe(820 * SECOND);
  });

  it('DSYS-98 never goes below zero', () => {
    expect(getRemainingMs(ENDS_AT, Date.parse(ENDS_AT), 0)).toBe(0);
    expect(getRemainingMs(ENDS_AT, Date.parse(ENDS_AT) + HOUR, 0)).toBe(0);
  });
});

describe('formatCountdown', () => {
  it.each([
    [820 * SECOND, '13:40'],
    [15 * MINUTE, '15:00'],
    [59_001, '01:00'],
    [59_000, '00:59'],
    [1, '00:01'],
    [0, '00:00'],
  ])('DSYS-93 writes %i ms as %s', (ms, text) => {
    expect(formatCountdown(ms)).toBe(text);
  });
});

describe('getDeadlineAnnouncement', () => {
  it.each([
    ['reaches 5 minutes', 5 * MINUTE + SECOND, 5 * MINUTE],
    ['passes 5 minutes', 5 * MINUTE + 1, 5 * MINUTE - 1],
  ])('DSYS-95 speaks when the time %s', (_, previous, current) => {
    expect(getDeadlineAnnouncement(previous, current)).toBe('Faltam 5 minutos para pagar.');
  });

  it.each([
    ['reaches 1 minute', MINUTE + SECOND, MINUTE],
    ['passes 1 minute', MINUTE + 1, MINUTE - 1],
    ['passes both limits at once, in a tab that was asleep', 6 * MINUTE, 30 * SECOND],
  ])('DSYS-96 speaks when the time %s', (_, previous, current) => {
    expect(getDeadlineAnnouncement(previous, current)).toBe('Falta 1 minuto para pagar.');
  });

  it('DSYS-95 says the time that is left when the tab slept past the 5 minutes', () => {
    expect(getDeadlineAnnouncement(6 * MINUTE, 2.5 * MINUTE)).toBe('Faltam 3 minutos para pagar.');
  });

  it.each([
    ['before 5 minutes', 6 * MINUTE, 6 * MINUTE - SECOND],
    ['when it opens at exactly 5 minutes', 5 * MINUTE, 5 * MINUTE],
    ['when it opens with 4 minutes', 4 * MINUTE, 4 * MINUTE],
    ['between the limits', 4 * MINUTE, 4 * MINUTE - SECOND],
    ['in the last minute', MINUTE, MINUTE - SECOND],
    ['when the time is over', SECOND, 0],
    ['when a tab wakes up after the end', 6 * MINUTE, 0],
  ])('DSYS-97 says nothing %s', (_, previous, current) => {
    expect(getDeadlineAnnouncement(previous, current)).toBeNull();
  });
});
