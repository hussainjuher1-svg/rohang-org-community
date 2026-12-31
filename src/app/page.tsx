'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { AuthGate, type SignedInUser } from '@/components/AuthGate';
import { CommunityPortal } from '@/components/CommunityPortal';
import { EditorialSelectEnhancer } from '@/components/EditorialSelectEnhancer';
import { PartnerPortal } from '@/components/PartnerPortal';
import { PublicShowcase } from '@/components/PublicShowcase';
import { TeamWorkspace } from '@/components/TeamWorkspace';

type PortalSide = 'entry' | 'community' | 'team' | 'partner';

export default function HomePage() {
  const [side, setSide] = useState<PortalSide>('entry');
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [veilTime, setVeilTime] = useState<string | null>(null);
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
        <PublicShowcase
          onAskHelp={() => {
            setSide('community');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onCheckRequest={() => {
            setSide('community');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onTeamSignIn={() => enterAuthenticatedSide('team')}
          onPartnerSignIn={() => enterAuthenticatedSide('partner')}
        />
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
          <AppearanceSettings
            user={user}
            demoMode={demoMode}
            onHide={hideScreen}
            onSignOut={signOut}
          >
            <TeamWorkspace
              user={user}
              demoMode={demoMode}
              onSignOut={signOut}
              onHide={hideScreen}
              onToast={showToast}
            />
          </AppearanceSettings>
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
          <AppearanceSettings
            user={user}
            demoMode={demoMode}
            onHide={hideScreen}
            onSignOut={signOut}
          >
            <PartnerPortal
              onBack={() => setSide('entry')}
              onSignOut={signOut}
              onToast={showToast}
            />
          </AppearanceSettings>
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

      <EditorialSelectEnhancer />
    </>
  );
}
