'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { useTransition } from 'react';
import { Button } from '../../../components/button/button';
import { Loading } from '../../../components/loading/loading';
import { ScreenState } from '../../../components/screen-state/screen-state';
import styles from '../../error.module.css';

export default function OrderError({ retry }: { retry: () => void }) {
  // Pending for as long as the server builds the page again.
  const [isRetrying, startRetry] = useTransition();

  return (
    <main className={styles.page}>
      {isRetrying ? (
        <Loading label="Carregando seu pedido" />
      ) : (
        <ScreenState
          icon={<CloudOff />}
          title="Não conseguimos carregar seu pedido"
          action={
            <Button icon={<RefreshCw />} onClick={() => startRetry(retry)}>
              Tentar de novo
            </Button>
          }
        >
          Pode ser a sua internet ou um problema nosso.
        </ScreenState>
      )}
    </main>
  );
}
