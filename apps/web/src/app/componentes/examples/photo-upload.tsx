'use client';

import { useState } from 'react';
import { PhotoUpload } from '../../../components/photo-upload/photo-upload';
import coral from '../photos/astromelias-coral.jpg';
import bouquet from '../photos/buque-astromelias-perto.webp';
import carnations from '../photos/cravos.jpg';
import styles from './photo-upload.module.css';

const doNothing = () => undefined;

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <div className={styles.sheet}>
      <PhotoUpload
        photos={[{ id: 'bouquet', src: bouquet.src, alt: 'Buquê de astromélias' }]}
        uploads={[{ id: 'tulips', fileName: 'tulipas.jpg', percent: 60 }]}
        onFilesAccepted={doNothing}
        onRemove={doNothing}
      />
    </div>
  );
}

const PHOTOS = [
  { id: 'coral', src: coral.src, alt: 'Astromélias coral' },
  { id: 'carnations', src: carnations.src, alt: 'Cravos rosa' },
];

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [photos, setPhotos] = useState(PHOTOS);
  const [received, setReceived] = useState<string[]>([]);
  const [isRetrying, setIsRetrying] = useState(false);
  const [leftOut, setLeftOut] = useState<string[]>([]);

  return (
    <>
      <PhotoUpload
        photos={photos.map((photo, index) => ({ ...photo, isMain: index === 0 }))}
        uploads={isRetrying ? [{ id: 'carnations', fileName: 'cravos.jpg', percent: 10 }] : []}
        failures={
          isRetrying
            ? []
            : [{ id: 'carnations', fileName: 'cravos.jpg', reason: 'A conexão caiu.' }]
        }
        onRetry={() => setIsRetrying(true)}
        leftOut={leftOut}
        onFilesAccepted={(files) => {
          setReceived((previous) => [...previous, ...files.map((file) => file.name)]);
          // A product takes 6 photos.
          setLeftOut(files.slice(6 - photos.length).map((file) => file.name));
        }}
        onRemove={(photoId) => setPhotos(photos.filter(({ id }) => id !== photoId))}
      />
      <span role="status">{`Arquivos recebidos: ${received.join(', ') || 'nenhum'}`}</span>
    </>
  );
}
