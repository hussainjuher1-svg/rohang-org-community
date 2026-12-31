import { describe, expect, it } from 'vitest';
import { verifySameOrigin } from '@/lib/security/csrf';
import { buildPartnerSummary, suppressSmallCount } from '@/lib/security/k-anonymity';
import { checkForDisallowedPii } from '@/lib/security/pii-guard';
import {
  buildSafeCsv,
  escapeCsvCell,
  hasPrototypePollutionKey,
  parseSafeJsonBody,
} from '@/lib/security/sanitize';

describe('Security Controls — PII Guard', () => {
  it('blocks email addresses', () => {
    const res = checkForDisallowedPii('Contact me at person.name@example.org');
    expect(res.safe).toBe(false);
    expect(res.code).toBe('PII_EMAIL');
  });

  it('blocks phone numbers and national IDs', () => {
    expect(checkForDisallowedPii('Call +880 1712-345678 urgently').safe).toBe(false);
    expect(checkForDisallowedPii('Phone 01812345678').safe).toBe(false);
    expect(checkForDisallowedPii('NID 1995123456789').safe).toBe(false);
  });

  it('blocks javascript and vbscript URI schemes', () => {
    expect(checkForDisallowedPii('javascript:alert(1)').code).toBe('UNSAFE_SCHEME');
    expect(checkForDisallowedPii('data:text/html,<script>alert(1)</script>').safe).toBe(
      false,
    );
  });

  it('allows safe coded block and need descriptions', () => {
    expect(
      checkForDisallowedPii('Block A roof damaged, 24 hours urgent shelter repair').safe,
    ).toBe(true);
    expect(checkForDisallowedPii('Sector 12 health post referral needed').safe).toBe(true);
  });
});

describe('Security Controls — CSV & JSON Sanitization', () => {
  it('neutralizes spreadsheet formula injection payloads', () => {
    expect(escapeCsvCell("=CMD|'/C calc'!A0")).toBe(`"'=CMD|'/C calc'!A0"`);
    expect(escapeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(escapeCsvCell('-2+3')).toBe(`"'-2+3"`);
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe(`"'@SUM(A1:A2)"`);
    expect(escapeCsvCell('\t=1+1')).toBe(`"'=1+1"`);
    expect(escapeCsvCell('   =1+1')).toBe(`"'   =1+1"`);
    const csv = buildSafeCsv([
      ['Col', 'Val'],
      ['Attack', '=HYPERLINK("http://evil.test","click")'],
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);
  });

  it('detects prototype pollution keys deeply', () => {
    const polluted = JSON.parse('{"a":{"__proto__":{"admin":true}}}');
    expect(hasPrototypePollutionKey(polluted)).toBe(true);
    expect(hasPrototypePollutionKey({ constructor: { prototype: {} } })).toBe(true);
    expect(hasPrototypePollutionKey({ safe: { nested: 'ok' } })).toBe(false);
  });

  it('rejects non-JSON content-type and oversized payloads', async () => {
    const badTypeReq = new Request('https://example.org/api/test', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: '{"ok":true}',
    });
    const res1 = await parseSafeJsonBody(badTypeReq, 1024);
    expect(res1.ok).toBe(false);
    if (!res1.ok) expect(res1.status).toBe(415);

    const bigReq = new Request('https://example.org/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'a'.repeat(2000) }),
    });
    const res2 = await parseSafeJsonBody(bigReq, 512);
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.status).toBe(413);
  });
});

describe('Security Controls — k-Anonymity & CSRF', () => {
  it('suppresses small cell counts (1..4 -> <5)', () => {
    expect(suppressSmallCount(0)).toBe('0');
    expect(suppressSmallCount(1)).toBe('<5');
    expect(suppressSmallCount(4)).toBe('<5');
    expect(suppressSmallCount(5)).toBe('5');
    expect(suppressSmallCount(22)).toBe('22');
  });

  it('omits disabled sections and masks counts in partner summary', () => {
    const summary = buildPartnerSummary({
      settings: {
        orgCode: 'ORG-ROHANG',
        orgName: 'Community Group',
        shareProfile: true,
        shareActivity: true,
        shareNeeds: false,
        shareSafe: false,
        readinessLabels: ['PSEA'],
      },
      activities: [
        {
          sector: 'Education',
          area: 'Block A',
          girls: 3,
          boys: 12,
          women: 0,
          men: 1,
          disability: 2,
        },
      ],
      needs: [{ kind: 'Protection', stage: 0 }],
    });

    expect(summary.attendanceBySector?.[0]).toEqual({
      sector: 'Education',
      girls: '<5',
      boys: '12',
      women: '0',
      men: '<5',
      disability: '<5',
    });
    expect(summary.openNeedsByKind).toBeNull();
    expect(summary.safeguards).toBeNull();
  });

  it('blocks cross-site POST requests and allows same-origin', () => {
    const crossOrigin = new Request('https://app.example.org/api/public/ask', {
      method: 'POST',
      headers: {
        host: 'app.example.org',
        origin: 'https://evil.attacker.test',
      },
    });
    expect(verifySameOrigin(crossOrigin)).toBe(false);

    const secFetchCross = new Request('https://app.example.org/api/public/ask', {
      method: 'POST',
      headers: {
        host: 'app.example.org',
        'sec-fetch-site': 'cross-site',
      },
    });
    expect(verifySameOrigin(secFetchCross)).toBe(false);

    const sameOrigin = new Request('https://app.example.org/api/public/ask', {
      method: 'POST',
      headers: {
        host: 'app.example.org',
        origin: 'https://app.example.org',
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(verifySameOrigin(sameOrigin)).toBe(true);
  });
});
