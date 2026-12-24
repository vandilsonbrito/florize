import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type PageOptions, type TestBrowser } from './browser';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
// The hour of the server in the example of the sheet, which ends 13 min 40 s later.
const SERVER_NOW = '2027-05-07T16:13:20Z';
const START = 13 * MINUTE + 40 * SECOND;

describe('PaymentDeadline', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function openSheet(options: PageOptions = {}) {
    const page = await browser.openPage({ clockStoppedAt: SERVER_NOW, ...options });
    const sheet = findExample(page, 'payment-deadline', 'sheet');
    return {
      page,
      readTime: () => sheet.getByRole('timer').locator('b').innerText(),
      readAnnouncement: () => sheet.locator('[aria-live="polite"]').innerText(),
      /** Lets the time pass until this much is left. */
      waitUntilLeft: (ms: number) => page.clock.runFor(START - ms),
    };
  }

  it('DSYS-93 shows the minutes and seconds between the hour of the server and the end', async () => {
    const { page, readTime } = await openSheet();
    expect(await readTime()).toBe('13:40');

    await page.clock.runFor(SECOND);
    await expect.poll(readTime).toBe('13:39');

    await page.clock.runFor(10 * MINUTE);
    await expect.poll(readTime).toBe('03:39');
  });

  it.each([
    ['1 hour ahead', '2027-05-07T17:13:20Z', 'Pacific/Kiritimati'],
    ['1 hour behind', '2027-05-07T15:13:20Z', 'America/Los_Angeles'],
    ['in another year', '2020-01-01T00:00:00Z', 'Asia/Tokyo'],
  ])(
    'DSYS-94 shows the same time in a device that is %s',
    async (_, clockStoppedAt, timezoneId) => {
      const { page, readTime } = await openSheet({ clockStoppedAt, timezoneId });
      expect(await readTime()).toBe('13:40');

      await page.clock.runFor(100 * SECOND);

      await expect.poll(readTime).toBe('12:00');
    },
  );

  it('DSYS-95 announces the last 5 minutes', async () => {
    const { page, readTime, readAnnouncement, waitUntilLeft } = await openSheet();
    await waitUntilLeft(5 * MINUTE + SECOND);
    await expect.poll(readTime).toBe('05:01');
    expect(await readAnnouncement()).toBe('');

    await page.clock.runFor(SECOND);

    await expect.poll(readAnnouncement).toBe('Faltam 5 minutos para pagar.');
    expect(await readTime()).toBe('05:00');
  });

  it('DSYS-96 announces the last minute', async () => {
    const { page, readTime, readAnnouncement, waitUntilLeft } = await openSheet();
    await waitUntilLeft(MINUTE + SECOND);
    await expect.poll(readTime).toBe('01:01');
    expect(await readAnnouncement()).not.toContain('1 minuto');

    await page.clock.runFor(SECOND);

    await expect.poll(readAnnouncement).toBe('Falta 1 minuto para pagar.');
    expect(await readTime()).toBe('01:00');
  });

  it('DSYS-97 announces nothing else, from the start to the end', async () => {
    const { page, readTime } = await openSheet();
    await recordAnnouncements(page);

    for (let left = START; left > 0; left -= 10 * SECOND) await page.clock.runFor(10 * SECOND);
    await expect.poll(readTime).toBe('00:00');

    expect(await readRecord(page)).toEqual([
      'Faltam 5 minutos para pagar.',
      'Falta 1 minuto para pagar.',
    ]);
    // A `timer` is silent, unless someone gives it another `aria-live`.
    const timer = findExample(page, 'payment-deadline', 'sheet').getByRole('timer');
    expect(await timer.getAttribute('aria-live')).toBeNull();
  });

  it('DSYS-98 stops at 00:00 and tells the screen once', async () => {
    const page = await browser.openPage({ clockStoppedAt: SERVER_NOW });
    const example = findExample(page, 'payment-deadline');
    const readTime = () => example.getByRole('timer').locator('b').innerText();
    const readStatus = () => example.getByRole('status').innerText();
    await example.getByRole('button', { name: 'Começar um prazo de 5 segundos' }).click();
    await expect.poll(readTime).toBe('00:05');

    await page.clock.runFor(4 * SECOND);
    await expect.poll(readTime).toBe('00:01');
    expect(await readStatus()).toBe('Fim avisado 0 vezes');

    await page.clock.runFor(SECOND);
    await expect.poll(readTime).toBe('00:00');
    await expect.poll(readStatus).toBe('Fim avisado 1 vez');

    await page.clock.runFor(MINUTE);
    expect(await readTime()).toBe('00:00');
    expect(await readStatus()).toBe('Fim avisado 1 vez');
  });
});

/** Keeps in the page every text that the live region of the sheet receives. */
async function recordAnnouncements(page: Page) {
  await page.evaluate(() => {
    const record: string[] = [];
    Object.assign(window, { record });
    const region = document.querySelector('#payment-deadline-sheet [aria-live]');
    if (!region) throw new Error('No live region');
    new MutationObserver(() => record.push(region.textContent)).observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
}

function readRecord(page: Page) {
  return page.evaluate(() => (window as unknown as { record: string[] }).record);
}
