const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseHostname(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Enforces same-origin requests on state-changing HTTP handlers to prevent CSRF.
 */
export function verifySameOrigin(req: Request): boolean {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    return true;
  }

  const fetchSite = req.headers.get('sec-fetch-site')?.toLowerCase();
  if (fetchSite === 'cross-site') {
    return false;
  }

  const host = (
    req.headers.get('x-forwarded-host') ??
    req.headers.get('host') ??
    ''
  )
    .split(',')[0]
    ?.trim()
    .toLowerCase();

  const allowedHosts = new Set<string>();
  if (host) allowedHosts.add(host);
  const siteUrlHost = parseHostname(process.env.NEXT_PUBLIC_SITE_URL ?? null);
  if (siteUrlHost) allowedHosts.add(siteUrlHost);

  const origin = req.headers.get('origin');
  if (origin) {
    const originHost = parseHostname(origin);
    if (!originHost || (allowedHosts.size > 0 && !allowedHosts.has(originHost))) {
      return false;
    }
    return true;
  }

  const referer = req.headers.get('referer');
  if (referer) {
    const refererHost = parseHostname(referer);
    if (!refererHost || (allowedHosts.size > 0 && !allowedHosts.has(refererHost))) {
      return false;
    }
  }

  return true;
}
