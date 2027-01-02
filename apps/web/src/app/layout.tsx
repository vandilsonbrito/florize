import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/brand.css';
import { CheckAgainOnHistory } from './check-again-on-history';

export const metadata: Metadata = {
  title: 'Florize',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <CheckAgainOnHistory />
        {children}
      </body>
    </html>
  );
}
