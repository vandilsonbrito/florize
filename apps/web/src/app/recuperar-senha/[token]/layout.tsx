import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// The address has the token, which must not go to where the person goes from here.
export const metadata: Metadata = {
  title: 'Criar uma senha nova',
  referrer: 'no-referrer',
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
