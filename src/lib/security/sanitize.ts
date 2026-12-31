const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CSV_FORMULA_PREFIX = /^[ \t\r\n\u00a0\ufeff]*[=+\-@]|^[\t\r]/;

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
 * The iterative walk has no depth cutoff: a deeply nested payload must not bypass the check or
 * overflow the JavaScript call stack. Cycles are ignored safely for non-JSON callers as well.
 */
export function hasPrototypePollutionKey(
  value: unknown,
  _depth = 0,
): boolean {
  if (value === null || typeof value !== 'object') return false;

  const pending: object[] = [value];
  const seen = new WeakSet<object>();

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || seen.has(current)) continue;
    seen.add(current);

    for (const key of Object.getOwnPropertyNames(current)) {
      if (DANGEROUS_KEYS.has(key)) return true;
      const descriptor = Object.getOwnPropertyDescriptor(current, key);
      if (descriptor && 'value' in descriptor) {
        const nested = descriptor.value as unknown;
        if (nested !== null && typeof nested === 'object') {
          pending.push(nested);
        }
      }
    }
  }

  return false;
}

type BodyReadResult =
  | { ok: true; text: string }
  | { ok: false; status: number; error: string };

async function readBodyWithinLimit(
  req: Request,
  maxBytes: number,
): Promise<BodyReadResult> {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const declaredText = contentLengthHeader.trim();
    if (!/^\d+$/.test(declaredText)) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    const declared = Number(declaredText);
    if (!Number.isSafeInteger(declared)) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    if (declared > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: 'Request payload exceeds maximum allowed size.',
      };
    }
  }

  // Reading req.text() first buffers the entire body. Consume the stream instead and
  // cancel it as soon as one byte beyond the limit is observed.
  if (!req.body) {
    return { ok: true, text: '' };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // The size result is still authoritative if cancellation fails.
        }
        return {
          ok: false,
          status: 413,
          error: 'Request payload exceeds maximum allowed size.',
        };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder('utf-8').decode(bytes) };
}

export async function parseSafeJsonBody<T = unknown>(
  req: Request,
  maxBytes = 16_384,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const contentType = (
    (req.headers.get('content-type') ?? '').split(';', 1)[0] ?? ''
  )
    .trim()
    .toLowerCase();
  if (contentType !== 'application/json') {
    return {
      ok: false,
      status: 415,
      error: 'Content-Type must be application/json.',
    };
  }

  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    return { ok: false, status: 500, error: 'Invalid request body limit.' };
  }

  const body = await readBodyWithinLimit(req, maxBytes);
  if (!body.ok) return body;

  let parsed: unknown;
  try {
    parsed = JSON.parse(body.text);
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
