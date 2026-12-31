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
