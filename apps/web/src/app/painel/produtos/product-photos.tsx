'use client';

import { PhotoUpload } from '../../../components/photo-upload/photo-upload';
import styles from './products.module.css';
import type { usePhotoUploads } from './use-photo-uploads';

export function ProductPhotos({ uploads }: { uploads: ReturnType<typeof usePhotoUploads> }) {
  return (
    <section className={styles.photos}>
      <h2>Fotos</h2>
      <PhotoUpload
        photos={uploads.photos.map(({ key, url, fileName }, index) => ({
          id: key,
          src: url,
          // A saved photo has no name of file.
          alt: fileName ? `Foto ${fileName}` : `Foto ${index + 1}`,
          isMain: index === 0,
        }))}
        uploads={uploads.uploads}
        failures={uploads.failures}
        onRetry={uploads.retry}
        leftOut={uploads.leftOut}
        refusals={uploads.refusals}
        onFilesAccepted={uploads.add}
        onRemove={uploads.remove}
      />
    </section>
  );
}
