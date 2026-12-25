import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Alert, type AlertProps } from './alert';

const render = (tone: AlertProps['tone']) =>
  renderToStaticMarkup(
    <Alert tone={tone} title="Agenda salva">
      Os novos horários já valem na vitrine.
    </Alert>,
  );

describe('Alert', () => {
  it('DSYS-73 interrupts the person with an error', () => {
    const html = render('error');

    expect(html).toMatch(/^<div role="alert"/);
    expect(html).not.toContain('role="status"');
  });

  it.each(['success', 'attention', 'info'] as const)(
    'DSYS-74 does not interrupt the person with the tone %s',
    (tone) => {
      const html = render(tone);

      expect(html).toMatch(/^<div role="status"/);
      expect(html).not.toContain('role="alert"');
    },
  );

  it.each([
    ['success', 'circle-check'],
    ['attention', 'clock'],
    ['info', 'info'],
    ['error', 'circle-alert'],
  ] as const)('shows the title, the text and the icon of the tone %s', (tone, icon) => {
    const html = render(tone);

    expect(html).toMatch(new RegExp(`<svg [^>]*class="[^"]*\\blucide-${icon}[ "]`));
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    expect(html).toContain('<strong>Agenda salva</strong>');
    expect(html).toContain('Os novos horários já valem na vitrine.');
  });

  it('shows the actions after the text', () => {
    const html = renderToStaticMarkup(
      <Alert tone="error" title="Não conseguimos salvar" actions={<button>Tentar de novo</button>}>
        Confira a internet.
      </Alert>,
    );

    expect(html).toMatch(/Confira a internet\..*<button>Tentar de novo<\/button>/);
  });
});
