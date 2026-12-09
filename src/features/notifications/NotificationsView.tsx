import { CheckCheck, Trash2 } from 'lucide-react';
import type { AlertItem, ApiSimulationConfig } from '@/shared/types/domain';

interface NotificationsViewProps {
  items: AlertItem[];
  apiConfig: ApiSimulationConfig;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onToggleError: () => void;
  onLatencyChange: (ms: number) => void;
  onReplayClockChange: (iso: string) => void;
}

const REPLAY_SLOTS = [
  { label: '2025-09-21 08:30 UTC (Morning Rush)', value: '2025-09-21T08:30:00Z' },
  { label: '2025-09-21 12:00 UTC (Midday)', value: '2025-09-21T12:00:00Z' },
  { label: '2025-09-21 17:30 UTC (Evening Commute)', value: '2025-09-21T17:30:00Z' },
];

export function NotificationsView({
  items,
  apiConfig,
  onMarkAllRead,
  onClearAll,
  onToggleError,
  onLatencyChange,
  onReplayClockChange,
}: NotificationsViewProps) {
  return (
    <div className="grid-2">
      <div className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">Cross-Feature Alert Log</h2>
            <p className="card__subtitle">
              Emitted via <code>listenerMiddleware</code> on forecast syncs, threshold updates, and API errors
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onMarkAllRead}>
              <CheckCheck size={13} />
              Read
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClearAll}>
              <Trash2 size={13} />
              Clear
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
              No alerts recorded. Change forecast horizon or trigger an API fault to observe events.
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className={`notif-item ${item.read ? '' : 'notif-item--unread'}`}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {item.message}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 5 }}>
                    features/{item.sourceFeature} · {new Date(item.timestamp).toLocaleTimeString()}
                  </div>
                </div>
                <span className={`badge ${item.kind === 'error' || item.kind === 'warning' ? 'badge--alert' : ''}`}>
                  {item.kind}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <div className="card__header">
          <div>
            <h2 className="card__title">Archive Replay & API Settings</h2>
            <p className="card__subtitle">
              Control virtual <code>as_of</code> clock and simulate REST latency / HTTP 503 failures
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="field">
            <label htmlFor="replay-clock">Archive Replay Clock (as_of)</label>
            <select
              id="replay-clock"
              className="select"
              value={apiConfig.replayAsOf}
              onChange={(e) => onReplayClockChange(e.target.value)}
            >
              {REPLAY_SLOTS.map((slot) => (
                <option key={slot.value} value={slot.value}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="latency-range">
              Mock API Latency: <span className="mono">{apiConfig.latencyMs} ms</span>
            </label>
            <input
              id="latency-range"
              type="range"
              min={100}
              max={1500}
              step={100}
              value={apiConfig.latencyMs}
              onChange={(e) => onLatencyChange(Number(e.target.value))}
            />
          </div>

          <div
            style={{
              padding: 12,
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Fault Injection (HTTP 503)</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Forces REST endpoints to reject for live error/retry testing.
              </div>
            </div>
            <button
              type="button"
              className={`sim-toggle ${apiConfig.simulateError ? 'sim-toggle--active' : ''}`}
              onClick={onToggleError}
            >
              {apiConfig.simulateError ? 'Fault: ON' : 'Fault: OFF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
