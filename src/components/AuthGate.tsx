'use client';

import { useState } from 'react';

export interface SignedInUser {
  id: string;
  email: string | null;
  role: string;
  displayName: string;
  positionTitle: string;
}

export function AuthGate(props: {
  title: string;
  subtitle: string;
  onSuccess: (user: SignedInUser) => void;
  onDemoPreview?: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        props.onToast(data.error || 'Sign-in failed.');
        return;
      }
      props.onSuccess(data.user);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal">
      <div className="prow">
        <button type="button" onClick={props.onBack}>
          Back
        </button>
      </div>
      <form className="box" onSubmit={submit}>
        <svg className="v7mark" viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
            fill="#25231f"
            transform="rotate(0 16 16)"
          />
          <path
            d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
            fill="#c4573b"
            transform="rotate(90 16 16)"
          />
          <path
            d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
            fill="#25231f"
            transform="rotate(180 16 16)"
          />
          <path
            d="M2 14C2 7.4 7.4 2 14 2h1v9a4 4 0 0 1-4 4H2z"
            fill="#25231f"
            transform="rotate(270 16 16)"
          />
        </svg>
        <h1>{props.title}</h1>
        <p className="sub">{props.subtitle}</p>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="username"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          required
        />
        <div className="row">
          <button className="hot" type="submit" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
          {props.onDemoPreview && (
            <button type="button" onClick={props.onDemoPreview}>
              Read-only sample preview
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
