import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type MemberRole =
  | 'coordinator'
  | 'safeguarding_focal'
  | 'meal_lead'
  | 'finance_ops'
  | 'team'
  | 'partner';

export const STAFF_ROLES: ReadonlyArray<MemberRole> = [
  'coordinator',
  'safeguarding_focal',
  'meal_lead',
  'finance_ops',
  'team',
];

export const SAFEGUARDING_ROLES: ReadonlyArray<MemberRole> = [
  'coordinator',
  'safeguarding_focal',
];

export const FINANCE_ROLES: ReadonlyArray<MemberRole> = [
  'coordinator',
  'finance_ops',
];

export interface AuthContext {
  userId: string;
  email: string | null;
  role: MemberRole;
  displayName: string;
  positionTitle: string;
  supabase: SupabaseClient;
}

export type AuthCheckResult =
  | { ok: true; ctx: AuthContext }
  | { ok: false; status: 401 | 403 | 503; error: string };

/**
 * Verifies the user's identity via Supabase Auth server (`getUser()`) — never trusting unverified
 * client claims or user_metadata — and checks active membership & role against `public.members`.
 */
export async function requireRole(
  allowedRoles: ReadonlyArray<MemberRole>,
  injectedClient?: SupabaseClient | null,
): Promise<AuthCheckResult> {
  let supabase: SupabaseClient | null;
  try {
    supabase =
      injectedClient !== undefined
        ? injectedClient
        : await createSupabaseServerClient();
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Authentication backend is temporarily unavailable.',
    };
  }

  if (!supabase) {
    return {
      ok: false,
      status: 503,
      error: 'Authentication backend is not configured.',
    };
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        ok: false,
        status: 401,
        error: 'Authentication required.',
      };
    }

    const { data: member, error: memberError } = await supabase
      .from('members')
      .select('role, active, display_name, position_title')
      .eq('user_id', user.id)
      .maybeSingle();

    if (memberError) {
      return {
        ok: false,
        status: 503,
        error: 'Membership could not be verified.',
      };
    }
    if (!member || !member.active) {
      return {
        ok: false,
        status: 403,
        error: 'Account does not have an active workspace membership.',
      };
    }

    const role = member.role as MemberRole;
    if (!allowedRoles.includes(role)) {
      return {
        ok: false,
        status: 403,
        error: 'Insufficient permissions for this resource.',
      };
    }

    return {
      ok: true,
      ctx: {
        userId: user.id,
        email: user.email ?? null,
        role,
        displayName: member.display_name || user.email || 'Team member',
        positionTitle: member.position_title || role,
        supabase,
      },
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Authentication backend is temporarily unavailable.',
    };
  }
}
