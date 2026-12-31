const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseUrl(value: string | null): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function isWildcardHostname(hostname: string): boolean {
  return hostname === '0.0.0.0' || hostname === '::' || hostname === '[::]';
}

function envFlag(name: string): boolean {
  return /^(1|true|yes|on)$/i.test(process.env[name]?.trim() ?? '');
}

function requestProtocol(req: Request, fallback: string): string {
  // A trusted platform can tell us the external scheme when Next sees an
  // internal HTTP URL. Do not trust this header on an arbitrary direct request.
  if (envFlag('VERCEL') || envFlag('RATE_LIMIT_TRUST_PROXY')) {
    const forwarded = req.headers
      .get('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim()
      .toLowerCase();
    if (forwarded === 'http' || forwarded === 'https') return `${forwarded}:`;
  }
  return fallback;
}

function allowedOrigins(req: Request): Set<string> {
  const origins = new Set<string>();
  let requestUrl: URL | null = null;
  try {
    requestUrl = new URL(req.url);
    if (!isWildcardHostname(requestUrl.hostname)) {
      origins.add(requestUrl.origin.toLowerCase());
    }
  } catch {
    // An invalid request URL must not become an allowlist entry.
  }

  const siteUrl = parseUrl(process.env.NEXT_PUBLIC_SITE_URL ?? null);
  if (siteUrl) origins.add(siteUrl.origin.toLowerCase());

  // Next uses 0.0.0.0 in req.url when the server is bound to all interfaces.
  // In that specific case the ordinary Host header is the best available
  // same-origin signal. X-Forwarded-Host is never trusted. In production with an
  // explicit public site URL, that allowlist remains authoritative.
  const canUseHost =
    requestUrl &&
    isWildcardHostname(requestUrl.hostname) &&
    (process.env.NODE_ENV !== 'production' || !siteUrl);
  if (requestUrl && canUseHost) {
    const host = req.headers.get('host')?.trim();
    if (host && !/[\s/\\@?#,]/.test(host)) {
      const protocol = requestProtocol(req, requestUrl.protocol);
      const hostUrl = parseUrl(`${protocol}//${host}`);
      if (hostUrl) origins.add(hostUrl.origin.toLowerCase());
    }
  }

  return origins;
}

function isAllowedUrl(
  value: string | null,
  origins: Set<string>,
  originOnly: boolean,
): boolean {
  const url = parseUrl(value);
  if (!url || !origins.has(url.origin.toLowerCase())) return false;
  if (originOnly && (url.pathname !== '/' || url.search || url.hash)) {
    return false;
  }
  return true;
}

/**
 * Enforces same-origin requests on state-changing HTTP handlers to prevent CSRF.
 *
 * Origin and Referer, when present, must both match an allowed request/site
 * origin. A state-changing request needs either that evidence or an explicit
 * `Sec-Fetch-Site: same-origin` signal. Host is used only for Next's wildcard
 * bind-address case; forwarded host headers are never trust anchors.
 */
export function verifySameOrigin(req: Request): boolean {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    return true;
  }

  const fetchSite = req.headers.get('sec-fetch-site')?.toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return false;
  }

  const origins = allowedOrigins(req);
  if (origins.size === 0) return false;

  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');
  let hasOriginEvidence = false;

  if (origin) {
    hasOriginEvidence = true;
    if (!isAllowedUrl(origin, origins, true)) return false;
  }

  if (referer) {
    hasOriginEvidence = true;
    if (!isAllowedUrl(referer, origins, false)) return false;
  }

  return hasOriginEvidence || fetchSite === 'same-origin';
}
