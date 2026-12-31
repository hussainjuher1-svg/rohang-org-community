import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { verifySameOrigin } from '@/lib/security/csrf';
import { buildPartnerSummary, maskSmallCounts } from '@/lib/security/k-anonymity';
import { checkForDisallowedPii } from '@/lib/security/pii-guard';
import {
  coarseNetworkPrefix,
  consumeRateLimit,
  extractClientIp,
  resetMemoryRateLimitsForTests,
} from '@/lib/security/rate-limit';
import {
  hasPrototypePollutionKey,
  parseSafeJsonBody,
} from '@/lib/security/sanitize';

function postRequest(
  headers: Record<string, string> = {},
  url = 'https://app.example.org/api/public/ask',
) {
  return new Request(url, { method: 'POST', headers });
}

describe('Remediation regressions — request boundaries', () => {
  it('fails closed when a state-changing request has no origin evidence', () => {
    expect(verifySameOrigin(postRequest({ host: 'app.example.org' }))).toBe(false);
    expect(
      verifySameOrigin(
        postRequest({ host: 'app.example.org', 'sec-fetch-site': 'same-site' }),
      ),
    ).toBe(false);
  });

  it('does not let a forwarded host or a different scheme redefine the origin', () => {
    expect(
      verifySameOrigin(
        postRequest({
          host: 'app.example.org',
          'x-forwarded-host': 'evil.attacker.test',
          origin: 'https://evil.attacker.test',
        }),
      ),
    ).toBe(false);
    expect(
      verifySameOrigin(
        postRequest({
          host: 'app.example.org',
          origin: 'http://app.example.org',
        }),
      ),
    ).toBe(false);
  });

  it('accepts explicit same-origin Fetch Metadata without Origin or Referer', () => {
    expect(
      verifySameOrigin(
        postRequest({
          host: 'app.example.org',
          'sec-fetch-site': 'same-origin',
        }),
      ),
    ).toBe(true);
  });

  it('accepts a matching same-origin request', () => {
    expect(
      verifySameOrigin(
        postRequest({
          host: 'app.example.org',
          origin: 'https://app.example.org',
          'sec-fetch-site': 'same-origin',
        }),
      ),
    ).toBe(true);
  });

  it('finds dangerous keys at any JSON depth', () => {
    let value: unknown = JSON.parse('{"__proto__":{"polluted":true}}');
    for (let i = 0; i < 24; i += 1) value = { nested: value };
    expect(hasPrototypePollutionKey(value)).toBe(true);
  });

  it('rejects a JSON media type that merely contains the JSON substring', async () => {
    const req = postRequest({ 'content-type': 'application/json-seq' });
    const result = await parseSafeJsonBody(req, 1024);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(415);
  });

  it('stops reading a streamed body as soon as its byte limit is exceeded', async () => {
    const encoder = new TextEncoder();
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls >= 20) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode('x'.repeat(128)));
      },
    });
    const req = new Request('https://app.example.org/api/public/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: stream,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    const result = await parseSafeJsonBody(req, 32);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(413);
    expect(pulls).toBeLessThan(4);
  });
});

describe('Remediation regressions — rate limiting and privacy', () => {
  beforeEach(() => {
    resetMemoryRateLimitsForTests();
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('RATE_LIMIT_TRUST_PROXY', '');
    vi.stubEnv('CF_PAGES', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('detects identifiers and unsafe schemes obfuscated with control characters', () => {
    expect(checkForDisallowedPii('0181\u000045678').safe).toBe(false);
    expect(checkForDisallowedPii('person\u200Bname@example.org').safe).toBe(false);
    expect(checkForDisallowedPii('javascript\u200B:alert(1)').code).toBe(
      'UNSAFE_SCHEME',
    );
  });

  it('does not trust arbitrary forwarding headers outside a trusted proxy', () => {
    const headers = new Headers({
      'cf-connecting-ip': '203.0.113.10',
      'x-real-ip': '203.0.113.11',
      'x-forwarded-for': '203.0.113.12',
    });
    expect(extractClientIp(headers)).toBe('unknown');
  });

  it('masks IPv4 and IPv6 networks at the documented prefix lengths', () => {
    expect(coarseNetworkPrefix('203.0.113.42')).toBe('203.0.113.0/24');
    expect(coarseNetworkPrefix('2001:db8:abcd:1234:5678::')).toBe(
      '2001:db8:abcd:1200::/56',
    );
    expect(coarseNetworkPrefix('not-an-ip')).toBe('unknown-net');
  });

  it('uses the platform-provided client header only on Vercel', () => {
    vi.stubEnv('VERCEL', '1');
    const headers = new Headers({
      'x-vercel-forwarded-for': '203.0.113.10, 10.0.0.1',
      'x-real-ip': '198.51.100.99',
    });
    expect(extractClientIp(headers)).toBe('203.0.113.10');
  });

  it('fails closed when no durable limiter client is configured', async () => {
    const result = await consumeRateLimit({
      ip: '203.0.113.10',
      action: 'ask_help',
      limit: 5,
      windowSeconds: 3600,
    });
    expect(result.allowed).toBe(false);
    expect(result.unavailable).toBe(true);
  });

  it('fails closed when the durable rate limiter cannot be reached', async () => {
    const admin = {
      schema: () => ({
        rpc: async () => ({ data: null, error: { message: 'database unavailable' } }),
      }),
    } as unknown as SupabaseClient;
    const result = await consumeRateLimit({
      ip: '203.0.113.10',
      action: 'ask_help',
      limit: 5,
      windowSeconds: 3600,
      supabaseAdmin: admin,
    });
    expect(result.allowed).toBe(false);
    expect(result.unavailable).toBe(true);
  });

  it('does not leak activity-derived profile counts when activity sharing is disabled', () => {
    const summary = buildPartnerSummary({
      settings: {
        orgCode: 'ORG-ROHANG',
        orgName: 'Community Group',
        shareProfile: true,
        shareActivity: false,
        shareNeeds: false,
        shareSafe: false,
        readinessLabels: [],
      },
      activities: [
        { sector: 'Education', area: 'Block A', girls: 8, boys: 8, women: 0, men: 0, disability: 0 },
      ],
      needs: [],
    });
    expect(summary.profile).toBeNull();
    expect(summary.attendanceBySector).toBeNull();
  });

  it('uses a zero cell for complementary suppression when no positive cell is available', () => {
    expect(maskSmallCounts([1, 0])).toEqual(['<5', '<5']);
    expect(maskSmallCounts([1, 0, 8])).toEqual(['<5', '0', '<5']);
  });

  it('masks small profile and category totals, including complementary cells', () => {
    const summary = buildPartnerSummary({
      settings: {
        orgCode: 'ORG-ROHANG',
        orgName: 'Community Group',
        shareProfile: true,
        shareActivity: true,
        shareNeeds: true,
        shareSafe: false,
        readinessLabels: [],
      },
      activities: [
        { sector: 'Education', area: 'Block A', girls: 1, boys: 8, women: 0, men: 0, disability: 0 },
        { sector: 'Health', area: 'Block B', girls: 9, boys: 0, women: 0, men: 0, disability: 0 },
      ],
      needs: [
        { kind: 'Health', stage: 0 },
        { kind: 'Food', stage: 0 },
        { kind: 'Education', stage: 0 },
        { kind: 'Documents', stage: 0 },
        { kind: 'Protection', stage: 0 },
        { kind: 'Shelter and fire', stage: 0 },
      ],
    });
    expect(summary.profile?.blocksCovered).toBe('<5');
    expect(summary.profile?.sectorsCovered).toBe('<5');
    const health = summary.openNeedsByKind?.find((row) => row.kind === 'Health');
    expect(health?.count).toBe('<5');
    expect(
      summary.openNeedsByKind?.filter((row) => row.count !== '<5').length,
    ).toBeLessThan(summary.openNeedsByKind?.length ?? 0);
  });
});
