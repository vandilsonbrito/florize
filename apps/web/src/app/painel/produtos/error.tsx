'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { ScreenState } from '../../../components/screen-state/screen-state';
import styles from '../../error.module.css';

export default function ProductsError({ retry }: { retry: () => void }) {
  return (
    <main className={styles.page}>
      <ScreenState
        icon={<CloudOff />}
        title="Não foi possível carregar os produtos"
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
