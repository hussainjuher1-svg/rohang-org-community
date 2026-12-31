'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  COMMUNITY_NEEDS,
  PARTNER_CONTACTS,
  PARTNERSHIP_PRINCIPLES,
  PARTNERSHIP_SOURCE,
} from '@/lib/community-guide';
import { checkForDisallowedPii } from '@/lib/security/pii-guard';

export type PartnerDirectoryView = 'partners' | 'outreach';

export function PartnerDirectory(props: {
  view?: PartnerDirectoryView;
  onViewChange?: (view: PartnerDirectoryView) => void;
  showTabs?: boolean;
}) {
  const [internalView, setInternalView] = useState<PartnerDirectoryView>('partners');
  const [partnerQuery, setPartnerQuery] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState(
    PARTNER_CONTACTS[0]?.id ?? '',
  );
  const [selectedTopicId, setSelectedTopicId] = useState(
    COMMUNITY_NEEDS[0]?.id ?? '',
  );
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const view = props.view ?? internalView;
  const selectedPartner =
    PARTNER_CONTACTS.find((partner) => partner.id === selectedPartnerId) ??
    PARTNER_CONTACTS[0];
  const selectedTopic =
    COMMUNITY_NEEDS.find((need) => need.id === selectedTopicId) ??
    COMMUNITY_NEEDS[0];
  const filteredPartners = useMemo(() => {
    const query = partnerQuery.trim().toLowerCase();
    if (!query) return PARTNER_CONTACTS;
    return PARTNER_CONTACTS.filter((partner) =>
      `${partner.name} ${partner.kind} ${partner.focus}`
        .toLowerCase()
        .includes(query),
    );
  }, [partnerQuery]);

  const changeView = (next: PartnerDirectoryView) => {
    if (props.view === undefined) setInternalView(next);
    props.onViewChange?.(next);
  };

  const startOutreach = (partnerId: string) => {
    setSelectedPartnerId(partnerId);
    setDraft('');
    setStatus('');
    setError('');
    changeView('outreach');
  };

  const createDraft = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setStatus('');
    const partner = PARTNER_CONTACTS.find((item) => item.id === selectedPartnerId);
    const topic = COMMUNITY_NEEDS.find((item) => item.id === selectedTopicId);
    const cleanMessage = message.trim();
    if (!partner || !topic) {
      setError('Choose a potential contact and a community focus.');
      return;
    }
    if (cleanMessage.length < 10) {
      setError('Add a short organizational proposal or question.');
      return;
    }
    if (!consent) {
      setError('Confirm that the draft contains no personal or case details.');
      return;
    }
    const piiCheck = checkForDisallowedPii(cleanMessage);
    if (!piiCheck.safe) {
      setError(
        piiCheck.message ??
          'Remove possible personal identifiers before continuing. A person must review the draft.',
      );
      return;
    }
    const reference = `OUT-${Date.now().toString(36).toUpperCase()}`;
    setDraft(
      [
        `Partnership outreach draft ${reference}`,
        `To: ${partner.name} — ${partner.contactUrl}`,
        `Community focus: ${topic.title}`,
        '',
        cleanMessage,
        '',
        'Draft only. Review and send through an approved organizational channel.',
      ].join('\n'),
    );
    setStatus('Draft created in this page. Nothing has been sent.');
  };

  const copyDraft = async () => {
    if (!draft) return;
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(draft);
      setStatus('Draft copied. Review it before using an approved contact channel.');
    } catch {
      setStatus('Copy is unavailable in this browser. Select the draft text instead.');
    }
  };

  const downloadDraft = () => {
    if (!draft) return;
    const url = URL.createObjectURL(new Blob([draft], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'prospective-partner-outreach-draft.txt';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setStatus('Draft downloaded locally. Nothing has been sent.');
  };

  const clearDraft = () => {
    setMessage('');
    setConsent(false);
    setDraft('');
    setStatus('');
    setError('');
  };

  return (
    <div className="partner-directory">
      {props.showTabs !== false && (
        <div className="community-guide-tabs" role="tablist" aria-label="Partner directory sections">
          {(['partners', 'outreach'] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={view === item}
              onClick={() => changeView(item)}
            >
              {item === 'partners' ? 'Partners' : 'Outreach draft'}
            </button>
          ))}
        </div>
      )}

      {view === 'partners' ? (
        <div role="tabpanel" className="community-guide-panel">
          <div className="community-guide-notice partner-notice">
            <b>Prospective contacts only — no partnership is claimed.</b>
            <p>
              These are official organizational starting points, not endorsements.
              Confirm current contacts, registration, safeguarding and authorization
              before any outreach.
            </p>
          </div>
          <div className="partner-principles">
            <h2>Partnership principles</h2>
            <ul>
              {PARTNERSHIP_PRINCIPLES.map((principle) => (
                <li key={principle}>{principle}</li>
              ))}
            </ul>
            <a
              className="community-source-link"
              href={PARTNERSHIP_SOURCE.url}
              target="_blank"
              rel="noreferrer"
            >
              <span>{PARTNERSHIP_SOURCE.label}</span>
              <small>{PARTNERSHIP_SOURCE.date}</small>
            </a>
          </div>
          <label className="partner-search">
            <span>Filter potential contacts</span>
            <input
              type="search"
              value={partnerQuery}
              onChange={(event) => setPartnerQuery(event.target.value)}
              placeholder="Search by organization or focus"
              aria-label="Filter potential partners"
            />
          </label>
          <div className="partner-grid">
            {filteredPartners.map((partner) => (
              <article className="partner-card" key={partner.id}>
                <span className="partner-kind">{partner.kind}</span>
                <h2>{partner.name}</h2>
                <p>{partner.focus}</p>
                <div className="partner-card-actions">
                  <a href={partner.url} target="_blank" rel="noreferrer">
                    Official page
                  </a>
                  <button type="button" onClick={() => startOutreach(partner.id)}>
                    Draft outreach
                  </button>
                </div>
              </article>
            ))}
          </div>
          {filteredPartners.length === 0 && (
            <p className="community-empty">No potential contacts match that search.</p>
          )}
        </div>
      ) : (
        <div role="tabpanel" className="community-guide-panel outreach-panel">
          <div className="community-guide-notice partner-notice">
            <b>Draft only. Nothing is sent automatically.</b>
            <p>
              Use this composer to prepare an organizational proposal, then review
              and send it through an approved contact channel. Do not enter refugee
              names, phone numbers, identity numbers, exact locations or case details.
            </p>
          </div>
          <div className="outreach-layout">
            <form className="outreach-form" onSubmit={createDraft}>
              <h2>Prepare an outreach request</h2>
              <label>
                <span>Potential contact</span>
                <select
                  aria-label="Potential contact"
                  value={selectedPartnerId}
                  onChange={(event) => {
                    setSelectedPartnerId(event.target.value);
                    setDraft('');
                    setStatus('');
                  }}
                >
                  {PARTNER_CONTACTS.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Community focus</span>
                <select
                  aria-label="Community focus"
                  value={selectedTopicId}
                  onChange={(event) => setSelectedTopicId(event.target.value)}
                >
                  {COMMUNITY_NEEDS.map((need) => (
                    <option key={need.id} value={need.id}>
                      {need.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Organizational message</span>
                <textarea
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    setDraft('');
                    setStatus('');
                  }}
                  placeholder="Describe the proposed conversation, resources or collaboration—without personal or case details."
                  maxLength={1200}
                  required
                />
              </label>
              <label className="outreach-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>
                  I confirm this draft contains no personal identifiers or sensitive
                  community case details.
                </span>
              </label>
              {error && (
                <p className="outreach-error" role="alert">
                  {error}
                </p>
              )}
              <div className="row">
                <button type="submit" className="hot">
                  Create draft
                </button>
                <button type="button" onClick={clearDraft}>
                  Clear
                </button>
              </div>
            </form>

            <aside className="outreach-preview" aria-live="polite">
              <h2>Draft preview</h2>
              {draft ? (
                <>
                  <pre className="outreach-draft">{draft}</pre>
                  <div className="row">
                    <button type="button" onClick={copyDraft}>
                      Copy draft
                    </button>
                    <button type="button" onClick={downloadDraft}>
                      Download .txt
                    </button>
                    {selectedPartner && (
                      <a href={selectedPartner.contactUrl} target="_blank" rel="noreferrer">
                        Official contact page
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p>Complete the form to create a local draft.</p>
              )}
              {status && <p className="outreach-status">{status}</p>}
              <p className="outreach-footnote">
                Creating a draft does not establish a partnership, send a message or
                share workspace data.
              </p>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
