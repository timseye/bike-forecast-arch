import { RefreshCw, Search } from 'lucide-react';
import { StateBanner } from '@/shared/components/StateBanner';
import type {
  AsyncStatus,
  HistoryPoint,
  HorizonMinutes,
  ModelVersion,
  StationRecord,
} from '@/shared/types/domain';
import type { StationFilter } from './stationsSlice';

interface StationsViewProps {
  stations: StationRecord[];
  selectedStation: StationRecord | null;
  history: HistoryPoint[];
  historyStatus: AsyncStatus;
  horizon: HorizonMinutes;
  modelVersion: ModelVersion;
  searchInput: string;
  filter: StationFilter;
  status: AsyncStatus;
  error: string | null;
  onHorizonChange: (h: HorizonMinutes) => void;
  onModelChange: (m: ModelVersion) => void;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: StationFilter) => void;
  onSelectStation: (id: string) => void;
  onRefresh: () => void;
}

const HORIZONS: { value: HorizonMinutes; label: string }[] = [
  { value: 0, label: 'Now' },
  { value: 15, label: '+15m' },
  { value: 30, label: '+30m' },
  { value: 60, label: '+60m' },
];

/**
 * Pure Presenter for Dublin Bikes Station Explorer & Forecast Inspector.
 * Zero Redux or API imports; all state and callbacks arrive via props.
 */
export function StationsView({
  stations,
  selectedStation,
  history,
  historyStatus,
  horizon,
  modelVersion,
  searchInput,
  filter,
  status,
  error,
  onHorizonChange,
  onModelChange,
  onSearchChange,
  onFilterChange,
  onSelectStation,
  onRefresh,
}: StationsViewProps) {
  const maxCap = Math.max(10, selectedStation?.capacity ?? 30);

  const observedPts = history.filter((p) => p.kind === 'observed');
  const forecastPts = history.filter((p) => p.kind === 'forecast');
  const allPts = history;

  const toCoords = (idx: number, bikes: number) => {
    const x = 32 + (idx / Math.max(1, allPts.length - 1)) * 310;
    const y = 128 - (bikes / maxCap) * 106;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const observedLine = observedPts.map((p, i) => toCoords(i, p.bikes)).join(' ');
  const forecastLine =
    observedPts.length > 0 && forecastPts.length > 0
      ? [
          toCoords(observedPts.length - 1, observedPts[observedPts.length - 1].bikes),
          ...forecastPts.map((p, i) => toCoords(observedPts.length + i, p.bikes)),
        ].join(' ')
      : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <StateBanner
        status={status}
        error={error}
        loadingLabel={`Loading Dublin Bikes forecasts (+${horizon}m · ${modelVersion})...`}
        onRetry={onRefresh}
      />

      <div className="card">
        <div className="toolbar">
          <div className="toolbar__group">
            <div className="segmented" role="group" aria-label="Forecast horizon">
              {HORIZONS.map((h) => (
                <button
                  key={h.value}
                  type="button"
                  className={horizon === h.value ? 'active' : ''}
                  onClick={() => onHorizonChange(h.value)}
                >
                  {h.label}
                </button>
              ))}
            </div>

            <select
              className="select"
              style={{ width: 155 }}
              value={modelVersion}
              onChange={(e) => onModelChange(e.target.value as ModelVersion)}
              aria-label="Model version"
            >
              <option value="catboost-v1">catboost-v1</option>
              <option value="persistence-v1">persistence-v1</option>
            </select>
          </div>

          <div className="toolbar__group">
            <div style={{ position: 'relative', width: 210 }}>
              <Search
                size={13}
                style={{ position: 'absolute', left: 9, top: 10, color: 'var(--text-muted)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 28 }}
                placeholder="Filter station..."
                value={searchInput}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ width: 135 }}
              value={filter}
              onChange={(e) => onFilterChange(e.target.value as StationFilter)}
              aria-label="Quality filter"
            >
              <option value="all">All statuses</option>
              <option value="alert">Empty alert</option>
              <option value="ok">OK only</option>
              <option value="stale">Stale</option>
              <option value="closed">Closed</option>
            </select>

            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onRefresh}
              disabled={status === 'loading'}
            >
              <RefreshCw size={13} />
              Sync
            </button>
          </div>
        </div>
      </div>

      <div className="split-layout">
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="station-table">
            <thead>
              <tr>
                <th>Station</th>
                <th>Now</th>
                <th>{horizon === 0 ? 'Current' : `+${horizon}m`}</th>
                <th>Age</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {stations.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ color: 'var(--text-muted)', padding: 18 }}>
                    No stations match current filter.
                  </td>
                </tr>
              ) : (
                stations.map((st) => {
                  const selected = selectedStation?.station_id === st.station_id;
                  const isClosed = st.forecast.quality_status === 'closed';
                  const isStale = st.forecast.quality_status === 'stale';

                  return (
                    <tr
                      key={st.station_id}
                      className={`station-row ${selected ? 'station-row--selected' : ''}`}
                      onClick={() => onSelectStation(st.station_id)}
                    >
                      <td>
                        <div style={{ fontWeight: 500 }}>{st.name}</div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          #{st.station_id} · cap {st.capacity}
                        </div>
                      </td>
                      <td className="mono">
                        {isClosed ? '—' : st.current.bikes_available}
                      </td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {st.forecast.predicted_bikes === null
                          ? '—'
                          : st.forecast.predicted_bikes.toFixed(1)}
                      </td>
                      <td className="mono" style={{ color: isStale ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {st.forecast.input_age_minutes}m
                      </td>
                      <td>
                        {st.forecast.empty_alert ? (
                          <span className="badge badge--alert">empty risk</span>
                        ) : isClosed ? (
                          <span className="badge">closed</span>
                        ) : isStale ? (
                          <span className="badge badge--alert">stale</span>
                        ) : (
                          <span className="badge">ok</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <aside className="card">
          {!selectedStation ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              Select a station to inspect forecast details.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card__header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="card__title">{selectedStation.name}</h2>
                  <p className="card__subtitle mono">
                    dublin / #{selectedStation.station_id} · ({selectedStation.lat.toFixed(4)},{' '}
                    {selectedStation.lon.toFixed(4)})
                  </p>
                </div>
                <span
                  className={`badge ${
                    selectedStation.forecast.empty_alert ||
                    selectedStation.forecast.quality_status === 'stale'
                      ? 'badge--alert'
                      : ''
                  }`}
                >
                  {selectedStation.forecast.empty_alert
                    ? 'empty alert'
                    : selectedStation.forecast.quality_status}
                </span>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
                  <div className="kpi-label">Observed Now</div>
                  <div className="kpi-value" style={{ fontSize: 20 }}>
                    {selectedStation.forecast.quality_status === 'closed'
                      ? 'Closed'
                      : `${selectedStation.current.bikes_available} / ${selectedStation.capacity}`}
                  </div>
                  <div className="kpi-meta">
                    Input age: {selectedStation.forecast.input_age_minutes} min
                  </div>
                </div>

                <div style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
                  <div className="kpi-label">Forecast (+{selectedStation.forecast.horizon_minutes}m)</div>
                  <div className="kpi-value" style={{ fontSize: 20 }}>
                    {selectedStation.forecast.predicted_bikes === null
                      ? 'Excluded'
                      : `~${selectedStation.forecast.predicted_bikes.toFixed(1)}`}
                  </div>
                  <div className="kpi-meta">{selectedStation.forecast.model_version}</div>
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    marginBottom: 6,
                  }}
                >
                  <span>History → Forecast (solid: observed, dashed: predicted)</span>
                  {historyStatus === 'loading' && <span>syncing...</span>}
                </div>

                <svg
                  viewBox="0 0 360 148"
                  style={{
                    width: '100%',
                    height: 148,
                    display: 'block',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius)',
                    background: 'var(--bg-base)',
                  }}
                >
                  {[0, 0.5, 1].map((step) => {
                    const y = 128 - step * 106;
                    return (
                      <g key={step}>
                        <line x1="28" y1={y} x2="346" y2={y} stroke="#e4e4e7" strokeDasharray="2 2" />
                        <text x="22" y={y + 3} textAnchor="end" fill="#71717a" fontSize="9">
                          {Math.round(maxCap * step)}
                        </text>
                      </g>
                    );
                  })}

                  {observedLine && (
                    <polyline
                      fill="none"
                      stroke="#111111"
                      strokeWidth="2"
                      points={observedLine}
                    />
                  )}
                  {forecastLine && (
                    <polyline
                      fill="none"
                      stroke="#71717a"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      points={forecastLine}
                    />
                  )}
                  {allPts.map((pt, idx) => {
                    const [cx, cy] = toCoords(idx, pt.bikes).split(',');
                    return (
                      <circle
                        key={`${pt.timestamp}-${pt.kind}`}
                        cx={cx}
                        cy={cy}
                        r="3"
                        fill={pt.kind === 'observed' ? '#111111' : '#ffffff'}
                        stroke="#111111"
                        strokeWidth="1.5"
                      />
                    );
                  })}
                </svg>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
