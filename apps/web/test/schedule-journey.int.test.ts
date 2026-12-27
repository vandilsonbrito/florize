import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { migrate } from '../../api/test/migrate';
import { startPostgres, type TestDatabase } from '../../api/test/postgres';
import { startProcess } from '../../api/test/processes';
import { formatDate } from '../src/lib/date-texts';
import { startBrowser, type TestBrowser } from './browser';
import { waitForForm } from './forms';

const PASSWORD = 'uma senha de teste';
const SLUG = 'casa-jacinta';

interface Places {
  windowId: string;
  date: string;
  units: number;
}

/**
 * `reserve` has no route: the orders will call it inside the api. The test calls the compiled
 * class on the same database. The path is built so the web does not type check the api.
 */
async function startReservations(databaseUrl: string) {
  const load = (path: string) =>
    import(/* @vite-ignore */ new URL(`../../api/dist/${path}.js`, import.meta.url).href);
  const { DatabaseService } = await load('shared/database/database.service');
  const { Reservations } = await load('scheduling/application/reservations');
  const { StoreScheduleService } = await load('tenants/store-schedule.service');
  const { StoreRepository } = await load('tenants/store.repository');
  const { WeekRepository } = await load('scheduling/infrastructure/week.repository');
  const { SlotRepository } = await load('scheduling/infrastructure/slot.repository');

  const database = new DatabaseService({ DATABASE_URL: databaseUrl });
  const reservations = new Reservations(
    new StoreScheduleService(new StoreRepository()),
    new WeekRepository(),
    new SlotRepository(),
  );
  return {
    reserve: (tenantId: string, places: Places): Promise<string> =>
      database.withTenant(tenantId, (tx: unknown) => reservations.reserve(tx, places)),
    stop: (): Promise<void> => database.onApplicationShutdown(),
  };
}

/** The first saturday at least one week after today, so no lead time gets in the way. */
function findSaturday(today: string, weeksLater = 0): string {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7 + ((6 - date.getUTCDay() + 7) % 7) + weeksLater * 7);
  return date.toISOString().slice(0, 10);
}

describe('the journey of the schedule, with the real api and database', () => {
  let database: TestDatabase;
  let browser: TestBrowser;
  let reservations: Awaited<ReturnType<typeof startReservations>>;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    // The api accepts writes only from the web, whose address is known after it starts.
    const port = await findFreePort();
    browser = await startBrowser(`http://127.0.0.1:${port}`);
    const api = startProcess('dist/main.js', {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: 'test-only-fake-link-token-secret',
      PAYMENT_PROVIDER: 'simulated',
      S3_BUCKET: 'test-only-bucket',
      S3_REGION: 'us-east-1',
      WEB_ORIGIN: browser.url,
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    reservations = await startReservations(database.url('florize_app'));
  });

  afterAll(async () => {
    await reservations?.stop();
    // It also ends the api.
    await browser?.stop();
    await database?.stop();
  });

  const findField = (page: Page, label: string) => page.getByLabel(label, { exact: true });
  const findButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const findTab = (page: Page, name: string) => page.getByRole('tab', { name });
  const findDay = (page: Page) => page.getByRole('region', { name: 'Horários da data' });
  const findCard = (page: Page, title: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: title }) });

  async function signUp(): Promise<Page> {
    const page = await browser.openPage({ path: '/cadastro' });
    page.setDefaultTimeout(10_000);
    await waitForForm(page);
    await findField(page, 'Nome da loja').fill('Casa Jacinta');
    await findField(page, 'Endereço da loja online').fill(SLUG);
    await findField(page, 'Seu nome').fill('Marina Lopes');
    await findField(page, 'E-mail').fill('marina@exemplo.com');
    await findField(page, 'Senha').fill(PASSWORD);
    await findButton(page, 'Criar loja').click();
    await page.waitForURL('**/painel/agenda');
    await page.waitForLoadState('networkidle');
    return page;
  }

  /** What the api answers to the page, with its cookie. */
  const readApi = <Body>(page: Page, path: string) =>
    page.evaluate(async (path) => (await fetch(path)).json(), path) as Promise<Body>;

  async function fillSaturdayTime(page: Page, startsAt: string, endsAt: string): Promise<void> {
    await findButton(page, 'Novo horário').click();
    await findField(page, 'Início').fill(startsAt);
    await findField(page, 'Fim').fill(endsAt);
    await page.getByRole('checkbox', { name: 'sábado', exact: true }).check();
    await findField(page, 'Vagas').fill('10');
    await findButton(page, 'Adicionar à grade').click();
  }

  async function saveWeek(page: Page): Promise<void> {
    const answered = page.waitForResponse((response) => response.request().method() === 'PUT');
    await findButton(page, 'Salvar agenda').click();
    expect((await answered).status()).toBe(200);
  }

  /** The time, the vacancies and the reserved ones of each line, once the date is on the screen. */
  async function readDay(page: Page, date: string) {
    await page.getByRole('heading', { name: `Horários de ${formatDate(date)}` }).waitFor();
    await findDay(page).locator('tbody tr').first().waitFor();
    return findDay(page)
      .locator('tbody tr')
      .evaluateAll((rows) =>
        (rows as HTMLTableRowElement[]).map((row) => [
          row.cells[0]!.innerText,
          row.cells[1]!.querySelector('input')?.value,
          row.cells[1]!.querySelector('small')!.innerText,
        ]),
      );
  }

  it('AGEN-01 AGEN-18 AGEN-19 AGEN-22 AGEN-32 AGEN-43 AGEN-45 AGEN-75 sets the week, changes it around a reservation, blocks and closes', async () => {
    const page = await signUp();
    expect(await findTab(page, 'Semana padrão').getAttribute('aria-selected')).toBe('true');

    await fillSaturdayTime(page, '08:00', '12:00');
    await saveWeek(page);
    await page.getByText('Agenda salva.').waitFor();

    const { today } = await readApi<{ today: string }>(page, '/api/v1/store/schedule');
    const reserved = findSaturday(today);
    const free = findSaturday(today, 1);
    const { windows } = await readApi<{ windows: { id: string }[] }>(
      page,
      `/api/v1/store/schedule/days/${reserved}`,
    );
    const [tenant] = await database.query<{ id: string }>(
      'florize_migrator',
      'SELECT id FROM tenants WHERE slug = $1',
      [SLUG],
    );
    const tenantId = tenant!.id;
    const places = { windowId: windows[0]!.id, date: reserved, units: 2 };
    await reservations.reserve(tenantId, places);

    await findButton(page, 'Editar 8h às 12h').click();
    await findField(page, 'Fim').fill('10:00');
    await findButton(page, 'Salvar horário').click();
    await fillSaturdayTime(page, '10:00', '12:00');
    await saveWeek(page);

    // The saturday with the reservation keeps its time, still open to new ones.
    await page.getByRole('link', { name: formatDate(reserved) }).click();
    expect(await findTab(page, 'Por data').getAttribute('aria-selected')).toBe('true');
    expect(await readDay(page, reserved)).toEqual([['8h às 12h', '10', '2 reserv.']]);
    await reservations.reserve(tenantId, { ...places, units: 1 });

    await findField(page, 'Data').first().fill(free);
    expect(await readDay(page, free)).toEqual([
      ['8h às 10h', '10', '0 reserv.'],
      ['10h às 12h', '10', '0 reserv.'],
    ]);

    await findField(page, 'Data').first().fill(reserved);
    expect(await readDay(page, reserved)).toEqual([['8h às 12h', '10', '3 reserv.']]);
    await findDay(page).getByRole('textbox', { name: 'Vagas, sábado, 8h às 12h' }).fill('1');
    await findButton(page, 'Salvar vagas de 8h às 12h').click();
    const refused = page.getByRole('alert').filter({ hasText: 'reserv' });
    await refused.getByRole('button', { name: 'Bloquear horário' }).click();
    await refused.waitFor({ state: 'detached' });
    await findDay(page).getByText('8h às 12h, bloqueado').waitFor();
    await expect(reservations.reserve(tenantId, { ...places, units: 1 })).rejects.toMatchObject({
      code: 'SLOT_UNAVAILABLE',
    });

    await findButton(page, 'Fechar uma data').click();
    await findButton(page, 'Fechar data').click();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByText('3 arranjos estão reservados').waitFor();
    await confirmation.getByRole('button', { name: 'Fechar data' }).click();
    await page.getByRole('status').filter({ hasText: '3 arranjos continuam' }).waitFor();
    const closures = findCard(page, 'Datas fechadas');
    await closures.locator('strong').getByText(formatDate(reserved)).waitFor();

    await findButton(page, `Reabrir ${formatDate(reserved)}`).click();
    await closures.getByText('Nenhuma data fechada.').waitFor();
    await page.getByText('Data fechada', { exact: true }).waitFor({ state: 'detached' });
    // The time that was blocked stays blocked.
    expect(await readDay(page, reserved)).toEqual([['8h às 12h, bloqueado', '10', '3 reserv.']]);
  });
});
