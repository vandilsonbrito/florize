import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { expectUsable } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN, STAFF } from './fake-api';
import { waitForForm } from './forms';

const LIST = '/painel/areas';
const NEW = `${LIST}/novo`;
const CREATE = 'POST /api/v1/store/areas';
const CHANGE_BATEL = 'PUT /api/v1/store/areas/batel';

/** An area that crosses none of the design. */
const PORTAO = { name: 'Portão', start: '81000000', end: '81000999', fee: '18,00' };

describe('the form of a delivery area', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => api.reset());

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  async function open(path = NEW): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, path });
    pages.push(page);
    // Shorter than the limit of a test, so the error tells which step stopped.
    page.setDefaultTimeout(10_000);
    await page.waitForLoadState('networkidle');
    return page;
  }

  const findName = (page: Page) => page.getByLabel('Nome da área');
  const findStart = (page: Page) => page.getByLabel('CEP inicial');
  const findEnd = (page: Page) => page.getByLabel('CEP final');
  const findFee = (page: Page) => page.getByLabel('Taxa');
  const findSave = (page: Page) => page.getByRole('button', { name: 'Salvar área' });
  const findAlert = (page: Page) => page.getByRole('main').getByRole('alert');
  const findRow = (page: Page, name: string) => page.locator('tbody tr').filter({ hasText: name });

  async function fill(page: Page, values: Partial<typeof PORTAO> = {}): Promise<void> {
    const { name, start, end, fee } = { ...PORTAO, ...values };
    await waitForForm(page);
    await findName(page).fill(name);
    await findStart(page).fill(start);
    await findEnd(page).fill(end);
    await findFee(page).fill(fee);
    // The error of a field leaves with the focus, and moves the button.
    await findFee(page).blur();
  }

  const save = async (page: Page) => findSave(page).click();

  const readBody = (route: string) => JSON.parse(api.received(route)[0]!.body) as object;

  /** The message of the field, which a screen reader reads after its name. */
  async function expectFieldError(page: Page, field: ReturnType<typeof findName>, message: string) {
    await page.getByText(message).waitFor();
    expect(await field.getAttribute('aria-invalid')).toBe('true');
    expect(api.received(CREATE)).toHaveLength(0);
  }

  it('AREA-02 opens from "Nova área" with name, first and last CEP and fee', async () => {
    const page = await open(LIST);

    await page.getByRole('link', { name: 'Nova área' }).click();

    await findName(page).waitFor();
    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Nova área');
    for (const field of [findName, findStart, findEnd, findFee]) {
      expect(await field(page).inputValue()).toBe('');
    }
    await expectUsable(page, 'new area');
  });

  it('AREA-04 AREA-16 saves the area, with the fee in cents, and shows it in the list', async () => {
    const page = await open();
    await fill(page, { name: '  Portão ' });

    await save(page);

    await findRow(page, 'Portão').waitFor();
    expect(new URL(page.url()).pathname).toBe(LIST);
    expect(await findRow(page, 'Portão').innerText()).toContain('R$\u00a018,00');
    expect(readBody(CREATE)).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: 'Portão',
      cepStart: '81000000',
      cepEnd: '81000999',
      feeCents: 1800,
    });
  });

  it('AREA-03 opens "Editar" with the values of the area, and saves the change', async () => {
    const page = await open(LIST);
    await page.getByRole('link', { name: 'Editar Batel' }).click();
    await findName(page).waitFor();
    expect(await page.getByRole('heading', { level: 1 }).innerText()).toBe('Editar área');
    expect(await findName(page).inputValue()).toBe('Batel');
    expect(await findStart(page).inputValue()).toBe('80420-000');
    expect(await findEnd(page).inputValue()).toBe('80440-999');
    expect(await findFee(page).inputValue()).toBe('18,00');

    await findFee(page).fill('19,50');
    await findFee(page).blur();
    await save(page);

    await findRow(page, 'Batel').filter({ hasText: '19,50' }).waitFor();
    expect(readBody(CHANGE_BATEL)).toEqual({
      name: 'Batel',
      cepStart: '80420000',
      cepEnd: '80440999',
      feeCents: 1950,
    });
  });

  it('AREA-03 has no form for an area that the store does not have', async () => {
    const page = await open(`${LIST}/nada`);

    await page.getByRole('heading', { name: 'Página não encontrada' }).waitFor();
  });

  it.each([NEW, `${LIST}/batel`])('AREA-34 closes %s to the staff', async (path) => {
    api.person = STAFF;

    const page = await open(path);

    await page
      .getByRole('heading', { name: 'Só a dona ou o dono pode abrir as áreas de entrega' })
      .waitFor();
    expect(api.requests.filter(({ route }) => route.includes('/store/areas'))).toHaveLength(0);
  });

  it.each([NEW, `${LIST}/batel`])('AREA-05 leaves %s without changing anything', async (path) => {
    const page = await open(path);
    await fill(page);

    await page.getByRole('button', { name: 'Cancelar' }).click();

    await findRow(page, 'Batel').waitFor();
    expect(new URL(page.url()).pathname).toBe(LIST);
    expect(await page.locator('tbody tr').count()).toBe(4);
    expect(api.requests.filter(({ route }) => /^(POST|PUT) .*areas/.test(route))).toHaveLength(0);
  });

  it('AREA-08 names the area in conflict and its range, and keeps what was typed', async () => {
    const page = await open();
    await fill(page, { start: '80440999', end: '80450999' });

    await save(page);

    await findAlert(page).filter({ hasText: 'Batel' }).waitFor();
    expect(await findAlert(page).innerText()).toContain('Nada foi salvo');
    expect(await findAlert(page).innerText()).toContain(
      'A faixa cruza com a da área Batel, de 80420-000 a 80440-999.',
    );
    expect(await findName(page).inputValue()).toBe('Portão');
    expect(await findStart(page).inputValue()).toBe('80440-999');
    await expectUsable(page, 'conflict');
  });

  it('AREA-08 says that the range crosses another one, when the api does not say which', async () => {
    api.answer(CREATE, { status: 409, body: { code: 'AREA_OVERLAP' } });
    const page = await open();
    await fill(page);

    await save(page);

    await findAlert(page)
      .filter({ hasText: 'A faixa cruza com a de outra área ligada.' })
      .waitFor();
  });

  it.each([
    ['CEP inicial', findStart, { start: '8100000' }],
    ['CEP final', findEnd, { end: '' }],
  ])('AREA-12 asks for the 8 numbers in "%s"', async (_label, field, values) => {
    const page = await open();
    await fill(page, values);

    await save(page);

    await expectFieldError(page, field(page), 'O CEP precisa de 8 números.');
  });

  it('AREA-13 asks for a last CEP that is not before the first', async () => {
    const page = await open();
    await fill(page, { start: '81000999', end: '81000000' });

    await save(page);

    await expectFieldError(
      page,
      findEnd(page),
      'O CEP final deve ser igual ou maior que o inicial.',
    );
  });

  it.each(['', '   '])('AREA-14 asks for the name instead of "%s"', async (name) => {
    const page = await open();
    await fill(page, { name });

    await save(page);

    await expectFieldError(page, findName(page), 'Informe o nome da área.');
    await expectUsable(page, 'field error');
  });

  it.each([
    ['', 'Informe a taxa. Exemplo: 18,00.'],
    ['abc', 'Use só números. Exemplo: 18,00.'],
    ['-1', 'Use só números. Exemplo: 18,00.'],
    ['1.000,00', 'A taxa máxima é R$ 999,99.'],
    ['1,999', 'Use no máximo duas casas depois da vírgula. Exemplo: 18,00.'],
  ])('AREA-15 refuses the fee "%s" in its field', async (fee, message) => {
    const page = await open();
    await fill(page, { fee });

    await save(page);

    await expectFieldError(page, findFee(page), message);
    expect(await findFee(page).inputValue()).toBe(fee);
  });

  it('AREA-76 asks for a comma before the cents', async () => {
    const page = await open();
    await fill(page, { fee: '18.00' });

    await save(page);

    await expectFieldError(page, findFee(page), 'Use vírgula nos centavos. Exemplo: 18,00.');
  });

  it('AREA-60 says that the limit of the name is 60', async () => {
    const page = await open();
    await fill(page, { name: 'a'.repeat(61) });

    await save(page);

    await expectFieldError(page, findName(page), 'Use até 60 caracteres.');
  });

  it.each([
    ['AREA-61', { name: 'a'.repeat(60), fee: '999,99' }, 99999],
    ['AREA-62', { fee: '0,00' }, 0],
  ])('%s saves an area at the limit of the fee', async (_id, values, feeCents) => {
    const page = await open();
    await fill(page, values);

    await save(page);

    await findRow(page, '81000-000').waitFor();
    expect(readBody(CREATE)).toMatchObject({ feeCents });
  });

  it('AREA-53 keeps what was typed when the save fails, and says that nothing was saved', async () => {
    api.answer(CREATE, { status: 503, body: { code: 'SERVICE_UNAVAILABLE' } });
    const page = await open();
    await fill(page);

    await save(page);

    await findAlert(page).filter({ hasText: 'Nada foi salvo' }).waitFor();
    expect(await findAlert(page).innerText()).toContain('Não foi possível salvar a área agora.');
    expect(await findName(page).inputValue()).toBe('Portão');
    expect(await findFee(page).inputValue()).toBe('18,00');
  });

  it('AREA-54 keeps one area after a double click', async () => {
    const page = await open();
    await fill(page);

    await findSave(page).dblclick();

    await findRow(page, 'Portão').waitFor();
    expect(await findRow(page, 'Portão').count()).toBe(1);
    expect(api.areas).toHaveLength(5);
  });

  it('AREA-54 sends the same id again after an answer that was lost', async () => {
    api.answer(CREATE, { status: 0, drop: true });
    const page = await open();
    await fill(page);
    await save(page);
    await findAlert(page).filter({ hasText: 'Nada foi salvo' }).waitFor();

    api.followContractOn(CREATE);
    await save(page);

    await findRow(page, 'Portão').waitFor();
    const ids = api.received(CREATE).map(({ body }) => (JSON.parse(body) as { id: string }).id);
    expect(ids).toEqual([ids[0], ids[0]]);
  });
});
