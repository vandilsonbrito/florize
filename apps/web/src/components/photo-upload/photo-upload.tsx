'use client';

import { CircleAlert, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent, type Ref } from 'react';
import { joinClasses } from '../../lib/join-classes';
import { Button } from '../button/button';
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

/** A file that did not arrive, and can be sent again. */
interface Failure {
  id: string;
  fileName: string;
  /** A sentence, as in "A conexão caiu.". */
  reason: string;
}

export interface PhotoUploadProps {
  photos: Photo[];
  /** The files being sent now. */
  uploads: Upload[];
  failures?: Failure[];
  onRetry?(failureId: string): void;
  /** Names of the files that did not fit in the photos of a product. */
  leftOut?: string[];
  /** What the screen refused, as in "x.jpg não é JPG nem PNG". */
  refusals?: string[];
  /**
   * Gets only JPG and PNG files of up to 10 MB, after every choice, even with none of them. The
   * component shows why it refused the others.
   */
  onFilesAccepted(files: File[]): void;
  onRemove(photoId: string): void;
}

export function PhotoUpload({
  photos,
  uploads,
  failures = [],
  onRetry,
  leftOut = [],
  refusals = [],
  onFilesAccepted,
  onRemove,
}: PhotoUploadProps) {
  const [rejected, setRejected] = useState<RejectedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const picker = useRef<HTMLButtonElement>(null);
  const messages = [...rejected.map(({ message }) => message), ...refusals];
  if (leftOut.length > 0) {
    messages.push(`Cada produto tem até 6 fotos. Ficaram de fora: ${leftOut.join(', ')}.`);
  }

  function retry(failureId: string) {
    // Before the button leaves the page with the focus.
    picker.current?.focus();
    onRetry?.(failureId);
  }

  function remove(photoId: string) {
    // Before the photo leaves the page with the focus.
    picker.current?.focus();
    onRemove(photoId);
  }

  function receiveFiles(files: File[]) {
    const result = validatePhotos(files);
    setRejected(result.rejected);
    onFilesAccepted(result.accepted);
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
        {photos.length > 0 && <PhotoList photos={photos} onRemove={remove} />}
        <FilePicker ref={picker} isDragging={isDragging} onFiles={receiveFiles} />
      </div>
      {messages.length > 0 && <RejectedFiles messages={messages} />}
      <FailedUploads failures={failures} onRetry={retry} />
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
  ref: Ref<HTMLButtonElement>;
  isDragging: boolean;
  onFiles(files: File[]): void;
}

function FilePicker({ ref, isDragging, onFiles }: FilePickerProps) {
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
        ref={ref}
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

function RejectedFiles({ messages }: { messages: string[] }) {
  return (
    <div role="alert" className={styles.rejected}>
      {messages.map((message, index) => (
        // Two files from different folders can have the same name.
        <ErrorLine key={index} message={message} />
      ))}
    </div>
  );
}

/** Always in the page, so that screen readers announce the failure that enters it. */
function FailedUploads({ failures, onRetry }: { failures: Failure[]; onRetry(id: string): void }) {
  return (
    <div aria-live="assertive" className={styles.failures}>
      {failures.map(({ id, fileName, reason }) => (
        <div key={id} className={styles.failure}>
          <ErrorLine message={`${fileName} não foi enviada. ${reason}`} />
          <Button variant="outline" onClick={() => onRetry(id)}>
            Tentar de novo<span className="visually-hidden"> {fileName}</span>
          </Button>
        </div>
      ))}
    </div>
  );
}

function ErrorLine({ message }: { message: string }) {
  return (
    <p className={styles.error}>
      <CircleAlert className={styles.errorIcon} />
      <span>{message}</span>
    </p>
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
