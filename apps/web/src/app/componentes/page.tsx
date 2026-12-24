import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { BasePart } from './base-part';
import { FlorizePart } from './florize-part';
import { HydrationMark } from './hydration-mark';
import { OtherPart } from './other-part';

export const metadata: Metadata = {
  title: 'Componentes',
};

/**
 * A tool for development: any other environment answers 404. A `loading.tsx` or a `<Suspense>` above
 * this page would send the status 200 before the check.
 */
export default async function Page() {
  // Without this, the answer of the build would be kept for every visit.
  await connection();
  if (process.env.COMPONENTS_PAGE !== 'on') notFound();

  return (
    <main>
      <BasePart />
      <FlorizePart />
      <OtherPart />
      <HydrationMark />
    </main>
  );
}
