'use client';

import { useState } from 'react';
import { Pagination } from '../../../components/pagination/pagination';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  const [page, setPage] = useState(1);

  return <Pagination page={page} pageCount={3} onPageChange={setPage} />;
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [{ page, changes }, setState] = useState({ page: 1, changes: 0 });
  const pageCount = 12;

  return (
    <>
      <Pagination
        page={page}
        pageCount={pageCount}
        onPageChange={(next) => setState({ page: next, changes: changes + 1 })}
      />
      <span role="status">
        {`Página ${page} de ${pageCount}, ${changes} ${changes === 1 ? 'troca' : 'trocas'}`}
      </span>
    </>
  );
}
