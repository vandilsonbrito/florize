'use client';

import { useRef, useState } from 'react';
import { preparePhoto, type PreparedPhoto } from './prepare-photo';
import { uploadPhoto } from './upload-photo';

const MAX_PHOTOS = 6;

/** A photo of the form, in the place where it was chosen: sent, on the way, or failed. */
interface Slot {
  key: string;
  fileName: string;
  /** What to draw, after it arrives. */
  url?: string;
  /** The id in the api, after it arrives. */
  photoId?: string;
  /** Why it did not arrive. */
  reason?: string;
  percent: number;
  prepared?: PreparedPhoto;
}

export function usePhotoUploads(saved: { id: string; url: string }[]) {
  const [initial] = useState<Slot[]>(() =>
    saved.map(({ id, url }) => ({ key: id, photoId: id, url, fileName: '', percent: 100 })),
  );
  // In a ref too: the next file needs the count before the page is drawn again.
  const current = useRef(initial);
  const [slots, setSlots] = useState(initial);
  const [preparing, setPreparing] = useState(0);
  const [leftOut, setLeftOut] = useState<string[]>([]);
  const [refusals, setRefusals] = useState<string[]>([]);

  function change(update: (slots: Slot[]) => Slot[]): void {
    current.current = update(current.current);
    setSlots(current.current);
  }

  const changeSlot = (key: string, values: Partial<Slot>) =>
    change((all) => all.map((slot) => (slot.key === key ? { ...slot, ...values } : slot)));

  // A failed one has no place: it asks for one again when sent again.
  const isFull = () => current.current.filter(({ reason }) => !reason).length >= MAX_PHOTOS;

  async function add(files: File[]): Promise<void> {
    setLeftOut([]);
    setRefusals([]);
    setPreparing((count) => count + 1);
    for (const file of files) await take(file);
    setPreparing((count) => count - 1);
  }

  /** One file at a time, so that a refused one does not take the place of the next. */
  async function take(file: File): Promise<void> {
    const prepared = await preparePhoto(file).catch(() => ({
      error: `Não foi possível abrir ${file.name}`,
    }));
    if ('error' in prepared) return setRefusals((all) => [...all, prepared.error]);
    if (isFull()) return setLeftOut((all) => [...all, file.name]);
    const slot = { key: crypto.randomUUID(), fileName: file.name, percent: 0, prepared };
    change((all) => [...all, slot]);
    void send(slot.key, prepared);
  }

  async function send(key: string, prepared: PreparedPhoto): Promise<void> {
    const result = await uploadPhoto(prepared, (percent) => changeSlot(key, { percent }));
    if ('reason' in result) return changeSlot(key, result);
    changeSlot(key, { ...result, url: URL.createObjectURL(prepared.file) });
  }

  function retry(key: string): void {
    const slot = current.current.find((item) => item.key === key)!;
    if (isFull()) return setLeftOut([slot.fileName]);
    changeSlot(key, { reason: undefined, percent: 0 });
    void send(key, slot.prepared!);
  }

  const sending = slots.filter((slot) => !slot.photoId && !slot.reason);

  return {
    photos: slots.filter((slot) => slot.photoId) as (Slot & { photoId: string; url: string })[],
    uploads: sending.map(({ key, fileName, percent }) => ({ id: key, fileName, percent })),
    failures: slots.flatMap(({ key, fileName, reason }) =>
      reason ? [{ id: key, fileName, reason }] : [],
    ),
    leftOut,
    refusals,
    isSending: preparing > 0 || sending.length > 0,
    add: (files: File[]) => void add(files),
    retry,
    remove: (key: string) => change((all) => all.filter((slot) => slot.key !== key)),
  };
}
