import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiClient } from '@/services/apiClient';
import type { AnalyticsSummary, AsyncStatus } from '@/shared/types/domain';

export interface AnalyticsState {
  summary: AnalyticsSummary | null;
  status: AsyncStatus;
  error: string | null;
}

const initialState: AnalyticsState = {
  summary: null,
  status: 'idle',
  error: null,
};

export const fetchAnalyticsSummary = createAsyncThunk<
  AnalyticsSummary,
  void,
  { rejectValue: string }
>('analytics/fetchSummary', async (_, { rejectWithValue }) => {
  try {
    return await apiClient.analytics.fetchSummary();
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to load analytics');
  }
});

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalyticsSummary.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAnalyticsSummary.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.summary = action.payload;
      })
      .addCase(fetchAnalyticsSummary.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Analytics error';
      });
  },
});

export const analyticsReducer = analyticsSlice.reducer;
