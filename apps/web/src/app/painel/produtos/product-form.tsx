'use client';

import { ProductPhotos } from './product-photos';
import { usePhotoUploads } from './use-photo-uploads';

export function ProductForm() {
  const uploads = usePhotoUploads([]);

  return <ProductPhotos uploads={uploads} />;
}
