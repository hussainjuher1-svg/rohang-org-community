import type { NextConfig } from 'next';
import { API_NO_STORE_HEADERS, SECURITY_HEADERS } from './src/lib/security/headers';

const toHeaderList = (record: Record<string, string>) =>
  Object.entries(record).map(([key, value]) => ({ key, value }));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    root: import.meta.dirname,
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: toHeaderList(API_NO_STORE_HEADERS),
      },
      {
        source: '/:path*',
        headers: toHeaderList(SECURITY_HEADERS),
      },
    ];
  },
};

export default nextConfig;
