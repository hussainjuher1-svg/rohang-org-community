const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CSV_FORMULA_PREFIX = /^[ \t\r\n]*[=+\-@]|^[\t\r]/;

/**
 * Removes ASCII control characters except newline/tab where permitted.
 */
export function stripControlChars(value: string, allowNewlines = false): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 10 && allowNewlines) {
      out += value[i];
      continue;
    }
    if (code < 32 || code === 127) {
      continue;
    }
    out += value[i];
  }
  return out;
}

export function sanitizePlainText(
  value: string,
  maxLength: number,
  options?: { allowNewlines?: boolean },
): string {
  const cleaned = stripControlChars(value, options?.allowNewlines ?? false).trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes CSV cells safely.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = stripControlChars(String(value ?? ''), true);
  const neutralized = CSV_FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSafeCsv(rows: Array<Array<unknown>>): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

/**
 * Recursively detects __proto__, constructor, or prototype own properties to block prototype pollution.
 */
export function hasPrototypePollutionKey(
  value: unknown,
  depth = 0,
): boolean {
  if (depth > 16 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasPrototypePollutionKey(item, depth + 1));
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (DANGEROUS_KEYS.has(key)) {
      return true;
    }
    if (hasPrototypePollutionKey(obj[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export async function parseSafeJsonBody<T = unknown>(
  req: Request,
  maxBytes = 16_384,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return {
      ok: false,
      status: 415,
      error: 'Content-Type must be application/json.',
    };
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: 'Request payload exceeds maximum allowed size.',
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: 'Request payload exceeds maximum allowed size.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, status: 400, error: 'Malformed JSON payload.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: 'JSON body must be an object.' };
  }

  if (hasPrototypePollutionKey(parsed)) {
    return {
      ok: false,
      status: 400,
      error: 'Disallowed object key in request payload.',
    };
  }

  return { ok: true, data: parsed as T };
}
