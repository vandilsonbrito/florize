'use client';

import type { SubmitEvent } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { ConfirmDialog } from '../../../components/confirm-dialog/confirm-dialog';
import { Toast } from '../../../components/toast/toast';
import { useIsReady } from '../../../lib/use-is-ready';
import { BrandCard } from './brand-card';
import { PublicationCard } from './publication-card';
import { DateFields, StoreFields } from './settings-fields';
import { SettingsHeader } from './settings-header';
import styles from './settings.module.css';
import type { StoreSettings } from './store-settings';
import { usePublication } from './use-publication';
import { useLogoUpload } from './use-logo-upload';
import { useSaveSettings } from './use-save-settings';

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const isReady = useIsReady();
  const save = useSaveSettings(settings.slug);
  const publication = usePublication(settings.isPublished);
  const { form, isSaving, message } = save;
  const { logoPhotoId, logoUrl } = settings;
  const upload = useLogoUpload(
    logoPhotoId && logoUrl ? { photoId: logoPhotoId, url: logoUrl } : null,
  );
  const getFieldError = (name: string) =>
    save.getFieldError(name) ?? publication.getFieldError(name);

  // The screen only keeps the refusal of the last thing that the person did.
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    publication.clear();
    save.submit(event);
  }

  function togglePublication(): void {
    save.clear();
    void publication.toggle();
  }

  return (
    <form ref={form} method="post" noValidate className={styles.page} onSubmit={submit}>
      <SettingsHeader>
        <Button type="submit" disabled={!isReady} saving={isSaving} unavailable={upload.isSending}>
          Salvar alterações
        </Button>
      </SettingsHeader>
      {message && <Alert tone="error" title={message} />}
      <div className={styles.columns}>
        <div className={styles.main}>
          <StoreFields settings={settings} getFieldError={getFieldError} />
          <DateFields settings={settings} getFieldError={getFieldError} />
        </div>
        <div className={styles.side}>
          <BrandCard
            color={settings.brandColor}
            colorError={getFieldError('brandColor')}
            upload={upload}
            logoError={getFieldError('logoPhotoId')}
          />
          <PublicationCard
            isPublished={settings.isPublished}
            isReady={isReady}
            isSending={publication.isSending}
            onToggle={togglePublication}
            items={[...publication.cardItems, ...save.cardItems]}
            message={publication.message}
          />
        </div>
      </div>
      <ConfirmDialog
        open={save.isAskingAboutAddress}
        title="Trocar o endereço da loja online?"
        confirmLabel="Trocar endereço"
        cancelLabel="Não trocar agora"
        onConfirm={save.confirmAddress}
        onCancel={save.keepAddress}
      >
        O link antigo deixa de funcionar na hora e pode ser usado por outra loja.
      </ConfirmDialog>
      <Toast toast={save.toast} onDismiss={save.dismissToast} />
    </form>
  );
}
