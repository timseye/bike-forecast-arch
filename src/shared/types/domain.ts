export type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export type HorizonMinutes = 0 | 15 | 30 | 60;
export type QualityStatus = 'ok' | 'stale' | 'closed' | 'insufficient_history';
export type ModelVersion = 'persistence-v1' | 'catboost-v1';

export type UserRole = 'ML Researcher' | 'Operations Analyst' | 'City Dispatcher';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  emptyThresholdBikes: number;
}

export interface StationCurrent {
  snapshot_at: string;
  bikes_available: number;
  docks_available: number;
  is_installed: boolean;
  is_renting: boolean;
  is_returning: boolean;
  quality_status: QualityStatus;
}

export interface StationForecast {
  as_of: string;
  target_at: string;
  horizon_minutes: HorizonMinutes;
  model_version: ModelVersion;
  predicted_bikes: number | null;
  empty_alert: boolean;
  empty_probability: number | null;
  input_age_minutes: number;
  quality_status: QualityStatus;
}

export interface StationRecord {
  system_id: string;
  station_id: string;
  name: string;
  lat: number;
  lon: number;
  capacity: number;
  current: StationCurrent;
  forecast: StationForecast;
}

export interface HistoryPoint {
  timestamp: string;
  bikes: number;
  kind: 'observed' | 'forecast';
}

export interface HorizonMetric {
  horizon_minutes: 15 | 30 | 60;
  persistence_mae: number;
  catboost_mae: number;
  empty_alert_f1: number;
}

export interface AnalyticsSummary {
  as_of: string;
  mode: 'archive_replay' | 'live';
  horizonMetrics: HorizonMetric[];
  stalenessBucketCount: {
    freshUnder5m: number;
    delayed5To15m: number;
    staleOver15m: number;
  };
}

export type AlertKind = 'info' | 'warning' | 'error';

export interface AlertItem {
  id: string;
  title: string;
  message: string;
  kind: AlertKind;
  sourceFeature: 'auth' | 'stations' | 'analytics' | 'system';
  timestamp: string;
  read: boolean;
}

export interface ApiSimulationConfig {
  latencyMs: number;
  simulateError: boolean;
  replayAsOf: string;
}
