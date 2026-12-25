'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { Button } from '../components/button/button';
import { ScreenState } from '../components/screen-state/screen-state';
import styles from './error.module.css';

/** What appears when a page cannot be built, as when the api does not answer. */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className={styles.page}>
      <ScreenState
        icon={<CloudOff />}
        title="Não foi possível abrir esta página"
        action={
          <Button icon={<RefreshCw />} onClick={retry}>
            Tentar de novo
          </Button>
        }
      >
        Confira a internet e tente de novo.
      </ScreenState>
    </main>
  );
}
