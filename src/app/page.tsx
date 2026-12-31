'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthGate, type SignedInUser } from '@/components/AuthGate';
import { CommunityPortal } from '@/components/CommunityPortal';
import { PartnerPortal } from '@/components/PartnerPortal';
import { PublicShowcase } from '@/components/PublicShowcase';
import { TeamWorkspace } from '@/components/TeamWorkspace';

type PortalSide = 'entry' | 'community' | 'team' | 'partner';

export default function HomePage() {
  const [side, setSide] = useState<PortalSide>('entry');
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [veilTime, setVeilTime] = useState<string | null>(null);
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState('');
  const lastEscRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2400);
  }, []);

  const hideScreen = useCallback(() => {
    setUser(null);
    setDemoMode(false);
    setSide('entry');
    setVeilTime(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    );
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ow-theme');
      if (saved === 'd') {
        setDark(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('ow-theme', dark ? 'd' : 'l');
    } catch {
      // Ignore storage failures
    }
  }, [dark]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const now = Date.now();
        if (now - lastEscRef.current < 600) {
          hideScreen();
        }
        lastEscRef.current = now;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hideScreen]);

  async function signOut() {
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    setUser(null);
    setDemoMode(false);
    setSide('entry');
    showToast('Signed out.');
  }

  async function enterAuthenticatedSide(target: 'team' | 'partner') {
    try {
      const res = await fetch('/api/auth/session');
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUser(data.user);
          setDemoMode(false);
          setSide(target);
          return;
        }
      }
    } catch {
      // Fall through to AuthGate
    }
    setSide(target);
  }

  if (veilTime) {
    return (
      <div
        className="veil"
        role="button"
        tabIndex={0}
        aria-label="Double click to exit quick-hide screen"
        onDoubleClick={() => setVeilTime(null)}
      >
        {veilTime}
      </div>
    );
  }

  return (
    <>
      {side === 'entry' && (
        <>
          <div className="entry">
            <h1>
              Help that is seen,<span>and answered.</span>
            </h1>
            <p className="sub">
              Choose how you’re here. Public intake checks for accidental
              personal details and routes safeguarding reports to authorized
              focal persons only.
            </p>
            <div className="doors">
              <button type="button" onClick={() => setSide('community')}>
                <b>Community member</b>
                <span>Ask for help, check a request, read notices.</span>
              </button>
              <button type="button" onClick={() => enterAuthenticatedSide('team')}>
                <b>Organization team</b>
                <span>Run needs, duties, safeguarding, and reporting.</span>
              </button>
              <button
                type="button"
                onClick={() => enterAuthenticatedSide('partner')}
              >
                <b>Partner agency</b>
                <span>See k-anonymized summaries the group chose to share.</span>
              </button>
            </div>
            <p className="sub">
              Privacy-first architecture: never enter names, phone numbers, or
              ID numbers in coded case fields.
            </p>
          </div>
          <PublicShowcase onOpenCommunity={() => setSide('community')} />
        </>
      )}

      {side === 'community' && (
        <CommunityPortal
          onBack={() => setSide('entry')}
          onHide={hideScreen}
          onToast={showToast}
        />
      )}

      {side === 'team' &&
        (user || demoMode ? (
          <TeamWorkspace
            user={user}
            demoMode={demoMode}
            onSignOut={signOut}
            onHide={hideScreen}
            onToast={showToast}
          />
        ) : (
          <AuthGate
            title="Team sign in"
            subtitle="Sign in with your workspace account. Sessions use HTTP-only cookies and role-based RLS."
            onSuccess={(u) => {
              setUser(u);
              setDemoMode(false);
            }}
            onDemoPreview={() => setDemoMode(true)}
            onBack={() => setSide('entry')}
            onToast={showToast}
          />
        ))}

      {side === 'partner' &&
        (user ? (
          <PartnerPortal
            onBack={() => setSide('entry')}
            onSignOut={signOut}
            onToast={showToast}
          />
        ) : (
          <AuthGate
            title="Partner sign in"
            subtitle="Sign in with your partner agency account to view k-anonymized (<5 masked) summaries."
            onSuccess={(u) => {
              setUser(u);
              setDemoMode(false);
            }}
            onBack={() => setSide('entry')}
            onToast={showToast}
          />
        ))}

      <button
        type="button"
        className="theme-btn"
        onClick={() => setDark((d) => !d)}
        aria-label="Toggle theme"
      >
        {dark ? 'Light' : 'Dark'}
      </button>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 24,
            transform: 'translateX(-50%)',
            background: 'var(--text)',
            color: 'var(--panel)',
            padding: '10px 18px',
            borderRadius: 999,
            zIndex: 80,
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
