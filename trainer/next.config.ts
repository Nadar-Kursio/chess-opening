import { execFileSync } from 'node:child_process';
import type { NextConfig } from 'next';

/** The commit a build was made from, so feedback names the version it was sent from. */
function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

// A server, unlike web/: accounts and progress live in Postgres. The course data is still the
// JSON src/build.py emits, read from CONTENT_DIR at runtime (scripts/content.sh puts it there).
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_BUILD_DIR ?? '.next',
  poweredByHeader: false,
  env: { CHESSLAB_COMMIT: commit() },
  // The edge Worker forwards chesslab.dev to the tunnel origin; Server Actions posted from
  // the public origin must be accepted there.
  experimental: { serverActions: { allowedOrigins: ['chesslab.dev'] } },
};

export default nextConfig;
