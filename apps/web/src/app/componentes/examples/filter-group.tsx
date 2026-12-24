'use client';

import { useState } from 'react';
import { FilterGroup } from '../../../components/filter-group/filter-group';

const FILTERS = [
  { id: 'all', label: 'Todos', count: 11 },
  { id: 'confirmed', label: 'Para preparar', count: 6 },
  { id: 'in_preparation', label: 'Em preparo', count: 1 },
  { id: 'ready', label: 'Prontos', count: 1 },
];

/** The content of the document, and the component at work. */
export function ExtraExample() {
  const [selected, setSelected] = useState('all');
  const selectedLabel = FILTERS.find(({ id }) => id === selected)?.label;

  return (
    <>
      <FilterGroup
        label="Filtrar por situação"
        filters={FILTERS}
        selected={selected}
        onSelect={setSelected}
      />
      <span role="status">{`Filtro escolhido: ${selectedLabel}`}</span>
    </>
  );
}
