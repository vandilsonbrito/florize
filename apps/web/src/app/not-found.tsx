import { NotFoundMessage } from './not-found-message';

/** The page that Next.js would show is in English, turns dark with the system and uses another font. */
export default function NotFound() {
  return (
    <main>
      <NotFoundMessage />
    </main>
  );
}
