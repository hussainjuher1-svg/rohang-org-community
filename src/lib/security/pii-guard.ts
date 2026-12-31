export type PiiViolationCode =
  | 'PII_EMAIL'
  | 'PII_PHONE'
  | 'PII_ID_NUMBER'
  | 'UNSAFE_SCHEME';

export interface PiiCheckResult {
  safe: boolean;
  code?: PiiViolationCode;
  message?: string;
}

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

// Matches international or local phone numbers (8+ digits with optional +, spaces, dashes, parens)
// while avoiding short counts like "Block 12" or "24 hours".
const PHONE_RE =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{3,4}/g;

// Matches long national IDs, FCNs, passports, or numeric identifiers (8+ consecutive digits or grouped 10+ digits).
const LONG_DIGIT_ID_RE = /\b\d{8,17}\b/;

const UNSAFE_SCHEME_RE = /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html|data\s*:\s*image\/svg\+xml/i;

function countDigits(value: string): number {
  let count = 0;
  for (const ch of value) {
    if (ch >= '0' && ch <= '9') count += 1;
  }
  return count;
}

/**
 * Blocks accidental personal data (phone numbers, emails, ID numbers) and active script schemes
 * before storing community intake, needs, or feedback records.
 */
export function checkForDisallowedPii(input: string): PiiCheckResult {
  // Remove control and format characters before matching. Otherwise a payload such
  // as a phone number split by NUL or a scheme split by a zero-width character can
  // evade the guard and be reconstructed by the database cleaning function.
  const text = input.replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
  if (!text) return { safe: true };

  if (UNSAFE_SCHEME_RE.test(text)) {
    return {
      safe: false,
      code: 'UNSAFE_SCHEME',
      message: 'Unsafe link or script scheme is not permitted.',
    };
  }

  if (EMAIL_RE.test(text)) {
    return {
      safe: false,
      code: 'PII_EMAIL',
      message:
        'Do not enter email addresses. Record only the need or issue without personal contact details.',
    };
  }

  if (LONG_DIGIT_ID_RE.test(text)) {
    return {
      safe: false,
      code: 'PII_ID_NUMBER',
      message:
        'Do not enter phone numbers or ID numbers. Use only coded block references.',
    };
  }

  const phoneMatches = text.match(PHONE_RE) ?? [];
  for (const match of phoneMatches) {
    if (countDigits(match) >= 8) {
      return {
        safe: false,
        code: 'PII_PHONE',
        message:
          'Do not enter phone numbers. Record only the need and block without contact numbers.',
      };
    }
  }

  return { safe: true };
}
