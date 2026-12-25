'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Field } from '../../../components/field/field';
import { describeFound } from './describe-products';
import { listAddress, MAX_SEARCH } from './list-address';
import styles from './products.module.css';

const PAUSE_MS = 300;

interface ProductSearchProps {
  search: string;
  /** How many products the search of the list found. */
  found?: number;
}

export function ProductSearch({ search, found }: ProductSearchProps) {
  const router = useRouter();
  const [typed, setTyped] = useState(search);
  const [asked, setAsked] = useState(search);
  const [shown, setShown] = useState(search);
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The list can change without the field, as with the back button. Then the field follows it.
  if (search !== shown) {
    setShown(search);
    if (search !== asked) {
      setAsked(search);
      setTyped(search);
    }
  }

  // A search still waiting must not bring the person back after they left, or went back.
  useEffect(() => () => clearTimeout(pause.current), [search]);

  function type(value: string): void {
    setTyped(value);
    clearTimeout(pause.current);
    pause.current = setTimeout(() => ask(value.trim()), PAUSE_MS);
  }

  function ask(next: string): void {
    if (next === asked) return;
    setAsked(next);
    router.push(listAddress({ search: next, page: 1 }), { scroll: false });
  }

  return (
    <div className={styles.search}>
      <Field
        label="Buscar produto"
        name="busca"
        type="search"
        placeholder="Nome do arranjo"
        maxLength={MAX_SEARCH}
        autoComplete="off"
        value={typed}
        onChange={(event) => type(event.currentTarget.value)}
      />
      {/* Always in the page, so that screen readers announce it. */}
      <p role="status" className="visually-hidden">
        {found !== undefined && describeFound(found, search)}
      </p>
    </div>
  );
}
