'use client';

import { useState } from 'react';

const WORKFLOW_STEPS = [
  {
    tab: 'New request',
    quote: '“Our roof is damaged and rain gets in.”',
    status: 'Waiting',
    tasks: [
      { label: 'Issue 32-char opaque code', chip: 'Auto-generated' },
      { label: 'Set urgency & SLA clock', chip: '24 hours' },
      { label: 'Scrub phone numbers & names', chip: 'PII Guard' },
    ],
  },
  {
    tab: 'Consent',
    quote: '“Yes, you may share this with the shelter partner.”',
    status: 'Agreed',
    tasks: [
      { label: 'Explain who sees the record', chip: 'EN / বাংলা' },
      { label: 'Record explicit consent', chip: 'Required' },
      { label: 'Share need, block & code only', chip: 'Minimized' },
    ],
  },
  {
    tab: 'Referral',
    quote: 'Sent to the shelter partner without any personal identity.',
    status: 'Sent',
    tasks: [
      { label: 'Select verified service', chip: 'Shelter' },
      { label: 'Log referral in audit trail', chip: 'Immutable' },
      { label: 'Confirm receipt with partner', chip: 'Today' },
    ],
  },
  {
    tab: 'Follow up',
    quote: 'Check completion before the 24-hour SLA clock expires.',
    status: 'Due today',
    tasks: [
      { label: 'Verify block follow-up', chip: 'Block A' },
      { label: 'Update public status stage', chip: 'Stage 4' },
      { label: 'Mask counts <5 in 5W report', chip: 'k-Anonymity' },
    ],
  },
] as const;

const SEASONAL_MODES = {
  Fire: {
    months: [10, 11, 0, 1, 2],
    checks: [
      'Water and sand buckets at each block',
      'Named safety volunteer per block',
      'Evacuation paths clear of obstructions',
      'Cooking gas & wiring checked',
    ],
  },
  Monsoon: {
    months: [5, 6, 7, 8],
    checks: [
      'Agreed safe shelter point per block',
      'Primary storm drains cleared',
      'Unstable slopes flagged to site office',
      'Documents kept in waterproof bags',
    ],
  },
} as const;

const SERVICES = [
  {
    title: 'Health',
    body: 'Clinic guidance, mobility escort, and verified health-post hours.',
  },
  {
    title: 'Protection',
    body: 'Private safeguarding & PSEA route restricted to focal persons only.',
  },
  {
    title: 'Shelter and fire',
    body: 'Urgent roof, wall, fire hazard, and monsoon slope referrals.',
  },
  {
    title: 'Food',
    body: 'Missed-distribution follow-ups and household nutrition referrals.',
  },
  {
    title: 'Education',
    body: 'Learning centre placements and age-appropriate session timings.',
  },
  {
    title: 'Documents',
    body: 'Guidance on missing papers without storing copies or ID numbers.',
  },
] as const;

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function PublicShowcase(props: {
  onOpenCommunity: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>({});
  const [sharePreview, setSharePreview] = useState(false);
  const [season, setSeason] = useState<'Fire' | 'Monsoon'>(() => {
    const m = new Date().getMonth();
    return m >= 5 && m <= 8 ? 'Monsoon' : 'Fire';
  });
  const [seasonChecks, setSeasonChecks] = useState<Record<string, boolean>>({
    'Fire:0': true,
    'Fire:1': true,
    'Monsoon:0': true,
    'Monsoon:1': true,
  });

  const step = WORKFLOW_STEPS[stepIdx] ?? WORKFLOW_STEPS[0];
  const completedTasks = step.tasks.filter(
    (_, idx) => checkedTasks[`${stepIdx}:${idx}`],
  ).length;

  const seasonData = SEASONAL_MODES[season];
  const seasonReadyCount = seasonData.checks.filter(
    (_, idx) => seasonChecks[`${season}:${idx}`],
  ).length;
  const currentMonth = new Date().getMonth();

  return (
    <div className="showcase">
      <section className="showcase-section">
        <div className="showcase-head">
          <small>HOW IT WORKS</small>
          <h2>Privacy-first from intake to referral.</h2>
        </div>

        <div className="step-tabs" role="tablist" aria-label="Workflow stages">
          {WORKFLOW_STEPS.map((item, idx) => (
            <button
              key={item.tab}
              type="button"
              role="tab"
              aria-selected={stepIdx === idx}
              className={stepIdx === idx ? 'on' : ''}
              onClick={() => setStepIdx(idx)}
            >
              <span>0{idx + 1}</span>
              <b>{item.tab}</b>
            </button>
          ))}
        </div>

        <div className="scene-stage">
          <div className="scene-doc">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b style={{ fontSize: 24 }}>{step.tab}</b>
              <span className="chip bad">High priority</span>
            </div>
            <p className="scene-quote">{step.quote}</p>
            <div className="scene-grid">
              <div>
                <span>Reference</span>
                <b>K7Q-2M9F…</b>
              </div>
              <div>
                <span>Block</span>
                <b>Block A</b>
              </div>
              <div>
                <span>Category</span>
                <b>Shelter and fire</b>
              </div>
              <div>
                <span>Status</span>
                <b>{step.status}</b>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span>Personal Name / Phone</span>
                <b>Never collected (PII Guard enforced)</b>
              </div>
            </div>
          </div>

          <div className="scene-drawer">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <b>Verification tasks</b>
              <span className="chip">
                {completedTasks} / {step.tasks.length}
              </span>
            </div>
            {step.tasks.map((task, idx) => {
              const key = `${stepIdx}:${idx}`;
              return (
                <label className="line" key={key}>
                  <input
                    type="checkbox"
                    checked={Boolean(checkedTasks[key])}
                    onChange={(e) =>
                      setCheckedTasks((prev) => ({
                        ...prev,
                        [key]: e.target.checked,
                      }))
                    }
                  />
                  <span className="grow">{task.label}</span>
                  <span className="chip">{task.chip}</span>
                </label>
              );
            })}
          </div>
        </div>
      </section>

      <section className="showcase-section cols">
        <div className="box">
          <small className="eyebrow">DATA MINIMIZATION</small>
          <h3>You decide what partners see</h3>
          <p className="sub" style={{ marginBottom: 14 }}>
            Toggle partner sharing to see how internal notes stay redacted while
            non-identifying referral fields travel safely.
          </p>
          <div className="redact-card">
            <div className="line">
              <span>Need</span>
              <b>Roof damaged</b>
            </div>
            <div className="line">
              <span>Block</span>
              <b>Block A</b>
            </div>
            <div className="line">
              <span>Team note</span>
              <b className={sharePreview ? 'redacted' : ''}>
                Older person at home
              </b>
            </div>
            <div className="line">
              <span>Priority reason</span>
              <b className={sharePreview ? 'redacted' : ''}>Heavy rain tonight</b>
            </div>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button
              type="button"
              className={!sharePreview ? 'hot' : ''}
              onClick={() => setSharePreview(false)}
            >
              Internal team view
            </button>
            <button
              type="button"
              className={sharePreview ? 'hot' : ''}
              onClick={() => setSharePreview(true)}
            >
              Partner redacted view
            </button>
          </div>
        </div>

        <div className="box">
          <small className="eyebrow">SEASONAL READINESS</small>
          <h3>Ready before the season</h3>
          <div className="row" style={{ margin: '12px 0' }}>
            {(['Fire', 'Monsoon'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={season === mode ? 'hot' : ''}
                onClick={() => setSeason(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
          <div className="month-strip">
            {MONTHS.map((m, idx) => (
              <span
                key={`${m}-${idx}`}
                className={`${
                  (seasonData.months as readonly number[]).includes(idx)
                    ? 'risk'
                    : ''
                } ${idx === currentMonth ? 'now' : ''}`}
              >
                {m}
              </span>
            ))}
          </div>
          <p className="sub" style={{ marginBottom: 10 }}>
            {seasonReadyCount} of {seasonData.checks.length} checks ready (sample)
          </p>
          {seasonData.checks.map((label, idx) => {
            const key = `${season}:${idx}`;
            return (
              <label className="line" key={key}>
                <input
                  type="checkbox"
                  checked={Boolean(seasonChecks[key])}
                  onChange={(e) =>
                    setSeasonChecks((prev) => ({
                      ...prev,
                      [key]: e.target.checked,
                    }))
                  }
                />
                <span className="grow">{label}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="showcase-section box">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <small className="eyebrow">COMMUNITY ACCOUNTABILITY</small>
            <h2>Answers show their source and review date.</h2>
            <p className="sub">
              Clear service information helps people verify scope and opening hours
              before travelling.
            </p>
          </div>
          <button
            type="button"
            className="hot"
            onClick={props.onOpenCommunity}
          >
            Open community portal
          </button>
        </div>

        <div className="service-grid">
          {SERVICES.map((srv) => (
            <div className="service-card" key={srv.title}>
              <b>{srv.title}</b>
              <p>{srv.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
