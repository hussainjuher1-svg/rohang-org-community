'use client';

import { useEffect, useState } from 'react';
import type { SanitizedPartnerSummary } from '@/lib/security/k-anonymity';
import { WorkspaceSettingsActions } from './AppearanceSettings';
import { PartnerDirectory } from './PartnerDirectory';

export function PartnerPortal(props: {
  onBack: () => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
}) {
  const [summary, setSummary] = useState<SanitizedPartnerSummary | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/partner/summary')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setError(d.error || 'Partner sign-in required.');
          return;
        }
        setSummary(d.summary);
      })
      .catch(() => setError('Unable to load partner view.'));
  }, []);

  async function sendInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    const res = await fetch('/api/partner/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      props.onToast(data.error || 'Failed to send inquiry.');
      return;
    }
    setMessage('');
    props.onToast('Inquiry sent to the coordinator.');
  }

  return (
    <div className="portal wide">
      <div className="prow">
        <button type="button" onClick={props.onBack}>
          Back
        </button>
        <WorkspaceSettingsActions variant="header" />
        <button type="button" onClick={props.onSignOut}>
          Sign out
        </button>
      </div>

      <div className="ph">
        <div>
          <small>Partner agency view</small>
          <h1>{summary ? summary.orgCode : 'Partner Portal'}</h1>
          <p className="sub">
            Only aggregate figures approved by the community group are shown.
            Counts from 1 to 4 are suppressed as &lt;5 to protect privacy.
          </p>
        </div>
      </div>

      {error && <div className="banner">{error}</div>}

      <section className="partner-directory-section" aria-labelledby="partner-directory-title">
        <div className="ph">
          <div>
            <p className="eyebrow">Research & responsible outreach</p>
            <h2 id="partner-directory-title">Prospective partner directory</h2>
            <p className="sub">
              Official starting points for future conversations only. No affiliation
              or partnership is asserted, and no outreach is sent automatically.
            </p>
          </div>
        </div>
        <PartnerDirectory />
      </section>

      {summary && (
        <>
          {summary.profile && (
            <section className="box">
              <h2>Group profile</h2>
              <p>
                {summary.orgName} — active in {summary.profile.blocksCovered}{' '}
                blocks across {summary.profile.sectorsCovered} sectors.
              </p>
            </section>
          )}

          {summary.attendanceBySector && (
            <section className="box scroll">
              <h2>Attendance by sector (k-anonymized)</h2>
              <table>
                <thead>
                  <tr>
                    <th>Sector</th>
                    <th>Girls</th>
                    <th>Boys</th>
                    <th>Women</th>
                    <th>Men</th>
                    <th>With disability</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.attendanceBySector.map((row) => (
                    <tr key={row.sector}>
                      <td>{row.sector}</td>
                      <td>{row.girls}</td>
                      <td>{row.boys}</td>
                      <td>{row.women}</td>
                      <td>{row.men}</td>
                      <td>{row.disability}</td>
                    </tr>
                  ))}
                  {summary.attendanceBySector.length === 0 && (
                    <tr>
                      <td colSpan={6}>No shared activity aggregates yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          )}

          {summary.openNeedsByKind && (
            <section className="box">
              <h2>Open needs (aggregate counts only)</h2>
              {summary.openNeedsByKind.map((n) => (
                <div className="line" key={n.kind}>
                  <span>{n.kind}</span>
                  <b>{n.count}</b>
                </div>
              ))}
              {summary.openNeedsByKind.length === 0 && (
                <p className="sub">No open needs recorded.</p>
              )}
            </section>
          )}

          {summary.safeguards && (
            <section className="box">
              <h2>Safeguards</h2>
              <p>{summary.safeguards.items.join(', ') || 'None shared yet.'}</p>
              <small>{summary.safeguards.disclaimer}</small>
            </section>
          )}

          <form className="box" onSubmit={sendInquiry}>
            <h2>Ask the group for information</h2>
            <div className="row">
              <input
                className="grow"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask without requesting personal details"
                maxLength={500}
              />
              <button className="hot" type="submit">
                Send
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
