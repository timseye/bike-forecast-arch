import type {
  AnalyticsSummary,
  ApiSimulationConfig,
  HistoryPoint,
  HorizonMinutes,
  ModelVersion,
  QualityStatus,
  StationRecord,
  UserProfile,
} from '@/shared/types/domain';

let simConfig: ApiSimulationConfig = {
  latencyMs: 360,
  simulateError: false,
  replayAsOf: '2025-09-21T08:30:00Z',
};

export function getApiSimulation(): ApiSimulationConfig {
  return { ...simConfig };
}

export function setApiSimulation(partial: Partial<ApiSimulationConfig>): ApiSimulationConfig {
  simConfig = { ...simConfig, ...partial };
  return { ...simConfig };
}

const DEMO_USERS: UserProfile[] = [
  {
    id: 'usr-1',
    name: 'Dom Cobb',
    email: 'cobb@dublin-forecast.dev',
    role: 'ML Researcher',
    organization: 'Urban Mobility Lab',
    emptyThresholdBikes: 2,
  },
  {
    id: 'usr-2',
    name: 'Ariadne Laurent',
    email: 'ariadne@dublin-forecast.dev',
    role: 'Operations Analyst',
    organization: 'Smart Dublin Ops',
    emptyThresholdBikes: 3,
  },
  {
    id: 'usr-3',
    name: 'Arthur Eames',
    email: 'arthur@dublin-forecast.dev',
    role: 'City Dispatcher',
    organization: 'Fleet Rebalancing',
    emptyThresholdBikes: 2,
  },
];

interface BaseStation {
  station_id: string;
  name: string;
  lat: number;
  lon: number;
  capacity: number;
  bikes_now: number;
  drift_per_15m: number;
  input_age_minutes: number;
  quality_status: QualityStatus;
}

/**
 * Representative Dublin Bikes stations grounded in the thesis dataset
 * (data/sample/dublin_stations_sample.csv, CC BY 4.0 Smart Dublin).
 */
const DUBLIN_STATIONS: BaseStation[] = [
  {
    station_id: '1',
    name: 'Clarendon Row',
    lat: 53.340927,
    lon: -6.262501,
    capacity: 31,
    bikes_now: 24,
    drift_per_15m: -3.4,
    input_age_minutes: 3,
    quality_status: 'ok',
  },
  {
    station_id: '2',
    name: 'Blessington Street',
    lat: 53.35677,
    lon: -6.26814,
    capacity: 20,
    bikes_now: 5,
    drift_per_15m: -1.8,
    input_age_minutes: 5,
    quality_status: 'ok',
  },
  {
    station_id: '3',
    name: 'Bolton Street',
    lat: 53.351182,
    lon: -6.269859,
    capacity: 20,
    bikes_now: 3,
    drift_per_15m: -1.3,
    input_age_minutes: 4,
    quality_status: 'ok',
  },
  {
    station_id: '4',
    name: 'Greek Street',
    lat: 53.346874,
    lon: -6.272976,
    capacity: 20,
    bikes_now: 11,
    drift_per_15m: +1.5,
    input_age_minutes: 5,
    quality_status: 'ok',
  },
  {
    station_id: '12',
    name: 'Eccles Street',
    lat: 53.359246,
    lon: -6.269779,
    capacity: 20,
    bikes_now: 2,
    drift_per_15m: -0.9,
    input_age_minutes: 2,
    quality_status: 'ok',
  },
  {
    station_id: '21',
    name: 'Leinster Street South',
    lat: 53.34218,
    lon: -6.254485,
    capacity: 30,
    bikes_now: 14,
    drift_per_15m: -2.1,
    input_age_minutes: 24,
    quality_status: 'stale',
  },
  {
    station_id: '33',
    name: 'Princes Street / O\'Connell St.',
    lat: 53.349013,
    lon: -6.260311,
    capacity: 23,
    bikes_now: 17,
    drift_per_15m: +1.2,
    input_age_minutes: 5,
    quality_status: 'ok',
  },
  {
    station_id: '42',
    name: 'Smithfield North',
    lat: 53.349562,
    lon: -6.278198,
    capacity: 30,
    bikes_now: 0,
    drift_per_15m: 0,
    input_age_minutes: 6,
    quality_status: 'closed',
  },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function simulateNetwork<T>(endpoint: string, executor: () => T): Promise<T> {
  await delay(simConfig.latencyMs);
  if (simConfig.simulateError) {
    throw new Error(`HTTP 503 Service Unavailable — simulated backend fault on ${endpoint}`);
  }
  return executor();
}

function addMinutes(iso: string, minutes: number): string {
  const dt = new Date(iso);
  return new Date(dt.getTime() + minutes * 60_000).toISOString();
}

function buildStationRecord(
  base: BaseStation,
  horizon: HorizonMinutes,
  modelVersion: ModelVersion,
  emptyThreshold: number
): StationRecord {
  const asOf = simConfig.replayAsOf;
  const snapshotAt = addMinutes(asOf, -base.input_age_minutes);
  const steps = horizon / 15;

  // Replay clock shift subtly varies availability to make Archive Replay interactive
  const replayHourOffset = new Date(asOf).getUTCHours() - 8;
  const currentBikes =
    base.quality_status === 'closed'
      ? 0
      : Math.max(0, Math.min(base.capacity, Math.round(base.bikes_now + replayHourOffset * (base.drift_per_15m * 0.4))));

  let predicted: number | null = null;
  if (base.quality_status === 'ok') {
    if (horizon === 0 || modelVersion === 'persistence-v1') {
      predicted = currentBikes;
    } else {
      const raw = currentBikes + base.drift_per_15m * steps;
      predicted = Number(Math.max(0, Math.min(base.capacity, raw)).toFixed(1));
    }
  }

  const emptyAlert =
    base.quality_status === 'ok' && predicted !== null && predicted <= emptyThreshold;

  return {
    system_id: 'dublin',
    station_id: base.station_id,
    name: base.name,
    lat: base.lat,
    lon: base.lon,
    capacity: base.capacity,
    current: {
      snapshot_at: snapshotAt,
      bikes_available: currentBikes,
      docks_available: base.quality_status === 'closed' ? 0 : Math.max(0, base.capacity - currentBikes),
      is_installed: true,
      is_renting: base.quality_status !== 'closed',
      is_returning: base.quality_status !== 'closed',
      quality_status: base.quality_status,
    },
    forecast: {
      as_of: asOf,
      target_at: addMinutes(asOf, horizon),
      horizon_minutes: horizon,
      model_version: modelVersion,
      predicted_bikes: predicted,
      empty_alert: emptyAlert,
      empty_probability: null, // Honest contract: null unless probabilistic classifier is enabled
      input_age_minutes: base.input_age_minutes,
      quality_status: base.quality_status,
    },
  };
}

export const apiClient = {
  auth: {
    async login(email: string): Promise<UserProfile> {
      return simulateNetwork('POST /api/auth/login', () => {
        const found = DEMO_USERS.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
        if (found) return found;
        const name = email.split('@')[0] || 'Researcher';
        return {
          id: `usr-${Date.now()}`,
          name: name.charAt(0).toUpperCase() + name.slice(1),
          email: email.trim(),
          role: 'ML Researcher',
          organization: 'Urban Mobility Lab',
          emptyThresholdBikes: 2,
        };
      });
    },
    async updateProfile(profile: UserProfile): Promise<UserProfile> {
      return simulateNetwork('PATCH /api/auth/profile', () => ({ ...profile }));
    },
  },

  stations: {
    async fetchAll(
      horizon: HorizonMinutes,
      modelVersion: ModelVersion,
      emptyThreshold = 2
    ): Promise<StationRecord[]> {
      return simulateNetwork(
        `GET /api/stations?system_id=dublin&horizon=${horizon}&model=${modelVersion}`,
        () =>
          DUBLIN_STATIONS.map((st) =>
            buildStationRecord(st, horizon, modelVersion, emptyThreshold)
          )
      );
    },

    async fetchHistory(stationId: string, modelVersion: ModelVersion): Promise<HistoryPoint[]> {
      return simulateNetwork(`GET /api/stations/${stationId}/history`, () => {
        const base = DUBLIN_STATIONS.find((s) => s.station_id === stationId) ?? DUBLIN_STATIONS[0];
        const asOf = simConfig.replayAsOf;
        const points: HistoryPoint[] = [];

        // Observed history strictly bounded by <= as_of (no data leakage)
        for (let offset = -45; offset <= 0; offset += 15) {
          const val = Math.max(
            0,
            Math.min(base.capacity, Math.round(base.bikes_now - (base.drift_per_15m * offset) / 15))
          );
          points.push({
            timestamp: addMinutes(asOf, offset),
            bikes: base.quality_status === 'closed' ? 0 : val,
            kind: 'observed',
          });
        }

        // Forecast horizons (+15m, +30m, +60m) if station quality is ok
        if (base.quality_status === 'ok') {
          for (const h of [15, 30, 60] as const) {
            const pred =
              modelVersion === 'persistence-v1'
                ? base.bikes_now
                : Number(
                    Math.max(
                      0,
                      Math.min(base.capacity, base.bikes_now + base.drift_per_15m * (h / 15))
                    ).toFixed(1)
                  );
            points.push({
              timestamp: addMinutes(asOf, h),
              bikes: pred,
              kind: 'forecast',
            });
          }
        }

        return points;
      });
    },
  },

  analytics: {
    async fetchSummary(): Promise<AnalyticsSummary> {
      return simulateNetwork('GET /api/analytics/evaluation', () => ({
        as_of: simConfig.replayAsOf,
        mode: 'archive_replay',
        horizonMetrics: [
          { horizon_minutes: 15, persistence_mae: 1.42, catboost_mae: 1.08, empty_alert_f1: 0.84 },
          { horizon_minutes: 30, persistence_mae: 2.31, catboost_mae: 1.69, empty_alert_f1: 0.78 },
          { horizon_minutes: 60, persistence_mae: 3.68, catboost_mae: 2.54, empty_alert_f1: 0.71 },
        ],
        stalenessBucketCount: {
          freshUnder5m: DUBLIN_STATIONS.filter((s) => s.input_age_minutes <= 5).length,
          delayed5To15m: DUBLIN_STATIONS.filter(
            (s) => s.input_age_minutes > 5 && s.input_age_minutes <= 15
          ).length,
          staleOver15m: DUBLIN_STATIONS.filter((s) => s.input_age_minutes > 15).length,
        },
      }));
    },
  },
};
