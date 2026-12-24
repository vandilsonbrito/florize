import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startBrowser, type TestBrowser } from './browser';

/** Of the captures: pixels of the picture for each pixel of the page. */
const SCALE = 1.5;
/** In pixels of the page. A picture has no half pixel, and letters change a little on each system. */
const TOLERANCE = 2;

/** Each title of a sheet with its place in the capture: from the left and from the top. */
type Places = Record<string, [left: number, top: number]>;

describe('sheets of the captures', () => {
  let browser: TestBrowser;

  beforeAll(async () => {
    browser = await startBrowser();
  });

  afterAll(() => browser?.stop());

  async function measureSheet(title: string) {
    const page = await browser.openPage({ width: 1280 });
    const heading = page.getByRole('heading', { level: 1, name: title, exact: true });
    return heading.locator('..').evaluate((sheet) => {
      const box = sheet.getBoundingClientRect();
      const places = [...sheet.querySelectorAll('h1, h2, h3')].map((element) => {
        const { left, top } = element.getBoundingClientRect();
        return { title: element.textContent, left: left - box.left, top: top - box.top };
      });
      return { width: box.width, height: box.height, places };
    });
  }

  async function expectToMatch(title: string, capture: { height: number; places: Places }) {
    const sheet = await measureSheet(title);

    expect(sheet.width).toBe(1280);
    expect(Math.abs(sheet.height - capture.height / SCALE)).toBeLessThan(TOLERANCE);
    expect(sheet.places.map((place) => place.title)).toEqual(Object.keys(capture.places));
    for (const { title: name, left, top } of sheet.places) {
      const [captureLeft, captureTop] = capture.places[name] ?? [NaN, NaN];
      expect(Math.abs(left - captureLeft), name).toBeLessThan(TOLERANCE);
      expect(Math.abs(top - captureTop), name).toBeLessThan(TOLERANCE);
    }
  }

  it('DSYS-59 shows the base components in the places of the capture', async () => {
    await expectToMatch('Componentes base', {
      height: 2024,
      places: {
        'Componentes base': [56, 48],
        Botão: [56, 121],
        'Campo e seleção': [668, 121],
        'Caixa de marcação e interruptor': [56, 388],
        Etiqueta: [668, 388],
        Abas: [56, 567],
        Paginação: [668, 567],
        Alerta: [56, 689],
        'Aviso temporário': [668, 689],
        'Janela de confirmação': [668, 814],
        'Fechar a loja em 25 de junho?': [718, 901],
        Tabela: [56, 1130],
        Carregamento: [668, 1130],
      },
    });
  });

  it('DSYS-83 shows the components of Florize in the places of the capture', async () => {
    await expectToMatch('Componentes próprios do Florize', {
      height: 2337,
      places: {
        'Componentes próprios do Florize': [56, 48],
        'Seletor de data e horário': [56, 121],
        'Indicador de capacidade': [668, 121],
        'Aviso de prazo para pagar': [668, 290],
        'Campo de CEP': [668, 428],
        'CEP fora da área': [668, 608],
        'Cartão de pedido para a produção': [56, 785],
        'Envio de fotos': [668, 785],
        'Linha do tempo do pedido': [56, 1061],
        'Cartão de produto': [668, 1061],
      },
    });
  });
});
