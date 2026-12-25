import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';

const SOURCE = new URL('../src/app/painel/produtos/prepare-photo.ts', import.meta.url);

interface Picture {
  width: number;
  height: number;
  type: 'image/jpeg' | 'image/png' | 'image/gif';
}

describe('preparePhoto', () => {
  let browser: TestBrowser;
  let page: Page;

  beforeAll(async () => {
    browser = await startBrowser();
    page = await browser.openPage();
    // The module as it is, without the types, run by the browser.
    const code = stripTypeScriptTypes(await readFile(SOURCE, 'utf8'));
    await page.addScriptTag({
      type: 'module',
      content: `${code}\nwindow.preparePhoto = preparePhoto;`,
    });
    await page.waitForFunction(() => 'preparePhoto' in window);
  });

  afterAll(() => browser?.stop());

  /** A picture drawn by the browser, with the left half red and the right half blue. */
  async function draw({ width, height, type }: Picture): Promise<Buffer> {
    const base64 = await page.evaluate(
      async ({ width, height, type }) => {
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext('2d')!;
        context.fillStyle = 'red';
        context.fillRect(0, 0, width / 2, height);
        context.fillStyle = 'blue';
        context.fillRect(width / 2, 0, width / 2, height);
        const blob = await canvas.convertToBlob({ type });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
      },
      { width, height, type },
    );
    return Buffer.from(base64, 'base64');
  }

  /** The mark that a phone puts in a JPG taken with it on its side. */
  function markAsTurned(jpg: Buffer): Buffer {
    const exif = Buffer.from(
      'ffe1002245786966000049492a0008000000010012010300010000000600000000000000',
      'hex',
    );
    return Buffer.concat([jpg.subarray(0, 2), exif, jpg.subarray(2)]);
  }

  /** What `preparePhoto` gives for a file, and how the result looks. */
  function prepare(name: string, type: string, content: Buffer) {
    return page.evaluate(
      async ({ name, type, base64 }) => {
        const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
        const file = new File([bytes], name, { type });
        const result = await window.preparePhoto(file);
        if ('error' in result) return { error: result.error };
        const sent = new Uint8Array(await result.file.arrayBuffer());
        const bitmap = await createImageBitmap(result.file);
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        const readColour = (y: number) => {
          const [red = 0, , blue = 0] = context.getImageData(bitmap.width / 2, y, 1, 1).data;
          return red > blue ? 'red' : 'blue';
        };
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', sent));
        return {
          width: bitmap.width,
          height: bitmap.height,
          contentType: result.contentType,
          fileType: result.file.type,
          isSame: sent.length === bytes.length && sent.every((byte, i) => byte === bytes[i]),
          top: readColour(2),
          bottom: readColour(bitmap.height - 3),
          isHashOfTheSent: result.sha256 === btoa(String.fromCharCode(...digest)),
        };
      },
      { name, type, base64: content.toString('base64') },
    );
  }

  it('PROD-82 reduces a turned photo to 1600 pixels, the right side up', async () => {
    const jpg = await draw({ width: 4000, height: 3000, type: 'image/jpeg' });

    const result = await prepare('deitada.jpg', 'image/jpeg', markAsTurned(jpg));

    expect(result).toMatchObject({
      width: 1200,
      height: 1600,
      contentType: 'image/jpeg',
      fileType: 'image/jpeg',
      // A quarter turn: what was at the left is at the top.
      top: 'red',
      bottom: 'blue',
      isHashOfTheSent: true,
    });
  });

  it.each([
    ['image/jpeg', 'foto.jpg'],
    ['image/png', 'foto.png'],
  ] as const)('PROD-82 keeps the format of a %s', async (type, name) => {
    const result = await prepare(name, type, await draw({ width: 1601, height: 800, type }));

    expect(result).toMatchObject({
      width: 1600,
      height: 800,
      contentType: type,
      fileType: type,
      isHashOfTheSent: true,
    });
  });

  it.each([
    [1600, 900],
    [900, 1600],
  ])('PROD-83 sends a photo of %i by %i as it is', async (width, height) => {
    const content = await draw({ width, height, type: 'image/jpeg' });

    const result = await prepare('foto.jpg', 'image/jpeg', content);

    expect(result).toMatchObject({ width, height, isSame: true, isHashOfTheSent: true });
  });

  it('PROD-22 takes the format from the content, and not from the name', async () => {
    const png = await draw({ width: 40, height: 30, type: 'image/png' });

    const result = await prepare('foto.jpg', 'image/jpeg', png);

    expect(result).toMatchObject({ contentType: 'image/png', isSame: true });
  });

  it.each([
    ['text', () => Promise.resolve(Buffer.from('não sou uma foto'))],
    [
      'a GIF',
      () =>
        Promise.resolve(Buffer.from('R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs=', 'base64')),
    ],
    [
      'a cut JPG',
      async () => (await draw({ width: 400, height: 300, type: 'image/jpeg' })).subarray(0, 200),
    ],
    ['an empty file', () => Promise.resolve(Buffer.alloc(0))],
  ])('PROD-21 refuses %s with a .jpg name', async (_name, read) => {
    const result = await prepare('x.jpg', 'image/jpeg', await read());

    expect(result).toEqual({ error: 'x.jpg não é JPG nem PNG' });
  });
});

declare global {
  interface Window {
    preparePhoto: typeof import('../src/app/painel/produtos/prepare-photo').preparePhoto;
  }
}
