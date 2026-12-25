'use client';

import { SearchX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '../../../components/button/button';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { listAddress } from './list-address';

export function NoResults({ search }: { search: string }) {
  const router = useRouter();

  function clear(): void {
    // Before the button leaves the page with the focus.
    document.querySelector<HTMLElement>('input[name="busca"]')?.focus();
    router.push(listAddress({ search: '', page: 1 }));
  }

  return (
    <ScreenState
      icon={<SearchX />}
      title={`Nada encontrado para “${search}”`}
      headingLevel={2}
      action={
        <Button variant="secondary" onClick={clear}>
          Limpar busca
        </Button>
      }
    >
      Confira o nome digitado ou veja todos os arranjos.
    </ScreenState>
  );
}
