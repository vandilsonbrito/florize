/** What an upload is authorized for: this file and no other. `sha256` is in base64. */
export interface PhotoFile {
  contentType: string;
  size: number;
  sha256: string;
}

/** The door to the service that keeps the files of the photos. */
export interface PhotoStorage {
  /** Where the browser sends the file, with its `Content-Type` and `x-amz-checksum-sha256`. */
  authorizeUpload(key: string, file: PhotoFile): Promise<string>;
  /** `null` when there is no such file. */
  readStart(key: string, bytes: number): Promise<Uint8Array | null>;
  /** Where the browser reads the file, for one to two hours. */
  getUrl(key: string): Promise<string>;
}

/** Injection token for the storage. */
export const PHOTO_STORAGE = Symbol('PHOTO_STORAGE');
