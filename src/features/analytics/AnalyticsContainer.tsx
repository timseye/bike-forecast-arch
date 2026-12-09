import { useEffect, useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchAnalyticsSummary } from './analyticsSlice';
import { AnalyticsView, type NetworkMetrics } from './AnalyticsView';

export function AnalyticsContainer() {
  const dispatch = useAppDispatch();
  const { summary, status, error } = useAppSelector((s) => s.analytics);
  const stations = useAppSelector((s) => s.stations.items);

  useEffect(() => {
    if (status === 'idle') {
      dispatch(fetchAnalyticsSummary());
    }
  }, [status, dispatch]);

  const metrics: NetworkMetrics = useMemo(() => {
    const totalStations = stations.length;
    const activeOk = stations.filter((s) => s.forecast.quality_status === 'ok').length;
    const emptyAlerts = stations.filter((s) => s.forecast.empty_alert).length;
    const staleOrClosed = totalStations - activeOk;
    const avgInputAgeMin =
      totalStations === 0
        ? 0
        : Number(
            (
              stations.reduce((sum, s) => sum + s.forecast.input_age_minutes, 0) / totalStations
            ).toFixed(1)
          );

    return { totalStations, activeOk, emptyAlerts, staleOrClosed, avgInputAgeMin };
  }, [stations]);

  return (
    <AnalyticsView
      summary={summary}
      metrics={metrics}
      status={status}
      error={error}
      onRefresh={() => dispatch(fetchAnalyticsSummary())}
    />
  );
}
