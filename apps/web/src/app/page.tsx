import { redirect } from 'next/navigation';

/** There is no page about the product yet. */
export default function Page() {
  redirect('/entrar');
}
