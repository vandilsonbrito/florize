import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ScheduleCell } from './find-capacity-conflicts';
import { ScheduleEditor } from './schedule-editor';

const COLUMNS = [
  { id: 'friday', label: 'sex.', accessibleLabel: 'sexta' },
  { id: 'saturday', label: 'sáb.', accessibleLabel: 'sábado' },
];

/** The two cells of a row, without the header of the row. */
function renderCells(friday: ScheduleCell | null, saturday: ScheduleCell | null) {
  const html = renderToStaticMarkup(
    <ScheduleEditor
      label="Vagas"
      columns={COLUMNS}
      rows={[{ id: '10-12', label: '10h às 12h', cells: { friday, saturday } }]}
    />,
  );
  return [...html.matchAll(/<td>(.*?)<\/td>/g)].map(([, cell = '']) => ({
    name: /aria-label="([^"]*)"/.exec(cell)?.[1],
    value: /value="([^"]*)"/.exec(cell)?.[1],
    isInvalid: cell.includes('aria-invalid="true"'),
    text: cell.replace(/<[^>]*>/g, ''),
  }));
}

describe('ScheduleEditor', () => {
  it('DSYS-120 shows the vacancies and the reserved ones in each cell', () => {
    expect(renderCells({ capacity: '10', reserved: 7 }, { capacity: '6', reserved: 0 })).toEqual([
      { name: 'Vagas, sexta, 10h às 12h', value: '10', isInvalid: false, text: '7 reserv.' },
      { name: 'Vagas, sábado, 10h às 12h', value: '6', isInvalid: false, text: '0 reserv.' },
    ]);
  });

  it('DSYS-121 shows only the vacancies when the reserved ones are not given', () => {
    expect(renderCells({ capacity: '10' }, { capacity: '6' })).toEqual([
      { name: 'Vagas, sexta, 10h às 12h', value: '10', isInvalid: false, text: '' },
      { name: 'Vagas, sábado, 10h às 12h', value: '6', isInvalid: false, text: '' },
    ]);
  });

  it('shows "Fechado" in a time without a schedule', () => {
    expect(renderCells(null, { capacity: '6' })[0]).toEqual({
      name: undefined,
      value: undefined,
      isInvalid: false,
      text: 'Fechado',
    });
  });

  it('marks the cells that the screen refuses and the ones that start in conflict', () => {
    const cells = renderCells({ capacity: '0', isInvalid: true }, { capacity: '5', reserved: 7 });

    expect(cells.map(({ isInvalid }) => isInvalid)).toEqual([true, true]);
  });

  const renderTable = (rowActions?: (row: { label: string }) => string) =>
    renderToStaticMarkup(
      <ScheduleEditor
        label="Vagas"
        columns={COLUMNS}
        rows={[{ id: '10-12', label: '10h às 12h', cells: { friday: null, saturday: null } }]}
        rowActions={rowActions}
      />,
    );

  it('AGEN-07 shows the actions of each row in a column of their own', () => {
    const html = renderTable(({ label }) => `Remover ${label}`);

    expect(html).toContain('<span class="visually-hidden">Ações</span>');
    expect(html).toMatch(/<td[^>]*>Remover 10h às 12h<\/td><\/tr>/);
  });

  it('AGEN-07 has no column of actions when the screen gives none', () => {
    const html = renderTable();

    expect(html).not.toContain('Ações');
    expect(html.match(/<td/g)).toHaveLength(COLUMNS.length);
  });
});
