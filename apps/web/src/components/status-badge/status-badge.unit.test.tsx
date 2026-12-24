import { readFile } from 'node:fs/promises';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StatusBadge, type StatusBadgeProps } from './status-badge';

const DOCUMENT = new URL(
  '../../../../../docs/design/design-system/componentes/Situacao.md',
  import.meta.url,
);
// The rows of the table: | `code` | text | icon |
const ROWS = [
  ...(await readFile(DOCUMENT, 'utf8')).matchAll(/^\| `(\w+)` \| (.+) \| (.+) \|$/gm),
].map(([, status, text, icon]) => ({ status: status as StatusBadgeProps['status'], text, icon }));

describe('StatusBadge', () => {
  it('DSYS-67 reads the 11 codes of the document', () => {
    expect(ROWS).toHaveLength(11);
  });

  it.each(ROWS)(
    'DSYS-67 shows "$text" and the icon $icon for $status',
    ({ status, text, icon }) => {
      const html = renderToStaticMarkup(<StatusBadge status={status} />);

      expect(html.replace(/<[^>]*>/g, '')).toBe(text);
      expect(html.match(/<svg/g)).toHaveLength(1);
      expect(html).toMatch(new RegExp(`<svg [^>]*class="[^"]*\\blucide-${icon}[ "]`));
      // The text already says it.
      expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    },
  );
});
