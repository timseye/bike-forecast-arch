import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useDebounce } from '@/shared/hooks/useDebounce';
import {
  fetchStationHistory,
  fetchStations,
  selectFilteredStations,
  setHorizon,
  setModelVersion,
  setSearchQuery,
  setSelectedStationId,
  setStationFilter,
} from './stationsSlice';
import { StationsView } from './StationsView';

/**
 * Container component for Stations & Forecasts.
 * Bridges Redux async thunks, debounced search, and memoized selectors to StationsView.
 */
export function StationsContainer() {
  const dispatch = useAppDispatch();
  const stations = useAppSelector(selectFilteredStations);
  const {
    items,
    selectedStationId,
    history,
    historyStatus,
    horizon,
    modelVersion,
    filter,
    status,
    error,
  } = useAppSelector((s) => s.stations);
  const emptyThreshold = useAppSelector((s) => s.auth.user?.emptyThresholdBikes ?? 2);
  const replayAsOf = useAppSelector((s) => s.notifications.apiConfig.replayAsOf);

  const [localSearch, setLocalSearch] = useState('');
  const debouncedSearch = useDebounce(localSearch, 180);

  useEffect(() => {
    dispatch(setSearchQuery(debouncedSearch));
  }, [debouncedSearch, dispatch]);

  useEffect(() => {
    dispatch(fetchStations({ horizon, modelVersion, emptyThreshold }));
  }, [horizon, modelVersion, emptyThreshold, replayAsOf, dispatch]);

  useEffect(() => {
    if (selectedStationId) {
      dispatch(fetchStationHistory({ stationId: selectedStationId, modelVersion }));
    }
  }, [selectedStationId, modelVersion, replayAsOf, dispatch]);

  const selectedStation =
    items.find((s) => s.station_id === selectedStationId) ?? stations[0] ?? null;

  return (
    <StationsView
      stations={stations}
      selectedStation={selectedStation}
      history={history}
      historyStatus={historyStatus}
      horizon={horizon}
      modelVersion={modelVersion}
      searchInput={localSearch}
      filter={filter}
      status={status}
      error={error}
      onHorizonChange={(h) => dispatch(setHorizon(h))}
      onModelChange={(m) => dispatch(setModelVersion(m))}
      onSearchChange={setLocalSearch}
      onFilterChange={(f) => dispatch(setStationFilter(f))}
      onSelectStation={(id) => dispatch(setSelectedStationId(id))}
      onRefresh={() => dispatch(fetchStations({ horizon, modelVersion, emptyThreshold }))}
    />
  );
}
