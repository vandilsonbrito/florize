import { notFound } from 'next/navigation';
import { requireStore } from '../../../lib/access';

/** An unknown address of the dashboard also asks for a session before it answers 404. */
export default async function Page() {
  await requireStore();
  notFound();
}
