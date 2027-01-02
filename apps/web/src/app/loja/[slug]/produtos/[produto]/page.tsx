import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { StoreFrame } from '../../../../../components/store-frame/store-frame';
import { formatPrice } from '../../../../../lib/format-price';
import { readStore } from '../../read-store';
import { StoreFooter } from '../../store-footer';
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
    <StoreFrame
      slug={slug}
      store={store}
      current="Arranjos"
      back={{ href: `/loja/${slug}`, label: 'Voltar para a loja', title: 'Arranjo' }}
    >
      <main className={styles.page}>
        {/* On a phone, the arrow of the header does this. */}
        <Link href={`/loja/${slug}`} className={styles.back}>
          <ArrowLeft aria-hidden />
          Voltar para a loja
        </Link>
        <PhotoGallery name={product.name} photos={product.photos} />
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
      <StoreFooter {...store} />
    </StoreFrame>
  );
}
