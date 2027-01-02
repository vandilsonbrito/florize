import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Without both, `next dev` writes an AGENTS.md file in this directory each time it runs.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Leaves in .next/standalone a server with only the files it needs, for the container image.
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  // The address of these pages has a token, which no request of them may send as `Referer`. A header,
  // because the files of the page are asked for before a `meta` tag is read.
  headers: () =>
    Promise.resolve([
      {
        source: '/:page(convite|recuperar-senha)/:token',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
      {
        source: '/pedido/:token',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
      {
        source: '/loja/:slug/pagamento/:token',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
    ]),
  // The token in these addresses is a secret, which `next dev` must not write.
  logging: {
    incomingRequests: {
      ignore: [
        /^\/(convite|recuperar-senha)\/./,
        /^\/loja\/[^/]+\/pagamento\/./,
        /^\/pedido\/./,
        /^\/api\/v1\/(invitation|password-reset|order)-links\//,
      ],
    },
  },
};

export default nextConfig;
