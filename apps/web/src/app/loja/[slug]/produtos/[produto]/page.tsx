import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { IconButton } from '../../../../../components/icon-button/icon-button';
import { formatPrice } from '../../../../../lib/format-price';
import { readStore } from '../../read-store';
import { PhotoGallery } from './photo-gallery';
import styles from './product.module.css';
import { readProduct } from './read-product';

interface Props {
  params: Promise<{ slug: string; produto: string }>;
}

async function read({ params }: Props) {
  const { slug, produto } = await params;
  // First the store: one that is not public answers as any address of the site.
  await readStore(slug);
  return { slug, product: await readProduct(slug, produto) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await read(props)).product.name };
}

export default async function ProductPage(props: Props) {
  const { slug, product } = await read(props);

  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <span className={styles.back}>
          <IconButton href={`/loja/${slug}`} label="Voltar para a loja" icon={<ArrowLeft />} />
        </span>
        <PhotoGallery name={product.name} photos={product.photos} />
      </div>
      <div className={styles.details}>
        <h1 className={styles.name}>{product.name}</h1>
        <p className={styles.price}>{formatPrice(product.priceCents)}</p>
        {product.description && <p className={styles.description}>{product.description}</p>}
      </div>
    </main>
  );
}
