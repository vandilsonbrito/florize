'use client';

import type { SubmitEvent } from 'react';
import { Button } from '../../../components/button/button';
import { useIsReady } from '../../../lib/use-is-ready';
import { SettingsHeader } from './settings-header';
import styles from './settings.module.css';
import { DateFields, StoreFields } from './settings-fields';
import type { StoreSettings } from './store-settings';

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const isReady = useIsReady();

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
  }

  return (
    <form method="post" noValidate className={styles.page} onSubmit={submit}>
      <SettingsHeader>
        <Button type="submit" disabled={!isReady}>
          Salvar alterações
        </Button>
      </SettingsHeader>
      <div className={styles.columns}>
        <div className={styles.main}>
          <StoreFields settings={settings} />
          <DateFields settings={settings} />
        </div>
        <div className={styles.side} />
      </div>
    </form>
  );
}
