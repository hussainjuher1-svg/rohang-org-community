import { NextResponse } from 'next/server';

const SUPABASE_CONNECT_ORIGIN = (() => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return 'https://*.supabase.co';
  try {
    return new URL(url).origin;
  } catch {
    return 'https://*.supabase.co';
  }
})();

export function buildCspHeader(): string {
  const directives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${SUPABASE_CONNECT_ORIGIN}`,
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ];
  return directives.join('; ');
}

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': buildCspHeader(),
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-DNS-Prefetch-Control': 'off',
};

export const API_NO_STORE_HEADERS: Record<string, string> = {
  ...SECURITY_HEADERS,
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
};

export function applySecurityHeaders(
  headers: Headers,
  options?: { noStore?: boolean },
): void {
  const source = options?.noStore ? API_NO_STORE_HEADERS : SECURITY_HEADERS;
  for (const [key, value] of Object.entries(source)) {
    headers.set(key, value);
  }
}

export function jsonSecure<T>(
  payload: T,
  init?: ResponseInit & { headers?: HeadersInit },
): NextResponse<T> {
  const headers = new Headers(init?.headers);
  applySecurityHeaders(headers, { noStore: true });
  return NextResponse.json(payload, {
    ...init,
    headers,
  });
}
