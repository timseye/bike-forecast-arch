import { RefreshCw } from 'lucide-react';
import { StateBanner } from '@/shared/components/StateBanner';
import type { AnalyticsSummary, AsyncStatus } from '@/shared/types/domain';

export interface NetworkMetrics {
  totalStations: number;
  activeOk: number;
  emptyAlerts: number;
  staleOrClosed: number;
  avgInputAgeMin: number;
}

interface AnalyticsViewProps {
  summary: AnalyticsSummary | null;
  metrics: NetworkMetrics;
  status: AsyncStatus;
  error: string | null;
  onRefresh: () => void;
}

/**
 * Pure Presenter for Model Evaluation & Data Freshness Analytics.
 */
export function AnalyticsView({
  summary,
  metrics,
  status,
  error,
  onRefresh,
}: AnalyticsViewProps) {
  const horizons = summary?.horizonMetrics ?? [];
  const maxMae = Math.max(4, ...horizons.map((h) => Math.max(h.persistence_mae, h.catboost_mae)));

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(1, metrics.totalStations);
  const okNormal = Math.max(0, metrics.activeOk - metrics.emptyAlerts);

  const normalDash = (okNormal / total) * circumference;
  const alertDash = (metrics.emptyAlerts / total) * circumference;
  const issueDash = (metrics.staleOrClosed / total) * circumference;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <StateBanner
        status={status}
        error={error}
        loadingLabel="Loading evaluation summary..."
        onRetry={onRefresh}
      />

      <div className="grid-4">
        <div className="card">
          <div className="kpi-label">Monitored Stations</div>
          <div className="kpi-value">{metrics.totalStations}</div>
          <div className="kpi-meta">{metrics.activeOk} operational (quality: ok)</div>
        </div>

        <div className="card">
          <div className="kpi-label">Empty-Station Alerts</div>
          <div className="kpi-value">{metrics.emptyAlerts}</div>
          <div className="kpi-meta">Predicted bikes below threshold τ</div>
        </div>

        <div className="card">
          <div className="kpi-label">Stale / Closed</div>
          <div className="kpi-value">{metrics.staleOrClosed}</div>
          <div className="kpi-meta">Excluded from forecast (never coerced to 0)</div>
        </div>

        <div className="card">
          <div className="kpi-label">Avg Input Age</div>
          <div className="kpi-value">{metrics.avgInputAgeMin}m</div>
          <div className="kpi-meta">Mean `as_of - snapshot_at` latency</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Horizon Error Comparison (MAE, bikes)</h2>
              <p className="card__subtitle">
                Chronological test split: <code>persistence-v1</code> vs <code>catboost-v1</code>
              </p>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onRefresh}
              disabled={status === 'loading'}
            >
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>

          <svg viewBox="0 0 380 190" style={{ width: '100%', height: 190, display: 'block' }}>
            {[0, 0.5, 1].map((step) => {
              const y = 158 - step * 130;
              return (
                <g key={step}>
                  <line x1="34" y1={y} x2="365" y2={y} stroke="#e4e4e7" strokeDasharray="3 3" />
                  <text x="26" y={y + 4} textAnchor="end" fill="#71717a" fontSize="10">
                    {(maxMae * step).toFixed(1)}
                  </text>
                </g>
              );
            })}

            {horizons.map((h, idx) => {
              const x = 68 + idx * 102;
              const baseH = (h.persistence_mae / maxMae) * 130;
              const cbH = (h.catboost_mae / maxMae) * 130;
              return (
                <g key={h.horizon_minutes}>
                  <rect x={x} y={158 - baseH} width="24" height={baseH} rx="2" fill="#d4d4d8" />
                  <rect x={x + 28} y={158 - cbH} width="24" height={cbH} rx="2" fill="#111111" />
                  <text x={x + 26} y="178" textAnchor="middle" fill="#52525b" fontSize="11">
                    +{h.horizon_minutes}m
                  </text>
                </g>
              );
            })}
          </svg>

          <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#d4d4d8' }} />
              persistence-v1
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: '#111111' }} />
              catboost-v1
            </span>
          </div>
        </div>

        <div className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Live Station Quality & Risk Breakdown</h2>
              <p className="card__subtitle">
                Derived reactively from global Redux store without importing <code>features/stations</code>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            <svg viewBox="0 0 140 140" style={{ width: 150, height: 150, flexShrink: 0 }}>
              <g transform="rotate(-90 70 70)">
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#f4f4f5" strokeWidth="14" />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#111111"
                  strokeWidth="14"
                  strokeDasharray={`${normalDash} ${circumference}`}
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="14"
                  strokeDasharray={`${alertDash} ${circumference}`}
                  strokeDashoffset={-normalDash}
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#d4d4d8"
                  strokeWidth="14"
                  strokeDasharray={`${issueDash} ${circumference}`}
                  strokeDashoffset={-(normalDash + alertDash)}
                />
              </g>
              <text x="70" y="68" textAnchor="middle" fill="#111111" fontSize="20" fontWeight="600">
                {metrics.totalStations}
              </text>
              <text x="70" y="84" textAnchor="middle" fill="#71717a" fontSize="10">
                STATIONS
              </text>
            </svg>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minWidth: 160 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#111111' }} />
                  Healthy (OK)
                </span>
                <strong className="mono">{okNormal}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#dc2626' }} />
                  Empty-Station Alert
                </span>
                <strong className="mono">{metrics.emptyAlerts}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#d4d4d8' }} />
                  Stale / Closed
                </span>
                <strong className="mono">{metrics.staleOrClosed}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
