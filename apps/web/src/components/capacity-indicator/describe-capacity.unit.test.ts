import { describe, expect, it } from 'vitest';
import { describeCapacity } from './describe-capacity';

describe('describeCapacity', () => {
  it.each([
    [0, 10, 'Livre'],
    [1, 10, '1 de 10 vagas ocupadas'],
    [7, 10, '7 de 10 vagas ocupadas'],
    [10, 10, 'Esgotado, 10 de 10'],
    [1, 1, 'Esgotado, 1 de 1'],
  ])('DSYS-92 describes %i of %i as "%s"', (occupied, total, text) => {
    expect(describeCapacity(occupied, total).text).toBe(text);
  });

  it('DSYS-90 shows petals up to 12 vacancies', () => {
    expect(describeCapacity(0, 1).showPetals).toBe(true);
    expect(describeCapacity(3, 12).showPetals).toBe(true);
  });

  it('DSYS-91 shows only the text from 13 vacancies on', () => {
    expect(describeCapacity(3, 13).showPetals).toBe(false);
  });
});
