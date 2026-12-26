import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tabs } from './tabs';

const TABS = [
  { id: 'week', label: 'Semana padrão', content: 'A semana' },
  { id: 'day', label: 'Por data', content: 'O dia' },
];

/** The label of the open tab and the content on the screen. */
function renderOpen(openId?: string) {
  const html = renderToStaticMarkup(<Tabs label="Agenda" tabs={TABS} openId={openId} />);
  return {
    tab: /aria-selected="true"[^>]*>([^<]*)</.exec(html)?.[1],
    content: /role="tabpanel"[^>]*>([^<]*)</.exec(html)?.[1],
  };
}

describe('Tabs', () => {
  it('AGEN-02 starts with the first tab open when the screen does not choose one', () => {
    expect(renderOpen()).toEqual({ tab: 'Semana padrão', content: 'A semana' });
  });

  it('AGEN-02 opens the tab that the screen chooses', () => {
    expect(renderOpen('day')).toEqual({ tab: 'Por data', content: 'O dia' });
  });
});
