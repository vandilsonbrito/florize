import { useRef, type ChangeEvent } from 'react';
import { Button } from '../../../components/button/button';
import { PHOTO_TYPES } from '../../../components/photo-upload/validate-photos';
import styles from './logo-field.module.css';
import type { useLogoUpload } from './use-logo-upload';

interface LogoFieldProps {
  upload: ReturnType<typeof useLogoUpload>;
  /** Why the api did not save the logo. */
  saveError?: string;
}

export function LogoField({ upload, saveError }: LogoFieldProps) {
  const { logo, isSending, remove } = upload;
  const picker = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLButtonElement>(null);
  const error = upload.error ?? saveError;

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.currentTarget.files?.[0];
    // Without this, choosing the same file again would not call this function.
    event.currentTarget.value = '';
    if (file) upload.choose(file);
  }

  function handleRemove(): void {
    // Before the button leaves the page with the focus.
    chooser.current?.focus();
    remove();
  }

  return (
    <div className={styles.field} data-refused={saveError ? true : undefined}>
      <span className={styles.label}>Logo</span>
      <div className={styles.box}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- the address comes from the file storage
          <img className={styles.image} src={logo.url} alt="Logo da loja" />
        ) : (
          <span className={styles.note}>Sem logo, a vitrine mostra o nome da loja.</span>
        )}
      </div>
      <p className={styles.note}>JPG ou PNG, até 10 MB. Prefira fundo transparente ou branco.</p>
      {/* Always in the page, so that screen readers announce the text that enters it. */}
      <div role="status">{isSending && 'Enviando a logo…'}</div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button
          ref={chooser}
          variant="secondary"
          unavailable={isSending}
          onClick={() => picker.current?.click()}
        >
          {logo ? 'Trocar logo' : 'Enviar logo'}
        </Button>
        {logo && (
          <Button variant="quiet" unavailable={isSending} onClick={handleRemove}>
            Remover
          </Button>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        hidden
        onChange={handleChange}
      />
      <input type="hidden" name="logoPhotoId" value={logo?.photoId ?? ''} />
    </div>
  );
}
