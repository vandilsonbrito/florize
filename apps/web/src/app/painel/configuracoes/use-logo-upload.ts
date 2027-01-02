'use client';

import { useState } from 'react';
import { MAX_PHOTO_BYTES } from '../../../components/photo-upload/validate-photos';
import { preparePhoto } from '../produtos/prepare-photo';
import { uploadPhoto } from '../produtos/upload-photo';

/** The logo on the screen, which is only saved with the rest of the settings. */
export interface Logo {
  photoId: string;
  url: string;
}

export function useLogoUpload(saved: Logo | null) {
  const [logo, setLogo] = useState(saved);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string>();

  /** The logo on the screen only changes when the new one arrives. */
  async function choose(file: File): Promise<void> {
    setError(undefined);
    setIsSending(true);
    const result = await send(file);
    setIsSending(false);
    if ('error' in result) return setError(result.error);
    setLogo(result);
  }

  function remove(): void {
    setError(undefined);
    setLogo(null);
  }

  return { logo, isSending, error, choose: (file: File) => void choose(file), remove };
}

async function send(file: File): Promise<Logo | { error: string }> {
  if (file.size > MAX_PHOTO_BYTES) return { error: `${file.name} passa de 10 MB` };
  // It looks at what is inside the file, and not at its name.
  const prepared = await preparePhoto(file).catch(() => ({
    error: `Não foi possível abrir ${file.name}`,
  }));
  if ('error' in prepared) return prepared;

  const result = await uploadPhoto(prepared, () => {});
  if ('reason' in result) {
    return { error: `Não foi possível enviar ${file.name}. Escolha o arquivo de novo.` };
  }
  return { photoId: result.photoId, url: URL.createObjectURL(prepared.file) };
}
