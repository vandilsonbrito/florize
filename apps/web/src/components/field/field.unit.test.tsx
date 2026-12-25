import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Field } from './field';

/** The ids in `aria-describedby`, with the text of each one. */
function readDescriptions(html: string): string[] {
  const ids = /aria-describedby="([^"]+)"/.exec(html)?.[1]?.split(' ') ?? [];
  return ids.map((id) => {
    const content = html.split(`id="${id}"`)[1] ?? '';
    return content.slice(content.indexOf('>')).replace(/<[^>]*>/g, '|');
  });
}

describe('Field', () => {
  it('DSYS-62 describes the control with the help and the error', () => {
    const html = renderToStaticMarkup(
      <Field label="Celular" help="Só para o pedido." error="Faltam números." />,
    );

    const [help, error, ...others] = readDescriptions(html);
    expect(help).toContain('Só para o pedido.');
    expect(error).toContain('Faltam números.');
    expect(others).toEqual([]);
    expect(html).toContain('aria-invalid="true"');
  });

  it('has no description without help and error', () => {
    const html = renderToStaticMarkup(<Field label="Nome" />);

    expect(html).not.toContain('aria-describedby');
    expect(html).not.toContain('aria-invalid');
  });

  it.each([
    ['input', <Field key="1" label="Nome" name="name" />],
    [
      'select',
      <Field key="2" as="select" label="Papel" name="role">
        <option>Dona ou dono</option>
      </Field>,
    ],
    ['textarea', <Field key="3" as="textarea" label="Descrição" name="description" />],
  ])('connects the label to the %s', (tag, field) => {
    const html = renderToStaticMarkup(field);

    const id = /<label [^>]*for="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(new RegExp(`<${tag} [^>]*>`).exec(html)?.[0]).toContain(`id="${id}"`);
  });

  it('says which fields are optional', () => {
    const html = renderToStaticMarkup(<Field label="Complemento" optional />);

    expect(html.replace(/<[^>]*>/g, '')).toBe('Complemento (opcional)');
  });
});
