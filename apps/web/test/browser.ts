import { chromium, type BrowserContextOptions, type Locator, type Page } from 'playwright';
import { killProcesses } from '../../api/test/processes';
import type { ComponentName } from '../src/app/componentes/components';
import { getExampleId, type ExampleKind } from '../src/app/componentes/example';
import { startWeb } from './web-server';

export const COMPONENTS_PAGE = '/componentes';

export interface PageOptions extends Omit<BrowserContextOptions, 'viewport'> {
  /** The components page, unless another one is given. */
  path?: string;
  /** Width of the window, in pixels. */
  width?: number;
  /** Files that fail to load, as in `**\/*.woff2`. */
  block?: string;
  /** Keeps the JavaScript from arriving until then. The page opens without waiting for it. */
  scriptsAfter?: Promise<void>;
  /** Gives the page as soon as it starts to arrive, as while it shows its loading blocks. */
  stillArriving?: boolean;
  /**
   * Stops the clock of the page at this moment, as in `2027-05-07T13:00:00Z`. From then on, time
   * only passes with `page.clock.runFor(milliseconds)`.
   */
  clockStoppedAt?: string;
}

export interface TestBrowser {
  /** Address of the web, without a path. */
  url: string;
  /** Opens a page in a new session, so nothing is shared between two of them. */
  openPage(options?: PageOptions): Promise<Page>;
  stop(): Promise<void>;
}

/**
 * Starts the server of the image and one browser. Call it once per test file, in `beforeAll`.
 * Nothing listens on port 1: the components never need the api.
 */
export async function startBrowser(apiUrl = 'http://localhost:1'): Promise<TestBrowser> {
  const url = await startWeb({ API_URL: apiUrl, COMPONENTS_PAGE: 'on' });
  const browser = await chromium.launch();

  return {
    url,
    async openPage({
      path = COMPONENTS_PAGE,
      width = 1280,
      block,
      scriptsAfter,
      stillArriving,
      clockStoppedAt,
      ...options
    } = {}) {
      const context = await browser.newContext({ ...options, viewport: { width, height: 720 } });
      const page = await context.newPage();
      // Shorter than the limit of a test, so the error tells which step stopped.
      page.setDefaultTimeout(10_000);
      if (block !== undefined) await page.route(block, (route) => route.abort());
      if (clockStoppedAt !== undefined) {
        // The clock runs until it is stopped, and it cannot stop at a moment that already passed.
        await page.clock.install({ time: Date.parse(clockStoppedAt) - 60_000 });
        await page.clock.pauseAt(clockStoppedAt);
      }
      if (scriptsAfter !== undefined) {
        await page.route('**/*.js', async (route) => {
          await scriptsAfter;
          await route.continue();
        });
      }
      const loaded = scriptsAfter === undefined ? 'load' : 'domcontentloaded';
      await page.goto(`${url}${path}`, { waitUntil: stillArriving ? 'commit' : loaded });
      if (path === COMPONENTS_PAGE) {
        await page.locator('[data-hydrated]').waitFor({ state: 'attached' });
      }
      return page;
    },
    async stop() {
      await browser.close();
      killProcesses();
    },
  };
}

/** The example of one component. Search inside it, because names repeat in the page. */
export function findExample(page: Page, name: ComponentName, kind: ExampleKind = 'extra'): Locator {
  return page.locator(`#${getExampleId(name, kind)}`);
}
