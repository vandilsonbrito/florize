import type { Page } from 'playwright';

/**
 * Loads the page again and tells what each request of it sent as `Referer`. With a route, the
 * browser asks for every file again, and not only for the ones it does not have.
 */
export async function readReferers(page: Page) {
  await page.route('**/*', (route) => route.continue());
  const sent: Promise<{ type: string; referer: string }>[] = [];
  page.on('request', (request) => {
    sent.push(
      request.allHeaders().then(({ referer = '' }) => ({ type: request.resourceType(), referer })),
    );
  });
  await page.reload({ waitUntil: 'networkidle' });
  return Promise.all(sent);
}
