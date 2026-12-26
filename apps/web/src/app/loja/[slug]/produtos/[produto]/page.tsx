import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { IconButton } from '../../../../../components/icon-button/icon-button';
import { formatPrice } from '../../../../../lib/format-price';
import { readStore } from '../../read-store';
import { PhotoGallery } from './photo-gallery';
import { ProductOptions } from './product-options';
import styles from './product.module.css';
import { readProduct } from './read-product';

interface Props {
  params: Promise<{ slug: string; produto: string }>;
  searchParams: Promise<{ item?: string }>;
}

async function read({ params }: Props) {
  const { slug, produto } = await params;
  // First the store: one that is not public answers as any address of the site.
  const store = await readStore(slug);
  return { slug, store, product: await readProduct(slug, produto) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await read(props)).product.name };
}

export default async function ProductPage(props: Props) {
  const { slug, store, product } = await read(props);
  // The code of a line of the cart, when the person came to change it.
  const { item } = await props.searchParams;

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
      <ProductOptions
        slug={slug}
        storeId={store.id}
        product={{ id: product.id, name: product.name, priceCents: product.priceCents }}
        lineId={item}
      />
    </main>
  );
}
