import type { SupabaseClient } from '@supabase/supabase-js';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { jsonSecure } from '@/lib/security/headers';

export async function handleGetTeamWorkspace(deps?: {
  supabaseClient?: SupabaseClient | null;
}) {
  const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const db = auth.ctx.supabase;

  try {
    const [
      needsRes,
      activitiesRes,
      noticesRes,
      feedbackRes,
      programmesRes,
      consultationsRes,
      policiesRes,
      decisionsRes,
      budgetsRes,
      stockRes,
      settingsRes,
      inquiriesRes,
    ] = await Promise.all([
      db.from('needs').select('*').order('id', { ascending: false }).limit(200),
      db
        .from('activities')
        .select('*')
        .order('day', { ascending: false })
        .limit(200),
      db.from('notices').select('*').order('id', { ascending: false }).limit(50),
      db.from('feedback').select('*').order('id', { ascending: false }).limit(100),
      db
        .from('programmes')
        .select('*')
        .order('id', { ascending: false })
        .limit(50),
      db
        .from('consultations')
        .select('*')
        .order('session_date', { ascending: false })
        .limit(50),
      db.from('policies').select('*').order('id', { ascending: true }).limit(50),
      db
        .from('decisions')
        .select('*')
        .order('decision_date', { ascending: false })
        .limit(50),
      db.from('budgets').select('*').order('id', { ascending: true }).limit(50),
      db.from('stock_items').select('*').order('id', { ascending: true }).limit(100),
      db.from('org_settings').select('*').eq('id', 1).maybeSingle(),
      db
        .from('partner_inquiries')
        .select('*')
        .order('id', { ascending: false })
        .limit(50),
    ]);

    if (
      [
        needsRes,
        activitiesRes,
        noticesRes,
        feedbackRes,
        programmesRes,
        consultationsRes,
        policiesRes,
        decisionsRes,
        budgetsRes,
        stockRes,
        settingsRes,
        inquiriesRes,
      ].some((result) => result.error)
    ) {
      return jsonSecure({ error: 'Unable to load the workspace.' }, { status: 500 });
    }

    return jsonSecure({
      user: {
        id: auth.ctx.userId,
        role: auth.ctx.role,
        displayName: auth.ctx.displayName,
        positionTitle: auth.ctx.positionTitle,
      },
      needs: needsRes.data ?? [],
      activities: activitiesRes.data ?? [],
      notices: noticesRes.data ?? [],
      feedback: feedbackRes.data ?? [],
      programmes: programmesRes.data ?? [],
      consultations: consultationsRes.data ?? [],
      policies: policiesRes.data ?? [],
      decisions: decisionsRes.data ?? [],
      budgets: budgetsRes.data ?? [],
      stockItems: stockRes.data ?? [],
      orgSettings: settingsRes.data ?? null,
      partnerInquiries: inquiriesRes.data ?? [],
    });
  } catch {
    return jsonSecure({ error: 'Unable to load the workspace.' }, { status: 500 });
  }
}

export async function GET() {
  return handleGetTeamWorkspace();
}
