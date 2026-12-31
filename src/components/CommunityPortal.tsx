'use client';

import { useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  House,
  Shield,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import { FEEDBACK_KINDS, NEED_TYPES } from '@/lib/validation/schemas';

interface NoticeItem {
  id: number;
  body: string;
  created_at: string;
}

const BN: Record<string, string> = {
  'How can we help?': 'আমরা কীভাবে সাহায্য করতে পারি?',
  'Ask for help': 'সাহায্য চান',
  'Check a request': 'অনুরোধ যাচাই করুন',
  'Tell us something': 'আমাদের কিছু বলুন',
  'It is urgent': 'এটি জরুরি',
  'You may share this with a service that can help':
    'সাহায্যকারী সেবাকে এটি জানানো যাবে',
  'Send request': 'অনুরোধ পাঠান',
  Back: 'ফিরে যান',
  'Hide screen': 'পর্দা লুকান',
  Check: 'যাচাই',
  Send: 'পাঠান',
  Health: 'স্বাস্থ্য',
  Protection: 'সুরক্ষা',
  'Shelter and fire': 'আশ্রয় ও আগুন',
  Food: 'খাবার',
  Education: 'শিক্ষা',
  Documents: 'কাগজপত্র',
};

const STAGES = ['Received', 'Sent on', 'With service', 'Accepted', 'Done'];
const KIND_ICONS = [Stethoscope, Shield, House, Utensils, BookOpen, FileText];

export function CommunityPortal(props: {
  onBack: () => void;
  onHide: () => void;
  onToast: (msg: string) => void;
}) {
  const [bn, setBn] = useState(false);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [kind, setKind] = useState<(typeof NEED_TYPES)[number]>('Health');
  const [area, setArea] = useState('');
  const [detail, setDetail] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [issuedCode, setIssuedCode] = useState('');

  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    found: boolean;
    stage?: number;
    kind?: string;
    error?: string;
  } | null>(null);

  const [fbKind, setFbKind] =
    useState<(typeof FEEDBACK_KINDS)[number]>('Suggestion');
  const [fbBody, setFbBody] = useState('');
  const [busy, setBusy] = useState(false);

  const t = (en: string) => (bn && BN[en] ? BN[en] : en);

  useEffect(() => {
    fetch('/api/public/notices')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.notices)) setNotices(d.notices);
      })
      .catch(() => {});
  }, []);

  async function submitAsk(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/public/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          area: area.trim() || 'Area not given',
          detail: detail.trim(),
          urgent,
          consent,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        props.onToast(data.error || 'Unable to submit request.');
        return;
      }
      setIssuedCode(data.code);
      setDetail('');
      setArea('');
      setUrgent(false);
      setConsent(false);
      props.onToast('Request received safely.');
    } finally {
      setBusy(false);
    }
  }

  async function submitCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/public/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: lookupCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupResult({ found: false, error: data.error });
        return;
      }
      setLookupResult(data);
    } finally {
      setBusy(false);
    }
  }

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/public/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: fbKind,
          body: fbBody.trim(),
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        props.onToast(data.error || 'Unable to send feedback.');
        return;
      }
      setFbBody('');
      props.onToast('Thank you. Your message has been recorded.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal" lang={bn ? 'bn' : undefined}>
      <div className="prow">
        <button type="button" onClick={props.onBack}>
          {t('Back')}
        </button>
        <div className="row">
          <button
            type="button"
            aria-pressed={bn}
            onClick={() => setBn((v) => !v)}
          >
            <span lang="bn">বাংলা</span> / English
          </button>
          <button type="button" onClick={props.onHide}>
            {t('Hide screen')}
          </button>
        </div>
      </div>

      <h1>{t('How can we help?')}</h1>

      {notices.slice(0, 2).map((n) => (
        <div className="box" key={n.id}>
          <small>Notice</small>
          <p>{n.body}</p>
        </div>
      ))}

      {issuedCode && (
        <div className="box" role="status">
          <small>Your private reference code. Keep it safe.</small>
          <h2 style={{ fontSize: 28, wordBreak: 'break-all' }}>{issuedCode}</h2>
        </div>
      )}

      <form className="box" onSubmit={submitAsk}>
        <h2>{t('Ask for help')}</h2>
        <div className="pics">
          {NEED_TYPES.map((item, idx) => {
            const Icon = KIND_ICONS[idx] ?? Stethoscope;
            return (
              <button
                type="button"
                key={item}
                className={kind === item ? 'on' : ''}
                onClick={() => setKind(item)}
              >
                <Icon aria-hidden="true" size={20} strokeWidth={1.7} />
                <span>{t(item)}</span>
              </button>
            );
          })}
        </div>
        <input
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="Your block (no exact shelter number)"
          maxLength={60}
        />
        <input
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="What do you need? Never enter names, phone numbers, or IDs"
          maxLength={500}
          required
        />
        <input
          className="sr-honeypot"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
        <label className="row">
          <input
            type="checkbox"
            checked={urgent}
            onChange={(e) => setUrgent(e.target.checked)}
          />
          <span>{t('It is urgent')}</span>
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>{t('You may share this with a service that can help')}</span>
        </label>
        <button className="hot" type="submit" disabled={busy}>
          {t('Send request')}
        </button>
      </form>

      <form className="box" onSubmit={submitCheck}>
        <h2>{t('Check a request')}</h2>
        <input
          value={lookupCode}
          onChange={(e) => setLookupCode(e.target.value)}
          placeholder="Your reference code"
          maxLength={64}
        />
        <button type="submit" disabled={busy}>
          {t('Check')}
        </button>
        {lookupResult &&
          (lookupResult.found ? (
            <div>
              <p className="sub">Category: {lookupResult.kind}</p>
              <div className="steps">
                {STAGES.map((label, i) => (
                  <span
                    key={label}
                    className={i <= (lookupResult.stage ?? 0) ? 'on' : ''}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="sub">
              {lookupResult.error || 'No request has that code.'}
            </p>
          ))}
      </form>

      <form className="box" onSubmit={submitFeedback}>
        <h2>{t('Tell us something')}</h2>
        <select
          value={fbKind}
          onChange={(e) =>
            setFbKind(e.target.value as (typeof FEEDBACK_KINDS)[number])
          }
          aria-label="Feedback kind"
        >
          {FEEDBACK_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        {fbKind === 'Safeguarding concern' && (
          <div className="banner" role="alert">
            Safeguarding & PSEA reports are routed strictly to the Safeguarding
            Focal Person and Coordinator only. Do not include names or phone
            numbers here.
          </div>
        )}
        <input
          value={fbBody}
          onChange={(e) => setFbBody(e.target.value)}
          placeholder="No names or phone numbers"
          maxLength={500}
          required
        />
        <button type="submit" disabled={busy}>
          {t('Send')}
        </button>
      </form>
    </div>
  );
}
