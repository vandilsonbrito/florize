'use client';

import styles from './filter-group.module.css';

export interface FilterGroupProps<Id extends string> {
  /** What the filters choose, for screen readers, as in "Filtrar por situação". */
  label: string;
  filters: { id: Id; label: string; count: number }[];
  selected: Id;
  onSelect(id: Id): void;
}

/** One filter at a time. */
export function FilterGroup<Id extends string>({
  label,
  filters,
  selected,
  onSelect,
}: FilterGroupProps<Id>) {
  return (
    <div role="group" aria-label={label} className={styles.filters}>
      {filters.map(({ id, label: name, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === selected}
          className={styles.filter}
          onClick={() => onSelect(id)}
        >
          {`${name} (${count})`}
        </button>
      ))}
    </div>
  );
}
