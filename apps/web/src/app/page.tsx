import { Suspense } from 'react';
import { apiFetch } from '../lib/api-fetch';

// The status is read on every visit, never at build time.
export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main>
      <h1>Florize</h1>
      <p>Página provisória. As telas ainda estão em construção.</p>
      {/* The page is sent right away, even while the api takes long to answer. */}
      <Suspense fallback={<p>Verificando a situação da api…</p>}>
        <ApiStatus />
      </Suspense>
    </main>
  );
}

async function ApiStatus() {
  const status = (await isApiUp()) ? 'funcionando' : 'fora do ar';
  return <p>{`Situação da api: ${status}`}</p>;
}

async function isApiUp(): Promise<boolean> {
  const response = await apiFetch('/api/v1/health').catch(() => null);
  return response?.ok ?? false;
}
