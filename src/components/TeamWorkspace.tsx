'use client';

import { useEffect, useState } from 'react';
import {
  MEMBER_ROLES,
  NEED_PRIORITIES,
  NEED_TYPES,
  REFERRAL_TARGETS,
  SECTORS,
} from '@/lib/validation/schemas';
import type { SignedInUser } from './AuthGate';

interface NeedRecord {
  id: number;
  code: string;
  kind: string;
  area: string;
  detail: string;
  priority: string;
  urgent: boolean;
  consent: boolean;
  stage: number;
  sent_to: string;
  steps?: number[];
  created_at: string;
}

interface ActivityRecord {
  id: number;
  sector: string;
  what: string;
  area: string;
  day: string;
  girls: number;
  boys: number;
  women: number;
  men: number;
  disability: number;
}

interface NoticeRecord {
  id: number;
  body: string;
  created_at: string;
}

interface FeedbackRecord {
  id: number;
  kind: string;
  body: string;
  status: string;
  created_at: string;
}

interface SafeguardingRecord {
  id: number;
  reference_code: string;
  category: string;
  summary: string;
  status: string;
  focal_notes: string;
  created_at: string;
}

interface ProgrammeRecord {
  id: number;
  name: string;
  sector: string;
  lead_role: string;
  stage: string;
  objective: string;
  output_label: string;
  target: number;
  current_value: number;
}

interface ConsultationRecord {
  id: number;
  session_date: string;
  topic: string;
  method: string;
  participant_group: string;
  participant_count: number;
  signal: string;
  decision: string;
  status: string;
}

interface BudgetRecord {
  id: number;
  programme: string;
  currency: string;
  approved: number;
  committed: number;
  spent: number;
}

interface StockItemRecord {
  id: number;
  item: string;
  unit: string;
  available: number;
  minimum: number;
  location: string;
  category: string;
}

interface PolicyRecord {
  id: number;
  name: string;
  owner_role: string;
  status: string;
  next_review: string;
}

interface AuditLogRecord {
  id: number;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  created_at: string;
}

interface MemberRecord {
  user_id: string;
  role: string;
  active: boolean;
  display_name: string;
  position_title: string;
}

interface OrgSettingsRecord {
  org_code: string;
  org_name: string;
  share_profile: boolean;
  share_activity: boolean;
  share_needs: boolean;
  share_safe: boolean;
  readiness?: Record<string, boolean>;
}

const STAGES = ['New', 'Sent', 'Received', 'Accepted', 'Resolved'];

const PLAYBOOK: Record<string, string[]> = {
  Health: [
    'Ask if they can travel',
    'Arrange an escort to the health post',
    'Visit again within 3 days',
  ],
  Protection: [
    'Speak in private',
    'Record consent',
    'Tell the focal person only',
  ],
  'Shelter and fire': [
    'Check the roof, walls and cooking area',
    'Move at-risk people first',
    'Send to the shelter partner',
  ],
  Food: [
    'Check the household has food today',
    'Refer to the food service',
    'Confirm it was received',
  ],
  Education: [
    'Note age group only',
    'Find a learning place',
    'Confirm first attendance',
  ],
  Documents: [
    'List which papers are missing',
    'Refer to the site office',
    'Keep no copies or numbers',
  ],
};

const CHS_COMMITMENTS = [
  'People and communities can exercise their rights and participate in decisions.',
  'People and communities can access the support they need at the right time.',
  'People and communities are better prepared and more resilient.',
  'People and communities can access support without avoidable harm.',
  'People and communities can safely raise concerns and receive a response.',
  'Support is coordinated and complementary.',
  'Support is adapted and improved through feedback and learning.',
  'Staff and volunteers are respectful, competent and well-managed.',
  'Resources are managed responsibly and ethically.',
];

const UN_CHECKS = [
  ['Purpose and leadership', 'Who you are, led by displaced people'],
  ['Concept note', 'Problem, activities, who benefits, budget'],
  ['Activity log', 'Records of work already done'],
  ['Code of conduct', 'Signed by every volunteer'],
  ['Sexual abuse protection (PSEA)', 'A named focal person and a safe way to report'],
  ['Child safeguarding', 'Rules for adults around children'],
  ['Data protection', 'What you collect, who sees it, when you delete it'],
  ['Feedback channel', 'How people complain and get an answer'],
  ['Referral pathway', 'Which service takes which need'],
] as const;

const SAMPLE_NEEDS: NeedRecord[] = [
  {
    id: 101,
    code: 'SAMPLE-A1B2C3D4',
    kind: 'Shelter and fire',
    area: 'Block A',
    detail: 'Roof damaged, rain gets in',
    priority: 'High',
    urgent: true,
    consent: true,
    stage: 0,
    sent_to: '',
    steps: [0],
    created_at: new Date().toISOString(),
  },
  {
    id: 102,
    code: 'SAMPLE-E5F6G7H8',
    kind: 'Health',
    area: 'Block C',
    detail: 'Older person needs help reaching the clinic',
    priority: 'Medium',
    urgent: false,
    consent: true,
    stage: 1,
    sent_to: 'Health post',
    steps: [0, 1],
    created_at: new Date().toISOString(),
  },
];

type Tab =
  | 'brief'
  | 'needs'
  | 'activity'
  | 'feedback'
  | 'safeguarding'
  | 'community'
  | 'programmes'
  | 'quality'
  | 'resources'
  | 'governance'
  | 'sharing'
  | 'safety';

export function TeamWorkspace(props: {
  user: SignedInUser | null;
  demoMode: boolean;
  onSignOut: () => void;
  onHide: () => void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('brief');
  const [needs, setNeeds] = useState<NeedRecord[]>(props.demoMode ? SAMPLE_NEEDS : []);
  const [selectedNeedId, setSelectedNeedId] = useState<number | null>(null);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [safeguarding, setSafeguarding] = useState<SafeguardingRecord[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [stockItems, setStockItems] = useState<StockItemRecord[]>([]);
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [orgSettings, setOrgSettings] = useState<OrgSettingsRecord>({
    org_code: 'ORG-ROHANG',
    org_name: 'Community-led organisation',
    share_profile: true,
    share_activity: true,
    share_needs: true,
    share_safe: false,
    readiness: {},
  });

  // Form states
  const [nKind, setNKind] = useState<(typeof NEED_TYPES)[number]>('Health');
  const [nArea, setNArea] = useState('');
  const [nDetail, setNDetail] = useState('');
  const [nPriority, setNPriority] =
    useState<(typeof NEED_PRIORITIES)[number]>('Medium');

  const [aSector, setASector] = useState<string>(SECTORS[0]);
  const [aWhat, setAWhat] = useState('');
  const [aArea, setAArea] = useState('');
  const [aGirls, setAGirls] = useState(0);
  const [aBoys, setABoys] = useState(0);
  const [aWomen, setAWomen] = useState(0);
  const [aMen, setAMen] = useState(0);
  const [aDisability, setADisability] = useState(0);

  const [noticeText, setNoticeText] = useState('');

  const [cTopic, setCTopic] = useState('');
  const [cGroup, setCGroup] = useState('Women and girls');
  const [cCount, setCCount] = useState(12);
  const [cSignal, setCSignal] = useState('');
  const [cDecision, setCDecision] = useState('');

  const [pName, setPName] = useState('');
  const [pSector, setPSector] = useState<string>(SECTORS[3]);
  const [pObjective, setPObjective] = useState('');
  const [pOutput, setPOutput] = useState('');

  const [moveItemId, setMoveItemId] = useState<number>(0);
  const [moveType, setMoveType] = useState<'Receive' | 'Issue' | 'Adjustment'>('Receive');
  const [moveQty, setMoveQty] = useState(1);
  const [moveReason, setMoveReason] = useState('');

  const canSafeguarding =
    !props.demoMode &&
    (props.user?.role === 'coordinator' ||
      props.user?.role === 'safeguarding_focal');
  const isCoordinator = !props.demoMode && props.user?.role === 'coordinator';

  async function refreshAll() {
    if (props.demoMode) return;
    const res = await fetch('/api/team/workspace');
    if (!res.ok) {
      props.onToast('Session expired or workspace unavailable.');
      return;
    }
    const data = await res.json();
    setNeeds(data.needs ?? []);
    setActivities(data.activities ?? []);
    setNotices(data.notices ?? []);
    setFeedback(data.feedback ?? []);
    setConsultations(data.consultations ?? []);
    setProgrammes(data.programmes ?? []);
    setBudgets(data.budgets ?? []);
    setStockItems(data.stockItems ?? []);
    if (data.stockItems?.[0] && moveItemId === 0) {
      setMoveItemId(data.stockItems[0].id);
    }
    setPolicies(data.policies ?? []);
    if (data.orgSettings) setOrgSettings(data.orgSettings);

    if (canSafeguarding) {
      const sgRes = await fetch('/api/safeguarding');
      if (sgRes.ok) {
        const sgData = await sgRes.json();
        setSafeguarding(sgData.reports ?? []);
      }
    }

    if (isCoordinator) {
      const [audRes, memRes] = await Promise.all([
        fetch('/api/audit'),
        fetch('/api/governance/members'),
      ]);
      if (audRes.ok) setAuditLogs((await audRes.json()).logs ?? []);
      if (memRes.ok) setMembers((await memRes.json()).members ?? []);
    }
  }

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.demoMode, props.user?.id]);

  function guardDemoWrite(): boolean {
    if (props.demoMode) {
      props.onToast('Sample preview is read-only. Sign in to save to Supabase.');
      return true;
    }
    return false;
  }

  async function createNeed(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/needs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: nKind,
        area: nArea.trim() || 'Area not given',
        detail: nDetail.trim(),
        priority: nPriority,
        consent: false,
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to log need.');
    setNArea('');
    setNDetail('');
    props.onToast('Need logged.');
    refreshAll();
  }

  async function updateNeed(
    id: number,
    patch: Partial<{
      stage: number;
      sent_to: string;
      consent: boolean;
      steps: number[];
    }>,
  ) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/needs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Update failed.');
    props.onToast('Case updated.');
    refreshAll();
  }

  async function createActivity(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sector: aSector,
        what: aWhat.trim(),
        area: aArea.trim(),
        girls: aGirls,
        boys: aBoys,
        women: aWomen,
        men: aMen,
        disability: aDisability,
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to save activity.');
    setAWhat('');
    setAArea('');
    setAGirls(0);
    setABoys(0);
    setAWomen(0);
    setAMen(0);
    setADisability(0);
    props.onToast('Activity recorded.');
    refreshAll();
  }

  async function publishNotice(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/notices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: noticeText.trim() }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to post notice.');
    setNoticeText('');
    props.onToast('Notice published.');
    refreshAll();
  }

  async function markFeedbackAnswered(id: number) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/notices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'answered' }),
    });
    if (res.ok) {
      props.onToast('Feedback marked answered.');
      refreshAll();
    }
  }

  async function updateSafeguarding(id: number, status: string) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/safeguarding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      props.onToast('Safeguarding case updated.');
      refreshAll();
    }
  }

  async function createConsultation(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'consultation',
        data: {
          topic: cTopic.trim(),
          method: 'Small-group dialogue',
          participant_group: cGroup,
          participant_count: cCount,
          signal: cSignal.trim(),
          decision: cDecision.trim(),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to save listening record.');
    setCTopic('');
    setCSignal('');
    setCDecision('');
    props.onToast('Listening record saved.');
    refreshAll();
  }

  async function createProgramme(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'programme',
        data: {
          name: pName.trim(),
          sector: pSector,
          lead_role: props.user?.positionTitle || 'Team',
          objective: pObjective.trim(),
          output_label: pOutput.trim(),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Failed to add programme.');
    setPName('');
    setPObjective('');
    setPOutput('');
    props.onToast('Programme saved.');
    refreshAll();
  }

  async function submitStockMovement(e: React.FormEvent) {
    e.preventDefault();
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'stock_movement',
        data: {
          stock_item_id: moveItemId,
          movement_type: moveType,
          quantity: moveQty,
          reason: moveReason.trim(),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Stock update failed.');
    setMoveReason('');
    props.onToast('Stock movement logged.');
    refreshAll();
  }

  async function updateShareSetting(
    key: 'share_profile' | 'share_activity' | 'share_needs' | 'share_safe',
    value: boolean,
  ) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'org_settings',
        data: { [key]: value },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Coordinator role required.');
    setOrgSettings(data.orgSettings);
    props.onToast('Sharing settings updated.');
  }

  async function toggleReadiness(idx: number, checked: boolean) {
    if (guardDemoWrite()) return;
    const next = { ...(orgSettings.readiness ?? {}), [String(idx)]: checked };
    const res = await fetch('/api/team/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'org_settings',
        data: { readiness: next },
      }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Coordinator role required.');
    setOrgSettings(data.orgSettings);
  }

  async function updateMember(m: MemberRecord, role: string, active: boolean) {
    if (guardDemoWrite()) return;
    const res = await fetch('/api/governance/members', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: m.user_id, role, active }),
    });
    const data = await res.json();
    if (!res.ok) return props.onToast(data.error || 'Unable to update member.');
    props.onToast('Member permissions updated.');
    refreshAll();
  }

  const openNeeds = needs.filter((n) => n.stage < 4);
  const urgentOpen = openNeeds.filter((n) => n.priority === 'High');
  const selectedNeed = needs.find((n) => n.id === selectedNeedId) ?? null;

  return (
    <div className="shell">
      <nav>
        <div className="brand">
          <span aria-hidden="true">◆</span>
          <span>Workspace</span>
        </div>

        <small>Daily work</small>
        <button className={tab === 'brief' ? 'on' : ''} onClick={() => setTab('brief')}>
          Home
        </button>
        <button className={tab === 'needs' ? 'on' : ''} onClick={() => setTab('needs')}>
          Needs desk ({openNeeds.length})
        </button>
        <button
          className={tab === 'activity' ? 'on' : ''}
          onClick={() => setTab('activity')}
        >
          Activity log
        </button>
        <button
          className={tab === 'feedback' ? 'on' : ''}
          onClick={() => setTab('feedback')}
        >
          Feedback
        </button>

        {canSafeguarding && (
          <>
            <small>Restricted</small>
            <button
              className={tab === 'safeguarding' ? 'on' : ''}
              onClick={() => setTab('safeguarding')}
            >
              Safeguarding ({safeguarding.length})
            </button>
          </>
        )}

        <small>Organization</small>
        <button
          className={tab === 'community' ? 'on' : ''}
          onClick={() => setTab('community')}
        >
          Community pulse
        </button>
        <button
          className={tab === 'programmes' ? 'on' : ''}
          onClick={() => setTab('programmes')}
        >
          Programmes
        </button>
        <button
          className={tab === 'quality' ? 'on' : ''}
          onClick={() => setTab('quality')}
        >
          Quality & UN readiness
        </button>
        <button
          className={tab === 'resources' ? 'on' : ''}
          onClick={() => setTab('resources')}
        >
          Resources
        </button>
        {isCoordinator && (
          <button
            className={tab === 'governance' ? 'on' : ''}
            onClick={() => setTab('governance')}
          >
            Governance & RBAC
          </button>
        )}
        <button
          className={tab === 'sharing' ? 'on' : ''}
          onClick={() => setTab('sharing')}
        >
          Sharing & Notices
        </button>
        <button className={tab === 'safety' ? 'on' : ''} onClick={() => setTab('safety')}>
          Safety
        </button>

        <small>Account</small>
        <button onClick={props.onHide}>Hide screen (Esc×2)</button>
        <button onClick={props.onSignOut}>Sign out</button>
      </nav>

      <main>
        {props.demoMode && (
          <div className="banner">
            Read-only sample preview mode. Sign in with a Supabase team account to
            persist changes or view restricted registers.
          </div>
        )}

        {tab === 'brief' && (
          <>
            <div className="ph">
              <div>
                <small>
                  {props.user?.role ?? 'sample'} ·{' '}
                  {props.user?.positionTitle ?? 'Preview'}
                </small>
                <h1>Good day, {props.user?.displayName ?? 'Team'}</h1>
                <p className="sub">
                  Urgent open needs: {urgentOpen.length}. Every action is server-validated
                  and audit-logged.
                </p>
              </div>
              <button className="hot" onClick={() => setTab('needs')}>
                Open needs desk
              </button>
            </div>

            <div className="kpis">
              <div className="box">
                <b>{openNeeds.length}</b>
                <small>Open needs</small>
              </div>
              <div className="box">
                <b>{urgentOpen.length}</b>
                <small>High priority</small>
              </div>
              <div className="box">
                <b>{activities.length}</b>
                <small>Activity logs</small>
              </div>
              <div className="box">
                <b>{programmes.length}</b>
                <small>Programmes</small>
              </div>
            </div>

            <div className="box">
              <h2>Attention queue</h2>
              {urgentOpen.map((n) => (
                <div className="line" key={n.id}>
                  <span className="grow">
                    <b>{n.kind}</b> · {n.area} — {n.detail}
                  </span>
                  <button
                    onClick={() => {
                      setSelectedNeedId(n.id);
                      setTab('needs');
                    }}
                  >
                    Open ({STAGES[n.stage]})
                  </button>
                </div>
              ))}
              {urgentOpen.length === 0 && (
                <p className="sub">No urgent needs waiting.</p>
              )}
            </div>
          </>
        )}

        {tab === 'needs' && (
          <>
            <div className="ph">
              <div>
                <small>Needs desk</small>
                <h1>Coded needs & referrals</h1>
                <p className="sub">
                  PII protection blocks phone numbers, emails, and ID numbers before
                  saving. Click a row to open its response playbook.
                </p>
              </div>
            </div>

            <form className="box" onSubmit={createNeed} style={{ marginBottom: 18 }}>
              <h2>Log a need</h2>
              <div className="row">
                <select
                  value={nKind}
                  onChange={(e) => setNKind(e.target.value as (typeof NEED_TYPES)[number])}
                >
                  {NEED_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <select
                  value={nPriority}
                  onChange={(e) =>
                    setNPriority(e.target.value as (typeof NEED_PRIORITIES)[number])
                  }
                >
                  {NEED_PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
                <input
                  value={nArea}
                  onChange={(e) => setNArea(e.target.value)}
                  placeholder="Block / area"
                  maxLength={60}
                />
                <input
                  className="grow"
                  value={nDetail}
                  onChange={(e) => setNDetail(e.target.value)}
                  placeholder="What is needed? (no names or phone numbers)"
                  maxLength={500}
                  required
                />
                <button className="hot" type="submit">
                  Save need
                </button>
              </div>
            </form>

            {selectedNeed && (
              <div className="box" style={{ marginBottom: 18 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <small className="eyebrow">CASE PLAYBOOK</small>
                    <h2>
                      {selectedNeed.code.slice(0, 12)} · {selectedNeed.kind}
                    </h2>
                    <p className="sub">
                      {selectedNeed.area} — {selectedNeed.detail}
                    </p>
                  </div>
                  <button onClick={() => setSelectedNeedId(null)}>Close</button>
                </div>
                <div className="steps">
                  {STAGES.map((label, idx) => (
                    <span
                      key={label}
                      className={idx <= selectedNeed.stage ? 'on' : ''}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                {(PLAYBOOK[selectedNeed.kind] ?? []).map((stepLabel, idx) => {
                  const doneSteps = selectedNeed.steps ?? [];
                  const checked = doneSteps.includes(idx);
                  return (
                    <label className="line" key={stepLabel}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const nextSteps = e.target.checked
                            ? [...new Set([...doneSteps, idx])]
                            : doneSteps.filter((x) => x !== idx);
                          updateNeed(selectedNeed.id, { steps: nextSteps });
                        }}
                      />
                      <span className="grow">{stepLabel}</span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="box scroll">
              <table>
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Need</th>
                    <th>Priority</th>
                    <th>Stage</th>
                    <th>Consent</th>
                    <th>Referral</th>
                    <th>Plan</th>
                  </tr>
                </thead>
                <tbody>
                  {needs.map((n) => (
                    <tr key={n.id}>
                      <td>{n.code.slice(0, 10)}</td>
                      <td>
                        <b>{n.detail}</b>
                        <br />
                        <small>
                          {n.kind} · {n.area}
                        </small>
                      </td>
                      <td>{n.priority}</td>
                      <td>
                        <select
                          aria-label={`Stage for ${n.code}`}
                          value={n.stage}
                          onChange={(e) =>
                            updateNeed(n.id, { stage: Number(e.target.value) })
                          }
                        >
                          {STAGES.map((s, idx) => (
                            <option key={s} value={idx}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Consent for ${n.code}`}
                          checked={n.consent}
                          onChange={(e) =>
                            updateNeed(n.id, { consent: e.target.checked })
                          }
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`Send ${n.code} to`}
                          value={n.sent_to}
                          disabled={!n.consent}
                          onChange={(e) =>
                            updateNeed(n.id, {
                              sent_to: e.target.value,
                              stage: e.target.value ? Math.max(1, n.stage) : 0,
                            })
                          }
                        >
                          <option value="">Choose service…</option>
                          {REFERRAL_TARGETS.filter(Boolean).map((target) => (
                            <option key={target} value={target}>
                              {target}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button onClick={() => setSelectedNeedId(n.id)}>
                          Playbook
                        </button>
                      </td>
                    </tr>
                  ))}
                  {needs.length === 0 && (
                    <tr>
                      <td colSpan={7}>No needs recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'activity' && (
          <>
            <div className="ph">
              <div>
                <small>Reporting</small>
                <h1>Activity log</h1>
                <p className="sub">Counts only. Exports mask counts &lt;5 automatically.</p>
              </div>
              {!props.demoMode && (
                <div className="row">
                  <a className="hot" href="/api/team/export?type=5w">
                    Export safe 5W CSV
                  </a>
                  <a href="/api/team/export?type=summary">Export summary CSV</a>
                </div>
              )}
            </div>

            <form className="box" onSubmit={createActivity} style={{ marginBottom: 18 }}>
              <div className="row">
                <select value={aSector} onChange={(e) => setASector(e.target.value)}>
                  {SECTORS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <input
                  className="grow"
                  value={aWhat}
                  onChange={(e) => setAWhat(e.target.value)}
                  placeholder="Activity"
                  required
                />
                <input
                  value={aArea}
                  onChange={(e) => setAArea(e.target.value)}
                  placeholder="Block"
                />
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <input
                  type="number"
                  min={0}
                  value={aGirls}
                  onChange={(e) => setAGirls(Number(e.target.value))}
                  placeholder="Girls"
                />
                <input
                  type="number"
                  min={0}
                  value={aBoys}
                  onChange={(e) => setABoys(Number(e.target.value))}
                  placeholder="Boys"
                />
                <input
                  type="number"
                  min={0}
                  value={aWomen}
                  onChange={(e) => setAWomen(Number(e.target.value))}
                  placeholder="Women"
                />
                <input
                  type="number"
                  min={0}
                  value={aMen}
                  onChange={(e) => setAMen(Number(e.target.value))}
                  placeholder="Men"
                />
                <input
                  type="number"
                  min={0}
                  value={aDisability}
                  onChange={(e) => setADisability(Number(e.target.value))}
                  placeholder="Disability"
                />
                <button className="hot" type="submit">
                  Add activity
                </button>
              </div>
            </form>

            <div className="box scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Sector</th>
                    <th>Activity</th>
                    <th>Block</th>
                    <th>Total attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((a) => (
                    <tr key={a.id}>
                      <td>{a.day}</td>
                      <td>{a.sector}</td>
                      <td>{a.what}</td>
                      <td>{a.area}</td>
                      <td>{a.girls + a.boys + a.women + a.men}</td>
                    </tr>
                  ))}
                  {activities.length === 0 && (
                    <tr>
                      <td colSpan={5}>No activities logged yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'feedback' && (
          <>
            <div className="ph">
              <div>
                <small>Accountability</small>
                <h1>Community feedback</h1>
                <p className="sub">
                  General feedback only. Safeguarding & PSEA reports are isolated in a
                  separate restricted table.
                </p>
              </div>
            </div>
            <div className="box">
              {feedback.map((f) => (
                <div className="line" key={f.id}>
                  <span className="grow">
                    <span className="chip">{f.kind}</span> {f.body}
                  </span>
                  {f.status === 'answered' ? (
                    <span className="chip ok">Answered</span>
                  ) : (
                    <button onClick={() => markFeedbackAnswered(f.id)}>
                      Mark answered
                    </button>
                  )}
                </div>
              ))}
              {feedback.length === 0 && <p className="sub">No feedback items yet.</p>}
            </div>
          </>
        )}

        {tab === 'safeguarding' && canSafeguarding && (
          <>
            <div className="ph">
              <div>
                <small>Restricted · Safeguarding Focal & Coordinator only</small>
                <h1>Safeguarding & PSEA register</h1>
                <p className="sub">
                  Enforced by Postgres RLS and API RBAC. Every read and update is
                  audit-logged.
                </p>
              </div>
            </div>
            <div className="box">
              {safeguarding.map((sg) => (
                <div className="line" key={sg.id}>
                  <span className="grow">
                    <span className="chip bad">{sg.category}</span>{' '}
                    <b>{sg.reference_code.slice(0, 10)}</b> — {sg.summary}
                  </span>
                  <select
                    aria-label={`Safeguarding status ${sg.reference_code}`}
                    value={sg.status}
                    onChange={(e) => updateSafeguarding(sg.id, e.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="triaged">Triaged</option>
                    <option value="referred">Referred</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              ))}
              {safeguarding.length === 0 && (
                <p className="sub">No safeguarding reports recorded.</p>
              )}
            </div>
          </>
        )}

        {tab === 'community' && (
          <>
            <div className="ph">
              <div>
                <small>Community leadership</small>
                <h1>Community pulse</h1>
                <p className="sub">
                  Log listening sessions, summarize what was heard (never names), and track
                  the resulting decision.
                </p>
              </div>
            </div>
            <form className="box" onSubmit={createConsultation} style={{ marginBottom: 18 }}>
              <h2>Record listening session</h2>
              <div className="row" style={{ marginTop: 10 }}>
                <input
                  className="grow"
                  value={cTopic}
                  onChange={(e) => setCTopic(e.target.value)}
                  placeholder="Topic"
                  required
                />
                <select value={cGroup} onChange={(e) => setCGroup(e.target.value)}>
                  <option>Women and girls</option>
                  <option>Young people</option>
                  <option>Older people</option>
                  <option>People with disabilities</option>
                  <option>Mixed community group</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={cCount}
                  onChange={(e) => setCCount(Number(e.target.value))}
                  placeholder="Count"
                />
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <input
                  className="grow"
                  value={cSignal}
                  onChange={(e) => setCSignal(e.target.value)}
                  placeholder="What was heard (no names)"
                  required
                />
                <input
                  className="grow"
                  value={cDecision}
                  onChange={(e) => setCDecision(e.target.value)}
                  placeholder="Agreed action"
                  required
                />
                <button className="hot" type="submit">
                  Save record
                </button>
              </div>
            </form>
            <div className="cols">
              {consultations.map((c) => (
                <div className="box" key={c.id}>
                  <span className="chip">{c.status}</span>
                  <h2 style={{ marginTop: 8 }}>{c.topic}</h2>
                  <p className="sub">{c.signal}</p>
                  <p style={{ marginTop: 8 }}>
                    <b>Decision:</b> {c.decision}
                  </p>
                </div>
              ))}
              {consultations.length === 0 && (
                <p className="sub">No listening sessions saved yet.</p>
              )}
            </div>
          </>
        )}

        {tab === 'programmes' && (
          <>
            <div className="ph">
              <div>
                <small>Delivery</small>
                <h1>Programmes</h1>
              </div>
            </div>
            <form className="box" onSubmit={createProgramme} style={{ marginBottom: 18 }}>
              <div className="row">
                <input
                  className="grow"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Programme title"
                  required
                />
                <select value={pSector} onChange={(e) => setPSector(e.target.value)}>
                  {SECTORS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <input
                  className="grow"
                  value={pObjective}
                  onChange={(e) => setPObjective(e.target.value)}
                  placeholder="Objective"
                  required
                />
                <input
                  className="grow"
                  value={pOutput}
                  onChange={(e) => setPOutput(e.target.value)}
                  placeholder="Output indicator"
                  required
                />
                <button className="hot" type="submit">
                  Create programme
                </button>
              </div>
            </form>
            <div className="cols">
              {programmes.map((p) => (
                <div className="box" key={p.id}>
                  <span className="chip">{p.sector}</span>
                  <h2 style={{ marginTop: 10 }}>{p.name}</h2>
                  <p className="sub">{p.objective}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'quality' && (
          <>
            <div className="ph">
              <div>
                <small>Standards & partnership</small>
                <h1>Quality & UN readiness</h1>
                <p className="sub">
                  Internal self-assessment against Core Humanitarian Standard (CHS)
                  commitments and UNHCR community-led readiness checklist.
                </p>
              </div>
            </div>
            <div className="cols">
              <div className="box">
                <h2>UN readiness checklist</h2>
                {UN_CHECKS.map(([title, desc], idx) => (
                  <label className="line" key={title}>
                    <input
                      type="checkbox"
                      checked={Boolean(orgSettings.readiness?.[String(idx)])}
                      disabled={!isCoordinator}
                      onChange={(e) => toggleReadiness(idx, e.target.checked)}
                    />
                    <span className="grow">
                      <b>{title}</b>
                      <br />
                      <small>{desc}</small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="box">
                <h2>CHS nine commitments</h2>
                {CHS_COMMITMENTS.map((text, idx) => (
                  <div className="line" key={text}>
                    <span className="chip">0{idx + 1}</span>
                    <span className="grow">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'resources' && (
          <>
            <div className="ph">
              <div>
                <small>Operations</small>
                <h1>Resources & stock controls</h1>
              </div>
            </div>
            <div className="cols">
              <div className="box">
                <h2>Programme budgets</h2>
                {budgets.map((b) => (
                  <div className="line" key={b.id}>
                    <span className="grow">
                      <b>{b.programme}</b>
                      <br />
                      <small>
                        Spent {b.spent} / Approved {b.approved} {b.currency}
                      </small>
                    </span>
                  </div>
                ))}
                {budgets.length === 0 && (
                  <p className="sub">No budgets configured yet.</p>
                )}
              </div>
              <form className="box" onSubmit={submitStockMovement}>
                <h2>Log stock movement</h2>
                <div className="row" style={{ marginTop: 10 }}>
                  <select
                    value={moveItemId}
                    onChange={(e) => setMoveItemId(Number(e.target.value))}
                  >
                    {stockItems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.item} ({s.available} {s.unit})
                      </option>
                    ))}
                    {stockItems.length === 0 && (
                      <option value={0}>No stock items</option>
                    )}
                  </select>
                  <select
                    value={moveType}
                    onChange={(e) =>
                      setMoveType(
                        e.target.value as 'Receive' | 'Issue' | 'Adjustment',
                      )
                    }
                  >
                    <option value="Receive">Receive</option>
                    <option value="Issue">Issue</option>
                    <option value="Adjustment">Adjustment</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={moveQty}
                    onChange={(e) => setMoveQty(Number(e.target.value))}
                  />
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <input
                    className="grow"
                    value={moveReason}
                    onChange={(e) => setMoveReason(e.target.value)}
                    placeholder="Reason / reference"
                    required
                  />
                  <button className="hot" type="submit" disabled={moveItemId === 0}>
                    Record
                  </button>
                </div>
              </form>
            </div>
          </>
        )}

        {tab === 'governance' && isCoordinator && (
          <>
            <div className="ph">
              <div>
                <small>Coordinator only</small>
                <h1>Governance, RBAC & Audit Log</h1>
              </div>
            </div>

            <div className="box scroll" style={{ marginBottom: 18 }}>
              <h2>Workspace members</h2>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Position</th>
                    <th>Role</th>
                    <th>Active</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.user_id}>
                      <td>{m.display_name || m.user_id}</td>
                      <td>{m.position_title}</td>
                      <td>
                        <select
                          value={m.role}
                          onChange={(e) => updateMember(m, e.target.value, m.active)}
                        >
                          {MEMBER_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={m.active}
                          onChange={(e) => updateMember(m, m.role, e.target.checked)}
                        />
                      </td>
                    </tr>
                  ))}
                  {members.length === 0 && (
                    <tr>
                      <td colSpan={4}>No members loaded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="box scroll" style={{ marginBottom: 18 }}>
              <h2>Policy register</h2>
              <table>
                <thead>
                  <tr>
                    <th>Policy</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.map((pol) => (
                    <tr key={pol.id}>
                      <td>{pol.name}</td>
                      <td>{pol.owner_role}</td>
                      <td>{pol.status}</td>
                      <td>{pol.next_review}</td>
                    </tr>
                  ))}
                  {policies.length === 0 && (
                    <tr>
                      <td colSpan={4}>No policies recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="box scroll">
              <h2>Immutable audit log</h2>
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Resource</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{new Date(log.created_at).toLocaleString()}</td>
                      <td>{log.actor_role}</td>
                      <td>{log.action}</td>
                      <td>
                        {log.resource_type} {log.resource_id}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={4}>No audit entries yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'sharing' && (
          <>
            <div className="ph">
              <div>
                <small>Partnership & community notices</small>
                <h1>Sharing controls</h1>
              </div>
            </div>
            <div className="cols">
              <div className="box">
                <h2>Partner visibility ({orgSettings.org_code})</h2>
                {(
                  [
                    ['share_profile', 'Group profile'],
                    ['share_activity', 'K-anonymized attendance counts'],
                    ['share_needs', 'K-anonymized open need counts'],
                    ['share_safe', 'Self-reported safeguards'],
                  ] as const
                ).map(([key, label]) => (
                  <label className="line" key={key}>
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={orgSettings[key]}
                      disabled={!isCoordinator}
                      onChange={(e) => updateShareSetting(key, e.target.checked)}
                    />
                  </label>
                ))}
              </div>

              <form className="box" onSubmit={publishNotice}>
                <h2>Post community notice</h2>
                <div className="row" style={{ marginTop: 12 }}>
                  <input
                    className="grow"
                    value={noticeText}
                    onChange={(e) => setNoticeText(e.target.value)}
                    placeholder="Short, plain public message"
                    maxLength={300}
                    required
                  />
                  <button className="hot" type="submit">
                    Post
                  </button>
                </div>
                <div style={{ marginTop: 14 }}>
                  {notices.slice(0, 4).map((n) => (
                    <div className="line" key={n.id}>
                      <span>{n.body}</span>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          </>
        )}

        {tab === 'safety' && (
          <>
            <div className="ph">
              <div>
                <small>Device protection</small>
                <h1>Safety & session controls</h1>
              </div>
            </div>
            <div className="box">
              <p className="sub" style={{ marginBottom: 16 }}>
                Double-tap Escape at any time to hide this workspace behind a neutral
                clock screen and clear in-memory sensitive state.
              </p>
              <div className="row">
                <button className="hot" onClick={props.onHide}>
                  Hide screen now
                </button>
                <button onClick={props.onSignOut}>Sign out & clear session</button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
