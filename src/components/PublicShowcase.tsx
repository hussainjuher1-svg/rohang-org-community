'use client';

import { useEffect, useState } from 'react';

type ScenarioKey = 'roof' | 'clinic' | 'school';

const SCENARIOS: Array<{
  key: ScenarioKey;
  label: string;
  tags: string[];
  cards: Array<{ icon: string; title: string; sub: string; featured?: boolean }>;
}> = [
  {
    key: 'roof',
    label: 'roof',
    tags: ['Shelter and fire', 'High priority'],
    cards: [
      { icon: '🌧️', title: 'Rain getting in', sub: 'Block A' },
      { icon: '🪵', title: 'Tarpaulin needed', sub: 'Block A' },
      { icon: '🏠', title: 'Roof damaged', sub: 'Urgent · 24h clock', featured: true },
      { icon: '🔥', title: 'Cooking area check', sub: 'Fire safety' },
      { icon: '🛡️', title: 'Older person at home', sub: 'Priority visit' },
    ],
  },
  {
    key: 'clinic',
    label: 'clinic',
    tags: ['Health', 'Referral'],
    cards: [
      { icon: '🩺', title: 'Clinic hours', sub: 'Block C' },
      { icon: '🚶', title: 'Escort request', sub: 'Mobility help' },
      { icon: '🏥', title: 'Health post referral', sub: 'Consent recorded', featured: true },
      { icon: '💧', title: 'Clean water point', sub: 'WASH notice' },
      { icon: '📋', title: '3-day follow-up', sub: 'Health volunteer' },
    ],
  },
  {
    key: 'school',
    label: 'school',
    tags: ['Education', 'New arrivals'],
    cards: [
      { icon: '🌧️', title: 'Classroom leaking', sub: 'Block A' },
      { icon: '📣', title: 'Tell families', sub: 'Block B' },
      { icon: '📚', title: 'Learning places', sub: 'Block B · new arrivals', featured: true },
      { icon: '✍️', title: 'Script classes', sub: 'Block D' },
      { icon: '🛡️', title: 'Safe walking route', sub: 'Block C' },
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    tab: 'Ask',
    title: 'New request',
    quote: '“Our roof is damaged and rain gets in.”',
    status: 'Waiting',
    meta: ['Block A', 'No name taken'],
    tasks: [
      { label: 'Give a private code', chip: 'K7Q-2M9F' },
      { label: 'Set the priority', chip: 'High' },
      { label: 'Start the clock', chip: '24 hours' },
    ],
  },
  {
    tab: 'Consent',
    title: 'Consent',
    quote: '“Yes, you may tell the shelter partner.”',
    status: 'Agreed',
    meta: ['Person decides'],
    tasks: [
      { label: 'Explain who will see it', chip: 'EN / বাংলা' },
      { label: 'Record the answer', chip: 'Yes' },
      { label: 'Share only what is needed', chip: 'Need, block, code' },
    ],
  },
  {
    tab: 'Refer',
    title: 'Referral',
    quote: 'Shelter and fire need, sent to a partner by code.',
    status: 'Sent',
    meta: ['Shelter partner'],
    tasks: [
      { label: 'Choose the service', chip: 'Shelter' },
      { label: 'Send the need', chip: 'By code' },
      { label: 'Confirm it arrived', chip: 'Today' },
    ],
  },
  {
    tab: 'Follow up',
    title: 'Follow up',
    quote: 'Still waiting? The clock shows what is due first.',
    status: 'Due today',
    meta: ['Due in 24 hours'],
    tasks: [
      { label: 'Visit the block', chip: 'Block A' },
      { label: 'Update the status', chip: 'With the person' },
      { label: 'Count it in the report', chip: '5W (<5 masked)' },
    ],
  },
] as const;

const SEASONAL_MODES = {
  Fire: {
    months: [10, 11, 0, 1, 2],
    checks: [
      'Water and sand at each block',
      'A volunteer named for each block',
      'Paths wide enough to get out',
      'Cooking gas and wiring checked',
    ],
  },
  Monsoon: {
    months: [5, 6, 7, 8],
    checks: [
      'Safe place agreed for each block',
      'Drains cleared',
      'Weak slopes reported',
      'Documents kept dry',
    ],
  },
} as const;

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function PublicShowcase(props: {
  onAskHelp: () => void;
  onCheckRequest: () => void;
  onTeamSignIn: () => void;
  onPartnerSignIn: () => void;
}) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(4);
  const [stepIdx, setStepIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(true);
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
  const [plainWordNote, setPlainWordNote] = useState(
    'Tap a highlighted word to learn what it means. Sample notice.',
  );

  const scenario = (SCENARIOS[scenarioIdx] ?? SCENARIOS[0]) as (typeof SCENARIOS)[number];
  const step = (WORKFLOW_STEPS[stepIdx] ?? WORKFLOW_STEPS[0]) as (typeof WORKFLOW_STEPS)[number];
  const completedTasks = step.tasks.filter(
    (_, idx) => checkedTasks[`${stepIdx}:${idx}`],
  ).length;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTypedLen(scenario.label.length);
      return;
    }
    setTypedLen(0);
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setTypedLen(i);
      if (i >= scenario.label.length) window.clearInterval(timer);
    }, 95);
    return () => window.clearInterval(timer);
  }, [scenario.label]);

  const seasonData = SEASONAL_MODES[season];
  const seasonReadyCount = seasonData.checks.filter(
    (_, idx) => seasonChecks[`${season}:${idx}`],
  ).length;
  const currentMonth = new Date().getMonth();

  return (
    <div className="hero-page">
      <nav className="hero-nav" aria-label="Primary navigation">
        <b className="hero-brand">Org Workspace</b>
        <a href="#how">How it works</a>
        <a href="#what">What we do</a>
        <div className="hero-nav-actions">
          <button type="button" onClick={props.onPartnerSignIn}>
            Partner
          </button>
          <button type="button" onClick={props.onTeamSignIn}>
            Team sign in
          </button>
          <button type="button" className="hot" onClick={props.onAskHelp}>
            Ask for help
          </button>
        </div>
      </nav>

      <div className="hero-wrap">
        <header className="hero-head">
          <h1>Help that reaches every block.</h1>
          <p className="sub">
            A refugee-led team takes requests, refers them safely and follows up.
            No names needed.
          </p>
          <div className="hero-cta-row">
            <button type="button" className="hot" onClick={props.onAskHelp}>
              Ask for help
            </button>
            <button type="button" onClick={props.onCheckRequest}>
              Check a request
            </button>
            <button type="button" onClick={props.onTeamSignIn}>
              Team workspace
            </button>
          </div>
        </header>

        <section className="hero-stage" aria-label="Sample coded requests">
          <div className="hero-query-bar">
            {scenario.tags.map((tag) => (
              <span className="hero-tag" key={tag}>
                {tag}
              </span>
            ))}
            <span className="hero-typed">
              {scenario.label.slice(0, typedLen)}
            </span>
          </div>

          <div className="hero-cards">
            {scenario.cards.map((card) => (
              <div
                key={card.title}
                className={`hero-card ${card.featured ? 'featured' : ''}`}
              >
                <span className="hero-card-icon" aria-hidden="true">
                  {card.icon}
                </span>
                <b>{card.title}</b>
                <small>{card.sub}</small>
              </div>
            ))}
          </div>

          <div className="hero-scenario-pills">
            {SCENARIOS.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                className={scenarioIdx === idx ? 'on' : ''}
                onClick={() => setScenarioIdx(idx)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <p className="hero-stage-note">
            Sample requests · PII Guard blocks names, phone numbers &amp; IDs
          </p>
        </section>

        <h2 id="how" className="hero-section-title">
          From a request to an answer
        </h2>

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
              <b style={{ fontSize: 24 }}>{step.title}</b>
              <span className="chip bad">High priority</span>
            </div>
            <p className="scene-quote">{step.quote}</p>
            <div className="scene-grid">
              <div>
                <span>Code</span>
                <b>K7Q-2M9F…</b>
              </div>
              <div>
                <span>Block</span>
                <b>Block A</b>
              </div>
              <div>
                <span>Need</span>
                <b>Shelter and fire</b>
              </div>
              <div>
                <span>Status</span>
                <b>{step.status}</b>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span>Name / Phone</span>
                <b>Never collected (enforced by PII Guard)</b>
              </div>
            </div>
          </div>

          <div className="scene-drawer">
            <button
              type="button"
              className="drawer-toggle"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((o) => !o)}
            >
              <b>Tasks</b>
              <span className="chip">
                {completedTasks} / {step.tasks.length}
              </span>
            </button>
            {drawerOpen && (
              <div className="drawer-list">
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
            )}
          </div>
        </div>

        <h2 id="what" className="hero-section-title">
          Built around trust
        </h2>

        <div className="bento-grid">
          <section className="box bento-wide" style={{ background: 'var(--tint-blue)' }}>
            <h3>You decide what is shared</h3>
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
                <span>Code</span>
                <b>K7Q-2M</b>
              </div>
              <div className="line">
                <span>Team note</span>
                <b className={sharePreview ? 'redacted' : ''}>
                  Older person at home
                </b>
              </div>
              <div className="line">
                <span>Priority reason</span>
                <b className={sharePreview ? 'redacted' : ''}>Rain tonight</b>
              </div>
            </div>
            <div className="row">
              <button
                type="button"
                className={!sharePreview ? 'hot' : ''}
                onClick={() => setSharePreview(false)}
              >
                Keep private
              </button>
              <button
                type="button"
                className={sharePreview ? 'hot' : ''}
                onClick={() => setSharePreview(true)}
              >
                Share
              </button>
            </div>
            <p className="sub">
              {sharePreview
                ? 'The partner gets the need, block and code. Redacted notes stay with our team.'
                : 'The whole record stays with our team.'}
            </p>
          </section>

          <section className="box" style={{ background: 'var(--tint-rose)' }}>
            <h3>Ready before the season</h3>
            <div className="row">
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
            <p className="sub">
              {seasonReadyCount} of {seasonData.checks.length} ready in Block A
              (sample)
            </p>
            <div>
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

          <section className="box" style={{ background: 'var(--tint-peach)' }}>
            <span style={{ fontSize: 32 }} aria-hidden="true">
              🔐
            </span>
            <h3>A code, not a name</h3>
            <div className="code-callout">
              Keep your code. Use it to see where your request is.
            </div>
            <button
              type="button"
              className="hot"
              onClick={props.onCheckRequest}
            >
              Check my request
            </button>
          </section>

          <section className="box bento-wide" style={{ background: 'var(--tint-sand)' }}>
            <h3>Notices in plain words</h3>
            <p className="plain-notice">
              Heavy rain is expected. Move to the{' '}
              <button
                type="button"
                className="term-pill"
                onClick={() =>
                  setPlainWordNote(
                    'Safe point: The place your block agreed on before the season.',
                  )
                }
              >
                safe point
              </button>{' '}
              if water rises, and tell a{' '}
              <button
                type="button"
                className="term-pill"
                onClick={() =>
                  setPlainWordNote(
                    'Block volunteer: The person named to look after your block in an emergency.',
                  )
                }
              >
                block volunteer
              </button>{' '}
              who needs help.
            </p>
            <p className="sub">{plainWordNote}</p>
          </section>

          <section className="box bento-full answer-card">
            <div>
              <small className="eyebrow">Community information · sample</small>
              <h3>Answers should show where they came from.</h3>
              <p className="sub" style={{ marginBottom: 16 }}>
                Clear information is easier to trust when people can see its
                source, when it was checked, and who to contact before acting on
                it.
              </p>
              <button
                type="button"
                className="hot"
                onClick={props.onAskHelp}
              >
                Ask the community team
              </button>
            </div>
            <div className="answer-stack">
              <div className="answer-q">
                How do I know whether a service is available?
              </div>
              <div className="answer-a">
                <p>
                  Check the current service directory, then confirm scope and
                  availability with the listed provider or community team before
                  travelling.
                </p>
                <div className="row">
                  <span className="chip bad">Service directory</span>
                  <span className="chip">Review date shown</span>
                  <span className="chip">Illustrative example</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="hero-footer-cta">
          <h2>Start where the need is</h2>
          <div className="hero-cta-row">
            <button type="button" className="hot" onClick={props.onAskHelp}>
              Ask for help
            </button>
            <button type="button" onClick={props.onTeamSignIn}>
              Team sign in
            </button>
            <button type="button" onClick={props.onPartnerSignIn}>
              Partner agency
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
