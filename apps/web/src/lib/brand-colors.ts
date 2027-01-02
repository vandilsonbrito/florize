/** The colours that a store can choose, by the name that the api keeps. */
export const BRAND_COLORS = [
  { id: 'rose', name: 'Rosa' },
  { id: 'wine', name: 'Vinho' },
  { id: 'terracotta', name: 'Terracota' },
  { id: 'mustard', name: 'Mostarda' },
  { id: 'leaf', name: 'Folha' },
  { id: 'blue', name: 'Azul' },
  { id: 'lavender', name: 'Lavanda' },
  { id: 'graphite', name: 'Grafite' },
] as const;

export type BrandColor = (typeof BRAND_COLORS)[number]['id'];
