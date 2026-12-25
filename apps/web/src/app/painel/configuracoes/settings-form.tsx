'use client';

import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Toast } from '../../../components/toast/toast';
import { useIsReady } from '../../../lib/use-is-ready';
import { DateFields, StoreFields } from './settings-fields';
import { SettingsHeader } from './settings-header';
import styles from './settings.module.css';
import type { StoreSettings } from './store-settings';
import { useSaveSettings } from './use-save-settings';

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const isReady = useIsReady();
  const { form, submit, isSaving, toast, dismissToast, message, getFieldError } = useSaveSettings();

  return (
    <form ref={form} method="post" noValidate className={styles.page} onSubmit={submit}>
      <SettingsHeader>
        <Button type="submit" disabled={!isReady} saving={isSaving}>
          Salvar alterações
        </Button>
      </SettingsHeader>
      {message && <Alert tone="error" title={message} />}
      <div className={styles.columns}>
        <div className={styles.main}>
          <StoreFields settings={settings} getFieldError={getFieldError} />
          <DateFields settings={settings} getFieldError={getFieldError} />
        </div>
        <div className={styles.side} />
      </div>
      <Toast toast={toast} onDismiss={dismissToast} />
    </form>
  );
}
