import crypto from 'node:crypto';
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

const EPHEMERAL_FALLBACK_SALT = crypto.randomBytes(32).toString('hex');

function getRateLimitSalt(): string {
  return process.env.RATE_LIMIT_SALT || EPHEMERAL_FALLBACK_SALT;
}

/**
 * Extracts client IP from trusted proxy headers without trusting arbitrary multi-hop spoofing.
 */
export function extractClientIp(headers: Headers): string {
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const vercelForwarded = headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded.split(',').map((s) => s.trim()).filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost) return rightmost;
  }
  return '127.0.0.1';
}

/**
 * Masks IPv4 to /24 and IPv6 to /56 prefix before HMAC-SHA256 hashing so raw IPs are never stored.
 */
export function coarseNetworkPrefix(ip: string): string {
  const clean = ip.trim().toLowerCase();
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
  }
  if (clean.includes(':')) {
    const parts = clean.split(':').slice(0, 4);
    return `${parts.join(':')}::/56`;
  }
  return 'unknown-net';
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
  const clientHash = hashClientNetwork(opts.ip, opts.action);
  const memKey = `${clientHash}:${bucketStart}`;

  // Prune expired buckets opportunistically
  if (memoryStore.size > 2000) {
    for (const [k, v] of memoryStore.entries()) {
      if (v.resetAt <= now) memoryStore.delete(k);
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

  // Also enforce durable Postgres rate limiting when service-role client is configured
  if (opts.supabaseAdmin) {
    const { data, error } = await opts.supabaseAdmin
      .schema('private')
      .rpc('consume_server_rate_limit', {
        p_client_hash: clientHash,
        p_action: opts.action,
        p_limit: opts.limit,
        p_window_seconds: opts.windowSeconds,
      });

    if (!error && data === false) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        resetAt,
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
