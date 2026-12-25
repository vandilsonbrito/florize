const DEFAULT_API_URL = 'http://localhost:3001';

/** Read on every call: the image is built without knowing the address of the api. */
export function getApiUrl(): string {
  return process.env.API_URL ?? DEFAULT_API_URL;
}
