import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';
import { FakeApi, SIGNED_IN } from './fake-api';
import { waitForForm } from './forms';

const PATH = '/painel/produtos/novo';
const AUTHORIZE = 'POST /api/v1/product-photos';
const MB_10 = 10 * 1024 * 1024;

const photo = await readFile(new URL('../src/app/componentes/photos/cravos.jpg', import.meta.url));

const jpg = (name: string, buffer: Buffer = photo) => ({ name, mimeType: 'image/jpeg', buffer });
// What comes after the end of a JPG does not change the picture.
const sized = (name: string, size: number) =>
  jpg(name, Buffer.concat([photo, Buffer.alloc(size - photo.length)]));

describe('the photos of a product', () => {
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

  async function open(options: { clockStoppedAt?: string } = {}): Promise<Page> {
    const page = await browser.openPage({ ...SIGNED_IN, ...options, path: PATH });
    pages.push(page);
    // Before React answers, a chosen file would be lost.
    await waitForForm(page);
    return page;
  }

  const choose = (page: Page, ...files: ReturnType<typeof jpg>[]) =>
    page.locator('input[type=file]').setInputFiles(files);
  const findPhotos = (page: Page) => page.getByRole('main').getByRole('img');
  const readPhotos = (page: Page) =>
    findPhotos(page).evaluateAll((all) => all.map((img) => img.getAttribute('alt')));
  /** The text of each alert, one line for each file. */
  const readRefusals = async (page: Page) =>
    (await page.getByRole('main').getByRole('alert').allInnerTexts()).flatMap((text) =>
      text.split(/\n+/),
    );
  const readAuthorized = () =>
    api.received(AUTHORIZE).map(({ body }) => JSON.parse(body) as { size: number });

  const readSent = () =>
    api.requests.map(({ route }) => route).filter((route) => route.startsWith('PUT /storage/'));

  /** An answer that waits until the test lets it go. */
  function hold(route: string, status = 200): () => void {
    let release = () => {};
    const after = new Promise<void>((resolve) => (release = resolve));
    api.answer(route, { status, after });
    return release;
  }

  it('PROD-14 sends each chosen file, with its name and percentage', async () => {
    const page = await open();
    const first = hold('PUT /storage/photo-1');
    const second = hold('PUT /storage/photo-2');

    await choose(page, jpg('rosas.jpg'), jpg('lirios.jpg'));

    for (const name of ['rosas.jpg', 'lirios.jpg']) {
      await page.getByRole('progressbar', { name: `Enviando ${name}` }).waitFor();
      expect(await page.getByText(new RegExp(`^Enviando ${name}, \\d+%$`)).count()).toBe(1);
    }
    await expect.poll(() => api.received('PUT /storage/photo-2')).toHaveLength(1);
    const [sent] = api.received('PUT /storage/photo-1');
    expect(sent?.headers['content-type']).toBe('image/jpeg');
    expect(sent?.bytes.equals(photo)).toBe(true);
    expect(readAuthorized()[0]).toMatchObject({ contentType: 'image/jpeg', size: photo.length });
    first();
    second();
    await expect.poll(() => findPhotos(page).count()).toBe(2);
    expect(await page.getByRole('progressbar').count()).toBe(0);
  });

  it('VITR-56 sends the small copy first, and then the photo, as the api authorized', async () => {
    const page = await open();

    await choose(page, jpg('rosas.jpg'));

    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg']);
    expect(readSent()).toEqual(['PUT /storage/photo-1-small', 'PUT /storage/photo-1']);
    const [small] = api.received('PUT /storage/photo-1-small');
    const sha256 = createHash('sha256').update(small!.bytes).digest('base64');
    expect(readAuthorized()[0]).toMatchObject({
      small: { size: small!.bytes.length, sha256 },
    });
    expect(small!.headers).toMatchObject({
      'content-type': 'image/jpeg',
      'x-amz-checksum-sha256': sha256,
    });
  });

  it.each([
    ['copy', 'PUT /storage/photo-1-small', 1, 0],
    ['photo', 'PUT /storage/photo-1', 1, 1],
  ])(
    'VITR-56 fails the photo once when the %s is refused, and sends both again',
    async (_name, route, smallSent, largeSent) => {
      const page = await open();
      api.answer(route, { status: 500 });
      await choose(page, jpg('rosas.jpg'));
      const retry = page.getByRole('button', { name: 'Tentar de novo rosas.jpg' });
      await retry.waitFor();
      expect(await page.getByText(/^rosas\.jpg não foi enviada\./).count()).toBe(1);
      expect(api.received('PUT /storage/photo-1-small')).toHaveLength(smallSent);
      expect(api.received('PUT /storage/photo-1')).toHaveLength(largeSent);
      api.followContractOn(route);

      await retry.click();

      await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg']);
      expect(readSent().slice(smallSent + largeSent)).toEqual([
        'PUT /storage/photo-2-small',
        'PUT /storage/photo-2',
      ]);
    },
  );

  it('PROD-15 keeps the order of the choice, even when the last one arrives first', async () => {
    const page = await open();
    const first = hold('PUT /storage/photo-1');

    await choose(page, jpg('rosas.jpg'), jpg('lirios.jpg'));
    await expect.poll(() => readPhotos(page)).toEqual(['Foto lirios.jpg']);
    first();

    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg', 'Foto lirios.jpg']);
    await choose(page, jpg('cravos.jpg'));
    await expect
      .poll(() => readPhotos(page))
      .toEqual(['Foto rosas.jpg', 'Foto lirios.jpg', 'Foto cravos.jpg']);
  });

  it('PROD-16 PROD-17 PROD-18 marks the first one, and the next when it is removed', async () => {
    const page = await open();
    await choose(page, jpg('rosas.jpg'), jpg('lirios.jpg'));
    await expect.poll(() => findPhotos(page).count()).toBe(2);
    const readMain = () =>
      page.getByRole('listitem').filter({ hasText: 'Principal' }).getByRole('img');
    expect(await readMain().getAttribute('alt')).toBe('Foto rosas.jpg');
    expect(await page.getByText('Principal', { exact: true }).count()).toBe(1);

    await page.getByRole('button', { name: 'Remover foto 1' }).click();

    await expect.poll(() => readPhotos(page)).toEqual(['Foto lirios.jpg']);
    expect(await readMain().getAttribute('alt')).toBe('Foto lirios.jpg');
  });

  it('PROD-19 sends a file of exactly 10 MB', async () => {
    const page = await open();

    await choose(page, sized('grande.jpg', MB_10));

    await expect.poll(() => readPhotos(page)).toEqual(['Foto grande.jpg']);
    expect(await readRefusals(page)).toEqual([]);
  });

  it('PROD-20 refuses a file of more than 10 MB, and sends nothing of it', async () => {
    const page = await open();

    await choose(page, sized('grande.jpg', MB_10 + 1));

    await expect.poll(() => readRefusals(page)).toEqual(['grande.jpg passa de 10 MB']);
    expect(readAuthorized()).toEqual([]);
  });

  it('PROD-21 PROD-22 PROD-24 sends the others of a group with refused files', async () => {
    const page = await open();

    await choose(
      page,
      { name: 'tulipas.heic', mimeType: '', buffer: Buffer.from('heic') },
      jpg('texto.jpg', Buffer.from('não sou uma foto')),
      jpg('rosas.jpg'),
    );

    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg']);
    expect(await readRefusals(page)).toEqual([
      'tulipas.heic não é JPG nem PNG',
      'texto.jpg não é JPG nem PNG',
    ]);
    expect(readAuthorized()).toHaveLength(1);
  });

  it('PROD-23 takes only up to 6, and names the files left out', async () => {
    const page = await open();
    await choose(page, ...['1', '2', '3', '4', '5'].map((n) => jpg(`${n}.jpg`)));
    await expect.poll(() => findPhotos(page).count()).toBe(5);

    // The first one is not a photo, and does not take a place.
    await choose(
      page,
      jpg('texto.jpg', Buffer.from('texto')),
      jpg('a.jpg'),
      jpg('b.jpg'),
      jpg('c.jpg'),
    );

    await expect.poll(() => findPhotos(page).count()).toBe(6);
    await expect
      .poll(() => readRefusals(page))
      .toEqual([
        'texto.jpg não é JPG nem PNG',
        'Cada produto tem até 6 fotos. Ficaram de fora: b.jpg, c.jpg.',
      ]);
    expect((await readPhotos(page))[5]).toBe('Foto a.jpg');
    expect(readAuthorized()).toHaveLength(6);

    await page.getByRole('button', { name: 'Remover foto 6' }).click();
    await choose(page, jpg('d.jpg'));
    await expect.poll(() => readRefusals(page)).toEqual([]);
    // Or it would count as a photo of the next test.
    await expect.poll(() => readPhotos(page)).toContain('Foto d.jpg');
  });

  it.each([
    ['the storage refuses', 'PUT /storage/photo-1', { status: 500 }],
    ['the connection drops', 'PUT /storage/photo-1', { status: 500, drop: true }],
    ['the api does not authorize', AUTHORIZE, { status: 500, body: { code: 'INTERNAL_ERROR' } }],
  ])('PROD-25 says which file failed when %s, and sends it again', async (_name, route, answer) => {
    const page = await open();
    api.answer(route, answer);

    await choose(page, jpg('rosas.jpg'));

    const retry = page.getByRole('button', { name: 'Tentar de novo rosas.jpg' });
    await retry.waitFor();
    expect(await page.getByText(/^rosas\.jpg não foi enviada\./).count()).toBe(1);
    expect(await findPhotos(page).count()).toBe(0);
    api.followContractOn(route);

    await retry.click();

    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg']);
    expect(await retry.count()).toBe(0);
    // Another authorization for the second attempt.
    expect(readAuthorized()).toHaveLength(2);
  });

  it('PROD-25 keeps the place of the failed one, and the other photos', async () => {
    const page = await open();
    api.answer('PUT /storage/photo-1', { status: 500 });
    await choose(page, jpg('rosas.jpg'), jpg('lirios.jpg'));
    await expect.poll(() => readPhotos(page)).toEqual(['Foto lirios.jpg']);

    await page.getByRole('button', { name: 'Tentar de novo rosas.jpg' }).click();

    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg', 'Foto lirios.jpg']);
  });

  const STOPPED_CLOCK = { clockStoppedAt: '2027-05-07T13:00:00Z' };
  const findSave = (page: Page) => page.getByRole('button', { name: 'Salvar produto' });
  const findFailure = (page: Page) =>
    page.getByText('rosas.jpg não foi enviada. A conexão caiu ou o armazenamento não respondeu.');

  it('PROD-25 PROD-26 gives up an upload that stopped for one minute', async () => {
    const page = await open(STOPPED_CLOCK);
    // The storage takes the file and never answers, with the connection open.
    hold('PUT /storage/photo-1');
    await choose(page, jpg('rosas.jpg'));
    await expect.poll(() => api.received('PUT /storage/photo-1').length).toBe(1);

    await page.clock.runFor(59_000);
    expect(await findFailure(page).count()).toBe(0);
    expect(await findSave(page).getAttribute('aria-disabled')).toBe('true');
    await page.clock.runFor(1_000);

    await findFailure(page).waitFor({ timeout: 5_000 });
    expect(await findSave(page).getAttribute('aria-disabled')).toBeNull();
    await page.getByRole('button', { name: 'Tentar de novo rosas.jpg' }).click();
    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg']);
  });

  it('VITR-56 gives up a copy that stopped for one minute, without sending the photo', async () => {
    const page = await open(STOPPED_CLOCK);
    hold('PUT /storage/photo-1-small');
    await choose(page, jpg('rosas.jpg'));
    await expect.poll(() => api.received('PUT /storage/photo-1-small').length).toBe(1);

    await page.clock.runFor(60_000);

    await findFailure(page).waitFor({ timeout: 5_000 });
    expect(api.received('PUT /storage/photo-1')).toEqual([]);
  });

  /** In the place of the request to the storage, so that the test says when the upload moves. */
  interface FakeUpload {
    upload: { onprogress(event: { loaded: number; total: number }): void };
    status: number;
    onloadend(): void;
  }
  type FakeWindow = Window & { sent?: FakeUpload };

  const replaceUpload = (page: Page) =>
    page.evaluate(() => {
      window.XMLHttpRequest = class {
        upload = {};
        status = 0;
        onloadend = () => {};
        isSmall = false;
        open(_method: string, url: string) {
          this.isSmall = url.endsWith('-small');
        }
        setRequestHeader() {}
        send() {
          // The small copy arrives at once: the test drives the upload of the photo.
          if (this.isSmall) {
            this.status = 200;
            queueMicrotask(() => this.onloadend());
          } else {
            (window as FakeWindow).sent = this as unknown as FakeUpload;
          }
        }
        abort() {
          this.onloadend();
        }
      } as unknown as typeof XMLHttpRequest;
    });

  it('PROD-25 PROD-26 keeps an upload that moves, however long it takes', async () => {
    const page = await open(STOPPED_CLOCK);
    await replaceUpload(page);
    await choose(page, jpg('rosas.jpg'));
    await page.waitForFunction(() => (window as FakeWindow).sent !== undefined);

    for (const loaded of [1, 2, 3]) {
      await page.clock.runFor(50_000);
      await page.evaluate(
        (sent) => (window as FakeWindow).sent!.upload.onprogress({ loaded: sent, total: 4 }),
        loaded,
      );
    }

    expect(await findFailure(page).count()).toBe(0);
    await page.getByText('Enviando rosas.jpg, 75%').waitFor({ timeout: 5_000 });
    await page.evaluate(() => {
      const sent = (window as FakeWindow).sent!;
      sent.status = 200;
      sent.onloadend();
    });
    await expect.poll(() => readPhotos(page)).toEqual(['Foto rosas.jpg']);
  });
});
