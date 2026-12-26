'use client';

import { CloudOff, RefreshCw } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { ScreenState } from '../../../components/screen-state/screen-state';
import styles from '../../error.module.css';

/** The arrangements did not load. The cart is in the browser, so nothing of it was lost. */
export default function StorefrontError({ retry }: { retry: () => void }) {
  return (
    <main className={styles.page}>
      <ScreenState
        icon={<CloudOff />}
        title="Não foi possível carregar os arranjos"
        action={
          <Button icon={<RefreshCw />} onClick={retry}>
            Tentar de novo
          </Button>
        }
      >
        Pode ser a sua internet ou um problema nosso. Seu carrinho está salvo.
      </ScreenState>
    </main>
  );
}
