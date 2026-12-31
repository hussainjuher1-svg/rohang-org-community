import { z } from 'zod';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole } from '@/lib/auth/rbac';
import { MEMBER_ROLES } from '@/lib/validation/schemas';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { consumeRateLimit, extractClientIp } from '@/lib/security/rate-limit';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from '@/lib/supabase/server';

const loginSchema = z
  .object({
    email: z.string().trim().email().max(160),
    password: z.string().min(6).max(128),
  })
  .strict();

export async function GET() {
  const auth = await requireRole([...MEMBER_ROLES]);
  if (!auth.ok) {
    return jsonSecure({ authenticated: false, error: auth.error }, { status: auth.status });
  }
  return jsonSecure({
    authenticated: true,
    user: {
      id: auth.ctx.userId,
      email: auth.ctx.email,
      role: auth.ctx.role,
      displayName: auth.ctx.displayName,
      positionTitle: auth.ctx.positionTitle,
    },
  });
}

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  const parsed = await parseSafeJsonBody(req, 2048);
  if (!parsed.ok && !admin) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }
  if (!admin) {
    return jsonSecure(
      { error: 'Rate limiting backend is not configured.' },
      { status: 503 },
    );
  }
  const rl = await consumeRateLimit({
    ip: extractClientIp(req.headers),
    action: 'auth_login',
    limit: 10,
    windowSeconds: 900,
    supabaseAdmin: admin,
  });

  if (!rl.allowed) {
    return jsonSecure(
      {
        error: rl.unavailable
          ? 'Rate limiting is temporarily unavailable. Please try again later.'
          : 'Too many sign-in attempts. Please wait 15 minutes.',
      },
      {
        status: rl.unavailable ? 503 : 429,
        headers: { 'Retry-After': String(rl.retryAfterSeconds) },
      },
    );
  }

  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const creds = loginSchema.safeParse(parsed.data);
  if (!creds.success) {
    return jsonSecure({ error: 'Valid email and password are required.' }, { status: 422 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return jsonSecure({ error: 'Authentication backend is not configured.' }, { status: 503 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: creds.data.email,
    password: creds.data.password,
  });

  if (error || !data.user || !data.session) {
    await recordAuditEvent({
      actorId: null,
      actorRole: 'anonymous',
      action: 'auth.login_failed',
      resourceType: 'auth',
      headers: req.headers,
      supabaseAdmin: admin,
    });
    return jsonSecure({ error: 'Invalid credentials.' }, { status: 401 });
  }

  const { data: member } = await supabase
    .from('members')
    .select('role, active, display_name, position_title')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (!member || !member.active) {
    await supabase.auth.signOut();
    return jsonSecure(
      { error: 'This account does not have an active workspace membership.' },
      { status: 403 },
    );
  }

  await recordAuditEvent({
    actorId: data.user.id,
    actorRole: member.role,
    action: 'auth.login_succeeded',
    resourceType: 'auth',
    headers: req.headers,
    supabaseAdmin: admin,
  });

  return jsonSecure({
    authenticated: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
      role: member.role,
      displayName: member.display_name || data.user.email || 'Member',
      positionTitle: member.position_title || member.role,
    },
  });
}

export async function DELETE(req: Request) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    await supabase.auth.signOut();
    if (data.user) {
      await recordAuditEvent({
        actorId: data.user.id,
        actorRole: 'authenticated',
        action: 'auth.logout',
        resourceType: 'auth',
        headers: req.headers,
      });
    }
  }
  return jsonSecure({ ok: true });
}
