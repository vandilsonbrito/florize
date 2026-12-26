import type { Metadata } from 'next';
import { NotFoundMessage } from './not-found-message';

const TITLE = 'Página não encontrada';

export const metadata: Metadata = { title: TITLE };

/** The page that Next.js would show is in English, turns dark with the system and uses another font. */
export default function NotFound() {
  return (
    <main>
      {/* For a store that is not published: its layout fails before any title is read. */}
      <title>{TITLE}</title>
      <NotFoundMessage />
    </main>
  );
}
