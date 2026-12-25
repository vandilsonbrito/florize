import { CheckAgainOnHistory } from './check-again-on-history';

export default function Layout({ children }: LayoutProps<'/painel'>) {
  return (
    <>
      <CheckAgainOnHistory />
      {children}
    </>
  );
}
