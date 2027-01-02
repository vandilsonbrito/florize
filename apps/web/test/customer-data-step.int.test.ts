import type { Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { TimeChoice } from '../src/lib/time-choice';
import { expectFocusOn, expectUsable, tabTo } from './accessibility';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi } from './fake-api';
import { SLUG } from './fake-storefront';

const STORE = `/loja/${SLUG}`;
const PATH = `${STORE}/dados`;
const CART_KEY = 'florize:cart:store-casa-jacinta';
const CHOICE_KEY = 'florize:time-choice:store-casa-jacinta';

const DELIVERY: TimeChoice = {
  method: 'delivery',
  cep: '80420000',
  feeCents: 1800,
  address: { street: 'Rua Fictícia', neighborhood: 'Batel', city: 'Curitiba', state: 'PR' },
  date: '2027-05-07',
  windowId: 'window-1000',
  startsAt: '10:00',
  endsAt: '12:00',
};
const PICKUP: TimeChoice = { ...DELIVERY, method: 'pickup', cep: '', feeCents: null };

const cartOf = (quantity: number) =>
  quantity === 0
    ? []
    : [
        {
          id: 'line-astromelias',
          productId: 'astromelias',
          name: 'Buquê de astromélias',
          quantity,
          message: '',
          seenPriceCents: 15400,
        },
      ];

describe('the step of the data', () => {
  const api = new FakeApi();
  let browser: TestBrowser;
  let pages: Page[] = [];

  beforeAll(async () => {
    await api.start();
    browser = await startBrowser(api.url);
  });

  beforeEach(() => {
    api.reset();
    api.stores.get(SLUG)!.pickupAddress = 'Rua das Camélias, 210';
  });

  afterEach(async () => {
    await Promise.all(pages.map((page) => page.context().close()));
    pages = [];
  });

  afterAll(async () => {
    await browser?.stop();
    api.stop();
  });

  interface Visit {
    choice?: TimeChoice | null;
    quantity?: number;
    width?: number;
  }

  /** The cart is kept by the browser and the choice by the tab, so both are put before the step. */
  async function visit({ choice = DELIVERY, quantity = 2, width = 390 }: Visit = {}) {
    const value = JSON.stringify({ version: 1, items: cartOf(quantity) });
    const page = await browser.openPage({
      path: `${STORE}/carrinho`,
      width,
      storageState: {
        cookies: [],
        origins: [{ origin: browser.url, localStorage: [{ name: CART_KEY, value }] }],
      },
    });
    pages.push(page);
    if (choice) {
      await page.evaluate(
        ([key, text]) => sessionStorage.setItem(key!, text!),
        [CHOICE_KEY, JSON.stringify(choice)],
      );
    }
    await page.goto(`${browser.url}${PATH}`);
    return page;
  }

  async function open(options: Visit = {}): Promise<Page> {
    const page = await visit(options);
    await findPay(page).waitFor();
    return page;
  }

  const findPay = (page: Page) => page.getByRole('button', { name: 'Pagar com Pix' });
  const findName = (page: Page) => page.getByLabel('Nome completo');
  const findEmail = (page: Page) => page.getByLabel('E-mail');
  const findPhone = (page: Page) => page.getByLabel('Celular com DDD');
  const findRecipient = (page: Page) => page.getByLabel('Nome de quem recebe');
  const findRecipientPhone = (page: Page) => page.getByLabel('Celular de quem recebe (opcional)');
  const readMain = async (page: Page) =>
    (await page.getByRole('main').innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n');
  /** What a screen reader says of a field beyond its name. */
  const readDescription = (field: ReturnType<typeof findName>) =>
    field.evaluate((input) =>
      (input.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ')
        .trim(),
    );
  const findNumber = (page: Page) => page.getByLabel('Número', { exact: true });
  const findComplement = (page: Page) => page.getByLabel('Complemento (opcional)');
  const findStreetFields = (page: Page) =>
    ['Rua', 'Bairro', 'Cidade'].map((label) => page.getByLabel(label, { exact: true }));
  const findChange = (page: Page) => page.getByRole('link', { name: 'Trocar' });
  const waitForPayment = (page: Page) => page.waitForURL(/\/pagamento\//);
  const sent = () => api.requests.filter(({ route }) => !route.startsWith('GET '));

  it('CHEC-01 shows what was chosen before, after "Usar este horário"', async () => {
    const page = await visit({ choice: null });
    await page.goto(`${browser.url}${STORE}/horario`);
    await page.getByLabel('CEP de quem vai receber').fill('80420000');
    await expect.poll(() => readMain(page)).toContain('Entrega por R$ 18,00.');
    await page.getByRole('button', { name: /^14h às 16h/ }).click();
    await page.getByRole('link', { name: 'Usar este horário' }).click();

    await findPay(page).waitFor();

    expect(await page.title()).toBe('Seus dados');
    expect(await page.getByRole('img', { name: 'Etapa 2 de 3' }).count()).toBe(1);
    const text = await readMain(page);
    expect(text).toContain('qui., 6 de maio, das 14h às 16h');
    expect(text).toContain('o horário fica reservado por 20 minutos.');
    expect(text).toContain('2 arranjos\nR$ 308,00\nEntrega\nR$ 18,00\nTotal\nR$ 326,00');
  });

  it('CHEC-02 requires the name, the e-mail and the phone of who buys', async () => {
    const page = await open();

    await findPay(page).click();

    for (const field of [findName(page), findEmail(page), findPhone(page)]) {
      expect(await readDescription(field)).toContain('Preencha este campo.');
      expect(await field.getAttribute('aria-invalid')).toBe('true');
    }
    expect(await findName(page).evaluate((input) => input === document.activeElement)).toBe(true);
    expect(sent()).toEqual([]);
  });

  it('CHEC-09 shows the error below a field that is left empty, and not while it is typed', async () => {
    const page = await open();

    await findName(page).focus();
    expect(await findName(page).getAttribute('aria-invalid')).toBeNull();
    await findEmail(page).focus();

    await expect.poll(() => readDescription(findName(page))).toBe('Preencha este campo.');

    await findEmail(page).pressSequentially('rafael');
    expect(await findEmail(page).getAttribute('aria-invalid')).toBeNull();
    await findPhone(page).focus();
    await expect
      .poll(() => readDescription(findEmail(page)))
      .toContain('Confira o e-mail. Exemplo: nome@exemplo.com.');
  });

  it('CHEC-10 refuses a wrong e-mail and a phone without 11 numbers', async () => {
    const page = await open();
    await findEmail(page).fill('rafael@exemplo');
    await findPhone(page).fill('4130000142');
    await findRecipientPhone(page).fill('41 9000');

    await findPay(page).click();

    expect(await readDescription(findEmail(page))).toContain('Confira o e-mail.');
    const phone = 'Informe o DDD e o número, com 11 dígitos. Exemplo: (41) 90000-0142.';
    expect(await readDescription(findPhone(page))).toContain(phone);
    expect(await readDescription(findRecipientPhone(page))).toContain(phone);
    expect(sent()).toEqual([]);
  });

  it('CHEC-10 accepts the right values, and writes the phone as it is read', async () => {
    const page = await open();
    await findName(page).fill('Rafael Nogueira');
    await findEmail(page).fill('rafael@exemplo.com');
    await findPhone(page).fill('41900000142');
    await findRecipient(page).fill('Célia Nogueira');
    await findNumber(page).fill('85');

    expect(await findPhone(page).inputValue()).toBe('(41) 90000-0142');
    await findPay(page).click();

    await waitForPayment(page);
  });

  const findSummary = (page: Page) => page.getByRole('heading', { name: 'Seu pedido' });
  const findArrangements = (page: Page) =>
    page.getByRole('main').getByRole('listitem').filter({ hasText: 'astromélias' });
  const boxOf = async (part: Locator) => (await part.boundingBox())!;

  it.each([900, 1280, 1920])(
    'MARC-48 MARC-46 puts the summary beside the form on a window of %i px',
    async (width) => {
      const page = await open({ width });

      const name = await boxOf(findName(page));
      const title = await boxOf(findSummary(page));
      const pay = await boxOf(findPay(page));

      expect(title.x).toBeGreaterThan(name.x + name.width);
      expect(pay.x).toBe(title.x);
      expect(title.y).toBeLessThan(name.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    },
  );

  it('MARC-46 takes the widths of the design, with the short fields in pairs', async () => {
    const page = await open({ width: 1280 });

    const name = await boxOf(findName(page));
    const email = await boxOf(findEmail(page));
    const phone = await boxOf(findPhone(page));
    const pay = await boxOf(findPay(page));

    expect([name.x, name.width]).toEqual([80, 616]);
    expect([phone.y, phone.width]).toEqual([email.y, 300]);
    expect((await boxOf(findRecipientPhone(page))).y).toBe((await boxOf(findRecipient(page))).y);
    expect([pay.x, pay.width]).toEqual([808, 392]);
  });

  it.each([320, 390, 899])(
    'MARC-49 MARC-47 puts the summary after the form, without the list, on %i px',
    async (width) => {
      const page = await open({ width });

      const complement = await boxOf(findComplement(page));
      const title = await boxOf(findSummary(page));

      expect(title.y).toBeGreaterThan(complement.y + complement.height);
      expect(complement.y).toBeGreaterThan((await boxOf(findNumber(page))).y);
      expect((await boxOf(findPhone(page))).y).toBeGreaterThan((await boxOf(findEmail(page))).y);
      expect(await findArrangements(page).count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    },
  );

  it('MARC-52 shows each arrangement with its photo, its price and its card', async () => {
    const page = await open({ width: 1280 });

    const item = findArrangements(page);
    await item.locator('img').waitFor();

    expect((await item.innerText()).replaceAll('\u00a0', ' ').replace(/\n+/g, '\n')).toBe(
      '2 × Buquê de astromélias\nSem cartão\nR$ 308,00',
    );
  });

  it('MARC-81 writes the pickup in the summary, and no line of delivery', async () => {
    const page = await open({ choice: PICKUP });

    const text = await readMain(page);
    const summary = text.slice(text.indexOf('Seu pedido'));

    expect(summary).toContain('Retirada na loja\nSem taxa\nTotal\nR$ 308,00');
    expect(summary).not.toContain('Entrega');
  });

  it('MARC-60 moves the focus through the form and then the summary', async () => {
    const page = await open({ width: 1280 });

    await findComplement(page).focus();
    await page.keyboard.press('Tab');

    await expectFocusOn(page, findPay(page));
  });

  it('CHEC-03 asks for who receives the gift, with the phone as optional', async () => {
    const page = await open();

    expect(await page.getByRole('radio', { name: 'Outra pessoa, é um presente' }).isChecked()).toBe(
      true,
    );
    await findPay(page).click();

    expect(await readDescription(findRecipient(page))).toContain('Preencha este campo.');
    expect(await findRecipientPhone(page).getAttribute('aria-invalid')).toBeNull();
  });

  it('CHEC-01 puts one choice of who receives below the other, as drawn', async () => {
    const page = await open();
    const topOf = async (name: string) =>
      (await page.getByRole('radio', { name }).boundingBox())!.y;

    const gift = await topOf('Outra pessoa, é um presente');

    expect(await topOf('Eu mesmo')).toBeGreaterThan(gift + 30);
  });

  it('CHEC-04 hides the name and the phone of who receives for "Eu mesmo"', async () => {
    const page = await open();

    await page.getByRole('radio', { name: 'Eu mesmo' }).check();

    expect(await findRecipient(page).count()).toBe(0);
    expect(await findRecipientPhone(page).count()).toBe(0);
    await findName(page).fill('Rafael Nogueira');
    await findEmail(page).fill('rafael@exemplo.com');
    await findPhone(page).fill('41900000142');
    await findNumber(page).fill('85');
    await findPay(page).click();
    await waitForPayment(page);
  });

  it('CHEC-11 asks for no CPF and no bank data', async () => {
    const page = await open();

    const names = await page
      .locator('input, select, textarea')
      .evaluateAll((inputs) =>
        inputs.map((input) => (input as HTMLInputElement).labels![0]!.textContent),
      );

    expect(names.join('|')).not.toMatch(/cpf|cartão|banco|conta|agência/i);
  });

  it.each([
    ['no choice', null],
    ['no time', { ...DELIVERY, windowId: null, startsAt: null, endsAt: null }],
    ['a CEP without a fee', { ...DELIVERY, feeCents: null }],
  ])('CHEC-12 goes back to the choice of the time with %s', async (_case, choice) => {
    const page = await visit({ choice });

    await page.waitForURL(`${browser.url}${STORE}/horario`);
  });

  it.each([
    [true, 'Pagamento simulado. Nada será cobrado.'],
    [false, 'O CPF e o Pix ficam na página do Asaas. Depois você volta para cá.'],
  ])('CHEC-119 says below the button, simulated %s, what happens next', async (simulated, note) => {
    api.stores.get(SLUG)!.isPaymentSimulated = simulated;

    const page = await open();

    const text = await readMain(page);
    expect(text).toContain(note);
    expect(text.includes('Asaas')).toBe(!simulated);
  });

  it.each([true, false])(
    'ACOM-54 promises the e-mail of the order below the e-mail, simulated %s',
    async (simulated) => {
      api.stores.get(SLUG)!.isPaymentSimulated = simulated;

      const page = await open();

      // The field is described by what is written below it.
      const email = page.getByLabel('E-mail', { exact: true });
      const described = await email.evaluate((input) => {
        const id = input.getAttribute('aria-describedby');
        return id && document.getElementById(id)!.textContent;
      });
      expect(described).toBe('Enviamos aqui o link para acompanhar o pedido.');
    },
  );

  it('CHEC-77 shows the empty cart', async () => {
    const page = await visit({ quantity: 0 });

    await page.getByRole('heading', { name: 'Seu carrinho está vazio' }).waitFor();

    expect(await findPay(page).count()).toBe(0);
  });

  it('CHEC-85 asks of who picks up only the name and the phone, this one optional', async () => {
    const page = await open({ choice: PICKUP });

    expect(await page.getByRole('heading', { name: 'Quem vai retirar?' }).count()).toBe(1);
    const names = await page
      .getByRole('region', { name: 'Quem vai retirar?' })
      .locator('input:not([type=radio])')
      .evaluateAll((inputs) =>
        inputs.map((input) => (input as HTMLInputElement).labels![0]!.textContent),
      );
    expect(names).toEqual(['Nome de quem retira', 'Celular de quem retira (opcional)']);
  });

  it('CHEC-89 recovers what was typed after the step is loaded again', async () => {
    const page = await open();
    await findName(page).fill('Rafael Nogueira');
    await findRecipient(page).fill('Célia Nogueira');

    await page.reload();
    await findPay(page).waitFor();

    expect(await findName(page).inputValue()).toBe('Rafael Nogueira');
    expect(await findRecipient(page).inputValue()).toBe('Célia Nogueira');
  });

  it('CHEC-05 requires the number of the address and takes an empty complement', async () => {
    const page = await open();

    await findPay(page).click();

    expect(await readDescription(findNumber(page))).toContain('Preencha este campo.');
    expect(await findComplement(page).getAttribute('aria-invalid')).toBeNull();
  });

  it('CHEC-06 shows the address of the CEP ready, when its street is known', async () => {
    const page = await open();

    expect(await readMain(page)).toContain('Rua Fictícia, Batel, Curitiba\nCEP 80420-000\nTrocar');
    for (const field of findStreetFields(page)) expect(await field.count()).toBe(0);
  });

  it.each([
    ['failed', null, ['', '', '']],
    [
      'has no street',
      { street: null, neighborhood: 'Batel', city: 'Curitiba', state: 'PR' },
      ['', 'Batel', 'Curitiba'],
    ],
    [
      'has no neighborhood',
      { street: 'Rua Fictícia', neighborhood: null, city: 'Curitiba', state: 'PR' },
      ['Rua Fictícia', '', 'Curitiba'],
    ],
    [
      'has no city',
      { street: 'Rua Fictícia', neighborhood: 'Batel', city: null, state: 'PR' },
      ['Rua Fictícia', 'Batel', ''],
    ],
  ])(
    'CHEC-07 asks for the street, neighborhood and city when the lookup %s',
    async (_case, address, values) => {
      const page = await open({ choice: { ...DELIVERY, address } });
      const fields = findStreetFields(page);

      expect(await Promise.all(fields.map((field) => field.inputValue()))).toEqual(values);
      expect(await readMain(page)).toContain('CEP 80420-000');
      await findPay(page).click();

      const empty = fields[values.indexOf('')]!;
      expect(await readDescription(empty)).toContain('Preencha este campo.');
    },
  );

  it('CHEC-08 goes back to the choice with "Trocar" and keeps what was typed', async () => {
    const page = await open();
    await findName(page).fill('Rafael Nogueira');
    await findNumber(page).fill('85');
    await findComplement(page).fill('Ap. 32');

    await findChange(page).click();
    await page.waitForURL(`${browser.url}${STORE}/horario`);
    await page.getByRole('link', { name: 'Usar este horário' }).click();
    await findPay(page).waitFor();

    expect(await findName(page).inputValue()).toBe('Rafael Nogueira');
    expect(await findNumber(page).inputValue()).toBe('85');
    expect(await findComplement(page).inputValue()).toBe('Ap. 32');
  });

  it('CHEC-08 does not take the street typed for a CEP to another', async () => {
    const page = await open({ choice: { ...DELIVERY, address: null } });
    const [street, neighborhood] = findStreetFields(page);
    await street!.fill('Rua do Primeiro CEP');
    await findNumber(page).fill('85');

    await page.evaluate(
      ([key, text]) => sessionStorage.setItem(key!, text!),
      [
        CHOICE_KEY,
        JSON.stringify({
          ...DELIVERY,
          cep: '80010000',
          address: { street: null, neighborhood: 'Centro', city: 'Curitiba', state: 'PR' },
        }),
      ],
    );
    await page.reload();
    await findPay(page).waitFor();

    expect(await street!.inputValue()).toBe('');
    expect(await neighborhood!.inputValue()).toBe('Centro');
    expect(await findNumber(page).inputValue()).toBe('85');
  });

  it('CHEC-88 takes a number with letters', async () => {
    const page = await open();

    await findName(page).fill('Rafael Nogueira');
    await findEmail(page).fill('rafael@exemplo.com');
    await findPhone(page).fill('41900000142');
    await findRecipient(page).fill('Célia Nogueira');
    await findNumber(page).fill('s/n');
    await findPay(page).click();

    await waitForPayment(page);
  });

  it('CHEC-86 shows no address and no delivery fee for a pickup', async () => {
    const page = await open({ choice: PICKUP });

    const text = await readMain(page);
    expect(text).not.toMatch(/Rua|CEP|Número|Complemento|Só ligamos|Entrega/);
    expect(text).toContain('Total\nR$ 308,00');
    expect(await findNumber(page).count()).toBe(0);
  });

  it.each([320, 390, 1280])('CHEC-84 fits the typed address at %i px', async (width) => {
    const page = await open({ width, choice: { ...DELIVERY, address: null } });

    await findPay(page).click();

    await expectUsable(page, 'typed address with errors');
  });

  it.each([320, 390, 1280])('CHEC-09 is filled with the keyboard at %i px', async (width) => {
    const page = await open({ width });

    for (const [field, value] of [
      [findName(page), 'Rafael Nogueira'],
      [findEmail(page), 'rafael@exemplo.com'],
      [findPhone(page), '41900000142'],
    ] as const) {
      await tabTo(page, field);
      await page.keyboard.type(value);
    }
    await tabTo(page, page.getByRole('radio', { name: 'Outra pessoa, é um presente' }));
    await page.keyboard.press('ArrowDown');
    await tabTo(page, findChange(page));
    await tabTo(page, findComplement(page));
    await tabTo(page, findPay(page));
    await page.keyboard.press('Enter');

    await expectFocusOn(page, findNumber(page));
    expect(await readDescription(findNumber(page))).toContain('Preencha este campo.');
    expect(sent()).toEqual([]);
  });

  it.each([320, 390, 1280])(
    'CHEC-84 has no sideways scroll or axe finding at %i px',
    async (width) => {
      const page = await open({ width });
      await expectUsable(page, 'empty');

      await findPay(page).click();

      await expectUsable(page, 'with errors');
    },
  );
});
