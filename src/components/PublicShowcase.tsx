'use client';

import { useEffect, useState } from 'react';
import { artworkSrc, type ArtworkKey } from '@/lib/artwork';

interface ScenarioCard {
  img: ArtworkKey;
  title: string;
  sub: string;
  featured?: boolean;
}

const SCENARIOS: Array<{
  key: 'roof' | 'clinic' | 'school';
  tags: string[];
  cards: ScenarioCard[];
}> = [
  {
    key: 'roof',
    tags: ['Shelter', 'Urgent'],
    cards: [
      { img: 'fire', title: 'Unsafe cooking area', sub: 'Block B' },
      { img: 'rain', title: 'Rain gets in', sub: 'Block D' },
      {
        img: 'hut',
        title: 'Roof damaged',
        sub: 'Block A, 24 hours left',
        featured: true,
      },
      { img: 'hut', title: 'Wall panel loose', sub: 'Block C' },
      { img: 'shield', title: 'Safer place needed', sub: 'Block D' },
    ],
  },
  {
    key: 'clinic',
    tags: ['Health', 'Block C'],
    cards: [
      { img: 'horn', title: 'Vaccination notice', sub: 'All blocks' },
      { img: 'shield', title: 'Private follow-up', sub: 'Block B' },
      {
        img: 'health',
        title: 'Help reaching clinic',
        sub: 'Block C, escort needed',
        featured: true,
      },
      { img: 'health', title: 'Home visit due', sub: 'Block C' },
      { img: 'books', title: 'Health session', sub: 'Block A' },
    ],
  },
  {
    key: 'school',
    tags: ['Education', 'New arrivals'],
    cards: [
      { img: 'rain', title: 'Classroom leaking', sub: 'Block A' },
      { img: 'horn', title: 'Tell families', sub: 'Block B' },
      {
        img: 'books',
        title: 'Learning places',
        sub: 'Block B, new arrivals',
        featured: true,
      },
      { img: 'books', title: 'Script classes', sub: 'Block D' },
      { img: 'shield', title: 'Safe walking route', sub: 'Block C' },
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    tab: 'Ask',
    title: 'New request',
    quote: '“Our roof is damaged and rain gets in.”',
    status: 'Waiting',
    tasks: [
      { label: 'Give a private code', chip: 'K7Q-2M' },
      { label: 'Set the priority', chip: 'High' },
      { label: 'Start the clock', chip: '24 hours' },
    ],
  },
  {
    tab: 'Consent',
    title: 'Consent',
    quote: '“Yes, you may tell the shelter partner.”',
    status: 'Agreed',
    tasks: [
      { label: 'Explain who will see it', chip: 'In their language' },
      { label: 'Record the answer', chip: 'Yes' },
      { label: 'Share only what is needed', chip: 'Need, block, code' },
    ],
  },
  {
    tab: 'Refer',
    title: 'Referral',
    quote: 'Sent to the shelter partner. No name goes with it.',
    status: 'Sent',
    tasks: [
      { label: 'Choose the service', chip: 'Shelter' },
      { label: 'Send the need', chip: 'By code' },
      { label: 'Confirm it arrived', chip: 'Today' },
    ],
  },
  {
    tab: 'Follow up',
    title: 'Follow up',
    quote: 'Visit before the clock runs out.',
    status: 'Due today',
    tasks: [
      { label: 'Visit the block', chip: 'Block A' },
      { label: 'Update the status', chip: 'With the person' },
      { label: 'Count it in the report', chip: '5W' },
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
    'Tap a word to learn what it means. Sample notice.',
  );

  const scenario = (SCENARIOS[scenarioIdx] ?? SCENARIOS[0]) as (typeof SCENARIOS)[number];
  const step = (WORKFLOW_STEPS[stepIdx] ?? WORKFLOW_STEPS[0]) as (typeof WORKFLOW_STEPS)[number];
  const completedTasks = step.tasks.filter(
    (_, idx) => checkedTasks[`${stepIdx}:${idx}`],
  ).length;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTypedLen(scenario.key.length);
      return;
    }
    setTypedLen(0);
    let i = 0;
    const timer = window.setInterval(() => {
      i += 1;
      setTypedLen(i);
      if (i >= scenario.key.length) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [scenario.key]);

  const seasonData = SEASONAL_MODES[season];
  const seasonReadyCount = seasonData.checks.filter(
    (_, idx) => seasonChecks[`${season}:${idx}`],
  ).length;
  const currentMonth = new Date().getMonth();
  const typedDone = typedLen >= scenario.key.length;

  return (
    <div className="x">
      <nav className="x-nav" aria-label="Primary navigation">
        <b>Org Workspace</b>
        <div className="x-nav-links">
          <a href="#how" style={{ '--d': '#e4572e' } as React.CSSProperties}>
            How it works
          </a>
          <a href="#what" style={{ '--d': '#e3a81c' } as React.CSSProperties}>
            What we do
          </a>
        </div>
        <div className="x-nav-btns">
          <button type="button" onClick={props.onPartnerSignIn}>
            Partner
          </button>
          <button type="button" onClick={props.onTeamSignIn}>
            Team sign in
          </button>
          <button type="button" className="go" onClick={props.onAskHelp}>
            Ask for help
          </button>
        </div>
      </nav>

      <div className="x-w">
        <header className="x-head">
          <div className="x-head-copy">
            <p className="x-kicker">Refugee-led · privacy-first</p>
            <h1>
              Help that reaches
              <br />
              {' '}
              <span className="x-head-emphasis">every block.</span>
            </h1>
          </div>
          <div className="x-head-aside">
            <p className="sub">
              A refugee-led team takes requests, refers them safely, and follows up.
              No names needed.
            </p>
            <div className="x-hero-actions">
              <button type="button" className="go" onClick={props.onAskHelp}>
                Ask for help
              </button>
            </div>
          </div>
        </header>

        <section
          className="x-stage"
          aria-label="Product preview: sample coded requests"
        >
          <div className="x-stage-label">
            <span>Product preview</span>
            <small>Coded requests · sample data</small>
          </div>
          <div className="x-q">
            {typedDone ? (
              <>
                {scenario.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
                <i />
              </>
            ) : (
              <i>{scenario.key.slice(0, typedLen)}</i>
            )}
          </div>

          <div className="x-cards">
            {scenario.cards.map((card, i) => (
              <div
                key={`${scenario.key}-${card.title}`}
                className={`x-card ${card.featured ? 'f' : ''}`}
                style={{ '--i': i } as React.CSSProperties}
              >
                <img src={artworkSrc(card.img)} alt="" />
                <span>{card.title}</span>
                <small>{card.sub}</small>
              </div>
            ))}
          </div>

          <div className="x-stage-btns">
            {SCENARIOS.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                className={scenarioIdx === idx ? 'on' : ''}
                onClick={() => setScenarioIdx(idx)}
              >
                {s.key}
              </button>
            ))}
          </div>
          <p>
            <small>Sample requests</small>
          </p>
        </section>

        <div className="x-section-head" id="how">
          <p className="x-kicker">The workflow</p>
          <h2>From a request to an answer</h2>
          <p className="x-section-copy">
            One coded record carries the need, consent, referral and follow-up—without
            turning a person into a public profile.
          </p>
        </div>
        <div className="x-tabs" role="tablist" aria-label="Workflow stages">
          {WORKFLOW_STEPS.map((item, idx) => (
            <button
              key={item.tab}
              type="button"
              role="tab"
              aria-selected={stepIdx === idx}
              className={stepIdx === idx ? 'on' : ''}
              onClick={() => setStepIdx(idx)}
            >
              {item.tab}
            </button>
          ))}
        </div>

        <div className="x-scene">
          <div className="sc-doc" aria-label="Sample community request record">
            <div className="sc-top">
              <b>{step.title}</b>
              <span className="sc-chip r">High priority</span>
            </div>
            <p className="sc-q">{step.quote}</p>
            <div className="sc-row">
              <span>Code</span>
              <b>K7Q-2M</b>
            </div>
            <div className="sc-row">
              <span>Block</span>
              <b>A</b>
            </div>
            <div className="sc-row">
              <span>Need</span>
              <b>Shelter and fire</b>
            </div>
            <div className="sc-row">
              <span>Status</span>
              <b>{step.status}</b>
            </div>
            <div className="sc-row">
              <span>Name</span>
              <b>Never collected</b>
            </div>
            <small>Sample request</small>
          </div>

          <div
            className={`sc-pop ow-drawer ${drawerOpen ? 'ow-open' : 'ow-closed'}`}
            aria-label="Workflow tasks"
          >
            <button
              type="button"
              className="ow-drawer-trigger"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((o) => !o)}
            >
              <span>Tasks</span>
              <span className="ow-progress" aria-live="polite">
                {completedTasks} / {step.tasks.length}
              </span>
            </button>
            <div className="ow-tasklist">
              {step.tasks.map((task, idx) => {
                const key = `${stepIdx}:${idx}`;
                return (
                  <label key={key}>
                    <input
                      type="checkbox"
                      className="ow-task-toggle"
                      checked={Boolean(checkedTasks[key])}
                      onChange={(e) =>
                        setCheckedTasks((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                    />
                    <div>
                      {task.label}
                      <small>
                        <span className="sc-chip">{task.chip}</span>
                      </small>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="x-section-head" id="what">
          <p className="x-kicker">Trust by design</p>
          <h2>Built around trust</h2>
          <p className="x-section-copy">
            Clear choices about what is shared, what stays private, and how the
            community can follow the work.
          </p>
        </div>
        <div className="x-bento">
          <section
            className={`w ${sharePreview ? 'share' : ''}`}
            style={{ background: '#e3e9f2' }}
          >
            <h3>You decide what is shared</h3>
            <div className="sh">
              <div className="sh-wall" aria-hidden="true">
                {Array.from({ length: 12 }).map((_, i) => (
                  <i key={i} />
                ))}
              </div>
              <div className="sh-card">
                <div className="sc-row">
                  <span>Need</span>
                  <b>Roof damaged</b>
                </div>
                <div className="sc-row">
                  <span>Block</span>
                  <b>A</b>
                </div>
                <div className="sc-row">
                  <span>Code</span>
                  <b>K7Q-2M</b>
                </div>
                <div className="sc-row">
                  <span>Team note</span>
                  <b className="p">Older person at home</b>
                </div>
                <div className="sc-row">
                  <span>Priority reason</span>
                  <b className="p">Rain tonight</b>
                </div>
              </div>
            </div>
            <div className="x-round">
              <button
                type="button"
                className={!sharePreview ? 'on' : ''}
                onClick={() => setSharePreview(false)}
              >
                Keep private
              </button>
              <button
                type="button"
                className={sharePreview ? 'on' : ''}
                onClick={() => setSharePreview(true)}
              >
                Share
              </button>
            </div>
            <p className="say">
              {sharePreview
                ? 'The partner gets the need, block and code. Black bars stay with us.'
                : 'The whole record stays with our team.'}
            </p>
          </section>

          <section style={{ background: '#f5e8ee' }}>
            <h3>Ready before the season</h3>
            <div className="sn">
              <div style={{ display: 'flex', gap: 6, margin: '14px 0' }}>
                {(['Fire', 'Monsoon'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={season === mode ? 'on' : ''}
                    onClick={() => setSeason(mode)}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <div className="mo">
                {MONTHS.map((c, idx) => (
                  <span
                    key={`${c}-${idx}`}
                    className={`${
                      (seasonData.months as readonly number[]).includes(idx)
                        ? 's'
                        : ''
                    } ${idx === currentMonth ? 'now' : ''}`}
                  >
                    {c}
                  </span>
                ))}
              </div>
              <div className="bar">
                <i style={{ width: `${seasonReadyCount * 25}%` }} />
              </div>
              <small>
                <span className="n">{seasonReadyCount}</span> of{' '}
                {seasonData.checks.length} ready in Block A (sample)
              </small>
              {seasonData.checks.map((label, idx) => {
                const key = `${season}:${idx}`;
                return (
                  <label key={key}>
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
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
          </section>

          <section style={{ background: '#ffe7dc' }}>
            <img src={artworkSrc('lock')} alt="" style={{ width: 72, height: 72 }} />
            <h3>A code, not a name</h3>
            <div className="x-tldr">
              Keep your code. Use it to see where your request is.
            </div>
            <button type="button" className="go" onClick={props.onCheckRequest}>
              Check my request
            </button>
          </section>

          <section className="w" style={{ background: '#f4ecd8' }}>
            <h3>Notices in plain words</h3>
            <p className="x-plain-copy">
              Heavy rain is expected. Move to the{' '}
              <button
                type="button"
                onClick={() =>
                  setPlainWordNote(
                    'The place your block agreed on before the season.',
                  )
                }
              >
                safe point
              </button>{' '}
              if water rises, and tell a{' '}
              <button
                type="button"
                onClick={() =>
                  setPlainWordNote(
                    'The person named to look after your block in an emergency.',
                  )
                }
              >
                block volunteer
              </button>{' '}
              who needs help.
            </p>
            <p className="say">{plainWordNote}</p>
          </section>

          <section
            className="ow-answer-card"
            aria-label="Example of source-linked community information"
          >
            <div className="ow-answer-copy">
              <span className="ow-answer-kicker">
                Community information · sample
              </span>
              <h3>Answers should show where they came from.</h3>
              <p>
                Clear information is easier to trust when people can see its
                source, when it was checked, and who to contact before acting on
                it.
              </p>
              <button
                type="button"
                className="ow-answer-cta"
                onClick={props.onAskHelp}
              >
                Ask the community team
              </button>
            </div>
            <div className="ow-answer-stack">
              <div className="ow-answer-question">
                How do I know whether a service is available?
              </div>
              <div className="ow-answer-response">
                <p>
                  Check the current service directory, then confirm scope and
                  availability with the listed provider or community team before
                  travelling.
                </p>
                <div className="ow-answer-sources">
                  <span>Service directory</span>
                  <span>Review date shown</span>
                  <span>Illustrative example</span>
                </div>
                <small className="ow-answer-footnote">
                  Sample interaction only. Live service details must be checked by
                  the organisation and provider.
                </small>
              </div>
            </div>
          </section>
        </div>

        <div className="x-section-head">
          <p className="x-kicker">Get started</p>
          <h2>Start where the need is</h2>
          <p className="x-section-copy">
            Ask for help, check an existing request, or sign in to the workspace.
          </p>
        </div>
        <p className="x-footer-cta">
          <button type="button" className="go" onClick={props.onAskHelp}>
            Ask for help
          </button>{' '}
          <button type="button" onClick={props.onTeamSignIn}>
            Team sign in
          </button>{' '}
          <button type="button" onClick={props.onPartnerSignIn}>
            Partner agency
          </button>
        </p>

        <section className="ex-public-additions" aria-label="Accountability promise">
          <div className="box v6promise">
            <small className="eyebrow">OUR ACCOUNTABILITY PROMISE</small>
            <h2>
              Community priorities should shape the work — and people should see
              what happened next.
            </h2>
            <div className="ex-public-strip">
              <span>Listen and include</span>
              <span>Explain decisions</span>
              <span>Share safe results</span>
              <span>Learn and improve</span>
            </div>
            <p className="sub">
              The workspace is designed to connect community voice, programme
              delivery and partner reporting without turning individual people
              into public records.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
