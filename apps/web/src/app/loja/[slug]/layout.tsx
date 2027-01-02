import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { readStore } from './read-store';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await readStore((await params).slug);
  return { title: name };
}

/** Reads the store before anything is sent, so that a store that is not public answers 404. */
export default async function StoreLayout({ children, params }: Props & { children: ReactNode }) {
  const { brandColor } = await readStore((await params).slug);
  // Each page has its frame. This one is for what shows while it loads or when it fails.
  return <div data-brand={brandColor}>{children}</div>;
}
