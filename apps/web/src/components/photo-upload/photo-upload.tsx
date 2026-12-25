'use client';

import { CircleAlert, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { joinClasses } from '../../lib/join-classes';
import { IconButton } from '../icon-button/icon-button';
import styles from './photo-upload.module.css';
import { PHOTO_TYPES, validatePhotos, type RejectedPhoto } from './validate-photos';

interface Photo {
  id: string;
  src: string;
  alt: string;
  isMain?: boolean;
}

interface Upload {
  id: string;
  fileName: string;
  percent: number;
}

export interface PhotoUploadProps {
  photos: Photo[];
  /** The files being sent now. */
  uploads: Upload[];
  /** Gets only JPG and PNG files of up to 10 MB. The component shows why it refused the others. */
  onFilesAccepted(files: File[]): void;
  onRemove(photoId: string): void;
}

export function PhotoUpload({ photos, uploads, onFilesAccepted, onRemove }: PhotoUploadProps) {
  const [rejected, setRejected] = useState<RejectedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  function receiveFiles(files: File[]) {
    const result = validatePhotos(files);
    setRejected(result.rejected);
    if (result.accepted.length > 0) onFilesAccepted(result.accepted);
  }

  function handleDragOver(event: DragEvent) {
    // Without this, the browser does not allow the drop.
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave({ currentTarget, relatedTarget }: DragEvent) {
    // Going from one part of the component to another is not leaving it.
    if (!currentTarget.contains(relatedTarget as Node | null)) setIsDragging(false);
  }

  function handleDrop(event: DragEvent) {
    // Without this, the browser leaves the page to open the file.
    event.preventDefault();
    setIsDragging(false);
    receiveFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <div
      className={styles.upload}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.row}>
        {photos.length > 0 && <PhotoList photos={photos} onRemove={onRemove} />}
        <FilePicker isDragging={isDragging} onFiles={receiveFiles} />
      </div>
      {rejected.length > 0 && <RejectedFiles files={rejected} />}
      {uploads.map((upload) => (
        <UploadProgress key={upload.id} {...upload} />
      ))}
    </div>
  );
}

function PhotoList({ photos, onRemove }: Pick<PhotoUploadProps, 'photos' | 'onRemove'>) {
  return (
    <ul className={styles.photos}>
      {photos.map(({ id, src, alt, isMain }, index) => (
        <li key={id} className={styles.photo}>
          {/* Dragged by accident, a photo would arrive as a new file. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- the address comes from the file storage */}
          <img className={styles.image} src={src} alt={alt} draggable={false} />
          {isMain && <span className={styles.main}>Principal</span>}
          <span className={styles.remove}>
            <IconButton
              label={`Remover foto ${index + 1}`}
              icon={<Trash2 />}
              onClick={() => onRemove(id)}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

interface FilePickerProps {
  isDragging: boolean;
  onFiles(files: File[]): void;
}

function FilePicker({ isDragging, onFiles }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    // Without this, choosing the same file again would not call this function.
    event.currentTarget.value = '';
    onFiles(files);
  }

  return (
    <>
      <button
        type="button"
        className={joinClasses(styles.picker, isDragging && styles.dragging)}
        onClick={() => input.current?.click()}
      >
        <ImagePlus className={styles.pickerIcon} strokeWidth={1.8} />
        <span>Enviar fotos</span>
        <span className={styles.limits}>JPG ou PNG, até 10 MB</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={PHOTO_TYPES.join(',')}
        hidden
        onChange={handleChange}
      />
    </>
  );
}

function RejectedFiles({ files }: { files: RejectedPhoto[] }) {
  return (
    <div role="alert" className={styles.rejected}>
      {files.map(({ message }, index) => (
        // Two files from different folders can have the same name.
        <p key={index} className={styles.error}>
          <CircleAlert className={styles.errorIcon} />
          <span>{message}</span>
        </p>
      ))}
    </div>
  );
}

function UploadProgress({ fileName, percent }: Upload) {
  return (
    <div className={styles.progress}>
      <span>{`Enviando ${fileName}, ${percent}%`}</span>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={`Enviando ${fileName}`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.bar} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
