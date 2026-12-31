import crypto from 'node:crypto';
import { isIP } from 'node:net';
import type { SupabaseClient } from '@supabase/supabase-js';

export type RateLimitAction =
  | 'ask_help'
  | 'check_need'
  | 'send_feedback'
  | 'auth_login'
  | 'partner_inquiry';

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, MemoryBucket>();

// This is only a last-resort key for an entirely unconfigured local process. When
// Supabase is configured, its stable secret is used so restarts and replicas do not
// create different rate-limit namespaces.
const EPHEMERAL_FALLBACK_SALT = crypto.randomBytes(32).toString('hex');

function getRateLimitSalt(): string {
  return (
    process.env.RATE_LIMIT_SALT ||
    process.env.SUPABASE_SECRET_KEY ||
    EPHEMERAL_FALLBACK_SALT
  );
}

function envFlag(name: string): boolean {
  return /^(1|true|yes|on)$/i.test(process.env[name]?.trim() ?? '');
}

function validIp(value: string | null): string | null {
  if (!value) return null;
  const candidate = value.trim();
  return isIP(candidate) === 0 ? null : candidate;
}

function firstValidIp(value: string | null, fromRight = false): string | null {
  if (!value) return null;
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  // Select only the edge-owned position. Skipping an invalid edge value and
  // accepting a later client-supplied value would reintroduce spoofing.
  const candidate = fromRight ? parts[parts.length - 1] : parts[0];
  return validIp(candidate ?? null);
}

/**
 * Extracts a client IP only from headers owned by a trusted proxy.
 *
 * Vercel's dedicated header is accepted on Vercel. Cloudflare and generic proxy
 * headers require an explicit opt-in (`CF_PAGES` or `RATE_LIMIT_TRUST_PROXY`).
 * Otherwise the result is `unknown`, preventing a client from choosing a fresh
 * rate-limit bucket by spoofing X-Real-IP or X-Forwarded-For.
 */
export function extractClientIp(headers: Headers): string {
  if (envFlag('VERCEL')) {
    return (
      firstValidIp(headers.get('x-vercel-forwarded-for')) ?? 'unknown'
    );
  }

  if (envFlag('CF_PAGES')) {
    return validIp(headers.get('cf-connecting-ip')) ?? 'unknown';
  }

  if (envFlag('RATE_LIMIT_TRUST_PROXY')) {
    return (
      firstValidIp(headers.get('x-vercel-forwarded-for')) ??
      validIp(headers.get('cf-connecting-ip')) ??
      validIp(headers.get('x-real-ip')) ??
      firstValidIp(headers.get('x-forwarded-for'), true) ??
      'unknown'
    );
  }

  return 'unknown';
}

function parseIpv6Groups(ip: string): number[] | null {
  let address = (ip.split('%', 1)[0] ?? ip).toLowerCase();
  const lastColon = address.lastIndexOf(':');
  const possibleIpv4 = address.slice(lastColon + 1);
  if (possibleIpv4.includes('.')) {
    if (isIP(possibleIpv4) !== 4) return null;
    const [a = 0, b = 0, c = 0, d = 0] = possibleIpv4.split('.').map(Number);
    const high = ((a << 8) | b).toString(16);
    const low = ((c << 8) | d).toString(16);
    address = `${address.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const halves = address.split('::');
  if (halves.length > 2) return null;
  const parseGroups = (part: string): string[] =>
    part ? part.split(':') : [];
  const head = parseGroups(halves[0] ?? '');
  const tail = parseGroups(halves[1] ?? '');
  const missing = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (missing < 0 || (halves.length === 1 && head.length + tail.length !== 8)) {
    return null;
  }
  const groups = [
    ...head,
    ...Array.from({ length: Math.max(0, missing) }, () => '0'),
    ...tail,
  ];
  if (groups.length !== 8) return null;
  const numbers = groups.map((group) => Number.parseInt(group, 16));
  if (numbers.some((group) => !Number.isFinite(group) || group < 0 || group > 65535)) {
    return null;
  }
  return numbers;
}

function formatIpv6(groups: number[]): string {
  const hex = groups.map((group) => group.toString(16));
  let bestStart = -1;
  let bestLength = 0;
  for (let i = 0; i < hex.length; ) {
    if (hex[i] !== '0') {
      i += 1;
      continue;
    }
    let end = i;
    while (end < hex.length && hex[end] === '0') end += 1;
    if (end - i >= 2 && end - i > bestLength) {
      bestStart = i;
      bestLength = end - i;
    }
    i = end;
  }
  if (bestStart < 0) return hex.join(':');
  const left = hex.slice(0, bestStart).join(':');
  const right = hex.slice(bestStart + bestLength).join(':');
  return `${left}::${right}`;
}

/**
 * Masks IPv4 to /24 and IPv6 to /56 prefix before HMAC-SHA256 hashing so raw IPs are never stored.
 */
export function coarseNetworkPrefix(ip: string): string {
  const clean = ip.trim().toLowerCase();
  const version = isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  if (version !== 6) return 'unknown-net';

  const groups = parseIpv6Groups(clean);
  if (!groups) return 'unknown-net';
  let value = 0n;
  for (const group of groups) value = (value << 16n) | BigInt(group);
  const hostBits = 128n - 56n;
  value = (value >> hostBits) << hostBits;
  const masked = Array.from({ length: 8 }, (_, index) =>
    Number((value >> BigInt((7 - index) * 16)) & 0xffffn),
  );
  return `${formatIpv6(masked)}/56`;
}

export function hashClientNetwork(ip: string, action: RateLimitAction): string {
  const prefix = coarseNetworkPrefix(ip);
  return crypto
    .createHmac('sha256', getRateLimitSalt())
    .update(`${action}:${prefix}`)
    .digest('hex');
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
  /** True when a configured durable limiter failed and the request was rejected. */
  unavailable?: boolean;
}

export function resetMemoryRateLimitsForTests(): void {
  memoryStore.clear();
}

export async function consumeRateLimit(opts: {
  ip: string;
  action: RateLimitAction;
  limit: number;
  windowSeconds: number;
  supabaseAdmin?: SupabaseClient | null;
}): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = opts.windowSeconds * 1000;
  const bucketStart = Math.floor(now / windowMs) * windowMs;
  const resetAt = bucketStart + windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

  // An in-memory counter is not authoritative across replicas or restarts. If
  // the service-role backend is unavailable, reject the request instead of
  // silently weakening the limiter. Local route tests can inject a mock client.
  if (!opts.supabaseAdmin) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      resetAt,
      unavailable: true,
    };
  }

  const clientHash = hashClientNetwork(opts.ip, opts.action);
  const memKey = `${clientHash}:${bucketStart}`;

  // Prune expired buckets opportunistically.
  if (memoryStore.size > 2000) {
    for (const [key, value] of memoryStore.entries()) {
      if (value.resetAt <= now) memoryStore.delete(key);
    }
  }

  const current = memoryStore.get(memKey);
  const nextCount = (current?.count ?? 0) + 1;
  memoryStore.set(memKey, { count: nextCount, resetAt });

  if (nextCount > opts.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      resetAt,
    };
  }

  // When a service-role client is configured, Postgres is authoritative. A missing
  // table, RPC privilege error, network failure, or malformed response must not turn
  // into an allow decision.
  if (opts.supabaseAdmin) {
    try {
      const { data, error } = await opts.supabaseAdmin
        .schema('private')
        .rpc('consume_server_rate_limit', {
          p_client_hash: clientHash,
          p_action: opts.action,
          p_limit: opts.limit,
          p_window_seconds: opts.windowSeconds,
        });

      if (error || typeof data !== 'boolean') {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
          resetAt,
          unavailable: true,
        };
      }
      if (!data) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
          resetAt,
        };
      }
    } catch {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        resetAt,
        unavailable: true,
      };
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, opts.limit - nextCount),
    retryAfterSeconds,
    resetAt,
  };
}
