'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { SignedInUser } from './AuthGate';
import { COMMUNITY_NEEDS, INTERNATIONAL_CONTEXT } from '@/lib/community-guide';

export type AppearanceTheme = 'light' | 'dark';
export type AppearanceAccent = 'ember' | 'forest' | 'indigo';
export type AppearanceDensity = 'comfortable' | 'compact';

export interface AppearancePreferences {
  theme: AppearanceTheme;
  accent: AppearanceAccent;
  density: AppearanceDensity;
}

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  theme: 'light',
  accent: 'ember',
  density: 'comfortable',
};

const ACCENTS: Array<{
  id: AppearanceAccent;
  label: string;
  description: string;
  color: string;
}> = [
  { id: 'ember', label: 'Ember', description: 'Warm and energetic', color: '#d9482b' },
  { id: 'forest', label: 'Forest', description: 'Calm and grounded', color: '#2f6b57' },
  { id: 'indigo', label: 'Indigo', description: 'Cool and focused', color: '#5b5bd6' },
];

const SETTINGS_SECTIONS = [
  {
    id: 'account',
    label: 'Account',
    group: 'Workspace',
    eyebrow: 'Your workspace identity',
    description: 'Review the account details associated with this workspace session.',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    group: 'Workspace',
    eyebrow: 'Make it yours',
    description: 'Choose how the workspace looks and feels. Changes apply immediately.',
  },
  {
    id: 'access',
    label: 'Access & safety',
    group: 'Workspace',
    eyebrow: 'Screen privacy',
    description: 'Review session access and hide the workspace when someone nearby should not see it.',
  },
  {
    id: 'privacy',
    label: 'Privacy',
    group: 'Preferences',
    eyebrow: 'Local by design',
    description: 'Understand what is stored on this device and what stays private.',
  },
  {
    id: 'research',
    label: 'Data & research',
    group: 'Preferences',
    eyebrow: 'Transparent by design',
    description: 'Learn how local drafts, coded records, research sources, and partner summaries are handled.',
  },
] as const;

type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id'];

interface AppearanceContextValue {
  preferences: AppearancePreferences;
  toggleTheme: () => void;
  openSettings: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

type IconName =
  | 'account'
  | 'appearance'
  | 'privacy'
  | 'access'
  | 'research'
  | 'search'
  | 'close'
  | 'check'
  | 'sun'
  | 'moon'
  | 'settings';

function SettingsIcon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {name === 'account' && (
        <>
          <circle cx="12" cy="8" r="3" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </>
      )}
      {name === 'appearance' && (
        <>
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="6" cy="17" r="2" />
        </>
      )}
      {name === 'privacy' && (
        <>
          <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </>
      )}
      {name === 'access' && (
        <>
          <rect x="4" y="10" width="16" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
        </>
      )}
      {name === 'research' && (
        <>
          <path d="M4 5h6a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H4z" />
          <path d="M20 5h-6a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h6z" />
        </>
      )}
      {name === 'search' && (
        <>
          <circle cx="11" cy="11" r="6" />
          <path d="M16 16l5 5" />
        </>
      )}
      {name === 'close' && <path d="M6 6l12 12M18 6L6 18" />}
      {name === 'check' && <path d="M5 12l4 4L19 6" />}
      {name === 'sun' && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
      {name === 'moon' && <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5z" />}
      {name === 'settings' && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
        </>
      )}
    </svg>
  );
}

function normalizePreferences(value: unknown): AppearancePreferences {
  const candidate =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  return {
    theme: candidate.theme === 'dark' ? 'dark' : 'light',
    accent:
      candidate.accent === 'forest' || candidate.accent === 'indigo'
        ? candidate.accent
        : 'ember',
    density: candidate.density === 'compact' ? 'compact' : 'comfortable',
  };
}

function formatRole(role: string): string {
  return role
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function initials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((word) => word[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'W'
  );
}

function AccountSection({
  user,
  demoMode,
}: {
  user: SignedInUser | null | undefined;
  demoMode: boolean;
}) {
  if (demoMode) {
    return (
      <div className="settings-profile">
        <div className="settings-profile-identity">
          <span className="settings-profile-avatar">S</span>
          <div>
            <h3>Sample member</h3>
            <p>Read-only workspace</p>
          </div>
        </div>
        <dl className="settings-detail-list">
          <div className="settings-detail-row">
            <dt>Role</dt>
            <dd>Read-only</dd>
          </div>
          <div className="settings-detail-row">
            <dt>Email</dt>
            <dd>Not connected</dd>
          </div>
          <div className="settings-detail-row">
            <dt>Account access</dt>
            <dd>Sign in with a team account to manage profile details.</dd>
          </div>
        </dl>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="settings-empty">
        <span className="settings-empty-icon"><SettingsIcon name="account" /></span>
        <h3>No workspace account connected</h3>
        <p>
          Sign in from a workspace to review account details here. You can still
          customize the appearance of this device.
        </p>
      </div>
    );
  }

  return (
    <div className="settings-profile">
      <div className="settings-profile-identity">
        <span className="settings-profile-avatar">{initials(user.displayName)}</span>
        <div>
          <h3>{user.displayName || 'Workspace member'}</h3>
          <p>{user.positionTitle || 'Team member'}</p>
        </div>
      </div>
      <dl className="settings-detail-list">
        <div className="settings-detail-row">
          <dt>Role</dt>
          <dd>{formatRole(user.role)}</dd>
        </div>
        <div className="settings-detail-row">
          <dt>Email</dt>
          <dd>{user.email || 'Not provided'}</dd>
        </div>
        <div className="settings-detail-row">
          <dt>Account access</dt>
          <dd>Managed by your workspace session</dd>
        </div>
      </dl>
    </div>
  );
}

function PrivacySection({
  preferences,
  onReset,
}: {
  preferences: AppearancePreferences;
  onReset: () => void;
}) {
  const accent = ACCENTS.find((item) => item.id === preferences.accent) ?? ACCENTS[0];
  return (
    <div className="settings-privacy">
      <section className="settings-card">
        <div className="settings-card-heading">
          <div>
            <h3>Local preferences</h3>
            <p>Your visual choices are saved only in this browser.</p>
          </div>
          <span className="settings-chip">On this device</span>
        </div>
        <dl className="settings-detail-list">
          <div className="settings-detail-row">
            <dt>Theme</dt>
            <dd>{preferences.theme === 'dark' ? 'Dark' : 'Light'}</dd>
          </div>
          <div className="settings-detail-row">
            <dt>Accent</dt>
            <dd>{accent?.label ?? 'Ember'}</dd>
          </div>
          <div className="settings-detail-row">
            <dt>Density</dt>
            <dd>{preferences.density === 'compact' ? 'Compact' : 'Comfortable'}</dd>
          </div>
        </dl>
      </section>
      <p className="settings-note">
        Theme, accent, and density preferences are not included in workspace
        records or sent to a server. Workspace data and permissions are unchanged.
      </p>
      <button type="button" className="settings-secondary-button" onClick={onReset}>
        Reset appearance preferences
      </button>
    </div>
  );
}

function AppearancePreview({
  preferences,
}: {
  preferences: AppearancePreferences;
}) {
  const accent = ACCENTS.find((item) => item.id === preferences.accent) ?? ACCENTS[0];
  return (
    <section className="appearance-preview" aria-label="Live appearance preview">
      <div className="settings-card-heading">
        <div>
          <h3>Live preview</h3>
          <p>A live preview of your current workspace choices.</p>
        </div>
        <span className="settings-chip">
          {preferences.theme === 'dark' ? 'Dark' : 'Light'} · {accent?.label} ·{' '}
          {preferences.density === 'compact' ? 'Compact' : 'Comfortable'}
        </span>
      </div>
      <div
        className="appearance-preview-canvas"
        data-theme={preferences.theme}
        data-density={preferences.density}
        style={{ '--preview-accent': accent?.color ?? '#d9482b' } as CSSProperties}
      >
        <div className="appearance-preview-rail" aria-hidden="true">
          <i /><i /><i />
        </div>
        <div className="appearance-preview-content">
          <div className="appearance-preview-topline">
            <small>Workspace</small>
            <span><i aria-hidden="true" /> Live</span>
          </div>
          <b>Community pulse</b>
          <div className="appearance-preview-stats">
            <span>{COMMUNITY_NEEDS.length} needs themes</span>
            <span>{INTERNATIONAL_CONTEXT.length} research contexts</span>
          </div>
          <div className="appearance-preview-lines" aria-hidden="true">
            <i /><i />
          </div>
        </div>
      </div>
    </section>
  );
}

function AccessSection({
  user,
  demoMode,
  onHide,
  onSignOut,
}: {
  user?: SignedInUser | null;
  demoMode: boolean;
  onHide: () => void;
  onSignOut: () => void | Promise<void>;
}) {
  return (
    <div className="settings-access">
      <section className="settings-card">
        <div className="settings-card-heading">
          <div>
            <h3>Current session</h3>
            <p>Review the access associated with this workspace session.</p>
          </div>
          <span className="settings-chip">{demoMode ? 'Read-only sample' : 'Authenticated'}</span>
        </div>
        <dl className="settings-detail-list">
          <div className="settings-detail-row">
            <dt>Workspace member</dt>
            <dd>{demoMode ? 'Sample preview' : user?.displayName || 'Workspace member'}</dd>
          </div>
          <div className="settings-detail-row">
            <dt>Role</dt>
            <dd>{demoMode ? 'Read-only' : user ? formatRole(user.role) : 'No account connected'}</dd>
          </div>
          <div className="settings-detail-row">
            <dt>Access control</dt>
            <dd>Controlled by your workspace session and role.</dd>
          </div>
        </dl>
      </section>

      <section className="settings-card settings-access-safety">
        <div className="settings-card-heading">
          <div>
            <h3>Hide this screen</h3>
            <p>Use this when someone you do not trust is nearby.</p>
          </div>
          <span className="settings-empty-icon"><SettingsIcon name="access" /></span>
        </div>
        <p className="settings-note">
          Hiding clears the visible session state. It does not change saved community
          records or your local appearance preferences.
        </p>
        <div className="settings-action-row">
          <button type="button" className="settings-secondary-button" onClick={onHide}>
            Hide screen now
          </button>
          <button type="button" className="settings-danger-button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </section>
      <p className="settings-note">
        Safeguarding records remain restricted to their existing authorized roles.
      </p>
    </div>
  );
}

function ResearchSection() {
  return (
    <div className="settings-research">
      <section className="settings-card">
        <div className="settings-card-heading">
          <div>
            <h3>Local by default</h3>
            <p>Useful information stays in the place it was created.</p>
          </div>
          <span className="settings-chip">On this device</span>
        </div>
        <div className="settings-info-grid">
          <div>
            <b>Appearance</b>
            <p>Theme, accent, and density are saved only in this browser.</p>
          </div>
          <div>
            <b>Outreach drafts</b>
            <p>Drafts stay local until you copy or download them.</p>
          </div>
          <div>
            <b>Research links</b>
            <p>Sources are labelled by date; historical guidance needs local verification.</p>
          </div>
        </div>
      </section>
      <section className="settings-card">
        <div className="settings-card-heading">
          <div>
            <h3>Community & partner boundaries</h3>
            <p>The workspace is designed to share the minimum necessary information.</p>
          </div>
        </div>
        <ul className="settings-check-list">
          <li>New community intake uses broad coded choices, not names or case narratives.</li>
          <li>Partner summaries retain small-cell masking and existing sharing controls.</li>
          <li>Safeguarding records stay in their restricted workflow.</li>
        </ul>
      </section>
      <p className="settings-note">
        This panel does not change workspace data, permissions, or partner sharing.
      </p>
    </div>
  );
}

export function WorkspaceSettingsActions({
  variant = 'nav',
  collapsed = false,
}: {
  variant?: 'nav' | 'header';
  collapsed?: boolean;
}) {
  const appearance = useContext(AppearanceContext);
  if (!appearance) {
    throw new Error('WorkspaceSettingsActions must be used inside AppearanceSettings.');
  }
  const nextTheme = appearance.preferences.theme === 'dark' ? 'light' : 'dark';
  return (
    <div className={`workspace-settings-actions ${variant}`}>
      {variant === 'header' && (
        <button
          type="button"
          className="workspace-theme-action"
          onClick={appearance.toggleTheme}
          aria-label={`Switch to ${nextTheme} theme`}
          title={`Switch to ${nextTheme} theme`}
        >
          <SettingsIcon name={appearance.preferences.theme === 'dark' ? 'sun' : 'moon'} />
          <span>Theme</span>
        </button>
      )}
      <button
        type="button"
        className="workspace-settings-action"
        onClick={appearance.openSettings}
        aria-label="Settings"
        aria-haspopup="dialog"
        title={collapsed ? 'Settings' : undefined}
      >
        <SettingsIcon name="settings" />
        <span>Settings</span>
      </button>
    </div>
  );
}

/**
 * Workspace-only, local appearance preferences and a reusable Settings drawer.
 * Quick theme stays in the signed-in header; the workspace sidebar uses Settings
 * alone. No personal or workspace data is sent anywhere.
 */
export function AppearanceSettings(props: {
  user?: SignedInUser | null;
  demoMode?: boolean;
  onHide: () => void;
  onSignOut: () => void | Promise<void>;
  children: ReactNode;
}) {
  const [preferences, setPreferences] = useState<AppearancePreferences>(
    DEFAULT_APPEARANCE,
  );
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<SettingsSectionId>('appearance');
  const [settingsQuery, setSettingsQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const dialogId = useId();
  const dialogTitleId = useId();

  useEffect(() => {
    let next = DEFAULT_APPEARANCE;
    try {
      const saved = localStorage.getItem('ow-appearance');
      if (saved) {
        next = normalizePreferences(JSON.parse(saved));
      } else if (localStorage.getItem('ow-theme') === 'd') {
        next = { ...next, theme: 'dark' };
      }
    } catch {
      // Invalid or unavailable storage should never block the workspace.
    }
    setPreferences(next);
    setReady(true);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', preferences.theme === 'dark');
    root.dataset.appearanceAccent = preferences.accent;
    root.dataset.appearanceDensity = preferences.density;

    if (!ready) return;
    try {
      localStorage.setItem('ow-appearance', JSON.stringify(preferences));
      // Keep the original key working for existing quick-theme integrations.
      localStorage.setItem('ow-theme', preferences.theme === 'dark' ? 'd' : 'l');
    } catch {
      // Preferences still apply for this session when storage is unavailable.
    }
  }, [preferences, ready]);

  useEffect(() => {
    return () => {
      // Workspace preferences should not leak into the public landing page.
      const root = document.documentElement;
      root.classList.remove('dark');
      delete root.dataset.appearanceAccent;
      delete root.dataset.appearanceDensity;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  const update = (patch: Partial<AppearancePreferences>) => {
    setPreferences((current) => ({ ...current, ...patch }));
  };

  const toggleTheme = () => {
    setPreferences((current) => ({
      ...current,
      theme: current.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const reset = () => setPreferences({ ...DEFAULT_APPEARANCE });

  const openSettings = () => {
    setActiveSectionId('appearance');
    setSettingsQuery('');
    setOpen(true);
  };

  const activeSection =
    SETTINGS_SECTIONS.find((section) => section.id === activeSectionId) ??
    SETTINGS_SECTIONS[1];
  const normalizedQuery = settingsQuery.trim().toLowerCase();
  const visibleSections = SETTINGS_SECTIONS.filter((section) =>
    `${section.label} ${section.description}`.toLowerCase().includes(normalizedQuery),
  );

  useEffect(() => {
    const query = settingsQuery.trim().toLowerCase();
    if (!query) return;
    const matches = SETTINGS_SECTIONS.filter((section) =>
      `${section.label} ${section.description}`.toLowerCase().includes(query),
    );
    const firstMatch = matches[0];
    if (firstMatch && !matches.some((section) => section.id === activeSectionId)) {
      setActiveSectionId(firstMatch.id);
    }
  }, [settingsQuery, activeSectionId]);

  const groups = ['Workspace', 'Preferences'] as const;

  return (
    <AppearanceContext.Provider value={{ preferences, toggleTheme, openSettings }}>
      {props.children}

      {open && (
        <div
          className="settings-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            className="settings-dialog"
            id={dialogId}
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            tabIndex={-1}
          >
            <header className="settings-dialog-header">
              <h2 id={dialogTitleId}>Settings</h2>
              <button
                type="button"
                className="settings-close"
                aria-label="Close settings"
                onClick={() => setOpen(false)}
              >
                <SettingsIcon name="close" />
              </button>
            </header>

            <aside className="settings-sidebar">
              <label className="settings-search">
                <SettingsIcon name="search" />
                <input
                  ref={searchRef}
                  type="search"
                  value={settingsQuery}
                  onChange={(event) => setSettingsQuery(event.target.value)}
                  placeholder="Search"
                  aria-label="Search settings"
                />
              </label>

              <nav aria-label="Settings sections">
                {groups.map((group) => {
                  const items = visibleSections.filter((section) => section.group === group);
                  if (!items.length) return null;
                  return (
                    <div className="settings-nav-group" key={group}>
                      <p className="settings-nav-label">{group}</p>
                      {items.map((section) => {
                        const selected = section.id === activeSection.id;
                        return (
                          <button
                            key={section.id}
                            type="button"
                            className={`settings-nav-item ${selected ? 'on' : ''}`}
                            aria-current={selected ? 'page' : undefined}
                            onClick={() => setActiveSectionId(section.id)}
                          >
                            <SettingsIcon name={section.id} />
                            <span>{section.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
                {visibleSections.length === 0 && (
                  <p className="settings-no-results">No settings match your search.</p>
                )}
              </nav>

              <div className="settings-sidebar-note">
                <span className="settings-status-dot" aria-hidden="true" />
                Preferences stay on this device
              </div>
            </aside>

            <div className="settings-content">
              <header className="settings-content-header">
                <div>
                  <h2>{activeSection.label}</h2>
                  <p>{activeSection.description}</p>
                </div>
              </header>

              <div className="settings-body">
                {activeSection.id === 'account' && (
                  <AccountSection user={props.user} demoMode={props.demoMode ?? false} />
                )}

                {activeSection.id === 'access' && (
                  <AccessSection
                    user={props.user}
                    demoMode={props.demoMode ?? false}
                    onHide={props.onHide}
                    onSignOut={props.onSignOut}
                  />
                )}

                {activeSection.id === 'appearance' && (
                  <div className="appearance-settings">
                    <AppearancePreview preferences={preferences} />
                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div>
                          <h3>Theme</h3>
                          <p>Choose a light or dark theme.</p>
                        </div>
                        <span className="settings-section-value">
                          {preferences.theme === 'dark' ? 'Dark' : 'Light'}
                        </span>
                      </div>
                      <div className="appearance-theme-options">
                        {(['light', 'dark'] as const).map((theme) => {
                          const selected = preferences.theme === theme;
                          return (
                            <button
                              key={theme}
                              type="button"
                              className={`appearance-option ${selected ? 'on' : ''}`}
                              aria-pressed={selected}
                              onClick={() => update({ theme })}
                            >
                              <span className="appearance-option-icon">
                                <SettingsIcon name={theme === 'light' ? 'sun' : 'moon'} />
                              </span>
                              <span className="appearance-option-copy">
                                <b>{theme === 'light' ? 'Light' : 'Dark'}</b>
                                <small>{theme === 'light' ? 'Bright and clear' : 'Easier at night'}</small>
                              </span>
                              {selected && <span className="appearance-option-check"><SettingsIcon name="check" /></span>}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div>
                          <h3>Accent</h3>
                          <p>Choose the color used for highlights and actions.</p>
                        </div>
                        <span className="settings-section-value">
                          {ACCENTS.find((accent) => accent.id === preferences.accent)?.label}
                        </span>
                      </div>
                      <div className="appearance-accent-options">
                        {ACCENTS.map((accent) => {
                          const selected = preferences.accent === accent.id;
                          return (
                            <button
                              key={accent.id}
                              type="button"
                              className={`appearance-option appearance-accent-option ${selected ? 'on' : ''}`}
                              aria-pressed={selected}
                              onClick={() => update({ accent: accent.id })}
                            >
                              <span className="appearance-swatch" style={{ background: accent.color }} aria-hidden="true" />
                              <span className="appearance-option-copy">
                                <b>{accent.label}</b>
                                <small>{accent.description}</small>
                              </span>
                              {selected && <span className="appearance-option-check"><SettingsIcon name="check" /></span>}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="settings-section">
                      <div className="settings-section-heading">
                        <div>
                          <h3>Density</h3>
                          <p>Choose how much breathing room the workspace uses.</p>
                        </div>
                        <span className="settings-section-value">
                          {preferences.density === 'compact' ? 'Compact' : 'Comfortable'}
                        </span>
                      </div>
                      <div className="appearance-density-options">
                        {(['comfortable', 'compact'] as const).map((density) => {
                          const selected = preferences.density === density;
                          return (
                            <button
                              key={density}
                              type="button"
                              className={`appearance-option ${selected ? 'on' : ''}`}
                              aria-pressed={selected}
                              onClick={() => update({ density })}
                            >
                              <span className="appearance-option-icon density-icon" aria-hidden="true">
                                <i /><i /><i />
                              </span>
                              <span className="appearance-option-copy">
                                <b>{density === 'comfortable' ? 'Comfortable' : 'Compact'}</b>
                                <small>{density === 'comfortable' ? 'More space between items' : 'Fit more on screen'}</small>
                              </span>
                              {selected && <span className="appearance-option-check"><SettingsIcon name="check" /></span>}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <div className="appearance-settings-footer" aria-live="polite">
                      <span><span className="settings-status-dot" aria-hidden="true" /> Saved on this device</span>
                      <button type="button" className="settings-text-button" onClick={reset}>
                        Reset to defaults
                      </button>
                    </div>
                  </div>
                )}

                {activeSection.id === 'privacy' && (
                  <PrivacySection preferences={preferences} onReset={reset} />
                )}

                {activeSection.id === 'research' && <ResearchSection />}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppearanceContext.Provider>
  );
}
