import { useState, type FormEvent } from 'react';
import { LogIn, LogOut, Save } from 'lucide-react';
import { StateBanner } from '@/shared/components/StateBanner';
import type { AsyncStatus, UserProfile, UserRole } from '@/shared/types/domain';

interface AuthViewProps {
  user: UserProfile | null;
  status: AsyncStatus;
  error: string | null;
  onLogin: (email: string) => void;
  onLogout: () => void;
  onUpdateProfile: (profile: UserProfile) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Dom Cobb — ML Researcher', email: 'cobb@dublin-forecast.dev' },
  { label: 'Ariadne Laurent — Operations Analyst', email: 'ariadne@dublin-forecast.dev' },
  { label: 'Arthur Eames — City Dispatcher', email: 'arthur@dublin-forecast.dev' },
];

const ROLES: UserRole[] = ['ML Researcher', 'Operations Analyst', 'City Dispatcher'];

export function AuthView({
  user,
  status,
  error,
  onLogin,
  onLogout,
  onUpdateProfile,
}: AuthViewProps) {
  const [email, setEmail] = useState('cobb@dublin-forecast.dev');
  const [name, setName] = useState(user?.name ?? '');
  const [organization, setOrganization] = useState(user?.organization ?? '');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'ML Researcher');
  const [threshold, setThreshold] = useState(user?.emptyThresholdBikes ?? 2);

  if (!user) {
    const handleLogin = (e: FormEvent) => {
      e.preventDefault();
      if (email.trim()) onLogin(email.trim());
    };

    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div>
            <div className="brand__title">Bike Availability Forecast</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              Dublin Bikes · Modular SPA Architecture
            </div>
          </div>

          <StateBanner status={status} error={error} loadingLabel="Signing in..." />

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn--primary" disabled={status === 'loading'}>
              <LogIn size={14} />
              Sign in
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
              Demo accounts:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="btn btn--ghost btn--sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => onLogin(acc.email)}
                  disabled={status === 'loading'}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...user,
      name: name.trim() || user.name,
      organization: organization.trim() || user.organization,
      role,
      emptyThresholdBikes: Math.max(0, Math.min(10, threshold)),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <StateBanner status={status} error={error} loadingLabel="Saving profile..." />

      <div className="grid-2">
        <div className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Operator Profile & Alert Threshold</h2>
              <p className="card__subtitle">
                Isolated inside <code>features/auth</code>; threshold τ dynamically updates empty-station alerts
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="prof-name">Name</label>
              <input
                id="prof-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="prof-org">Organization</label>
              <input
                id="prof-org"
                className="input"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="prof-role">Role</label>
              <select
                id="prof-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="prof-tau">Empty-Station Alert Threshold τ (bikes)</label>
              <input
                id="prof-tau"
                className="input"
                type="number"
                min={0}
                max={10}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value) || 0)}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button type="submit" className="btn btn--primary" disabled={status === 'loading'}>
                <Save size={14} />
                Save
              </button>
              <button type="button" className="btn btn--ghost" onClick={onLogout}>
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Switch Active Persona</h2>
              <p className="card__subtitle">Triggers async login thunk and cross-feature event log</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {DEMO_ACCOUNTS.map((acc) => {
              const active = user.email === acc.email;
              return (
                <button
                  key={acc.email}
                  type="button"
                  className={`btn ${active ? 'btn--primary' : 'btn--ghost'}`}
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => onLogin(acc.email)}
                  disabled={status === 'loading'}
                >
                  <span>{acc.label}</span>
                  <span style={{ fontSize: 11, opacity: 0.75 }}>{active ? 'Active' : 'Switch'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
