import { createAsyncThunk, createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { apiClient } from '@/services/apiClient';
import type {
  AsyncStatus,
  HistoryPoint,
  HorizonMinutes,
  ModelVersion,
  QualityStatus,
  StationRecord,
} from '@/shared/types/domain';

export type StationFilter = 'all' | 'alert' | QualityStatus;

export interface StationsState {
  items: StationRecord[];
  selectedStationId: string;
  history: HistoryPoint[];
  historyStatus: AsyncStatus;
  horizon: HorizonMinutes;
  modelVersion: ModelVersion;
  searchQuery: string;
  filter: StationFilter;
  status: AsyncStatus;
  error: string | null;
}

const initialState: StationsState = {
  items: [],
  selectedStationId: '2',
  history: [],
  historyStatus: 'idle',
  horizon: 30,
  modelVersion: 'catboost-v1',
  searchQuery: '',
  filter: 'all',
  status: 'idle',
  error: null,
};

export const fetchStations = createAsyncThunk<
  StationRecord[],
  { horizon: HorizonMinutes; modelVersion: ModelVersion; emptyThreshold?: number },
  { rejectValue: string }
>('stations/fetchAll', async ({ horizon, modelVersion, emptyThreshold }, { rejectWithValue }) => {
  try {
    return await apiClient.stations.fetchAll(horizon, modelVersion, emptyThreshold);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to load stations');
  }
});

export const fetchStationHistory = createAsyncThunk<
  HistoryPoint[],
  { stationId: string; modelVersion: ModelVersion },
  { rejectValue: string }
>('stations/fetchHistory', async ({ stationId, modelVersion }, { rejectWithValue }) => {
  try {
    return await apiClient.stations.fetchHistory(stationId, modelVersion);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to load history');
  }
});

const stationsSlice = createSlice({
  name: 'stations',
  initialState,
  reducers: {
    setHorizon(state, action: PayloadAction<HorizonMinutes>) {
      state.horizon = action.payload;
    },
    setModelVersion(state, action: PayloadAction<ModelVersion>) {
      state.modelVersion = action.payload;
    },
    setSelectedStationId(state, action: PayloadAction<string>) {
      state.selectedStationId = action.payload;
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setStationFilter(state, action: PayloadAction<StationFilter>) {
      state.filter = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStations.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchStations.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchStations.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not fetch stations';
      })
      .addCase(fetchStationHistory.pending, (state) => {
        state.historyStatus = 'loading';
      })
      .addCase(fetchStationHistory.fulfilled, (state, action) => {
        state.historyStatus = 'succeeded';
        state.history = action.payload;
      })
      .addCase(fetchStationHistory.rejected, (state) => {
        state.historyStatus = 'failed';
      });
  },
});

export const {
  setHorizon,
  setModelVersion,
  setSelectedStationId,
  setSearchQuery,
  setStationFilter,
} = stationsSlice.actions;

export const stationsReducer = stationsSlice.reducer;

export const selectFilteredStations = createSelector(
  [
    (state: { stations: StationsState }) => state.stations.items,
    (state: { stations: StationsState }) => state.stations.searchQuery,
    (state: { stations: StationsState }) => state.stations.filter,
  ],
  (items, query, filter) => {
    const q = query.trim().toLowerCase();
    return items.filter((st) => {
      const matchesQuery =
        !q || st.name.toLowerCase().includes(q) || st.station_id.toLowerCase().includes(q);
      const matchesFilter =
        filter === 'all' ||
        (filter === 'alert' ? st.forecast.empty_alert : st.forecast.quality_status === filter);
      return matchesQuery && matchesFilter;
    });
  }
);
