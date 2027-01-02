'use client';

import { useState } from 'react';
import styles from './photo.module.css';

export interface PhotoProps {
  src: string;
  /** What takes the place of a photo that does not load. */
  name: string;
  /** The size of the space, kept with and without the photo. */
  className: string;
  alt?: string;
  lazy?: boolean;
  /** For the largest thing of a page: asked for before the others. */
  priority?: boolean;
}

export function Photo({
  src,
  name,
  className,
  alt = '',
  lazy = false,
  priority = false,
}: PhotoProps) {
  const [missing, setMissing] = useState(false);

  if (missing) {
    // The name is read elsewhere on the page when there is no `alt`.
    return (
      <span
        className={`${className} ${styles.missing}`}
        data-photo-missing
        aria-hidden={alt === '' || undefined}
      >
        {name}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- the photos come from another server, in their final size
    <img
      // A photo that failed before React started tells nobody.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) setMissing(true);
      }}
      className={className}
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      fetchPriority={priority ? 'high' : undefined}
      onError={() => setMissing(true)}
    />
  );
}
