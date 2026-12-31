'use client';

import { useState } from 'react';
import {
  COMMUNITY_NEEDS,
  INTERNATIONAL_CONTEXT,
  RESEARCH_SOURCES,
  type ResearchSource,
} from '@/lib/community-guide';
import { PartnerDirectory } from './PartnerDirectory';

type GuideView = 'needs' | 'partners' | 'outreach';

function SourceLink({ source }: { source: ResearchSource }) {
  return (
    <a
      className="community-source-link"
      href={source.url}
      target="_blank"
      rel="noreferrer"
    >
      <span>{source.label}</span>
      <small>{source.date}</small>
    </a>
  );
}

export function CommunityGuide(props: {
  onNavigate: (destination: 'needs' | 'community') => void;
}) {
  const [view, setView] = useState<GuideView>('needs');

  return (
    <div className="community-guide">
      <div className="ph community-guide-head">
        <div>
          <p className="eyebrow">Community-centered research</p>
          <h1>Community guide</h1>
          <p className="sub">
            A source-backed starting point for Rohingya and host-community needs,
            participation and responsible partnerships.
          </p>
        </div>
        <div className="community-guide-head-actions">
          <button type="button" onClick={() => props.onNavigate('needs')}>
            Open Needs desk
          </button>
          <button type="button" onClick={() => props.onNavigate('community')}>
            Open Community pulse
          </button>
        </div>
      </div>

      <div className="community-guide-notice">
        <b>Research brief, not a substitute for local assessment.</b>
        <p>
          Needs vary by camp, language, age, gender, disability, documentation and
          safety. Rohingya and host communities are not uniform groups. Verify
          current guidance with community representatives and authorized partners.
        </p>
      </div>

      <div className="community-guide-tabs" role="tablist" aria-label="Community guide sections">
        {(['needs', 'partners', 'outreach'] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={view === item}
            onClick={() => setView(item)}
          >
            {item === 'needs' ? 'Needs & research' : item === 'partners' ? 'Partners' : 'Outreach draft'}
          </button>
        ))}
      </div>

      {view === 'needs' && (
        <div role="tabpanel" className="community-guide-panel">
          <div className="community-guide-intro">
            <h2>Listen first. Code second. Refer safely.</h2>
            <p>
              Use the broad themes below to structure community conversations. Do
              not record names, phone numbers, identity numbers, exact shelter
              coordinates, survivor narratives or sensitive protection details.
            </p>
          </div>
          <div className="community-need-grid">
            {COMMUNITY_NEEDS.map((need, index) => (
              <article className="community-need-card" key={need.id}>
                <span className="community-need-number">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h2>{need.title}</h2>
                <p>{need.summary}</p>
                <h3>Listen for</h3>
                <ul>
                  {need.listenFor.map((item) => <li key={item}>{item}</li>)}
                </ul>
                <p className="community-response">
                  <b>Workspace response:</b> {need.response}
                </p>
                <SourceLink source={need.source} />
              </article>
            ))}
          </div>

          <section className="international-lens" aria-labelledby="international-lens-title">
            <div className="community-guide-intro">
              <p className="eyebrow">Beyond Bangladesh</p>
              <h2 id="international-lens-title">International & diaspora research lens</h2>
              <p>
                A starting point for comparing contexts—not a complete regional
                assessment. Camp, urban, arrival and diaspora settings need their
                own consultation and authorized local guidance.
              </p>
            </div>
            <div className="international-lens-grid">
              {INTERNATIONAL_CONTEXT.map((item) => (
                <article className="international-lens-card" key={item.id}>
                  <h3>{item.title}</h3>
                  <p>{item.context}</p>
                  <h4>Questions to take locally</h4>
                  <ul>
                    {item.questions.map((question) => <li key={question}>{question}</li>)}
                  </ul>
                  <p className="international-limitation">{item.limitation}</p>
                  <SourceLink source={item.source} />
                </article>
              ))}
            </div>
          </section>

          <details className="community-source-notes">
            <summary>Research sources & dates</summary>
            <div>
              {Object.values(RESEARCH_SOURCES).map((source) => (
                <SourceLink key={source.url} source={source} />
              ))}
            </div>
          </details>
        </div>
      )}

      {view !== 'needs' && (
        <PartnerDirectory
          view={view}
          onViewChange={setView}
          showTabs={false}
        />
      )}
    </div>
  );
}
