/** The types that the store can send, also used by the file picker of the browser. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png'];

const MAX_MEGABYTES = 10;
export const MAX_PHOTO_BYTES = MAX_MEGABYTES * 1024 * 1024;

export interface RejectedPhoto {
  fileName: string;
  message: string;
}

export interface PhotoValidation {
  accepted: File[];
  rejected: RejectedPhoto[];
}

export function validatePhotos(files: File[]): PhotoValidation {
  const accepted: File[] = [];
  const rejected: RejectedPhoto[] = [];

  for (const file of files) {
    const reason = findReason(file);
    if (reason === null) accepted.push(file);
    else rejected.push({ fileName: file.name, message: `${file.name} ${reason}` });
  }

  return { accepted, rejected };
}

function findReason(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return 'não é JPG nem PNG';
  if (file.size > MAX_PHOTO_BYTES) return `passa de ${MAX_MEGABYTES} MB`;
  return null;
}
