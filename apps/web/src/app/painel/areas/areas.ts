/** A delivery area, as the api gives it. */
export interface Area {
  id: string;
  name: string;
  /** The 8 numbers, without the hyphen. */
  cepStart: string;
  cepEnd: string;
  feeCents: number;
  isActive: boolean;
}

export const AREAS_PATH = '/api/v1/store/areas';
