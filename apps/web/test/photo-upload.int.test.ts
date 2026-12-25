import type { Locator } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExample, startBrowser, type TestBrowser } from './browser';
import { isFocused } from './forms';

interface TestFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

const createFile = (name: string, mimeType: string, size = 1): TestFile => ({
  name,
  mimeType,
  buffer: Buffer.alloc(size),
});

const TULIPS = createFile('tulipas.jpg', 'image/jpeg');
const ZINNIAS = createFile('zinias.png', 'image/png');
const HEIC = createFile('tulipas.heic', '');

describe('PhotoUpload', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function openUpload() {
    const page = await browser.openPage();
    const example = findExample(page, 'photo-upload');
    const picker = example.getByRole('button', { name: 'Enviar fotos' });
    return {
      page,
      picker,
      example,
      readReceived: () => example.getByRole('status').innerText(),
      readRejected: async () => (await example.getByRole('alert').innerText()).split(/\n+/),
      async choose(...files: TestFile[]) {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), picker.click()]);
        await chooser.setFiles(files);
      },
    };
  }

  /** What the browser does when someone drags files from their computer. */
  async function drag(target: Locator, event: 'dragover' | 'drop', files: TestFile[]) {
    const contents = files.map(({ name, mimeType, buffer }) => ({
      name,
      mimeType,
      size: buffer.length,
    }));
    return target.evaluate(
      (element, { type, items }) => {
        const dataTransfer = new DataTransfer();
        for (const { name, mimeType, size } of items) {
          dataTransfer.items.add(new File([new Uint8Array(size)], name, { type: mimeType }));
        }
        const init = { dataTransfer, bubbles: true, cancelable: true };
        // `false` when the page took the event, instead of letting the browser open the file.
        return element.dispatchEvent(new DragEvent(type, init));
      },
      { type: event, items: contents },
    );
  }

  it('DSYS-107 gives the screen the files chosen with the button', async () => {
    const { choose, readReceived, example } = await openUpload();

    await choose(TULIPS, ZINNIAS);

    await expect.poll(readReceived).toBe('Arquivos recebidos: tulipas.jpg, zinias.png');
    expect(await example.getByRole('alert').count()).toBe(0);
  });

  it('DSYS-107 gives the screen the files that someone drags', async () => {
    const { picker, readReceived } = await openUpload();
    const readBorder = () => picker.evaluate((element) => getComputedStyle(element).borderTopColor);
    const border = await readBorder();

    expect(await drag(picker, 'dragover', [TULIPS])).toBe(false);
    await expect.poll(readBorder).not.toBe(border);
    expect(await drag(picker, 'drop', [TULIPS, ZINNIAS])).toBe(false);

    await expect.poll(readReceived).toBe('Arquivos recebidos: tulipas.jpg, zinias.png');
    expect(await readBorder()).toBe(border);
  });

  it('DSYS-107 takes, only once, a file dropped in any place of the component', async () => {
    const { example, picker, readReceived } = await openUpload();
    const photo = example.getByRole('img').first();
    const outside = example.getByRole('list').locator('../..');

    for (const place of [photo, picker, outside]) {
      expect(await drag(place, 'dragover', [TULIPS])).toBe(false);
      expect(await drag(place, 'drop', [TULIPS])).toBe(false);
    }

    await expect
      .poll(readReceived)
      .toBe('Arquivos recebidos: tulipas.jpg, tulipas.jpg, tulipas.jpg');
  });

  it('does not take one of its own photos as a new file', async () => {
    const { page, example } = await openUpload();
    // The browser puts the file of an image in the drag, unless the image cannot be dragged.
    await page.evaluate(() => {
      window.addEventListener('dragstart', () => (document.title = 'dragged'));
    });

    await example.getByRole('img').first().hover();
    await page.mouse.down();
    await example.getByRole('img').last().hover();
    await page.mouse.up();

    expect(await page.title()).not.toBe('dragged');
  });

  it('DSYS-108 refuses what is not JPG or PNG, with the name and the reason', async () => {
    const { choose, readReceived, readRejected } = await openUpload();

    await choose(HEIC, TULIPS);

    await expect.poll(readReceived).toBe('Arquivos recebidos: tulipas.jpg');
    expect(await readRejected()).toEqual(['tulipas.heic não é JPG nem PNG']);
  });

  it('DSYS-108 also refuses a dragged file, which the file picker cannot filter', async () => {
    const { picker, readReceived, readRejected } = await openUpload();

    await drag(picker, 'drop', [HEIC]);

    await expect.poll(readRejected).toEqual(['tulipas.heic não é JPG nem PNG']);
    expect(await readReceived()).toBe('Arquivos recebidos: nenhum');
  });

  it('DSYS-109 refuses a file of more than 10 MB, with the name and the limit', async () => {
    const { choose, readReceived, readRejected } = await openUpload();

    await choose(createFile('cravos.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1));

    await expect.poll(readRejected).toEqual(['cravos.jpg passa de 10 MB']);
    expect(await readReceived()).toBe('Arquivos recebidos: nenhum');
  });

  it('removes the refusals after a good choice, and takes the same file twice', async () => {
    const { choose, example, readRejected } = await openUpload();
    await choose(HEIC);
    await expect.poll(readRejected).toHaveLength(1);

    await choose(TULIPS);
    await expect.poll(() => example.getByRole('alert').count()).toBe(0);
    await choose(HEIC);
    await expect.poll(readRejected).toHaveLength(1);
    await choose(HEIC, HEIC);

    await expect.poll(readRejected).toHaveLength(2);
  });

  it('DSYS-110 shows the name and the percentage of a file being sent', async () => {
    const page = await browser.openPage();
    const sheet = findExample(page, 'photo-upload', 'sheet');
    const bar = sheet.getByRole('progressbar', { name: 'Enviando tulipas.jpg', exact: true });

    expect(await sheet.getByText('Enviando tulipas.jpg, 60%', { exact: true }).isVisible()).toBe(
      true,
    );
    expect(await bar.getAttribute('aria-valuenow')).toBe('60');
    const filled = await bar.evaluate(
      (track) => (track.firstElementChild?.clientWidth ?? 0) / track.clientWidth,
    );
    expect(filled).toBeCloseTo(0.6);
  });

  it('DSYS-111 tells the screen which photo to remove', async () => {
    const { example } = await openUpload();
    const readPhotos = () =>
      example
        .getByRole('img')
        .evaluateAll((photos) => photos.map((photo) => photo.getAttribute('alt')));
    expect(await readPhotos()).toEqual(['Astromélias coral', 'Cravos rosa']);

    await example.getByRole('button', { name: 'Remover foto 2', exact: true }).click();

    await expect.poll(readPhotos).toEqual(['Astromélias coral']);
  });

  it('marks the photo that the screen says is the main one', async () => {
    const { example } = await openUpload();
    const readMain = () =>
      example.getByRole('listitem').filter({ hasText: 'Principal' }).getByRole('img');
    expect(await readMain().getAttribute('alt')).toBe('Astromélias coral');

    await example.getByRole('button', { name: 'Remover foto 1', exact: true }).click();

    await expect.poll(() => readMain().getAttribute('alt')).toBe('Cravos rosa');
  });

  it('PROD-25 says which file failed and why, and offers to try it again', async () => {
    const { example, picker } = await openUpload();
    const failure = example.getByText('cravos.jpg não foi enviada. A conexão caiu.', {
      exact: true,
    });
    expect(await failure.isVisible()).toBe(true);

    await example.getByRole('button', { name: 'Tentar de novo cravos.jpg', exact: true }).click();

    await example.getByRole('progressbar', { name: 'Enviando cravos.jpg' }).waitFor();
    expect(await failure.count()).toBe(0);
    // The button left the page, and the focus stays in the component.
    expect(await isFocused(picker)).toBe(true);
  });

  it('PROD-23 names the files that are left out of the 6 photos', async () => {
    const { choose, readRejected } = await openUpload();

    // There are 2 photos, so 4 of the 6 files fit.
    await choose(
      ...['a', 'b', 'c', 'd', 'lirios', 'rosas'].map((name) =>
        createFile(`${name}.jpg`, 'image/jpeg'),
      ),
    );

    await expect
      .poll(readRejected)
      .toEqual(['Cada produto tem até 6 fotos. Ficaram de fora: lirios.jpg, rosas.jpg.']);
  });

  it('breaks the line of a long text instead of leaving a narrow window', async () => {
    const page = await browser.openPage({ width: 320 });
    const example = findExample(page, 'photo-upload');
    await example
      .locator('input[type=file]')
      .setInputFiles(createFile(`${'a'.repeat(100)}.heic`, ''));
    const alert = example.getByRole('alert');
    await alert.waitFor();

    const { right, isCut } = await alert.evaluate((element) => ({
      right: element.getBoundingClientRect().right,
      isCut: element.scrollWidth > element.clientWidth,
    }));

    expect(right).toBeLessThanOrEqual(320);
    expect(isCut).toBe(false);
  });

  it('PROD-66 keeps the focus in the component after a photo is removed', async () => {
    const { example, picker } = await openUpload();

    await example.getByRole('button', { name: 'Remover foto 2', exact: true }).press('Enter');

    await expect.poll(() => isFocused(picker)).toBe(true);
  });
});
