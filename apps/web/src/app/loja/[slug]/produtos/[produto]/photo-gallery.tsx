'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { IconButton } from '../../../../../components/icon-button/icon-button';
import { Photo } from '../../../../../components/photo/photo';
import styles from './photo-gallery.module.css';

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

const readPosition = ({ scrollLeft, clientWidth }: HTMLElement) =>
  Math.round(scrollLeft / clientWidth);

/** A strip that slides with a finger, with the arrows of the keyboard and with two over it. */
export function PhotoGallery({
  name,
  photos,
}: {
  name: string;
  photos: { id: string; url: string }[];
}) {
  const [position, setPosition] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const many = photos.length > 1;

  // A finger may have moved the photos before the JavaScript arrived.
  useEffect(() => setPosition(readPosition(strip.current!)), []);

  function move(step: number) {
    const next = readPosition(strip.current!) + step;
    strip.current!.scrollTo({ left: next * strip.current!.clientWidth });
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    move(step);
  }

  return (
    <div className={styles.gallery}>
      <div
        ref={strip}
        className={styles.strip}
        role="region"
        aria-label={`Fotos de ${name}`}
        tabIndex={many ? 0 : undefined}
        onKeyDown={onKeyDown}
        onScroll={({ currentTarget }) => setPosition(readPosition(currentTarget))}
      >
        {photos.map((photo, index) => (
          <Photo
            key={photo.id}
            className={styles.photo!}
            src={photo.url}
            name={name}
            alt={many ? `${name}, foto ${index + 1}` : name}
            lazy={index > 0}
          />
        ))}
      </div>
      {many && (
        <>
          <span className={styles.arrows}>
            <IconButton
              label="Foto anterior"
              icon={<ChevronLeft />}
              aria-disabled={position === 0}
              onClick={() => move(-1)}
            />
            <IconButton
              label="Próxima foto"
              icon={<ChevronRight />}
              aria-disabled={position === photos.length - 1}
              onClick={() => move(1)}
            />
          </span>
          <div className={styles.position} aria-live="polite">
            <span className="visually-hidden">Foto </span>
            {position + 1} de {photos.length}
          </div>
        </>
      )}
    </div>
  );
}
