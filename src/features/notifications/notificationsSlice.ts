import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { getApiSimulation, setApiSimulation } from '@/services/apiClient';
import type { AlertItem, AlertKind, ApiSimulationConfig } from '@/shared/types/domain';

export interface NotificationsState {
  items: AlertItem[];
  activeToastIds: string[];
  apiConfig: ApiSimulationConfig;
}

const initialState: NotificationsState = {
  items: [
    {
      id: 'alt-boot',
      title: 'Archive Replay active',
      message: 'Serving Dublin Bikes snapshot at 2025-09-21 08:30 UTC (no future leakage).',
      kind: 'info',
      sourceFeature: 'system',
      timestamp: new Date().toISOString(),
      read: false,
    },
  ],
  activeToastIds: [],
  apiConfig: getApiSimulation(),
};

interface PushAlertPayload {
  title: string;
  message: string;
  kind: AlertKind;
  sourceFeature: AlertItem['sourceFeature'];
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    pushAlert(state, action: PayloadAction<PushAlertPayload>) {
      const id = `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      state.items.unshift({
        id,
        ...action.payload,
        timestamp: new Date().toISOString(),
        read: false,
      });
      state.activeToastIds.unshift(id);
      if (state.activeToastIds.length > 3) {
        state.activeToastIds = state.activeToastIds.slice(0, 3);
      }
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.activeToastIds = state.activeToastIds.filter((id) => id !== action.payload);
    },
    markAllRead(state) {
      state.items.forEach((n) => {
        n.read = true;
      });
    },
    clearAllAlerts(state) {
      state.items = [];
      state.activeToastIds = [];
    },
    updateApiConfig(state, action: PayloadAction<Partial<ApiSimulationConfig>>) {
      state.apiConfig = setApiSimulation(action.payload);
    },
  },
});

export const {
  pushAlert,
  dismissToast,
  markAllRead,
  clearAllAlerts,
  updateApiConfig,
} = notificationsSlice.actions;

export const notificationsReducer = notificationsSlice.reducer;
