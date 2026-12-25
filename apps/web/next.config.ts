import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Without both, `next dev` writes an AGENTS.md file in this directory each time it runs.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Leaves in .next/standalone a server with only the files it needs, for the container image.
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  // The token in these addresses is a secret, which `next dev` must not write.
  logging: {
    incomingRequests: {
      ignore: [
        /^\/(convite|recuperar-senha)\/./,
        /^\/api\/v1\/(invitation|password-reset)-links\//,
      ],
    },
  },
};

export default nextConfig;
