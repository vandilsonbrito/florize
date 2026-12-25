'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../icon-button/icon-button';
import { getTargetPage } from './get-target-page';
import styles from './pagination.module.css';

export interface PaginationProps {
  /** The first one is 1. */
  page: number;
  pageCount: number;
  /** Only when the page really changes. */
  onPageChange(page: number): void;
}

/** For lists with more than 20 items. */
export function Pagination({ page, pageCount, onPageChange }: PaginationProps) {
  const numbers = Array.from({ length: pageCount }, (_, index) => index + 1);

  function goTo(target: number) {
    const targetPage = getTargetPage(target, pageCount);
    if (targetPage !== page) onPageChange(targetPage);
  }

  return (
    <nav aria-label="Páginas" className={styles.pages}>
      {/* `aria-disabled`, because `disabled` would take the focus away from the person. */}
      <IconButton
        label="Página anterior"
        icon={<ChevronLeft />}
        aria-disabled={page <= 1}
        onClick={() => goTo(page - 1)}
      />
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          aria-current={number === page ? 'page' : undefined}
          className={styles.number}
          onClick={() => goTo(number)}
        >
          {number}
        </button>
      ))}
      <IconButton
        label="Próxima página"
        icon={<ChevronRight />}
        aria-disabled={page >= pageCount}
        onClick={() => goTo(page + 1)}
      />
    </nav>
  );
}
