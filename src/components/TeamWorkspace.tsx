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
}

const STAGES = ['New', 'Sent', 'Received', 'Accepted', 'Resolved'];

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
    created_at: new Date().toISOString(),
  },
];

type Tab =
  | 'brief'
  | 'needs'
  | 'activity'
  | 'feedback'
  | 'safeguarding'
  | 'programmes'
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
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [safeguarding, setSafeguarding] = useState<SafeguardingRecord[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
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

  const [pName, setPName] = useState('');
  const [pSector, setPSector] = useState<string>(SECTORS[3]);
  const [pObjective, setPObjective] = useState('');
  const [pOutput, setPOutput] = useState('');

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
    setProgrammes(data.programmes ?? []);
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
    patch: Partial<{ stage: number; sent_to: string; consent: boolean }>,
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
          className={tab === 'programmes' ? 'on' : ''}
          onClick={() => setTab('programmes')}
        >
          Programmes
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
                  <span className="chip bad">{STAGES[n.stage]}</span>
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
                  saving.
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
                    </tr>
                  ))}
                  {needs.length === 0 && (
                    <tr>
                      <td colSpan={6}>No needs recorded yet.</td>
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
                <a className="hot" href="/api/team/export?type=5w">
                  Export safe 5W CSV
                </a>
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
