import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConfirmDialogContent } from './confirm-dialog';

describe('ConfirmDialogContent', () => {
  it('shows that the action is being saved', () => {
    const html = renderToStaticMarkup(
      <ConfirmDialogContent
        id="cancel"
        title="Cancelar o pedido 1042?"
        confirmLabel="Cancelar e estornar"
        cancelLabel="Manter pedido"
        saving
      >
        Não dá para desfazer.
      </ConfirmDialogContent>,
    );

    const [confirm, keep] = html.match(/<button.*?<\/button>/g) ?? [];
    expect(confirm).toContain('aria-busy="true"');
    expect(keep).not.toContain('aria-busy');
  });
});
