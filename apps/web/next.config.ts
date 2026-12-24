import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Without both, `next dev` writes an AGENTS.md file in this directory each time it runs.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Leaves in .next/standalone a server with only the files it needs, for the container image.
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
};

export default nextConfig;
