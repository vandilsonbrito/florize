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
  await readStore((await params).slug);
  return children;
}
